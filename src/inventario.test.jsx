// Comportamento de cada função do painel, tela por tela.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import pdfMake from "pdfmake/build/pdfmake";
import App from "./App";
import { irPara, SABADO, TERCA } from "./dataDosTestes";
import api from "./services/api";
import "./services/csrf";
import { respostasFicticias } from "./services/ficticio";
import { criarStore } from "./store";

// O navegador de teste não desenha SVG: sem isto, o Leaflet não aceita as paradas.
vi.mock("leaflet", () => {
  global.SVGSVGElement.prototype.createSVGRect = () => ({});
  return vi.importActual("leaflet");
});
vi.mock("pdfmake/build/pdfmake", () => ({ __esModule: true, default: { createPdf: vi.fn() } }));
vi.mock("pdfmake/build/vfs_fonts", () => ({ __esModule: true, default: { "Roboto-Regular.ttf": "" } }));

const ADMIN = { isAuthenticated: true, username: "ana@exemplo.test", roles: [{ authority: "USER" }, { authority: "ADMIN" }] };
const PASSAGEIRO = { isAuthenticated: true, username: "leo@exemplo.test", roles: [{ authority: "USER" }] };

let pedidos;
// trocas: { "/caminho": (config) => dados | Promise }. O resto vem dos dados fictícios do projeto.
const servidor = (trocas = {}) => {
  const ficticias = respostasFicticias();
  pedidos = [];
  api.defaults.adapter = async (config) => {
    pedidos.push(config);
    const troca = Object.keys(trocas).find((caminho) => config.url.startsWith(caminho));
    if (!troca) return ficticias(config);
    return { data: await trocas[troca](config), status: 200, headers: {}, config };
  };
};
const falha = (status) => () => { throw Object.assign(new Error("falha"), status ? { response: { status } } : {}); };
const nunca = () => new Promise(() => {});
const abrir = (caminho, props = {}) =>
  render(<Provider store={criarStore()}><MemoryRouter initialEntries={[caminho]}><App {...props} /></MemoryRouter></Provider>);
const mudar = (rotulo, value) => fireEvent.change(screen.getByLabelText(rotulo), { target: { value } });
const botao = (name) => screen.getByRole("button", { name });
const sairDaAba = () => {
  const aba = vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  fireEvent(document, new Event("visibilitychange"));
  aba.mockRestore();
};
const viagemPara = (nome) => screen.getAllByText(nome).find((e) => e.tagName === "DT").parentElement;

beforeEach(() => { window.scrollTo = () => {}; servidor(); pdfMake.createPdf.mockReset(); });

describe("entrada", () => {
  test("e-mail e senha vão por formulário para a API", async () => {
    abrir("/login");
    const form = (await screen.findByLabelText("Senha")).closest("form");
    expect(form).toHaveAttribute("method", "post");
    expect(form.getAttribute("action")).toMatch(/\/sign-in$/);
    expect(screen.getByLabelText("E-mail")).toBeRequired();
    expect(screen.getByLabelText("E-mail")).toHaveAttribute("name", "username");
    expect(screen.getByLabelText("Senha")).toBeRequired();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("link", { name: "Entrar com o Google" }).getAttribute("href")).toMatch(/oauth2\/authorization\/google$/);
    expect(screen.getByText(/Primeira vez\?/)).toBeInTheDocument();
  });
  test("sem entrar, dá para ver o rastreio e voltar à entrada", async () => {
    irPara("2026-12-22T11:50:00-03:00");
    abrir("/login");
    fireEvent.click(await screen.findByRole("link", { name: "Ver o mapa sem entrar" }));
    expect(await screen.findByText("Próximas viagens")).toBeInTheDocument();
    expect(await screen.findByText(/(Indo|Voltando) para/)).toBeInTheDocument();
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(pedidos.some((p) => p.url === "/home/auth")).toBe(false);
    fireEvent.click(screen.getByRole("link", { name: "Entrar no painel" }));
    expect(await screen.findByLabelText("Senha")).toBeInTheDocument();
  });
});

