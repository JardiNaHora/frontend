// A demonstração sai em um pacote próprio: sem login, sem painel e sem endereço de API.
if (import.meta.env.REACT_APP_DEMO === "true") {
  import("./demonstracao");
} else {
  import("./painel");
}
