import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { expect, test as base } from "@playwright/test";

export { expect };
export const DEMO = "http://localhost:4173/frontend/#";
export const PAINEL = "http://localhost:4174";

const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const PEDACO = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==", "base64");

// Toda página abre em uma terça-feira, às 10:30, sem internet de verdade. `page.aoMapa` guarda os pedidos ao OpenStreetMap.
export const test = base.extend({
  page: async ({ page }, usar) => {
    await page.clock.install({ time: new Date("2026-12-22T10:30:00-03:00") });
    page.aoMapa = [];
    await page.route("https://tile.openstreetmap.org/**", (rota) => { page.aoMapa.push(rota.request().url()); return rota.fulfill({ contentType: "image/png", body: PEDACO }); });
    const bloqueios = [];
    page.on("console", (aviso) => /Content Security Policy/.test(aviso.text()) && bloqueios.push(aviso.text()));
    page.on("pageerror", (falha) => bloqueios.push(falha.message));
    await usar(page);
    expect(bloqueios, "erros da página ou bloqueios dos cabeçalhos").toEqual([]);
  },
});

// A API simulada do painel. Cada resposta é um corpo ou um número de status.
export const api = async (page, respostas) => {
  const pedidos = [];
  await page.route((url) => url.origin === PAINEL && /^\/(home\/auth|position|vehicle|travel|user|special-occurrence|api)(\/|$)/.test(url.pathname), (rota) => {
    const pedido = rota.request();
    const { pathname } = new URL(pedido.url());
    pedidos.push(`${pedido.method()} ${pathname}`);
    const resposta = respostas[pathname] ?? 404;
    return typeof resposta === "number" ? rota.fulfill({ status: resposta }) : rota.fulfill({ json: resposta });
  });
  return pedidos;
};

export const acessivel = async (page, onde) => {
  await page.evaluate(AXE);
  const achados = await page.evaluate(() => window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] })
    .then(({ violations }) => violations.map(({ id, nodes }) => `${id}: ${nodes.map((no) => no.target.join()).join(" ")}`)));
  expect(achados, onde).toEqual([]);
};
// Nada para os lados, letra de pelo menos 12 px e alvos de pelo menos 24 px.
export const cabe = async (page, onde) => {
  const medidas = await page.evaluate(() => {
    const visivel = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(e).visibility !== "hidden" && !e.closest("[inert]"); };
    const textos = [...document.querySelectorAll("body *")].filter((e) => visivel(e) && [...e.childNodes].some((no) => no.nodeType === 3 && no.data.trim()));
    const alvos = [...document.querySelectorAll("a, button, input, select, textarea")].filter((e) => visivel(e) && getComputedStyle(e).display !== "inline");
    return {
      sobra: document.documentElement.scrollWidth - window.innerWidth,
      letra: Math.min(...textos.map((e) => parseFloat(getComputedStyle(e).fontSize))),
      pequenos: alvos.filter((e) => { const r = e.getBoundingClientRect(); return r.width < 24 || r.height < 24; }).map((e) => e.outerHTML.slice(0, 80)),
    };
  });
  expect(medidas.sobra, `${onde}: rolagem lateral`).toBeLessThanOrEqual(0);
  expect(medidas.letra, `${onde}: letra`).toBeGreaterThanOrEqual(12);
  expect(medidas.pequenos, `${onde}: alvos`).toEqual([]);
};
