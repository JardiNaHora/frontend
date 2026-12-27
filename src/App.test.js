import "@testing-library/jest-dom";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import App from "./App";
import api from "./services/api";
import { respostasFicticias } from "./services/ficticio";
import { agoraNoCampus, diasUteis } from "./services/horarios";
import { criarStore } from "./store";

const abrir = (caminho) =>
  render(
    <Provider store={criarStore()}>
      <MemoryRouter initialEntries={[caminho]}><App /></MemoryRouter>
    </Provider>
  );
const comSessao = (sessao) => {
  const ficticias = respostasFicticias();
  api.defaults.adapter = async (config) =>
    config.url === "/home/auth" ? { data: sessao, status: 200, headers: {}, config } : ficticias(config);
};

beforeEach(() => {
  window.scrollTo = () => {};
  api.defaults.adapter = respostasFicticias();
});

test("sem sessão, vai para a entrada", async () => {
  comSessao({ isAuthenticated: false });
  abrir("/viagens");
  expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
  expect(screen.getByLabelText("Senha")).toHaveAttribute("type", "password");
});

test("senha recusada é explicada na entrada", async () => {
  abrir("/login?error");
  expect(await screen.findByRole("alert")).toHaveTextContent("não conferem");
});

test("passageiro não vê nem abre as telas da administração", async () => {
  comSessao({ isAuthenticated: true, username: "leo@exemplo.test", roles: [{ authority: "USER" }] });
  abrir("/registrar-veiculo");
  expect(await screen.findByRole("alert")).toHaveTextContent("Só a administração");
  expect(screen.queryByRole("link", { name: "Cadastros" })).toBeNull();
});

test("servidor fora do ar mostra o que fazer", async () => {
  api.defaults.adapter = async () => { throw new Error("rede"); };
  abrir("/viagens");
  expect(await screen.findByRole("alert")).toHaveTextContent("O servidor não respondeu");
});

test.each(["pagina", "401"])("sessão encerrada (%s) não vira sucesso falso", async (tipo) => {
  const ficticias = respostasFicticias();
  api.defaults.adapter = async (config) => {
    if (config.url !== "/vehicle") return ficticias(config);
    if (tipo === "401") throw Object.assign(new Error(), { response: { status: 401 }, config });
    return { data: "<!doctype html><html></html>", status: 200, headers: {}, config };
  };
  abrir("/registrar-veiculo");
  fireEvent.submit((await screen.findByRole("button", { name: "Registrar veículo" })).closest("form"));
  expect(await screen.findByRole("heading", { name: "Entrar" })).toBeInTheDocument();
});

test("ocorrência registrada aparece nos horários", async () => {
  abrir("/ocorrencia");
  const dia = diasUteis(agoraNoCampus().dia)[0];
  const preencher = (nome, value) => fireEvent.change(screen.getByLabelText(nome), { target: { value } });
  await screen.findByLabelText("Do dia");
  preencher("Do dia", dia);
  preencher("Das", "10:00");
  preencher("Às", "09:00");
  preencher("Motivo", "Manutenção");
  const registrar = screen.getByRole("button", { name: "Registrar ocorrência" });
  fireEvent.click(registrar);
  expect(screen.getByRole("alert")).toHaveTextContent("depois do início");
  preencher("Das", "07:00");
  preencher("Às", "10:00");
  fireEvent.click(registrar);
  fireEvent.click(await screen.findByRole("link", { name: "Ver os horários" }));
  fireEvent.click(screen.getAllByRole("radio")[0]);
  expect(screen.getAllByText("Cancelado")).toHaveLength(2);
});

test("marcar um aviso como lido atualiza o menu", async () => {
  abrir("/notificacoes");
  const menu = await screen.findByRole("navigation");
  await waitFor(() => expect(within(menu).getByText("2")).toBeInTheDocument());
  await screen.findAllByRole("button", { name: /Marcar como lido/ });
  // Espera a tela terminar de se preparar. Um clique no mesmo instante em que o botão aparece perde o foco.
  await new Promise((pronto) => setTimeout(pronto, 30));
  fireEvent.click(screen.getAllByRole("button", { name: /Marcar como lido/ })[0]);
  await waitFor(() => expect(within(menu).getByText("1")).toBeInTheDocument());
  await waitFor(() => expect(screen.getByRole("button", { name: /Desfazer.*A Jardineira está chegando/ })).toHaveFocus());
});