describe("rastreio", () => {
  const EM_VIAGEM = "2026-12-22T11:50:00-03:00";
  const EM_VIAGEM_AO_CAMPUS = "2026-12-22T13:10:00-03:00";
  test.each([
    ["METRO", EM_VIAGEM, "Indo para o metrô"],
    ["CAMPUS", EM_VIAGEM, "Voltando para o campus"],
    ["CAMPUS", EM_VIAGEM_AO_CAMPUS, "Indo para o campus"],
    ["METRO", EM_VIAGEM_AO_CAMPUS, "Voltando para o metrô"],
    ["OUTRO", EM_VIAGEM, "A Jardineira está a caminho"],
  ])("sentido %s em %s", async (destination, quando, texto) => {
    irPara(quando);
    servidor({ "/position": () => ({ lat: -3.87, lng: -38.615, destination, simulated: true }) });
    const { container } = abrir("/home");
    expect(await screen.findByText(texto)).toBeInTheDocument();
    expect(screen.getByText(/Posição simulada, em linha direta\. Não é um veículo real\./)).toBeInTheDocument();
    await waitFor(() => expect(container.querySelectorAll(".onibus")).toHaveLength(1));
  });
  test("mapa com paradas, zoom e créditos", async () => {
    const { container } = abrir("/home");
    expect(await screen.findByRole("region", { name: "Mapa com a posição da Jardineira" })).toBeInTheDocument();
    const nomes = [...container.querySelectorAll(".leaflet-tooltip")].map((e) => e.textContent);
    expect(nomes).toEqual(["IFCE Maracanaú", "Estação Virgílio Távora"]);
    expect(botao("Aproximar")).toBeInTheDocument();
    expect(botao("Afastar")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "OpenStreetMap" })).toHaveAttribute("href", "https://www.openstreetmap.org/copyright");
    expect(screen.getByRole("link", { name: "Política de privacidade" })).toBeInTheDocument();
    expect(screen.getByText(/recebe o seu endereço IP/)).toBeInTheDocument();
    expect(screen.getByText(/Horários do site do campus, vistos em 27\/12\/2026\./)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Ver a fonte" })).toHaveAttribute("href", "https://portal.ifce.edu.br/campus/maracanau/o-campus/");
  });
  test.each([
    ["entre duas viagens", TERCA],
    ["um minuto antes", "2026-12-22T11:39:00-03:00"],
    ["quando a viagem termina", "2026-12-22T12:20:00-03:00"],
    ["no fim de semana", SABADO],
  ])("%s, o ônibus simulado não aparece", async (_, quando) => {
    irPara(quando);
    const { container } = abrir("/home");
    expect(await screen.findByText("Sem viagem agora")).toBeInTheDocument();
    expect(container.querySelector(".onibus")).toBeNull();
    expect(screen.queryByText(/(Indo|Voltando) para|Posição simulada/)).toBeNull();
  });
  test("o ônibus some quando a viagem termina e volta na seguinte", async () => {
    irPara(EM_VIAGEM);
    const { container } = abrir("/home");
    await waitFor(() => expect(container.querySelectorAll(".onibus")).toHaveLength(1));
    irPara("2026-12-22T12:21:00-03:00");
    expect(await screen.findByText("Sem viagem agora", {}, { timeout: 3500 })).toBeInTheDocument();
    // O texto muda um instante antes do mapa.
    await waitFor(() => expect(container.querySelector(".onibus")).toBeNull());
    irPara("2026-12-22T13:00:00-03:00");
    expect(await screen.findByText(/(Indo|Voltando) para/, {}, { timeout: 3500 })).toBeInTheDocument();
    await waitFor(() => expect(container.querySelectorAll(".onibus")).toHaveLength(1));
  }, 15000);
  test("a demonstração mostra o ônibus em um horário simulado e volta", async () => {
    irPara(SABADO);
    const { container } = abrir("/home", { demonstracao: true });
    fireEvent.click(await screen.findByRole("button", { name: "Ver em funcionamento" }));
    expect(await screen.findByText(/(Indo|Voltando) para/)).toBeInTheDocument();
    expect(screen.getByText("Horário simulado: terça, 11:50.")).toBeInTheDocument();
    expect(viagemPara("Para o metrô")).toHaveTextContent(/Agora/);
    await waitFor(() => expect(container.querySelectorAll(".onibus")).toHaveLength(1));
    expect(screen.getByRole("main")).toHaveFocus();
    fireEvent.click(screen.getByRole("link", { name: "Horários" }));
    expect(screen.getByText("Agora")).toBeInTheDocument();
    expect(screen.getByText(/terça-feira, 29.*hoje/i)).toBeInTheDocument();
    fireEvent.click(botao("Voltar para agora"));
    expect(screen.queryByText(/Horário simulado/)).toBeNull();
    expect(screen.queryByText("Agora")).toBeNull();
    fireEvent.click(screen.getByRole("link", { name: "Rastreio" }));
    expect(await screen.findByText("Sem viagem agora")).toBeInTheDocument();
  });
  test("o horário simulado não passa do fim da viagem", async () => {
    irPara(SABADO);
    abrir("/home", { demonstracao: true });
    fireEvent.click(await screen.findByRole("button", { name: "Ver em funcionamento" }));
    irPara("2026-12-26T10:45:00-03:00");
    await act(async () => { await new Promise((r) => setTimeout(r, 2300)); });
    expect(screen.getByText(/(Indo|Voltando) para/)).toBeInTheDocument();
    fireEvent.click(botao("Voltar para agora"));
  });
  test("fora da demonstração, não há horário simulado", async () => {
    abrir("/home");
    await screen.findByText("Sem viagem agora");
    expect(screen.queryByRole("button", { name: "Ver em funcionamento" })).toBeNull();
  });
  test("uma posição real aparece mesmo fora do horário", async () => {
    servidor({ "/position": () => ({ lat: -3.87, lng: -38.615, destination: "METRO", simulated: false }) });
    const { container } = abrir("/home");
    expect(await screen.findByText("Indo para o metrô")).toBeInTheDocument();
    await waitFor(() => expect(container.querySelectorAll(".onibus")).toHaveLength(1));
  });
  test("viagem cancelada também esconde o ônibus", async () => {
    irPara(EM_VIAGEM);
    abrir("/ocorrencia");
    await screen.findByLabelText("Do dia");
    mudar("Das", "11:00"); mudar("Às", "12:30"); mudar("Motivo", "Manutenção");
    fireEvent.click(botao("Registrar ocorrência"));
    fireEvent.click(screen.getByRole("link", { name: "Rastreio" }));
    expect(await screen.findByText("Sem viagem agora")).toBeInTheDocument();
  });
  test("procurando, sem resposta e de volta", async () => {
    irPara(EM_VIAGEM);
    let ligado = false;
    servidor({ "/position": () => (ligado ? { lat: -3.87, lng: -38.615, destination: "METRO", simulated: true } : falha()()) });
    abrir("/home");
    expect(await screen.findByText("O servidor não respondeu. Tentando de novo")).toBeInTheDocument();
    expect(screen.queryByText(/Posição simulada/)).toBeNull();
    ligado = true;
    expect(await screen.findByText("Indo para o metrô", {}, { timeout: 3500 })).toBeInTheDocument();
  });
  test("enquanto a posição não chega, diz que procura", async () => {
    servidor({ "/position": nunca });
    const { container } = abrir("/home");
    expect(await screen.findByText("Procurando a Jardineira")).toBeInTheDocument();
    expect(container.querySelector(".onibus")).toBeNull();
  });
  test("com a página escondida, não pede a posição", async () => {
    const escondida = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    abrir("/home");
    await screen.findByText("Procurando a Jardineira");
    expect(pedidos.some((p) => p.url === "/position")).toBe(false);
    escondida.mockRestore();
  });
  test.each([
    [TERCA, /13:00/, /11:40/, /hoje/i, /hoje/i],
    ["2026-12-22T11:50:00-03:00", /13:00/, /12:20/, /hoje/i, /agora/i],
    ["2026-12-22T22:30:00-03:00", /07:00/, /09:45/, /23/, /23/],
    [SABADO, /07:00/, /09:45/, /segunda.*28/i, /segunda.*28/i],
  ])("próximas viagens em %s", async (quando, campus, metro, diaCampus, diaMetro) => {
    irPara(quando);
    abrir("/home");
    await screen.findByText("Próximas viagens");
    expect(viagemPara("Para o campus")).toHaveTextContent(campus);
    expect(viagemPara("Para o campus")).toHaveTextContent(diaCampus);
    expect(viagemPara("Para o metrô")).toHaveTextContent(metro);
    expect(viagemPara("Para o metrô")).toHaveTextContent(diaMetro);
  });
  test("ocorrência muda a próxima viagem do rastreio", async () => {
    abrir("/ocorrencia");
    await screen.findByLabelText("Do dia");
    mudar("Até o dia", "2027-01-15");
    mudar("Das", "06:00"); mudar("Às", "23:00"); mudar("Motivo", "Férias");
    fireEvent.click(botao("Registrar ocorrência"));
    fireEvent.click(screen.getByRole("link", { name: "Rastreio" }));
    expect(await screen.findAllByText("Sem viagens nos próximos dias")).toHaveLength(2);
  });
});

