// Comportamento de cada função do painel, tela por tela.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router";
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
    ["OUTRO", EM_VIAGEM, "No meio do caminho"],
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
    expect(container.querySelector(".leaflet-tile")).toBeNull();
    fireEvent.click(botao("Mostrar o mapa completo"));
    expect(container.querySelector(".leaflet-tile")).not.toBeNull();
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
    ["2026-12-22T22:30:00-03:00", /07:00/, /09:45/, /amanhã/, /amanhã/],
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
    expect(screen.getByText("Hoje, 10:27")).toBeInTheDocument();
    expect(screen.getByText("Hoje, 10:21")).toBeInTheDocument();
    expect(screen.getByText("Ontem, 10:30")).toBeInTheDocument();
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
    expect(screen.getByText("Todos veem a mudança nos horários, mesmo sem entrar. O motivo só aparece para quem entrou.")).toBeInTheDocument();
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
    expect(JSON.parse(pedidos.find((p) => p.method === "post").data)).toEqual({ name: "Jardineira 2", type: "Ônibus", plate: "ABC1D23", passengers: 35 });
    expect(screen.getByLabelText("Nome")).toHaveValue("");
  });
  test("se falha, os dados continuam", async () => {
    servidor({ "/vehicle": ({ method }) => (method === "post" ? falha(500)() : { content: [] }) });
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
  const TELAS = [["Rastreio", null], ["Horários", "Horários"], [/^Avisos/, "Avisos"], ["Histórico de viagens", "Histórico de viagens"], ["Relatório", "Relatório de viagens"], ["Viagens feitas", "Registrar viagens"], ["Ocorrência", "Registrar ocorrência"], ["Veículo", "Registrar veículo"], ["Cadastros", "Cadastros"], ["Mais", "Mais"]];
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
  test.each(["/relatorio-criar", "/registrar-viagem", "/ocorrencia", "/registrar-veiculo", "/gerenciar-cadastro"])("passageiro não abre %s", async (caminho) => {
    servidor({ "/home/auth": () => PASSAGEIRO });
    abrir(caminho);
    expect(await screen.findByRole("alert")).toHaveTextContent("Só a administração abre esta tela.");
    expect(within(screen.getByRole("main")).queryByRole("heading", { level: 1 })).toBeNull();
    for (const nome of ["Relatório", "Viagens feitas", "Ocorrência", "Veículo", "Cadastros"]) expect(screen.queryByRole("link", { name: nome })).toBeNull();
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
    servidor({ "/home/auth": falha(500) });
    abrir("/viagens");
    expect(await screen.findByRole("alert")).toHaveTextContent("O servidor não respondeu.");
  });
  test("sessão encerrada ao abrir o painel leva à entrada, sem culpar o servidor", async () => {
    servidor({ "/home/auth": falha(401) });
    abrir("/viagens");
    expect(await screen.findByLabelText("Senha")).toBeInTheDocument();
    expect(screen.queryByText("O servidor não respondeu.")).toBeNull();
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
  const instavel = (caminho, resposta, metodo) => {
    const estado = { ligado: false, pedidos: 0 };
    const ficticias = respostasFicticias();
    servidor({ [caminho]: async (config) => { if (metodo && config.method !== metodo) return (await ficticias(config)).data; estado.pedidos += 1; return estado.ligado ? resposta : falha(500)(); } });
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
    const estado = instavel("/vehicle", {}, "post");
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
    expect(JSON.parse(pedidos.filter((p) => p.method === "post").pop().data).plate).toBe("XYZ9Z99");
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
  test.each(["/historico-viagens", "/relatorio-criar", "/registrar-viagem", "/ocorrencia", "/registrar-veiculo", "/gerenciar-cadastro"])("%s destaca Mais", async (caminho) => {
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
    fireEvent.click(botao("Mostrar o mapa completo"));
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
  test("a página sem login só pede a leitura pública, e mostra a viagem cancelada", async () => {
    const { id, reason, createdAt, ...publica } = CANCELA;
    servidor({ "/special-occurrence/public": () => [publica] });
    abrir("/demonstracao");
    await waitFor(() => expect(viagemPara("Para o metrô")).toHaveTextContent(/15:30.*11:40 cancelada/));
    expect(feitos("get").map((p) => p.url)).toEqual(["/special-occurrence/public"]);
  });
  test("sem login, com uma API que ainda não tem a leitura pública, avisa", async () => {
    servidor({ "/special-occurrence/public": () => "<!DOCTYPE html><title>Entrar</title>" });
    abrir("/demonstracao");
    expect(await screen.findByText(AVISO)).toHaveAttribute("role", "alert");
    expect(viagemPara("Para o metrô")).toHaveTextContent("11:40");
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

describe("no celular", () => {
  test("o aviso das ruas não cobre o mapa: só abre com o toque", async () => {
    vi.stubGlobal("matchMedia", (query) => ({ matches: !/min-width/.test(query), addEventListener() {}, removeEventListener() {} }));
    const { container } = abrir("/home");
    await screen.findByText("Sem viagem agora");
    expect(screen.queryByText(/recebe o seu IP/)).toBeNull();
    fireEvent.click(botao("Ruas"));
    expect(screen.getByText(/recebe o seu IP/)).toBeInTheDocument();
    expect(container.querySelector(".leaflet-tile")).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe("sem sinal, ruas e onde eu estou", () => {
  const EM_VIAGEM = "2026-12-22T11:50:00-03:00";
  test("sem sinal durante a viagem: diz isso, mostra os horários e não inventa posição", async () => {
    irPara(EM_VIAGEM);
    servidor({ "/position": () => "" });
    const { container } = abrir("/home");
    expect(await screen.findByText("Sem sinal do ônibus")).toBeInTheDocument();
    expect(screen.getByText(/a posição não está chegando\. Siga os horários\./)).toBeInTheDocument();
    expect(viagemPara("Para o metrô")).toHaveTextContent(/Agora/);
    expect(container.querySelector(".onibus")).toBeNull();
  });
  test("sem sinal fora do horário é só falta de viagem", async () => {
    servidor({ "/position": () => "" });
    abrir("/home");
    expect(await screen.findByText("Sem viagem agora")).toBeInTheDocument();
    expect(screen.queryByText(/não está chegando/)).toBeNull();
  });
  test("o sinal que se perde tira o ônibus do mapa, e volta com ele", async () => {
    irPara(EM_VIAGEM);
    let resposta = { lat: -3.87, lng: -38.615, destination: null, simulated: false };
    servidor({ "/position": () => resposta });
    const { container } = abrir("/home");
    await waitFor(() => expect(container.querySelectorAll(".onibus")).toHaveLength(1));
    resposta = "";
    expect(await screen.findByText("Sem sinal do ônibus", {}, { timeout: 3500 })).toBeInTheDocument();
    await waitFor(() => expect(container.querySelector(".onibus")).toBeNull());
  });
  test("as ruas só vêm depois do aviso, e a escolha fica guardada até a pessoa mudar", async () => {
    const um = abrir("/home");
    await screen.findByText("Sem viagem agora");
    // Tela larga: o aviso já está aberto. O botão fecha e abre.
    expect(botao("Ruas")).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(botao("Ruas"));
    expect(screen.queryByRole("button", { name: "Mostrar o mapa completo" })).toBeNull();
    fireEvent.click(botao("Ruas"));
    expect(screen.getByText("O mapa completo vem do OpenStreetMap, que recebe o seu IP.")).toBeInTheDocument();
    expect(um.container.querySelector(".leaflet-tile")).toBeNull();
    fireEvent.click(botao("Mostrar o mapa completo"));
    expect(screen.queryByRole("button", { name: "Mostrar o mapa completo" })).toBeNull();
    expect(botao("Ruas")).toHaveFocus();
    expect(botao("Ruas")).toHaveAttribute("aria-pressed", "true");
    um.unmount();
    const dois = abrir("/home");
    await screen.findByText("Sem viagem agora");
    expect(dois.container.querySelector(".leaflet-tile")).not.toBeNull();
    fireEvent.click(botao("Ruas"));
    expect(dois.container.querySelector(".leaflet-tile")).toBeNull();
    expect(localStorage).toHaveLength(0);
  });

  const lugar = (responder) => {
    const pedir = vi.fn(responder);
    Object.defineProperty(navigator, "geolocation", { value: { getCurrentPosition: pedir }, configurable: true });
    return pedir;
  };
  afterEach(() => { delete navigator.geolocation; });
  const EU = "Mostrar onde eu estou";
  test("onde eu estou: só depois do toque, aparece, some e não vai para o servidor", async () => {
    const pedir = lugar((certo) => certo({ coords: { latitude: -3.8691, longitude: -38.6123 } }));
    abrir("/home");
    await screen.findByText("Sem viagem agora");
    expect(pedir).not.toHaveBeenCalled();
    fireEvent.click(botao(EU));
    expect(screen.getByText("Você está no mapa. Sua posição fica só neste aparelho.")).toHaveAttribute("role", "status");
    expect(screen.getByText("Você")).toBeInTheDocument();
    expect(botao(EU)).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(botao(EU));
    await waitFor(() => expect(screen.queryByText("Você")).toBeNull());
    expect(botao(EU)).toHaveAttribute("aria-pressed", "false");
    expect(JSON.stringify(pedidos.map((p) => [p.url, p.params, p.data]))).not.toMatch(/8691|6123/);
  });
  test("onde eu estou: longe, sem permissão e sem resposta", async () => {
    lugar((certo) => certo({ coords: { latitude: -3.7315, longitude: -38.5267 } }));
    abrir("/home");
    await screen.findByText("Sem viagem agora");
    fireEvent.click(botao(EU));
    expect(screen.getByText(/^Você está a 1\d km do trajeto, fora deste mapa\.$/)).toBeInTheDocument();
    fireEvent.click(botao(EU));
    lugar((_, errado) => errado({ code: 1 }));
    fireEvent.click(botao(EU));
    expect(screen.getByText(/O navegador não deixou ver onde você está/)).toBeInTheDocument();
    lugar((_, errado) => errado({ code: 3 }));
    fireEvent.click(botao(EU));
    expect(screen.getByText("Não foi possível achar onde você está. Tente de novo.")).toBeInTheDocument();
  });

  const FROTA = [
    { vehicleId: "a", vehicleName: "Jardineira 1", vehiclePlate: "AAA0A00", latitude: -3.87, longitude: -38.615, status: "online", secondsSinceLastUpdate: 3 },
    { vehicleId: "b", vehicleName: "Jardineira 2", vehiclePlate: "BBB0B00", latitude: -3.868, longitude: -38.618, status: "online", secondsSinceLastUpdate: 5 },
    { vehicleId: "c", vehicleName: "Jardineira 3", vehiclePlate: null, latitude: -3.868, longitude: -38.618, status: "offline", secondsSinceLastUpdate: 7200 },
  ];
  test("vários veículos: cada um no mapa uma vez, com placa e situação", async () => {
    servidor({ "/position": () => ({ lat: -3.87, lng: -38.615, simulated: false, vehicleId: "a" }), "/vehicle/all/current-locations": () => FROTA });
    const { container } = abrir("/home");
    const lista = await screen.findByRole("region", { name: "Ônibus" });
    expect(within(lista).getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      "Jardineira 1, placa AAA0A00: enviando a posição", "Jardineira 2, placa BBB0B00: enviando a posição", "Jardineira 3: sem sinal há 2 h",
    ]);
    await waitFor(() => expect(container.querySelectorAll(".onibus")).toHaveLength(2));
  });
  test("a página sem login não pede a lista de veículos", async () => {
    abrir("/demonstracao");
    await screen.findByText("Sem viagem agora");
    expect(pedidos.some((p) => p.url.startsWith("/vehicle"))).toBe(false);
  });
});

describe("rascunhos", () => {
  const abrirOcorrencia = async () => { const tela = abrir("/ocorrencia"); await screen.findByLabelText("Do dia"); return tela; };
  test("o que foi digitado volta depois de sair da tela, e dá para descartar e voltar atrás", async () => {
    const um = await abrirOcorrencia();
    expect(localStorage).toHaveLength(0);
    mudar("Das", "11:00"); mudar("Motivo", "Greve");
    expect(screen.getByText(/Rascunho guardado neste aparelho às 10:3\d\./)).toBeInTheDocument();
    um.unmount();
    await abrirOcorrencia();
    expect(screen.getByLabelText("Motivo")).toHaveValue("Greve");
    expect(screen.getByLabelText("Das")).toHaveValue("11:00");
    expect(screen.getByText(/Você tinha um rascunho/)).toHaveAttribute("role", "status");
    fireEvent.click(botao("Descartar"));
    expect(screen.getByLabelText("Motivo")).toHaveValue("");
    expect(localStorage).toHaveLength(0);
    fireEvent.click(botao("Trazer de volta"));
    expect(screen.getByLabelText("Motivo")).toHaveValue("Greve");
  });
  test("enviado, o rascunho some; com falha, fica", async () => {
    servidor({ "/special-occurrence": ({ method }) => (method === "post" ? falha(500)() : []) });
    const um = await abrirOcorrencia();
    mudar("Das", "11:00"); mudar("Às", "12:00"); mudar("Motivo", "Greve");
    fireEvent.click(botao("Registrar ocorrência"));
    await screen.findByRole("alert");
    expect(localStorage).toHaveLength(1);
    um.unmount();
    servidor();
    await abrirOcorrencia();
    fireEvent.click(botao("Registrar ocorrência"));
    await screen.findByText(/Ocorrência registrada\./);
    expect(localStorage).toHaveLength(0);
  });
  test.each([
    ["/ocorrencia", "/special-occurrence", "Registrar ocorrência", () => { mudar("Das", "11:00"); mudar("Às", "12:00"); mudar("Motivo", "Greve"); }],
    ["/registrar-veiculo", "/vehicle", "Registrar veículo", () => { mudar("Nome", "J3"); mudar(/Tipo/, "Ônibus"); mudar("Placa", "CCC0C00"); mudar(/Lugares/, "35"); }],
  ])("%s: quem sai da tela durante o envio não encontra o rascunho já enviado", async (tela, caminho, nome, preencher) => {
    let responder;
    servidor({ [caminho]: ({ method }) => (method === "post" ? new Promise((pronto) => { responder = pronto; }) : { content: [] }) });
    const um = abrir(tela);
    await screen.findByRole("button", { name: nome });
    preencher();
    fireEvent.click(botao(nome));
    await waitFor(() => expect(responder).toBeDefined());
    um.unmount();
    expect(localStorage).toHaveLength(1);
    responder({ id: "novo" });
    await waitFor(() => expect(localStorage).toHaveLength(0));
  });
  test("outra pessoa no mesmo aparelho não vê o rascunho, e sair apaga", async () => {
    const um = await abrirOcorrencia();
    mudar("Motivo", "Greve");
    um.unmount();
    servidor({ "/home/auth": () => ({ ...ADMIN, username: "bia@exemplo.test" }) });
    const dois = await abrirOcorrencia();
    expect(screen.getByLabelText("Motivo")).toHaveValue("");
    expect(localStorage).toHaveLength(0);
    mudar("Motivo", "Outro");
    expect(localStorage).toHaveLength(1);
    const sair = screen.getByRole("link", { name: "Sair" });
    sair.addEventListener("click", (e) => e.preventDefault());
    fireEvent.click(sair);
    expect(localStorage).toHaveLength(0);
    dois.unmount();
  });
  test("sem armazenamento, a tela funciona e avisa", async () => {
    const cheio = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new Error("cheio"); });
    await abrirOcorrencia();
    mudar("Motivo", "Greve");
    expect(screen.getByText("Este navegador não guarda rascunhos. Envie antes de sair da tela.")).toBeInTheDocument();
    expect(screen.getByLabelText("Motivo")).toHaveValue("Greve");
    cheio.mockRestore();
  });
  test("sem internet, a falha diz isso", async () => {
    const rede = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    servidor({ "/special-occurrence": ({ method }) => (method === "post" ? falha()() : []) });
    await abrirOcorrencia();
    mudar("Das", "11:00"); mudar("Às", "12:00"); mudar("Motivo", "Greve");
    fireEvent.click(botao("Registrar ocorrência"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Sem internet. Não foi possível registrar a ocorrência.");
    rede.mockRestore();
  });
});

describe("corrigir e apagar veículos", () => {
  const abrirVeiculos = async () => { abrir("/registrar-veiculo"); return screen.findByRole("heading", { name: "Jardineira 1" }); };
  const nomes = () => within(screen.getByRole("region", { name: "Veículos registrados" })).queryAllByRole("heading", { level: 3 }).map((h) => h.textContent);
  test("registra, desfaz, apaga e desfaz", async () => {
    await abrirVeiculos();
    mudar("Nome", "Jardineira 3"); mudar(/Tipo/, "Ônibus"); mudar("Placa", "CCC0C00"); mudar(/Lugares/, "35");
    fireEvent.click(botao("Registrar veículo"));
    await screen.findByText("Jardineira 3 foi registrado.");
    expect(nomes()).toEqual(["Jardineira 1", "Jardineira 2", "Jardineira 3"]);
    fireEvent.click(botao("Desfazer"));
    await screen.findByText("Jardineira 3 não está mais na lista.");
    expect(nomes()).toEqual(["Jardineira 1", "Jardineira 2"]);
    fireEvent.click(botao("Apagar: Jardineira 1"));
    await screen.findByText("Jardineira 1 foi apagado.");
    expect(nomes()).toEqual(["Jardineira 2"]);
    fireEvent.click(botao("Desfazer"));
    await screen.findByText("Jardineira 1 voltou.");
    expect(nomes()).toEqual(["Jardineira 1", "Jardineira 2"]);
    expect(pedidos.some((p) => p.url === "/vehicle/v1/restore")).toBe(true);
  });
  test("corrige com a versão aberta, desfaz, e o que estava digitado volta", async () => {
    await abrirVeiculos();
    mudar("Nome", "Pela metade");
    fireEvent.click(botao("Corrigir: Jardineira 1"));
    expect(screen.getByRole("heading", { level: 1, name: "Corrigir veículo" })).toHaveFocus();
    expect(screen.getByLabelText("Placa")).toHaveValue("AAA0A00");
    mudar("Placa", "ZZZ9Z99");
    fireEvent.click(botao("Salvar correção"));
    await screen.findByText("Jardineira 1 foi corrigido.");
    expect(JSON.parse(pedidos.find((p) => p.method === "put").data)).toEqual({ name: "Jardineira 1", type: "Ônibus", plate: "ZZZ9Z99", passengers: 40, version: 0 });
    expect(screen.getByText(/placa ZZZ9Z99/)).toBeInTheDocument();
    expect(screen.getByLabelText("Nome")).toHaveValue("Pela metade");
    fireEvent.click(botao("Desfazer"));
    await screen.findByText("Jardineira 1 voltou a ser como era.");
    expect(screen.getByText(/placa AAA0A00/)).toBeInTheDocument();
  });
  test("cancelar a correção não grava nada", async () => {
    await abrirVeiculos();
    fireEvent.click(botao("Corrigir: Jardineira 1"));
    mudar("Placa", "ZZZ9Z99");
    fireEvent.click(botao("Cancelar correção"));
    expect(screen.getByRole("heading", { level: 1, name: "Registrar veículo" })).toBeInTheDocument();
    expect(screen.getByLabelText("Placa")).toHaveValue("");
    expect(pedidos.some((p) => p.method === "put")).toBe(false);
  });
  test("se outra pessoa mudou antes, avisa, não grava por cima e guarda o que foi digitado", async () => {
    await abrirVeiculos();
    fireEvent.click(botao("Corrigir: Jardineira 1"));
    await api.put("/vehicle/v1", { name: "Jardineira 1", type: "Ônibus", plate: "MUD0U00", passengers: 40 });
    mudar("Placa", "ZZZ9Z99");
    fireEvent.click(botao("Salvar correção"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Outra pessoa mudou o veículo antes de você. Veja na lista como está agora. Se salvar de novo, vale o que está no formulário.");
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
    expect(await screen.findByText(/placa MUD0U00/)).toBeInTheDocument();
    expect(screen.getByLabelText("Placa")).toHaveValue("ZZZ9Z99");
    // Avisada, a pessoa pode insistir, e "Desfazer" devolve o que a outra gravou.
    fireEvent.click(botao("Salvar correção"));
    await screen.findByText("Jardineira 1 foi corrigido.");
    fireEvent.click(botao("Desfazer"));
    expect(await screen.findByText(/placa MUD0U00/)).toBeInTheDocument();
  });
  test("se outra pessoa apagou antes, o que foi digitado vira um registro novo", async () => {
    await abrirVeiculos();
    fireEvent.click(botao("Corrigir: Jardineira 1"));
    await api.delete("/vehicle/v1");
    mudar("Placa", "ZZZ9Z99");
    fireEvent.click(botao("Salvar correção"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Outra pessoa apagou o veículo antes de você.");
    expect(screen.getByLabelText("Placa")).toHaveValue("ZZZ9Z99");
    fireEvent.click(botao("Registrar veículo"));
    expect(await screen.findByText("Jardineira 1 foi registrado.")).toBeInTheDocument();
  });
  test("uma correção aberta não se perde ao tocar em outra", async () => {
    await abrirVeiculos();
    fireEvent.click(botao("Corrigir: Jardineira 1"));
    fireEvent.click(botao("Corrigir: Jardineira 2")); // nada mudou: troca
    expect(screen.getByLabelText("Placa")).toHaveValue("BBB0B00");
    mudar("Placa", "ZZZ9Z99");
    fireEvent.click(botao("Corrigir: Jardineira 1"));
    expect(screen.getByRole("alert")).toHaveTextContent("Salve ou cancele a correção aberta antes de começar outra.");
    expect(screen.getByLabelText("Placa")).toHaveValue("ZZZ9Z99");
  });
  test("o que se digita durante o envio da correção pode ser salvo em seguida", async () => {
    await abrirVeiculos();
    fireEvent.click(botao("Corrigir: Jardineira 1"));
    mudar("Placa", "ZZZ9Z99");
    fireEvent.click(botao("Salvar correção"));
    mudar("Placa", "YYY8Y88");
    await screen.findByText("Jardineira 1 foi corrigido.");
    fireEvent.click(botao("Salvar correção"));
    expect(await screen.findByText(/placa YYY8Y88/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });
  test("se os dados antigos não são mais aceitos, desfazer explica e não insiste", async () => {
    await abrirVeiculos();
    fireEvent.click(botao("Corrigir: Jardineira 1"));
    mudar("Placa", "ZZZ9Z99");
    fireEvent.click(botao("Salvar correção"));
    await screen.findByText("Jardineira 1 foi corrigido.");
    servidor({ "/vehicle/v1": falha(400) });
    fireEvent.click(botao("Desfazer"));
    expect(await screen.findByRole("alert")).toHaveTextContent("os dados de antes não seguem as regras de hoje");
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
  });
  test("com a API anterior, sem lixeira, desfazer registra de novo", async () => {
    let lista = [{ id: "x", name: "Antigo", type: "Ônibus", plate: "AAA0A00", passengers: 35 }];
    servidor({ "/vehicle": ({ method, url, data }) => {
      if (url.endsWith("/restore")) return falha(405)();
      if (method === "delete") lista = [];
      if (method === "post") lista = [{ ...JSON.parse(data), id: "y" }];
      return { content: lista };
    } });
    abrir("/registrar-veiculo");
    fireEvent.click(await screen.findByRole("button", { name: "Apagar: Antigo" }));
    await screen.findByText("Nenhum veículo ainda.");
    fireEvent.click(botao("Desfazer"));
    await screen.findByText("Antigo voltou.");
    expect(nomes()).toEqual(["Antigo"]);
  });
  test("se a lista não carrega, avisa, e o formulário continua", async () => {
    servidor({ "/vehicle": falha(500) });
    abrir("/registrar-veiculo");
    expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível carregar os veículos.");
    expect(screen.getByLabelText("Nome")).toBeInTheDocument();
  });
});

describe("viagens feitas", () => {
  const preencher = () => { mudar("Das", "13:00"); mudar("Às", "13:40"); mudar("Motorista", "Rita Exemplo"); mudar("Veículo", "Jardineira 1"); mudar("Número de viagens", "4"); mudar("Quilômetros", "8"); };
  const abrirViagens = async () => { abrir("/registrar-viagem"); await screen.findByText("Nenhuma viagem registrada nesse dia."); };
  const enviar = () => fireEvent.click(botao("Registrar viagens"));
  test("registra no formato da API, aparece na lista e no histórico, e o dia fica", async () => {
    await abrirViagens();
    mudar("Dia", "2026-12-21");
    await screen.findByRole("heading", { name: "Já registradas em 21/12/2026" });
    preencher(); enviar();
    await screen.findByText("A viagem de 21/12/2026, 13:00 às 13:40, foi registrada.");
    expect(JSON.parse(pedidos.find((p) => p.method === "post").data)).toEqual({ driver: "Rita Exemplo", vehicle: "Jardineira 1", date: "21/12/2026 12:00", startTime: "21/12/2026 13:00", endTime: "21/12/2026 13:40", numberOfTrips: 4, distanceTraveled: 8 });
    expect(screen.getByRole("heading", { name: "13:00 às 13:40" })).toBeInTheDocument();
    expect(screen.getByLabelText("Dia")).toHaveValue("2026-12-21");
    expect(screen.getByLabelText("Motorista")).toHaveValue("");
    fireEvent.click(screen.getByRole("link", { name: "Ver o histórico" }));
    expect((await screen.findAllByText("4")).length).toBeGreaterThan(0);
  });
  test("corrige, apaga e desfaz", async () => {
    await abrirViagens();
    preencher(); enviar();
    await screen.findByText(/foi registrada\./);
    fireEvent.click(botao(/^Corrigir/));
    expect(screen.getByLabelText("Quilômetros")).toHaveValue(8);
    mudar("Quilômetros", "10");
    fireEvent.click(botao("Salvar correção"));
    await screen.findByText(/foi corrigida\./);
    expect(screen.getByText("4 viagens, 10 km")).toBeInTheDocument();
    fireEvent.click(botao("Desfazer"));
    await screen.findByText(/voltou a ser como era\./);
    expect(screen.getByText("4 viagens, 8 km")).toBeInTheDocument();
    fireEvent.click(botao(/^Apagar/));
    await screen.findByText("Nenhuma viagem registrada nesse dia.");
    fireEvent.click(botao("Desfazer"));
    await screen.findByText(/, voltou\./);
    expect(pedidos.some((p) => /^\/travel\/.+\/restore$/.test(p.url))).toBe(true);
    expect(screen.getByText("4 viagens, 8 km")).toBeInTheDocument();
  });
  test.each([
    ["Dia", "2026-12-20", "Escolha um dia de segunda a sexta."],
    ["Das", "06:59", "O início fica entre 07:00 e 22:00."],
    ["Às", "13:00", "O fim precisa ser depois do início."],
    ["Às", "22:01", "O fim fica entre 07:00 e 22:00."],
  ])("%s em %s não é enviado", async (campo, valor, texto) => {
    await abrirViagens();
    preencher(); mudar(campo, valor); enviar();
    expect(screen.getByRole("alert")).toHaveTextContent(texto);
    expect(screen.getByLabelText(campo)).toHaveFocus();
    expect(screen.getByLabelText(campo)).toHaveAttribute("aria-invalid", "true");
    expect(pedidos.some((p) => p.method === "post")).toBe(false);
  });
  test("a última viagem do quadro, das 21:45 às 22:00, é aceita", async () => {
    await abrirViagens();
    preencher(); mudar("Das", "21:45"); mudar("Às", "22:00"); enviar();
    expect(await screen.findByText(/21:45 às 22:00, foi registrada\./)).toBeInTheDocument();
  });
});

describe("retirar acessos", () => {
  const buscar = async (email) => { abrir("/gerenciar-cadastro"); await screen.findByLabelText("E-mail"); mudar("E-mail", email); fireEvent.click(botao("Buscar cadastro")); await screen.findByRole("heading", { name: email }); };
  test("mostra o que a pessoa tem, retira e desfaz", async () => {
    await buscar("rita@exemplo.test");
    expect(screen.getByText("Só consulta: não tem outros acessos.")).toBeInTheDocument();
    mudar("Dar acesso de", "DRIVER"); fireEvent.click(botao("Dar acesso"));
    fireEvent.click(await screen.findByRole("button", { name: "Retirar acesso de Motorista" }));
    expect(await screen.findByText("rita@exemplo.test não tem mais acesso de Motorista. Já está valendo.")).toHaveAttribute("role", "status");
    const ultimo = pedidos[pedidos.length - 1];
    expect([ultimo.method, decodeURIComponent(ultimo.url)]).toEqual(["delete", "/user/rita@exemplo.test/DRIVER"]);
    expect(screen.queryByRole("button", { name: "Retirar acesso de Motorista" })).toBeNull();
    fireEvent.click(botao("Desfazer"));
    expect(await screen.findByRole("button", { name: "Retirar acesso de Motorista" })).toBeInTheDocument();
  });
  test("retirar de si mesma o acesso de Motorista também pede confirmação", async () => {
    await buscar("ana@exemplo.test");
    mudar("Dar acesso de", "DRIVER"); fireEvent.click(botao("Dar acesso"));
    fireEvent.click(await screen.findByRole("button", { name: "Retirar acesso de Motorista" }));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Você sai do painel e precisa entrar de novo.");
    expect(pedidos.some((p) => p.method === "delete")).toBe(false);
  });
  test("durante a gravação de uma pessoa, a busca de outra espera", async () => {
    await buscar("rita@exemplo.test");
    let responder;
    servidor({ "/user/": () => new Promise((pronto) => { responder = pronto; }) });
    mudar("Dar acesso de", "ADMIN"); fireEvent.click(botao("Dar acesso"));
    await waitFor(() => expect(responder).toBeDefined());
    mudar("E-mail", "ana@exemplo.test"); fireEvent.click(botao("Buscar cadastro"));
    expect(screen.getByRole("heading", { name: "rita@exemplo.test" })).toBeInTheDocument();
    responder({});
    expect(await screen.findByText("rita@exemplo.test agora também tem acesso de Administração.")).toBeInTheDocument();
  });
  test("retirar o próprio acesso pede confirmação; a última administração fica", async () => {
    await buscar("ana@exemplo.test");
    fireEvent.click(botao("Retirar acesso de Administração"));
    expect(screen.getByRole("alertdialog")).toHaveTextContent("Retirar o seu próprio acesso?");
    expect(botao("Manter o acesso")).toHaveFocus();
    fireEvent.click(botao("Manter o acesso"));
    expect(screen.queryByRole("alertdialog")).toBeNull();
    expect(pedidos.some((p) => p.method === "delete")).toBe(false);
    fireEvent.click(botao("Retirar acesso de Administração"));
    fireEvent.click(botao("Retirar o meu acesso"));
    expect(await screen.findByRole("alert")).toHaveTextContent("Esta é a última pessoa com acesso de Administração. Dê esse acesso a outra pessoa antes.");
    expect(botao("Retirar acesso de Administração")).toBeInTheDocument();
  });
});

test("a entrada explica o limite de tentativas", async () => {
  abrir("/login?error=limite");
  expect(await screen.findByRole("alert")).toHaveTextContent("Muitas tentativas. Espere 15 minutos para tentar com senha, ou entre com o Google.");
});
test("servidor fora: a tela tem título", async () => {
  servidor({ "/home/auth": falha(500) });
  abrir("/notificacoes");
  expect(await screen.findByRole("heading", { level: 1, name: "Esta tela não abriu" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "horários" })).toHaveAttribute("href", "/viagens");
});

describe("crítica do painel", () => {
  const EM_VIAGEM = "2026-12-22T11:50:00-03:00";
  const NO_METRO = { lat: -3.8677, lng: -38.6197, destination: null, simulated: false };
  const cancelamento = (startTime, endTime) => ({ id: startTime, type: "REMOVE", startDate: "2026-12-22", endDate: "2026-12-22", startTime, endTime, reason: "Exemplo", createdAt: "2026-12-22T10:00:00Z" });

  test.each(["/home", "/viagens"])("com o servidor fora, %s abre com os horários e avisa que não conferiu", async (caminho) => {
    servidor({ "/": falha(503) });
    abrir(caminho);
    expect(await screen.findByText(/horários previstos.*não foi possível conferir/i)).toHaveAttribute("role", "alert");
    expect(screen.getAllByText("11:40").length).toBeGreaterThan(0);
    expect(pedidos.some((p) => p.url.startsWith("/special-occurrence"))).toBe(false);
  });
  test("quando o servidor volta, o rastreio entra de novo sozinho", async () => {
    let ligado = false;
    const seLigado = (dados) => () => (ligado ? dados : falha(503)());
    servidor({ "/home/auth": seLigado(PASSAGEIRO), "/position": seLigado(""), "/special-occurrence": seLigado([cancelamento("11:00", "12:30")]) });
    abrir("/home");
    await screen.findByText(/Horários previstos/);
    ligado = true;
    await waitFor(() => expect(viagemPara("Para o metrô")).toHaveTextContent("11:40 cancelada"), { timeout: 4000 });
    expect(screen.queryByText(/Horários previstos/)).toBeNull();
  });
  test("uma página no lugar da posição é servidor fora, e não leva à entrada", async () => {
    servidor({ "/home/auth": falha(503), "/position": () => "<!DOCTYPE html><title>JardiNaHora</title>" });
    abrir("/home");
    expect(await screen.findByText("O servidor não respondeu. Tentando de novo")).toBeInTheDocument();
    expect(screen.queryByLabelText("Senha")).toBeNull();
  });
  test("viagens canceladas aparecem no cartão do sentido delas, até a hora em que acabariam", async () => {
    servidor({ "/special-occurrence": () => [cancelamento("11:00", "12:30"), cancelamento("15:00", "16:00")] });
    const um = abrir("/home");
    await waitFor(() => expect(viagemPara("Para o metrô")).toHaveTextContent(/17:00.*11:40 e 15:30 canceladas/));
    expect(viagemPara("Para o campus")).not.toHaveTextContent("cancelada");
    um.unmount();
    irPara("2026-12-22T12:20:00-03:00");
    abrir("/home");
    await waitFor(() => expect(viagemPara("Para o metrô")).toHaveTextContent("15:30 cancelada"));
    expect(viagemPara("Para o metrô")).not.toHaveTextContent("11:40");
  });
  test("uma viagem extra cancelada na mesma hora de outra não repete a hora", async () => {
    const extra = { ...cancelamento("11:40", "12:00"), id: "extra", type: "ADD", destination: "METRO", numberOfTrips: 1, createdAt: "2026-12-22T09:00:00Z" };
    servidor({ "/special-occurrence": () => [extra, cancelamento("11:00", "12:30")] });
    abrir("/home");
    await waitFor(() => expect(viagemPara("Para o metrô")).toHaveTextContent(/até 16:15\s*em 5 h\s*11:40 cancelada$/));
  });
  test("a posição simulada continua marcada como simulada quando o servidor cai", async () => {
    irPara(EM_VIAGEM);
    let vezes = 0;
    servidor({ "/position": () => ((vezes += 1) === 1 ? { ...NO_METRO, simulated: true, updatedAt: "2026-12-22T14:50:00Z" } : falha(503)()) });
    abrir("/home");
    expect((await screen.findByText(/Última posição às/, {}, { timeout: 3500 })).parentElement).toHaveTextContent(/Não é um veículo real\./);
  });
  test("se a posição volta antes do resto, o painel insiste até entrar", async () => {
    let ligado = false;
    servidor({ "/home/auth": () => (ligado ? PASSAGEIRO : falha(503)()), "/position": () => "" });
    abrir("/home");
    await waitFor(() => expect(pedidos.filter((p) => p.url === "/home/auth").length).toBeGreaterThan(1));
    ligado = true;
    await waitFor(() => expect(screen.queryByText(/Horários previstos/)).toBeNull(), { timeout: 12000 });
  }, 15000);
  test("a posição real diz o lugar e a idade, pela hora do servidor", async () => {
    irPara(EM_VIAGEM);
    servidor();
    const ficticias = api.defaults.adapter;
    // O relógio do aparelho está 10 minutos adiantado em relação ao servidor.
    api.defaults.adapter = async (config) => (config.url !== "/position" ? ficticias(config)
      : { data: { ...NO_METRO, updatedAt: "2026-12-22T14:39:53Z" }, status: 200, headers: { date: "Tue, 22 Dec 2026 14:40:00 GMT" }, config });
    abrir("/home");
    expect(await screen.findByRole("heading", { level: 1, name: "Perto do metrô" })).toBeInTheDocument();
    expect(screen.getByText("Ao vivo").parentElement).toHaveTextContent(/^Ao vivo, há [78] s\.$/);
    expect(screen.getByText("Ao vivo").closest("[role=status]")).toBeNull();
  });
  test.each([["o sinal se perde", () => "", "Sem sinal do ônibus", 0], ["o servidor cai", falha(503), "O servidor não respondeu. Tentando de novo", 1]])(
    "quando %s, fica a hora e o lugar da última posição", async (_, depois, titulo, noMapa) => {
      irPara(EM_VIAGEM);
      let vezes = 0;
      servidor({ "/position": () => ((vezes += 1) === 1 ? { ...NO_METRO, updatedAt: "2026-12-22T14:49:40Z" } : depois()) });
      const { container } = abrir("/home");
      expect(await screen.findByRole("heading", { level: 1, name: titulo }, { timeout: 3500 })).toBeInTheDocument();
      expect(screen.getByText("Última posição às 11:49").parentElement).toHaveTextContent(/há \d+ s: perto do metrô\.$/);
      await waitFor(() => expect(container.querySelectorAll(".onibus")).toHaveLength(noMapa));
    });
  test("durante a viagem, o cartão mostra a seguinte; antes dela, quanto falta", async () => {
    irPara(EM_VIAGEM);
    const um = abrir("/home");
    await screen.findByText("Próximas viagens");
    expect(viagemPara("Para o metrô")).toHaveTextContent(/Agora.*até 12:20.*Depois, 15:30/);
    expect(viagemPara("Para o campus")).toHaveTextContent(/13:00.*hoje, até 13:40.*em 1 h 10 min/);
    um.unmount();
    // A última do dia: a seguinte é de amanhã.
    irPara("2026-12-22T21:50:00-03:00");
    abrir("/home");
    await screen.findByText("Próximas viagens");
    expect(viagemPara("Para o metrô")).toHaveTextContent(/Agora.*Depois, amanhã, 09:45/);
    expect(viagemPara("Para o campus")).not.toHaveTextContent(/ em \d/);
  });
  test("a seguinte pula a viagem cancelada e diz qual foi", async () => {
    irPara(EM_VIAGEM);
    servidor({ "/special-occurrence": () => [cancelamento("15:00", "16:00")] });
    abrir("/home");
    await waitFor(() => expect(viagemPara("Para o metrô")).toHaveTextContent(/Depois, 17:00.*15:30 cancelada/));
  });
  test("quanto falta continua contando sem nenhuma posição", async () => {
    irPara("2026-12-22T12:30:00-03:00");
    servidor({ "/position": () => "" });
    abrir("/home");
    await waitFor(() => expect(viagemPara("Para o campus")).toHaveTextContent("em 30 min"));
    irPara("2026-12-22T12:35:00-03:00");
    await waitFor(() => expect(viagemPara("Para o campus")).toHaveTextContent("em 25 min"), { timeout: 12000 });
  }, 15000);
  test("Dia inteiro preenche as horas, e outro toque devolve as de antes", async () => {
    abrir("/ocorrencia");
    await screen.findByLabelText("Das");
    mudar("Das", "10:00");
    const dia = () => botao("Dia inteiro, das 07:00 às 22:00");
    fireEvent.click(dia());
    expect([screen.getByLabelText("Das").value, screen.getByLabelText("Às").value]).toEqual(["07:00", "22:00"]);
    expect(dia()).toHaveAttribute("aria-pressed", "true");
    const previa = screen.getByRole("region", { name: "Como o dia vai ficar" });
    expect(within(previa).getAllByText("Cancelado")).toHaveLength(10);
    fireEvent.click(dia());
    expect([screen.getByLabelText("Das").value, screen.getByLabelText("Às").value]).toEqual(["10:00", ""]);
    expect(dia()).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(screen.getByLabelText("Acrescentar viagens"));
    expect(screen.queryByRole("button", { name: /Dia inteiro/ })).toBeNull();
  });
  test("Dia inteiro acompanha o período e guarda as horas digitadas no rascunho", async () => {
    servidor({ "/special-occurrence": () => [{ ...cancelamento("22:10", "22:40"), type: "ADD", startDate: "2026-12-23", endDate: "2026-12-23", destination: "CAMPUS", numberOfTrips: 1 }] });
    const um = abrir("/ocorrencia");
    await screen.findByText(/^Acrescenta 1 viagem/);
    mudar("Das", "10:00"); mudar("Às", "12:00");
    fireEvent.click(botao("Dia inteiro, das 07:00 às 22:00"));
    mudar("Até o dia", "2026-12-23");
    expect(screen.getByLabelText("Às")).toHaveValue("22:40");
    um.unmount();
    abrir("/ocorrencia");
    fireEvent.click(await screen.findByRole("button", { name: "Dia inteiro, das 07:00 às 22:40", pressed: true }));
    expect([screen.getByLabelText("Das").value, screen.getByLabelText("Às").value]).toEqual(["10:00", "12:00"]);
    // Quem digita as mesmas horas não as perde no primeiro toque.
    mudar("Das", "07:00"); mudar("Às", "22:40");
    fireEvent.click(await screen.findByRole("button", { name: "Dia inteiro, das 07:00 às 22:40", pressed: false }));
    expect(screen.getByLabelText("Das")).toHaveValue("07:00");
  });
  test("na demonstração, a hora dos avisos acompanha o horário simulado", async () => {
    irPara("2026-12-22T19:30:00-03:00");
    const ficticias = respostasFicticias();
    const primeira = async () => (await ficticias({ method: "get", url: "/api/notifications" })).data.content[0].sendDate;
    expect(await primeira()).toBe("2026-12-22T22:27:00.000Z");
    irPara("2026-12-22T11:50:00-03:00");
    expect(await primeira()).toBe("2026-12-22T14:47:00.000Z");
  });
  test("o mapa abre com o desenho das ruas e o crédito, sem pedir imagens", async () => {
    const { container } = abrir("/home");
    await screen.findByText("Próximas viagens");
    for (const parte of ["rio", "rua", "avenida", "trilho"]) expect(container.querySelector(`.desenho-${parte}`)).not.toBeNull();
    expect(container.querySelector(".leaflet-tile")).toBeNull();
    expect(screen.getByRole("link", { name: "OpenStreetMap" })).toBeInTheDocument();
  });
});
