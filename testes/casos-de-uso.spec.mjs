import { api, DEMO, expect, PAINEL, test } from "./apoio.mjs";

const PASSAGEIRO = { isAuthenticated: true, username: "rita@exemplo.test", roles: [{ authority: "USER" }] };
const botao = (page, nome) => page.getByRole("button", { name: nome });
const titulo = (page, nome) => expect(page.locator("h1")).toHaveText(nome);

test("UC01 Entrar com e-mail ou Google, senha recusada e limite de tentativas", async ({ page }) => {
  await api(page, { "/home/auth": 401 });
  await page.goto(`${PAINEL}/login?error`);
  await expect(page.getByRole("alert")).toHaveText("E-mail ou senha não conferem. Tente de novo.");
  await expect(page.getByRole("link", { name: "Entrar com o Google" })).toHaveAttribute("href", "/oauth2/authorization/google");
  // O envio sai mesmo com os cabeçalhos ligados.
  const envio = page.waitForRequest((pedido) => pedido.method() === "POST" && new URL(pedido.url()).pathname === "/sign-in");
  await page.route(`${PAINEL}/sign-in`, (rota) => rota.fulfill({ status: 302, headers: { location: "/login?error=limite" } }));
  await page.getByLabel("E-mail").fill("rita@exemplo.test");
  await page.getByLabel("Senha").fill("errada");
  await botao(page, "Entrar").click();
  expect((await envio).postData()).toContain("username=rita%40exemplo.test");
});
test("UC02 Ver o rastreio sem entrar, sem pedir nada que exija login", async ({ page }) => {
  const pedidos = await api(page, { "/home/auth": 401, "/position": { lat: -3.87, lng: -38.615, simulated: false },
    "/special-occurrence/public": [{ type: "REMOVE", startDate: "2026-12-22", endDate: "2026-12-22", startTime: "11:00", endTime: "12:30", destination: null, numberOfTrips: null }] });
  await page.goto(`${PAINEL}/demonstracao`);
  await expect(page.locator(".onibus")).toBeVisible();
  await expect(page.locator("#saidas")).toContainText("11:40 cancelada");
  expect([...new Set(pedidos)].filter((pedido) => !["GET /position", "GET /home/auth", "GET /special-occurrence/public"].includes(pedido))).toEqual([]);
});
test("UC03 Ver onde está o ônibus e quando ele está sem sinal", async ({ page }) => {
  await api(page, { "/home/auth": 401, "/position": 204 });
  await page.clock.setSystemTime(new Date("2026-12-22T11:50:00-03:00"));
  await page.goto(`${PAINEL}/demonstracao`);
  await titulo(page, "Sem sinal do ônibus");
  await expect(page.locator(".onibus")).toHaveCount(0);
});
test("UC04 Próxima viagem em cada sentido", async ({ page }) => {
  await page.goto(`${DEMO}/home`);
  await expect(page.locator("#saidas")).toContainText("11:40");
  await expect(page.locator("#saidas")).toContainText("13:00");
});
test("UC05 Mover o mapa: zoom, setas e trajeto inteiro", async ({ page }) => {
  await page.goto(`${DEMO}/home`);
  const parada = page.locator(".leaflet-tooltip", { hasText: "IFCE Maracanaú" });
  // O mapa anima: mede depois que ele para.
  const lugar = async () => {
    let antes, agora;
    do {
      antes = agora;
      await page.waitForTimeout(300);
      agora = await parada.evaluate((e) => { const r = e.getBoundingClientRect(), m = e.closest(".mapa").getBoundingClientRect(); return [r.x - m.x, r.y - m.y].map(Math.round).join(); });
    } while (antes !== agora);
    return agora;
  };
  await expect(parada).toBeVisible();
  const inicio = await lugar();
  await botao(page, "Aproximar").click();
  const perto = await lugar();
  expect(perto).not.toBe(inicio);
  await botao(page, "Setas para mover o mapa").click();
  await page.locator(".setas button").first().click();
  expect(await lugar()).not.toBe(perto);
  await botao(page, "Mostrar o trajeto inteiro").click();
  expect(await lugar()).toBe(inicio);
});
test("UC06 Abrir e fechar as viagens de hoje", async ({ page }) => {
  await page.goto(`${DEMO}/home`);
  const painel = botao(page, /Viagens de hoje/);
  await painel.click();
  await expect(painel).toHaveAttribute("aria-expanded", "true");
  await expect(page.locator(".folha").getByText("21:45 às 22:00")).toBeInViewport();
  await painel.click();
  await expect(painel).toHaveAttribute("aria-expanded", "false");
});
test("UC07 Consultar os horários de outro dia", async ({ page }) => {
  await page.goto(`${DEMO}/viagens`);
  await titulo(page, "Horários");
  await page.locator(".dias label").nth(4).click();
  await expect(page.locator(".dias input").nth(4)).toBeChecked();
});
test("UC08 Marcar um aviso como lido e desfazer", async ({ page }) => {
  await page.goto(`${DEMO}/notificacoes`);
  const marcar = botao(page, /Marcar como lido/);
  await expect(marcar.first()).toBeVisible();
  const antes = await marcar.count();
  await marcar.first().click();
  await expect(marcar).toHaveCount(antes - 1);
  await botao(page, /^Desfazer/).click();
  await expect(marcar).toHaveCount(antes);
});
test("UC09 Ver o histórico de um mês, com totais", async ({ page }) => {
  await page.goto(`${DEMO}/historico-viagens`);
  await page.locator("#mes").fill("2026-11");
  await expect(page.locator("table tbody tr").first()).toBeVisible();
});
test("UC10 Gerar o relatório em PDF", async ({ page }) => {
  await page.goto(`${DEMO}/relatorio-criar`);
  await botao(page, "Buscar viagens").click();
  const arquivo = page.waitForEvent("download");
  await botao(page, /PDF/).click();
  expect((await arquivo).suggestedFilename()).toMatch(/\.pdf$/);
});
test("UC11 Cancelar viagens por uma ocorrência e desfazer", async ({ page }) => {
  await page.goto(`${DEMO}/ocorrencia`);
  await page.locator("#inicio").fill("11:00");
  await page.locator("#fim").fill("12:00");
  await page.locator("#motivo").fill("Exemplo");
  await botao(page, "Registrar ocorrência").click();
  await expect(page.getByRole("status")).toContainText("Ocorrência registrada.");
  await botao(page, "Desfazer").click();
  await expect(page.getByRole("status")).toContainText("Ocorrência desfeita.");
});
test("UC12 Registrar, corrigir e apagar um veículo", async ({ page }) => {
  await page.goto(`${DEMO}/registrar-veiculo`);
  for (const [campo, valor] of Object.entries({ name: "Jardineira 3", type: "Ônibus", plate: "CCC0C00", passengers: "35" })) await page.locator(`#${campo}`).fill(valor);
  await botao(page, "Registrar veículo").click();
  await expect(page.getByText("Jardineira 3 foi registrado.")).toBeVisible();
  await botao(page, /^Corrigir.*Jardineira 3/).click();
  await page.locator("#plate").fill("DDD0D00");
  await botao(page, "Salvar correção").click();
  await expect(page.getByText(/placa DDD0D00/)).toBeVisible();
  await botao(page, /^Apagar.*Jardineira 3/).click();
  await expect(page.getByText("Jardineira 3 foi apagado.")).toBeVisible();
  await botao(page, "Desfazer").click();
  await expect(page.getByText("Jardineira 3 voltou.")).toBeVisible();
});
test("UC13 Dar e retirar um acesso", async ({ page }) => {
  await page.goto(`${DEMO}/gerenciar-cadastro`);
  await page.locator("#email").fill("rita@exemplo.test");
  await botao(page, "Buscar cadastro").click();
  await page.locator("#papel").selectOption("DRIVER");
  await botao(page, "Dar acesso").click();
  await botao(page, /^Retirar/).click();
  await expect(page.getByText(/não tem mais acesso de Motorista/)).toBeVisible();
});
test("UC14 Passageiro não vê a administração, e a sessão encerrada volta para a entrada", async ({ page }) => {
  const pedidos = await api(page, { "/home/auth": PASSAGEIRO, "/position": 204, "/api/notifications/unread-count": 0, "/special-occurrence": [], "/vehicle/all/current-locations": [], "/travel/byDateRange": 401 });
  await page.goto(`${PAINEL}/registrar-viagem`);
  await expect(page.getByText(/administração/i).first()).toBeVisible();
  await expect(page.locator("#motorista")).toHaveCount(0);
  expect(pedidos.filter((pedido) => /travel|POST/.test(pedido))).toEqual([]);
  await page.goto(`${PAINEL}/historico-viagens`);
  await expect(page.getByLabel("Senha")).toBeVisible();
});
test("UC15 Se o servidor não responde, dá para tentar de novo", async ({ page }) => {
  const respostas = { "/home/auth": 500, "/position": 204, "/api/notifications/unread-count": 0, "/special-occurrence": [], "/vehicle/all/current-locations": [] };
  await api(page, respostas);
  await page.goto(`${PAINEL}/viagens`);
  await expect(page.getByRole("alert")).toContainText("O servidor não respondeu.");
  respostas["/home/auth"] = PASSAGEIRO;
  await botao(page, "Tentar de novo").click();
  await titulo(page, "Horários");
});
test("UC15 Com o servidor fora, o rastreio mostra os horários previstos", async ({ page }) => {
  await api(page, { "/home/auth": 500, "/position": 500 });
  await page.goto(`${PAINEL}/home`);
  await titulo(page, "O servidor não respondeu. Tentando de novo");
  await expect(page.getByRole("alert")).toContainText("Horários previstos.");
  await expect(page.locator("#saidas")).toContainText("11:40");
});
// Celular simulado: só nele o navegador aumenta a letra como o Android faz.
for (const largura of [320, 360, 390]) {
  test(`UC16 Com a letra em 130% e 160%, nada sai do cartão nem do menu, em ${largura} px`, async ({ browser }) => {
    const contexto = await browser.newContext({ viewport: { width: largura, height: 780 }, isMobile: true, hasTouch: true, locale: "pt-BR", timezoneId: "America/Fortaleza" });
    const page = await contexto.newPage();
    await page.goto(`${DEMO}/home`);
    await botao(page, /Viagens de/).waitFor();
    for (const letra of [130, 160]) {
      await page.evaluate((valor) => { document.documentElement.style.webkitTextSizeAdjust = `${valor}%`; }, letra);
      await expect.poll(() => page.evaluate(() => {
        const texto = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
        const sai = (e, caixa) => { const t = texto(e), c = caixa.getBoundingClientRect(); return t.width > 0 && (t.left < c.left - 1 || t.right > c.right + 1 || t.bottom > c.bottom + 1); };
        return [
          ...[...document.querySelectorAll("#saidas .hora")].filter((e) => sai(e, e.closest("div"))),
          ...[...document.querySelectorAll("nav a > span")].filter((e) => sai(e, e.closest("nav a"))),
          ...[...document.querySelectorAll("nav a, nav a > .contador")].filter((e) => { const r = e.getBoundingClientRect(), n = e.closest("nav").getBoundingClientRect(); return r.width > 0 && (r.right > n.right + 1 || r.bottom > n.bottom + 1); }),
        ].map((e) => e.textContent);
      }), `letra em ${letra}%`).toEqual([]);
    }
    // Sem entrar, não há menu: a altura da barra de cima é medida do mesmo jeito.
    await api(page, { "/position": 204, "/special-occurrence/public": [] });
    await page.goto(`${PAINEL}/demonstracao`);
    await botao(page, /Viagens de/).waitFor();
    await page.evaluate(() => { document.documentElement.style.webkitTextSizeAdjust = "160%"; });
    await expect.poll(() => page.evaluate(() => Math.abs(parseFloat(getComputedStyle(document.querySelector(".moldura")).getPropertyValue("--topo")) - document.querySelector("header").offsetHeight))).toBeLessThanOrEqual(1);
    await contexto.close();
  });
}
test("UC16 Usar só com o teclado: pular para o conteúdo e foco no conteúdo ao trocar de tela", async ({ page }) => {
  await page.goto(`${DEMO}/home`);
  await titulo(page, "Sem viagem agora");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Pular para o conteúdo" })).toBeFocused();
  await page.getByRole("link", { name: "Horários" }).first().press("Enter");
  await titulo(page, "Horários");
  await expect(page.locator("#conteudo")).toBeFocused();
});
test("UC17 Ver a demonstração em funcionamento", async ({ page }) => {
  await page.goto(`${DEMO}/home`);
  await botao(page, "Ver em funcionamento").click();
  await expect(page.getByText(/Horário simulado/)).toBeVisible();
  await expect(page.locator(".onibus")).toBeVisible();
});
test("UC17 A faixa da demonstração não cobre nem empurra a tela", async ({ page }) => {
  const caixa = (seletor) => page.locator(seletor).first().boundingBox();
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto(`${DEMO}/home`);
  await botao(page, "Ver em funcionamento").click();
  await expect.poll(async () => { const [painel, menu] = [await caixa(".puxador"), await caixa("nav")]; return Math.round(painel.y + painel.height - menu.y); }).toBe(0);
  await page.setViewportSize({ width: 1366, height: 650 });
  await page.goto("about:blank");
  await page.goto(`${DEMO}/home`);
  await expect.poll(async () => { const aviso = await caixa("div.recado"); return aviso.y + aviso.height; }).toBeLessThanOrEqual(650);
  await page.goto(`${DEMO}/relatorio-criar`);
  await botao(page, "Buscar viagens").click();
  await expect(page.locator("table")).toBeVisible();
  expect((await caixa("h1")).y).toBeLessThan((await caixa("table")).y);
});
test("UC18 Anotar as viagens feitas", async ({ page }) => {
  await page.goto(`${DEMO}/registrar-viagem`);
  for (const [campo, valor] of Object.entries({ dia: "2026-12-21", inicio: "21:45", fim: "22:00", motorista: "Rita Exemplo", veiculo: "Jardineira 1", viagens: "1", km: "2" })) await page.locator(`#${campo}`).fill(valor);
  await botao(page, "Registrar viagens").click();
  await expect(page.getByRole("heading", { name: "21:45 às 22:00" })).toBeVisible();
});
test("UC19 Ver onde eu estou no mapa", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: -3.8691, longitude: -38.6123 });
  await page.goto(`${DEMO}/home`);
  await botao(page, "Mostrar onde eu estou").click();
  await expect(page.locator(".leaflet-tooltip", { hasText: "Você" })).toBeVisible();
  // O lugar da pessoa não fica embaixo dos botões.
  const eu = await page.locator(".leaflet-tooltip", { hasText: "Você" }).boundingBox();
  const controles = await page.locator(".controles").boundingBox();
  expect(eu.x + eu.width <= controles.x || eu.y >= controles.y + controles.height).toBe(true);
});
test("UC20 Ver as ruas só depois do aviso, e poder voltar atrás", async ({ page }) => {
  await page.goto(`${DEMO}/home`);
  await titulo(page, "Sem viagem agora");
  await expect(page.locator(".desenho-avenida").first()).toBeVisible();
  await botao(page, "Ruas").click();
  await expect(page.getByText(/OpenStreetMap, que recebe o seu IP\./)).toBeVisible();
  expect(page.aoMapa).toEqual([]);
  await botao(page, "Mostrar o mapa completo").click();
  await expect.poll(() => page.aoMapa.length).toBeGreaterThan(0);
  await page.reload();
  await expect(page.locator(".leaflet-tile").first()).toBeAttached();
  await botao(page, "Ruas").click();
  await expect(page.locator(".leaflet-tile")).toHaveCount(0);
});
test("UC21 Ver a situação de cada ônibus", async ({ page }) => {
  await page.goto(`${DEMO}/home`);
  await expect(page.getByRole("region", { name: "Ônibus" }).getByRole("listitem")).toHaveCount(2);
});
test("UC22 Recuperar o que foi digitado depois de fechar a página", async ({ page }) => {
  await page.goto(`${DEMO}/ocorrencia`);
  await page.locator("#motivo").fill("Exemplo");
  await page.reload();
  await expect(page.locator("#motivo")).toHaveValue("Exemplo");
  await botao(page, "Descartar").click();
  await expect(page.locator("#motivo")).toHaveValue("");
});