describe("horários", () => {
  const dias = () => screen.getAllByRole("radio");
  test("semana, dia de hoje e próxima viagem em destaque", async () => {
    abrir("/viagens");
    expect(await screen.findByText(/terça-feira, 22 de dezembro, hoje/i)).toBeInTheDocument();
    expect(dias()).toHaveLength(5);
    expect(dias()[1]).toBeChecked();
    expect(screen.getByText("Próximo").closest("li")).toHaveTextContent(/11:40.*até 12:20Próximo$/);
    const campus = screen.getByRole("heading", { name: "Para o campus" }).closest("section");
    expect(within(campus).getAllByRole("listitem")).toHaveLength(4);
    const metro = screen.getByRole("heading", { name: "Para o metrô" }).closest("section");
    expect(within(metro).getAllByRole("listitem")).toHaveLength(6);
    // Igual ao site do campus. Ele não diz quantas viagens há em cada horário, e a tela também não.
    const horas = (secao) => within(secao).getAllByRole("listitem").map((li) => li.textContent.match(/^(\d\d:\d\d)até (\d\d:\d\d)/).slice(1).join("-"));
    expect(horas(metro)).toEqual(["09:45-10:00", "11:40-12:20", "15:30-16:15", "17:00-18:05", "20:10-20:35", "21:45-22:00"]);
    expect(horas(campus)).toEqual(["07:00-08:15", "10:00-10:15", "13:00-13:40", "18:20-18:30"]);
    expect(metro).not.toHaveTextContent(/viage/);
    expect(screen.getByText(/Horários do site do campus, vistos em 27\/12\/2026\..*Não há viagens no fim de semana\./)).toBeInTheDocument();
  });
  test("durante a viagem, diz Agora", async () => {
    irPara("2026-12-22T11:50:00-03:00");
    abrir("/viagens");
    expect((await screen.findByText("Agora")).closest("li")).toHaveTextContent("11:40");
  });
  test("troca de dia e de semana", async () => {
    abrir("/viagens");
    await screen.findByText(/, hoje$/, { selector: "p" });
    fireEvent.click(dias()[4]);
    expect(screen.getByText(/sexta-feira, 25 de dezembro/i)).toBeInTheDocument();
    fireEvent.click(botao("Próxima semana"));
    expect(screen.getByText(/sexta-feira, 1 de janeiro/i)).toBeInTheDocument();
    fireEvent.click(botao("Semana anterior"));
    fireEvent.click(botao("Semana anterior"));
    expect(screen.getByText(/sexta-feira, 18 de dezembro/i)).toBeInTheDocument();
    expect(dias()[4]).toBeChecked();
  });
  test("no fim de semana, abre na segunda seguinte", async () => {
    irPara(SABADO);
    abrir("/viagens");
    expect(await screen.findByText(/segunda-feira, 28 de dezembro$/i)).toBeInTheDocument();
    expect(screen.getByText("Próximo").closest("li")).toHaveTextContent("07:00");
  });
  test("viagem acrescentada aparece como extra", async () => {
    abrir("/ocorrencia");
    fireEvent.click(await screen.findByLabelText("Acrescentar viagens"));
    mudar("Das", "22:00"); mudar("Às", "22:10"); mudar("Sentido", "CAMPUS"); mudar("Número de viagens", "2"); mudar("Motivo", "Evento");
    fireEvent.click(botao("Registrar ocorrência"));
    fireEvent.click(await screen.findByRole("link", { name: "Ver os horários" }));
    const campus = (await screen.findByRole("heading", { name: "Para o campus" })).closest("section");
    expect(within(campus).getAllByRole("listitem")[4]).toHaveTextContent(/22:00.*22:10.*2 viagens, extra/);
  });
});

describe("avisos", () => {
  test("novos e lidos, com data e mensagem", async () => {
    abrir("/notificacoes");
    expect(await screen.findAllByText("Novo")).toHaveLength(2);
    expect(screen.getAllByRole("button", { name: /Marcar como lido/ })).toHaveLength(2);
    expect(screen.getByText("Ela está no IFCE Maracanaú.")).toBeInTheDocument();
    expect(screen.getAllByText("22/12/2026")).toHaveLength(2);
    fireEvent.click(botao(/Marcar como lido.*A Jardineira está chegando/));
    expect(await screen.findByText("“A Jardineira está chegando” marcado como lido.")).toHaveAttribute("role", "status");
    fireEvent.click(await screen.findByRole("button", { name: /Marcar como lido/ }));
    // O botão vira "Desfazer" no mesmo lugar. Quando ele some, o foco vai para o título.
    const desfazer = botao(/Desfazer.*A Jardineira saiu do campus/);
    expect(desfazer).toHaveFocus();
    sairDaAba();
    await waitFor(() => expect(screen.getByRole("heading", { name: "Avisos" })).toHaveFocus());
  });
  test("páginas", async () => {
    servidor({ "/api/notifications/unread-count": () => 12, "/api/notifications": ({ params }) => ({ totalPages: 2, content: [{ id: params.page, title: `Aviso ${params.page}`, message: "", read: true }] }) });
    abrir("/notificacoes");
    expect(await screen.findByText("Página 1 de 2")).toBeInTheDocument();
    expect(await screen.findByText("9+")).toBeInTheDocument();
    expect(botao("Mais recentes")).toBeDisabled();
    fireEvent.click(botao("Mais antigos"));
    expect(await screen.findByText("Página 2 de 2")).toBeInTheDocument();
    expect(await screen.findByText("Aviso 1")).toBeInTheDocument();
    expect(botao("Mais antigos")).toBeDisabled();
  });
  test("carregando, vazio e erros", async () => {
    servidor({ "/api/notifications": nunca });
    const um = abrir("/notificacoes");
    expect(await screen.findByText("Carregando…")).toBeInTheDocument();
    um.unmount();
    servidor({ "/api/notifications/unread-count": () => 0, "/api/notifications": () => ({ content: [], totalPages: 0 }) });
    const dois = abrir("/notificacoes");
    expect(await screen.findByText("Nenhum aviso ainda.")).toBeInTheDocument();
    dois.unmount();
    servidor({ "/api/notifications": falha() });
    abrir("/notificacoes");
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar os avisos.");
  });
  test("se marcar falha, o aviso continua novo", async () => {
    servidor({ "/api/notifications/1/read": falha() });
    abrir("/notificacoes");
    fireEvent.click((await screen.findAllByRole("button", { name: /Marcar como lido/ }))[0]);
    sairDaAba();
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível marcar como lido. Tente de novo.");
    expect(screen.getAllByText("Novo")).toHaveLength(2);
  });
});

describe("histórico", () => {
  test("abre no mês atual, soma e troca de mês", async () => {
    abrir("/historico-viagens");
    expect(await screen.findByLabelText("Mês")).toHaveValue("2026-12");
    expect(await screen.findByText(/viagens e/)).toHaveTextContent(/^315 viagens e 630 km em 15 dias$/);
    expect(pedidos.find((p) => p.url === "/travel/byDateRange").params).toEqual({ startDate: "01/12/2026 00:00", endDate: "31/12/2026 23:59" });
    expect(screen.getByLabelText("Mês")).toHaveAttribute("max", "2026-12");
    const linha = screen.getByRole("rowheader", { name: "21/12/2026" }).closest("tr");
    expect(linha).toHaveTextContent(/Carlos Exemplo.*Jardineira 1.*20.*40/);
    mudar("Mês", "2026-11");
    await waitFor(() => expect(pedidos.filter((p) => p.url === "/travel/byDateRange").pop().params.endDate).toBe("30/11/2026 23:59"));
  });
  test("vazio e erro", async () => {
    servidor({ "/travel": () => [] });
    const um = abrir("/historico-viagens");
    expect(await screen.findByText("Nenhuma viagem nesse período. Escolha outras datas.")).toBeInTheDocument();
    um.unmount();
    servidor({ "/travel": falha() });
    abrir("/historico-viagens");
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível buscar as viagens. Tente de novo.");
  });
});

