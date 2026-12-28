import { acessivel, cabe, DEMO, expect, PAINEL, test } from "./apoio.mjs";

const botao = (nome) => (page) => page.getByRole("button", { name: nome }).first().click();
// Cada tela e cada estado que muda a disposição.
const ESTADOS = {
  "Rastreio": ["/home"],
  "Rastreio em viagem": ["/home", botao("Ver em funcionamento")],
  "Rastreio com setas": ["/home", botao("Setas para mover o mapa")],
  "Rastreio com o aviso das ruas": ["/home", async (page) => { if (!(await page.getByText(/recebe o seu IP\./).isVisible())) await botao("Ruas")(page); }],
  "Rastreio com viagens abertas": ["/home", async (page) => { if (await page.locator(".puxador").isVisible()) await page.locator(".puxador").click(); }],
  "Horários": ["/viagens"],
  "Avisos": ["/notificacoes"],
  "Histórico": ["/historico-viagens", (page) => page.locator("#mes").fill("2026-11")],
  "Mais": ["/mais"],
  "Relatório pronto": ["/relatorio-criar", botao("Buscar viagens")],
  "Viagens feitas, em correção": ["/registrar-viagem", async (page) => { await page.locator("#dia").fill("2026-12-21"); await botao(/^Corrigir/)(page); }],
  "Ocorrência": ["/ocorrencia"],
  "Ocorrência no dia inteiro": ["/ocorrencia", botao(/^Dia inteiro/)],
  "Veículo apagado": ["/registrar-veiculo", botao(/^Apagar/)],
  "Cadastros, retirar o próprio acesso": ["/gerenciar-cadastro", async (page) => { await page.locator("#email").fill("ana@exemplo.test"); await botao("Buscar cadastro")(page); await botao(/^Retirar/)(page); }],
  "Entrar": [`${PAINEL}/login?error=limite`],
  "Servidor fora": [`${PAINEL}/home`],
  "Servidor fora, nos horários": [`${PAINEL}/viagens`],
  "Servidor fora, nas outras telas": [`${PAINEL}/notificacoes`],
};
const TAMANHOS = [[320, 640], [360, 740], [390, 844], [412, 915], [768, 1024], [1280, 800], [1920, 1080], [1366, 650], [844, 390]];

for (const [nome, [caminho, preparar]] of Object.entries(ESTADOS)) {
  const abrir = async (page) => {
    await page.route(`${PAINEL}/home/auth`, (rota) => rota.fulfill({ status: 500 }));
    await page.goto(caminho.startsWith("http") ? caminho : DEMO + caminho);
    await expect(page.locator("h1").first()).toBeVisible();
    await preparar?.(page);
  };
  test(`${nome}: cabe nos nove tamanhos`, async ({ page }) => {
    for (const [width, height] of TAMANHOS) {
      await page.setViewportSize({ width, height });
      await page.goto("about:blank");
      await abrir(page);
      await cabe(page, `${width}×${height}`);
    }
  });
  for (const colorScheme of ["light", "dark"]) {
    test(`${nome}: acessível no tema ${colorScheme === "light" ? "claro" : "escuro"}`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      for (const [width, height] of [[390, 844], [1280, 800]]) {
        await page.setViewportSize({ width, height });
        await page.goto("about:blank");
        await abrir(page);
        await acessivel(page, `${width}×${height}`);
      }
    });
  }
}
