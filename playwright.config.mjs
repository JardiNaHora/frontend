import { defineConfig } from "@playwright/test";

// Dois servidores locais: a demonstração, com dados fictícios, e o painel de verdade, com a API simulada em cada teste.
export default defineConfig({
  testDir: "testes",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: "line",
  timeout: 20000,
  use: { locale: "pt-BR", timezoneId: "America/Fortaleza", reducedMotion: "reduce", viewport: { width: 390, height: 844 } },
  webServer: [
    { command: "sh scripts/demonstracao.sh && PUBLIC_URL=/frontend npx vite preview --port 4173 --strictPort --bypass-lock", url: "http://localhost:4173/frontend/", timeout: 60000 },
    { command: "npx vite build --outDir build-painel && npx vite preview --outDir build-painel --port 4174 --strictPort --bypass-lock", url: "http://localhost:4174/", timeout: 60000 },
  ],
});