describe("relatório", () => {
  test("período, resultado, observação e PDF", async () => {
    const download = vi.fn();
    pdfMake.createPdf.mockReturnValue({ download });
    abrir("/relatorio-criar");
    expect(await screen.findByLabelText("De")).toHaveValue("2026-12-15");
    expect(screen.getByLabelText("Até")).toHaveValue("2026-12-22");
    expect(screen.getByLabelText("De")).toHaveAttribute("max", "2026-12-22");
    expect(screen.getByLabelText("Até")).toHaveAttribute("min", "2026-12-15");
    expect(screen.queryByRole("button", { name: "Baixar PDF" })).toBeNull();
    fireEvent.click(botao("Buscar viagens"));
    expect(await screen.findByText(/viagens e/)).toHaveTextContent("104 viagens e 208 km em 5 dias");
    mudar("Observação no PDF (opcional)", "Semana de provas");
    fireEvent.click(botao("Baixar PDF"));
    await waitFor(() => expect(download).toHaveBeenCalledWith("relatorio-2026-12-15-a-2026-12-22.pdf"));
    const texto = JSON.stringify(pdfMake.createPdf.mock.calls[0][0].content);
    for (const parte of ["Semana de provas", "ana@exemplo.test", "15/12/2026 a 22/12/2026", "Carlos Exemplo", "208"]) expect(texto).toContain(parte);
  });
  test("sem viagens não oferece PDF; erros são explicados", async () => {
    servidor({ "/travel": () => [] });
    const um = abrir("/relatorio-criar");
    fireEvent.click(await screen.findByRole("button", { name: "Buscar viagens" }));
    expect(await screen.findByText(/Nenhuma viagem nesse período/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Baixar PDF" })).toBeNull();
    um.unmount();
    servidor({ "/travel": falha() });
    const dois = abrir("/relatorio-criar");
    fireEvent.click(await screen.findByRole("button", { name: "Buscar viagens" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível buscar as viagens.");
    dois.unmount();
    servidor();
    pdfMake.createPdf.mockImplementation(() => { throw new Error("pdf"); });
    abrir("/relatorio-criar");
    fireEvent.click(await screen.findByRole("button", { name: "Buscar viagens" }));
    fireEvent.click(await screen.findByRole("button", { name: "Baixar PDF" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível gerar o PDF. Tente de novo.");
  });
});

describe("ocorrência", () => {
  const registrar = () => fireEvent.click(botao("Registrar ocorrência"));
  test("validações levam ao campo com problema", async () => {
    abrir("/ocorrencia");
    await screen.findByLabelText("Do dia");
    mudar("Das", "08:15"); mudar("Às", "09:00"); mudar("Motivo", "Teste");
    registrar();
    expect(screen.getByRole("alert")).toHaveTextContent("Não há viagens nesse intervalo. Confira os horários.");
    expect(screen.getByLabelText("Das")).toHaveFocus();
    expect(screen.getByLabelText("Das")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("Das")).toHaveAttribute("aria-describedby", screen.getByRole("alert").id);
    mudar("Do dia", "2026-12-26"); mudar("Até o dia", "2026-12-27");
    registrar();
    expect(screen.getByRole("alert")).toHaveTextContent("Escolha pelo menos um dia de segunda a sexta.");
    expect(screen.getByLabelText("Do dia")).toHaveFocus();
    mudar("Do dia", "2026-12-22"); mudar("Às", "08:00");
    registrar();
    expect(screen.getByRole("alert")).toHaveTextContent("O fim precisa ser depois do início.");
    expect(screen.getByLabelText("Às")).toHaveFocus();
  });
  test("campos obrigatórios, limites e aviso da API", async () => {
    abrir("/ocorrencia");
    for (const nome of ["Do dia", "Até o dia", "Das", "Às", "Motivo"]) expect(await screen.findByLabelText(nome)).toBeRequired();
    expect(screen.getByLabelText("Cancelar viagens")).toBeChecked();
    expect(screen.queryByLabelText("Sentido")).toBeNull();
    fireEvent.click(screen.getByLabelText("Acrescentar viagens"));
    expect(screen.getByLabelText("Sentido")).toHaveValue("METRO");
    expect(screen.getByLabelText("Número de viagens")).toHaveAttribute("min", "1");
    expect(screen.getByLabelText("Número de viagens")).toHaveAttribute("max", "99");
    expect(screen.getByLabelText("Até o dia")).toHaveAttribute("min", "2026-12-22");
    expect(screen.getByText("Quem entra no painel vê a mudança nos horários.")).toBeInTheDocument();
  });
  test("depois de registrar, confirma e limpa", async () => {
    abrir("/ocorrencia");
    await screen.findByLabelText("Do dia");
    mudar("Das", "11:00"); mudar("Às", "12:00"); mudar("Motivo", "Manutenção");
    registrar();
    expect((await screen.findByText(/Ocorrência registrada\./)).closest("[role=status]")).toBeInTheDocument();
    expect(screen.getByLabelText("Motivo")).toHaveValue("");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("veículo", () => {
  const preencher = () => { mudar("Nome", "Jardineira 2"); mudar("Tipo, como ônibus ou micro-ônibus", "Ônibus"); mudar("Placa", "ABC1D23"); mudar("Lugares, de 30 a 40", "35"); };
  test("campos, limites, envio e limpeza", async () => {
    abrir("/registrar-veiculo");
    const lugares = await screen.findByLabelText("Lugares, de 30 a 40");
    for (const [valor, vale] of [["29", false], ["30", true], ["40", true], ["41", false], ["", false]]) {
      fireEvent.change(lugares, { target: { value: valor } });
      expect(lugares.required && valor !== "" && Number(valor) >= Number(lugares.min) && Number(valor) <= Number(lugares.max)).toBe(vale);
    }
    for (const nome of ["Nome", "Tipo, como ônibus ou micro-ônibus", "Placa"]) expect(screen.getByLabelText(nome)).toBeRequired();
    preencher();
    fireEvent.click(botao("Registrar veículo"));
    expect(await screen.findByText("Jardineira 2 foi registrado.")).toHaveAttribute("role", "status");
    expect(JSON.parse(pedidos.find((p) => p.url === "/vehicle").data)).toEqual({ name: "Jardineira 2", type: "Ônibus", plate: "ABC1D23", passengers: 35 });
    expect(screen.getByLabelText("Nome")).toHaveValue("");
  });
  test("se falha, os dados continuam", async () => {
    servidor({ "/vehicle": falha(500) });
    abrir("/registrar-veiculo");
    await screen.findByLabelText("Nome");
    preencher();
    fireEvent.click(botao("Registrar veículo"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível registrar o veículo. Os dados continuam aqui; tente de novo.");
    expect(screen.getByLabelText("Placa")).toHaveValue("ABC1D23");
  });
});

describe("cadastros", () => {
  const buscar = async (email) => { await screen.findByLabelText("E-mail"); mudar("E-mail", email); fireEvent.click(botao("Buscar cadastro")); };
  test.each([["DRIVER", "Motorista"], ["ADMIN", "Administração"]])("dá acesso de %s", async (papel, nome) => {
    abrir("/gerenciar-cadastro");
    await buscar("rita@exemplo.test");
    expect(await screen.findByRole("heading", { name: "rita@exemplo.test" })).toBeInTheDocument();
    expect(screen.getByLabelText("Dar acesso de")).toBeRequired();
    mudar("Dar acesso de", papel);
    fireEvent.click(botao("Dar acesso"));
    expect(await screen.findByText(`rita@exemplo.test agora também tem acesso de ${nome}.`)).toHaveAttribute("role", "status");
    expect(decodeURIComponent(pedidos[pedidos.length - 1].url)).toBe(`/user/rita@exemplo.test/${papel}`);
    expect(screen.getByText(/Os acessos que ela já tem continuam\./)).toBeInTheDocument();
  });
  test("pessoa não encontrada e erros", async () => {
    abrir("/gerenciar-cadastro");
    await buscar("ninguem@exemplo.test");
    expect(await screen.findByRole("alert")).toHaveTextContent("Nenhum cadastro com esse e-mail. Confira se ele está certo.");
    expect(screen.queryByLabelText("Dar acesso de")).toBeNull();
    servidor({ "/api/check-register": falha(500) });
    await buscar("rita@exemplo.test");
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível buscar. Tente de novo."));
    servidor({ "/user": falha(500) });
    await buscar("rita@exemplo.test");
    await screen.findByLabelText("Dar acesso de");
    mudar("Dar acesso de", "DRIVER");
    fireEvent.click(botao("Dar acesso"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível salvar. Tente de novo.");
  });
});

describe("menu, perfis e estados", () => {
  const TELAS = [["Rastreio", null], ["Horários", "Horários"], [/^Avisos/, "Avisos"], ["Histórico de viagens", "Histórico de viagens"], ["Relatório", "Relatório de viagens"], ["Ocorrência", "Registrar ocorrência"], ["Veículo", "Registrar veículo"], ["Cadastros", "Cadastros"], ["Mais", "Mais"]];
  test("administração chega a todas as telas pelo menu, com foco e título", async () => {
    abrir("/home");
    const menu = await screen.findByRole("navigation", { name: "Telas" });
    await within(menu).findByRole("link", { name: "Cadastros" });
    for (const [link, titulo] of TELAS.slice(1)) {
      fireEvent.click(within(menu).getByRole("link", { name: link }));
      expect(await screen.findByRole("heading", { level: 1, name: titulo })).toBeInTheDocument();
      expect(screen.getByRole("main")).toHaveFocus();
      expect(document.title).toBe(`${typeof link === "string" ? link : "Avisos"} | JardiNaHora`);
    }
    expect(within(menu).getByRole("link", { name: "Sair" }).getAttribute("href")).toMatch(/\/logout$/);
  });
  test("tela Mais: administração e passageiro", async () => {
    const um = abrir("/mais");
    const principal = screen.getByRole("main");
    expect(await within(principal).findByRole("link", { name: "Cadastros" })).toBeInTheDocument();
    expect(principal).toHaveTextContent("Você entrou como ana@exemplo.test.");
    expect(within(principal).getByRole("link", { name: "Sair" })).toBeInTheDocument();
    um.unmount();
    servidor({ "/home/auth": () => PASSAGEIRO });
    abrir("/mais");
    const outro = screen.getByRole("main");
    expect(await within(outro).findByRole("link", { name: "Histórico de viagens" })).toBeInTheDocument();
    expect(screen.queryByText("Administração")).toBeNull();
  });
  test.each(["/relatorio-criar", "/ocorrencia", "/registrar-veiculo", "/gerenciar-cadastro"])("passageiro não abre %s", async (caminho) => {
    servidor({ "/home/auth": () => PASSAGEIRO });
    abrir(caminho);
    expect(await screen.findByRole("alert")).toHaveTextContent("Só a administração abre esta tela.");
    expect(within(screen.getByRole("main")).queryByRole("heading", { level: 1 })).toBeNull();
    for (const nome of ["Relatório", "Ocorrência", "Veículo", "Cadastros"]) expect(screen.queryByRole("link", { name: nome })).toBeNull();
  });
  test.each(["/viagens", "/notificacoes", "/historico-viagens"])("passageiro abre %s", async (caminho) => {
    servidor({ "/home/auth": () => PASSAGEIRO });
    abrir(caminho);
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
  });
  test("abrindo e servidor sem resposta", async () => {
    servidor({ "/home/auth": nunca });
    const um = abrir("/viagens");
    expect(screen.getByText("Abrindo…")).toHaveAttribute("role", "status");
    um.unmount();
    servidor({ "/home/auth": falha(401) });
    abrir("/viagens");
    expect(await screen.findByRole("alert")).toHaveTextContent("O servidor não respondeu.");
  });
  test("sessão encerrada em qualquer tela volta à entrada", async () => {
    servidor({ "/api/notifications/unread-count": falha(401) });
    abrir("/viagens");
    expect(await screen.findByLabelText("Senha")).toBeInTheDocument();
  });
  test("pular para o conteúdo", async () => {
    abrir("/viagens");
    await screen.findByRole("heading", { name: "Horários" });
    fireEvent.click(screen.getByRole("link", { name: "Pular para o conteúdo" }));
    expect(screen.getByRole("main")).toHaveFocus();
  });
  test("endereço desconhecido leva ao rastreio; a demonstração avisa e não tem entrada", async () => {
    abrir("/nada", { demonstracao: true });
    expect(await screen.findByText("Próximas viagens")).toBeInTheDocument();
    expect(screen.getByText(/Demonstração com dados fictícios\. O que você digitar não sai do navegador\./)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Sair" })).toBeNull();
  });
  test("gravação leva o código de segurança do cookie", async () => {
    document.cookie = "XSRF-TOKEN=abc%20123";
    await act(async () => { await api.put("/api/notifications/1/read"); });
    expect(pedidos[0].headers.get("X-XSRF-TOKEN")).toBe("abc 123");
  });
});

describe("tentar de novo", () => {
  const VIAGEM = [{ id: 1, date: "2026-12-21T12:00:00Z", driver: "Ana", vehicle: "J1", numberOfTrips: 2, distanceTraveled: 4 }];
  const VAZIO = { content: [], totalPages: 0 };
  // Falha enquanto `ligado` é falso. Conta os pedidos.
  const instavel = (caminho, resposta) => {
    const estado = { ligado: false, pedidos: 0 };
    servidor({ [caminho]: () => { estado.pedidos += 1; return estado.ligado ? resposta : falha(500)(); } });
    return estado;
  };
  const repetir = async (estado) => {
    // Primeiro falha outra vez: o aviso volta, e o botão continua.
    const antes = estado.pedidos;
    const texto = screen.getByRole("alert").textContent;
    botao("Tentar de novo").focus();
    fireEvent.click(botao("Tentar de novo"));
    expect(screen.getByRole("alert")).toHaveTextContent("Tentando de novo…");
    fireEvent.click(botao("Tentar de novo"));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(texto));
    expect(estado.pedidos).toBe(antes + 1);
    expect(botao("Tentar de novo")).toHaveFocus();
    // Agora dá certo: o aviso some, e o foco não se perde.
    estado.ligado = true;
    fireEvent.click(botao("Tentar de novo"));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    await waitFor(() => expect(document.body).not.toHaveFocus());
  };
  test("servidor sem resposta ao abrir", async () => {
    const estado = instavel("/home/auth", ADMIN);
    abrir("/viagens");
    await screen.findByRole("button", { name: "Tentar de novo" });
    await repetir(estado);
    expect(await screen.findByRole("heading", { name: "Horários" })).toBeInTheDocument();
  });
  test("avisos", async () => {
    const estado = { ligado: false, pedidos: 0 };
    servidor({ "/api/notifications/unread-count": () => 0, "/api/notifications": () => { estado.pedidos += 1; return estado.ligado ? VAZIO : falha(500)(); } });
    abrir("/notificacoes");
    await screen.findByRole("button", { name: "Tentar de novo" });
    await repetir(estado);
    expect(screen.getByText("Nenhum aviso ainda.")).toBeInTheDocument();
  });
  test("marcar como lido", async () => {
    const estado = instavel("/api/notifications/1/read", {});
    abrir("/notificacoes");
    fireEvent.click((await screen.findAllByRole("button", { name: /Marcar como lido/ }))[0]);
    sairDaAba();
    await screen.findByRole("button", { name: "Tentar de novo" });
    await repetir(estado);
    expect(screen.getAllByText("Novo")).toHaveLength(1);
  });
  test("histórico", async () => {
    const estado = instavel("/travel", VIAGEM);
    abrir("/historico-viagens");
    await screen.findByRole("button", { name: "Tentar de novo" });
    await repetir(estado);
    expect(screen.getByRole("table")).toBeInTheDocument();
  });
  test("relatório e PDF", async () => {
    const estado = instavel("/travel", VIAGEM);
    abrir("/relatorio-criar");
    fireEvent.click(await screen.findByRole("button", { name: "Buscar viagens" }));
    await screen.findByRole("button", { name: "Tentar de novo" });
    await repetir(estado);
    const pdf = { ligado: false, pedidos: 0 };
    pdfMake.createPdf.mockImplementation(() => { pdf.pedidos += 1; if (!pdf.ligado) throw new Error("pdf"); return { download: () => {} }; });
    fireEvent.click(botao("Baixar PDF"));
    await screen.findByRole("button", { name: "Tentar de novo" });
    await repetir(pdf);
  });
  test("veículo: usa os dados da tela e não envia formulário incompleto", async () => {
    const estado = instavel("/vehicle", {});
    abrir("/registrar-veiculo");
    await screen.findByLabelText("Nome");
    mudar("Nome", "J2"); mudar(/Tipo/, "Ônibus"); mudar("Placa", "ABC1D23"); mudar(/Lugares/, "35");
    fireEvent.click(botao("Registrar veículo"));
    await screen.findByRole("button", { name: "Tentar de novo" });
    mudar("Placa", "");
    fireEvent.click(botao("Tentar de novo"));
    expect(estado.pedidos).toBe(1);
    mudar("Placa", "XYZ9Z99");
    await repetir(estado);
    expect(screen.getByText("J2 foi registrado.")).toBeInTheDocument();
    expect(JSON.parse(pedidos[pedidos.length - 1].data).plate).toBe("XYZ9Z99");
  });
  test("cadastros: buscar e dar acesso; pessoa não encontrada não tem o botão", async () => {
    const busca = instavel("/api/check-register", { username: "rita@exemplo.test" });
    abrir("/gerenciar-cadastro");
    await screen.findByLabelText("E-mail");
    mudar("E-mail", "rita@exemplo.test");
    fireEvent.click(botao("Buscar cadastro"));
    await screen.findByRole("button", { name: "Tentar de novo" });
    await repetir(busca);
    const acesso = instavel("/user", {});
    mudar("Dar acesso de", "DRIVER");
    fireEvent.click(botao("Dar acesso"));
    await screen.findByRole("button", { name: "Tentar de novo" });
    await repetir(acesso);
    expect(screen.getByText(/agora também tem acesso de Motorista/)).toBeInTheDocument();
    servidor();
    mudar("E-mail", "ninguem@exemplo.test");
    fireEvent.click(botao("Buscar cadastro"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Nenhum cadastro");
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
  });
});

describe("desfazer", () => {
  const gravados = () => pedidos.filter((p) => p.method === "put").map((p) => p.url);
  const marcar = async (nome) => fireEvent.click(await screen.findByRole("button", { name: new RegExp(`Marcar como lido.*${nome}`) }));
  const naoLidos = () => screen.getAllByRole("link", { name: /Avisos/ })[0].textContent;

  test("aviso volta a ser novo, e nada vai para a API", async () => {
    const { unmount } = abrir("/notificacoes");
    await waitFor(() => expect(naoLidos()).toMatch(/2/));
    await marcar("A Jardineira está chegando");
    expect(screen.getAllByText("Novo")).toHaveLength(1);
    expect(naoLidos()).toMatch(/1/);
    fireEvent.click(botao(/Desfazer/));
    expect(screen.getByText("“A Jardineira está chegando” voltou a ser novo.")).toHaveAttribute("role", "status");
    expect(screen.getAllByText("Novo")).toHaveLength(2);
    expect(naoLidos()).toMatch(/2/);
    expect(botao(/Marcar como lido.*está chegando/)).toHaveFocus();
    expect(screen.queryByRole("button", { name: /Desfazer/ })).toBeNull();
    sairDaAba();
    unmount();
    expect(gravados()).toEqual([]);
  });
  test("marcar outro envia o anterior e só desfaz o último", async () => {
    abrir("/notificacoes");
    await marcar("A Jardineira está chegando");
    expect(gravados()).toEqual([]);
    await marcar("A Jardineira saiu do campus");
    await waitFor(() => expect(gravados()).toEqual(["/api/notifications/1/read"]));
    fireEvent.click(botao(/Desfazer/));
    expect(screen.getAllByText("Novo")).toHaveLength(1);
    await waitFor(() => expect(naoLidos()).toMatch(/1/));
    expect(gravados()).toHaveLength(1);
  });
  test("sair da aba envia uma vez, e o botão some", async () => {
    abrir("/notificacoes");
    await marcar("A Jardineira está chegando");
    sairDaAba();
    sairDaAba();
    await waitFor(() => expect(gravados()).toEqual(["/api/notifications/1/read"]));
    expect(screen.queryByRole("button", { name: /Desfazer/ })).toBeNull();
    expect(screen.getByText("“A Jardineira está chegando” marcado como lido.")).toBeInTheDocument();
    await waitFor(() => expect(naoLidos()).toMatch(/1/));
  });
  test("mudar de tela envia, e o número continua certo", async () => {
    abrir("/notificacoes");
    await marcar("A Jardineira está chegando");
    fireEvent.click(screen.getAllByRole("link", { name: "Horários" })[0]);
    expect(await screen.findByRole("heading", { name: "Horários" })).toBeInTheDocument();
    await waitFor(() => expect(gravados()).toEqual(["/api/notifications/1/read"]));
    await waitFor(() => expect(naoLidos()).toMatch(/1/));
  });
  test("mudar de página envia; se falha, avisa na página nova", async () => {
    servidor({
      "/api/notifications/unread-count": () => 2,
      "/api/notifications/0/read": falha(500),
      "/api/notifications": ({ params }) => ({ totalPages: 2, content: [{ id: params.page, title: `Aviso ${params.page}`, message: "", read: false }] }),
    });
    abrir("/notificacoes");
    await marcar("Aviso 0");
    fireEvent.click(botao("Mais antigos"));
    expect(await screen.findByText("Aviso 1", { selector: "h2" })).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível marcar como lido. Tente de novo.");
    expect(gravados()).toEqual(["/api/notifications/0/read"]);
  });

  const registrar = async (motivo) => {
    await screen.findByLabelText("Do dia");
    mudar("Das", "11:00"); mudar("Às", "12:30"); mudar("Motivo", motivo);
    fireEvent.click(botao("Registrar ocorrência"));
    await screen.findByText(/Ocorrência registrada\./);
  };
  test("ocorrência: os horários voltam, e os dados voltam ao formulário", async () => {
    abrir("/ocorrencia");
    await registrar("Feriado");
    expect(screen.getByRole("heading", { name: "Registrar ocorrência" })).toHaveFocus();
    fireEvent.click(botao("Desfazer"));
    expect(await screen.findByText("Ocorrência desfeita.")).toHaveAttribute("role", "status");
    expect(screen.getByRole("heading", { name: "Registrar ocorrência" })).toHaveFocus();
    expect(screen.getByLabelText("Motivo")).toHaveValue("Feriado");
    expect(screen.getByLabelText("Das")).toHaveValue("11:00");
    expect(screen.queryByRole("button", { name: "Desfazer" })).toBeNull();
    mudar("Das", "");
    expect(screen.queryByText("Cancelado")).toBeNull();
  });
  test("ocorrência: desfaz só a última e não apaga o que já foi digitado", async () => {
    abrir("/ocorrencia");
    await registrar("Primeira");
    await registrar("Segunda");
    mudar("Motivo", "Terceira");
    fireEvent.click(botao("Desfazer"));
    await screen.findByText("Ocorrência desfeita.");
    expect(screen.getByLabelText("Motivo")).toHaveValue("Terceira");
    expect(screen.getAllByText("Cancelado").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "Desfazer" })).toBeNull();
  });
});

describe("menu, mapa e lista de ocorrências", () => {
  const EM_VIAGEM = "2026-12-22T11:50:00-03:00";
  const mais = () => screen.getAllByRole("link", { name: "Mais" })[0];
  test.each(["/historico-viagens", "/relatorio-criar", "/ocorrencia", "/registrar-veiculo", "/gerenciar-cadastro"])("%s destaca Mais", async (caminho) => {
    abrir(caminho);
    await screen.findByRole("heading", { level: 1 });
    expect(mais()).toHaveClass("active");
    expect(mais()).toHaveAttribute("aria-current", "true");
    expect(mais()).toHaveAttribute("href", "/mais");
  });
  test("Mais só fica marcado como a página atual na própria tela", async () => {
    const um = abrir("/mais");
    await screen.findByRole("heading", { name: "Mais" });
    expect(mais()).toHaveAttribute("aria-current", "page");
    um.unmount();
    abrir("/viagens");
    await screen.findByRole("heading", { name: "Horários" });
    expect(mais()).not.toHaveClass("active");
    expect(mais()).not.toHaveAttribute("aria-current");
  });
  test("fundo do mapa que não carrega é explicado, e dá para tentar de novo", async () => {
    irPara(EM_VIAGEM);
    const { container } = abrir("/home");
    await screen.findByText(/(Indo|Voltando) para/);
    const pedaco = await waitFor(() => { const img = container.querySelector(".leaflet-tile"); expect(img).not.toBeNull(); return img; });
    expect(screen.queryByText(/O fundo do mapa não carregou/)).toBeNull();
    fireEvent.error(pedaco);
    expect(await screen.findByRole("alert")).toHaveTextContent("O fundo do mapa não carregou. As paradas continuam no lugar certo.");
    fireEvent.click(botao("Tentar de novo"));
    expect(screen.getByRole("alert")).toHaveTextContent("Tentando de novo…");
    fireEvent.load(await waitFor(() => { const img = container.querySelector(".leaflet-tile"); expect(img).not.toBeNull(); return img; }));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
  });
  test("servidor que para de responder: a posição é a última recebida", async () => {
    let ligado = true;
    irPara(EM_VIAGEM);
    servidor({ "/position": () => (ligado ? { lat: -3.87, lng: -38.615, destination: "METRO", simulated: true } : falha()()) });
    abrir("/home");
    await screen.findByText("Indo para o metrô");
    expect(screen.queryByText("O mapa mostra a última posição recebida.")).toBeNull();
    ligado = false;
    expect(await screen.findByText("O mapa mostra a última posição recebida.", {}, { timeout: 3500 })).toBeInTheDocument();
  });

  const registrar = async (das, as, motivo) => {
    mudar("Das", das); mudar("Às", as); mudar("Motivo", motivo);
    fireEvent.click(botao("Registrar ocorrência"));
    await screen.findByText(/Ocorrência registrada\./);
  };
  const lista = () => within(screen.getByRole("region", { name: "Ocorrências registradas" })).getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
  test("lista, apaga qualquer uma e desfaz no mesmo lugar", async () => {
    abrir("/ocorrencia");
    await screen.findByLabelText("Do dia");
    expect(screen.queryByText("Ocorrências registradas")).toBeNull();
    await registrar("07:00", "08:00", "Primeira");
    fireEvent.click(screen.getByLabelText("Acrescentar viagens"));
    mudar("Do dia", "2026-12-23"); mudar("Até o dia", "2026-12-24"); mudar("Número de viagens", "2");
    await registrar("10:00", "10:30", "Segunda");
    const duas = ["Cancela viagens das 07:00 às 08:00", "Acrescenta 2 viagens para o metrô, das 10:00 às 10:30"];
    expect(lista()).toEqual(duas);
    expect(screen.getByText("23/12/2026 a 24/12/2026")).toBeInTheDocument();
    expect(screen.getByText("Motivo: Primeira")).toBeInTheDocument();
    fireEvent.click(botao(/Apagar.*Cancela/));
    expect(await screen.findByText("Ocorrência apagada.")).toHaveAttribute("role", "status");
    expect(screen.getByRole("heading", { name: "Registrar ocorrência" })).toHaveFocus();
    expect(lista()).toEqual([duas[1]]);
    expect(screen.queryByText("Cancelado")).toBeNull();
    fireEvent.click(botao("Desfazer"));
    await screen.findByText("A ocorrência voltou.");
    expect(lista()).toEqual(duas);
    expect(screen.getByText("Cancelado")).toBeInTheDocument();
    fireEvent.click(botao(/Apagar.*Cancela/));
    await waitFor(() => expect(lista()).toEqual([duas[1]]));
    fireEvent.click(botao(/Apagar.*Acrescenta/));
    await waitFor(() => expect(screen.queryByText("Ocorrências registradas")).toBeNull());
  });
  test("o último dia acompanha o primeiro", async () => {
    abrir("/ocorrencia");
    await screen.findByLabelText("Do dia");
    mudar("Do dia", "2026-12-28");
    expect(screen.getByLabelText("Até o dia")).toHaveValue("2026-12-28");
    mudar("Até o dia", "2026-12-30"); mudar("Do dia", "2026-12-29");
    expect(screen.getByLabelText("Até o dia")).toHaveValue("2026-12-30");
  });
});

describe("ocorrências na API", () => {
  const CANCELA = { id: "a", type: "REMOVE", startDate: "2026-12-22", endDate: "2026-12-22", startTime: "11:00", endTime: "12:30", destination: null, numberOfTrips: null, reason: "Greve", createdAt: "2026-12-20T10:00:00.5Z" };
  const EXTRA = { ...CANCELA, id: "b", type: "ADD", startTime: "22:10", endTime: "22:20", destination: "METRO", numberOfTrips: 1, reason: "Prova", createdAt: "2026-12-20T10:00:00.75Z" };
  const AVISO = "Não foi possível conferir se há viagens canceladas ou extras.";
  const feitos = (metodo) => pedidos.filter((p) => p.url.startsWith("/special-occurrence") && p.method === metodo);
  const preencher = () => { mudar("Das", "11:00"); mudar("Às", "12:30"); mudar("Motivo", "Greve"); };
  // API de mentira que pode falhar: `quebrada` diz os métodos que falham.
  const comLista = (inicial) => {
    const api = { lista: inicial, quebrada: [] };
    servidor({ "/special-occurrence": ({ method, data, url }) => {
      if (api.quebrada.includes(method)) return falha(500)();
      if (method === "get") return api.lista;
      if (method === "delete") { api.lista = api.lista.filter((o) => !url.endsWith(o.id)); return ""; }
      const nova = { createdAt: "2026-12-22T13:30:00Z", ...JSON.parse(data), id: `n${pedidos.length}` };
      api.lista = [...api.lista, nova];
      return nova;
    } });
    return api;
  };

  test("quem só consulta vê o que a administração registrou", async () => {
    servidor({ "/home/auth": () => PASSAGEIRO, "/special-occurrence": () => [CANCELA, EXTRA] });
    const um = abrir("/viagens");
    expect(await screen.findByText("Cancelado")).toBeInTheDocument();
    expect(screen.getByText(/1 viagem, extra/).closest("li")).toHaveTextContent("22:10");
    um.unmount();
    abrir("/home");
    await waitFor(() => expect(viagemPara("Para o metrô")).toHaveTextContent("15:30"));
  });
  test("a página sem login não pede as ocorrências", async () => {
    abrir("/demonstracao");
    await screen.findByText("Sem viagem agora");
    expect(feitos("get")).toHaveLength(0);
  });
  test.each(["/viagens", "/home"])("%s avisa quando não consegue conferir, e tenta de novo", async (caminho) => {
    const api = comLista([CANCELA]);
    api.quebrada = ["get"];
    abrir(caminho);
    expect(await screen.findByText(AVISO)).toHaveAttribute("role", "alert");
    api.quebrada = [];
    fireEvent.click(botao("Tentar de novo"));
    await waitFor(() => expect(screen.queryByRole("alert")).toBeNull());
    expect((await screen.findAllByText("Cancelado")).length).toBeGreaterThan(0);
  });
  test("ao voltar para a aba, busca de novo", async () => {
    const api = comLista([]);
    abrir("/viagens");
    await waitFor(() => expect(feitos("get")).toHaveLength(1));
    expect(screen.queryByText("Cancelado")).toBeNull();
    api.lista = [CANCELA];
    fireEvent(document, new Event("visibilitychange"));
    expect(await screen.findByText("Cancelado")).toBeInTheDocument();
  });
  test("envia os dados que a API espera", async () => {
    comLista([]);
    abrir("/ocorrencia");
    await screen.findByLabelText("Do dia");
    preencher();
    fireEvent.click(botao("Registrar ocorrência"));
    fireEvent.click(botao("Registrar ocorrência"));
    expect(screen.getByText("Enviando…")).toHaveAttribute("role", "status");
    await screen.findByText(/Ocorrência registrada\./);
    expect(feitos("post")).toHaveLength(1);
    expect(JSON.parse(feitos("post")[0].data)).toEqual({ type: "REMOVE", startDate: "2026-12-22", endDate: "2026-12-22", startTime: "11:00", endTime: "12:30", reason: "Greve" });
    fireEvent.click(screen.getByLabelText("Acrescentar viagens"));
    preencher(); mudar("Número de viagens", "3");
    fireEvent.click(botao("Registrar ocorrência"));
    await waitFor(() => expect(feitos("post")).toHaveLength(2));
    expect(JSON.parse(feitos("post")[1].data)).toMatchObject({ type: "ADD", destination: "METRO", numberOfTrips: 3 });
    expect(screen.getByLabelText("Motivo")).toHaveAttribute("maxlength", "255");
  });
  test("se não grava, os dados ficam, e a nova tentativa envia o que está na tela", async () => {
    const api = comLista([]);
    api.quebrada = ["post"];
    abrir("/ocorrencia");
    await screen.findByLabelText("Do dia");
    preencher();
    fireEvent.click(botao("Registrar ocorrência"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível registrar a ocorrência. Os dados continuam aqui.");
    expect(screen.queryByText("Ocorrências registradas")).toBeNull();
    expect(screen.getByLabelText("Motivo")).toHaveValue("Greve");
    mudar("Motivo", "Feriado");
    api.quebrada = [];
    fireEvent.click(botao("Tentar de novo"));
    expect(await screen.findByText("Motivo: Feriado")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("heading", { name: "Registrar ocorrência" })).toHaveFocus();
  });
  test("se não apaga ou não desfaz, avisa, e a lista continua certa", async () => {
    const api = comLista([CANCELA, EXTRA]);
    api.quebrada = ["delete", "post"];
    abrir("/ocorrencia");
    fireEvent.click(await screen.findByRole("button", { name: /Apagar.*Cancela/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível apagar a ocorrência.");
    expect(screen.getByText("Motivo: Greve")).toBeInTheDocument();
    api.quebrada = ["post"];
    fireEvent.click(botao("Tentar de novo"));
    await screen.findByText("Ocorrência apagada.");
    expect(screen.queryByText("Motivo: Greve")).toBeNull();
    botao("Desfazer").focus();
    fireEvent.click(botao("Desfazer"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível desfazer.");
    expect(screen.getByRole("heading", { name: "Registrar ocorrência" })).toHaveFocus();
    api.quebrada = [];
    fireEvent.click(botao("Tentar de novo"));
    await screen.findByText("A ocorrência voltou.");
    expect(screen.getAllByText(/^Motivo: /).map((p) => p.textContent)).toEqual(["Motivo: Greve", "Motivo: Prova"]);
    expect(JSON.parse(feitos("post").pop().data).createdAt).toBe(CANCELA.createdAt);
  });
  test("uma lista pedida antes de gravar não apaga o que foi gravado", async () => {
    let responder;
    servidor({ "/special-occurrence": ({ method, data }) => (method === "get" ? new Promise((pronto) => { responder = pronto; }) : { createdAt: "2026-12-22T13:30:00Z", ...JSON.parse(data), id: "n" }) });
    abrir("/ocorrencia");
    await screen.findByLabelText("Do dia");
    preencher();
    fireEvent.click(botao("Registrar ocorrência"));
    await screen.findByText("Motivo: Greve");
    await act(async () => { responder([]); });
    expect(screen.getByText("Motivo: Greve")).toBeInTheDocument();
  });
  test("se a lista não carrega, a tela de ocorrências avisa", async () => {
    comLista([]).quebrada = ["get"];
    abrir("/ocorrencia");
    expect(await screen.findByText("Não foi possível carregar as ocorrências já registradas.")).toHaveAttribute("role", "alert");
  });
  test("a demonstração diz que não guarda", async () => {
    abrir("/ocorrencia", { demonstracao: true });
    expect(await screen.findByText("Na demonstração, vale só até recarregar a página.")).toBeInTheDocument();
  });
});
