import react from "@vitejs/plugin-react";
import { readFileSync } from "node:fs";
import { defineConfig } from "vitest/config";

// Os testes no navegador usam os mesmos cabeçalhos do ar.
const cabecalhos = JSON.parse(readFileSync(new URL("./vercel.json", import.meta.url))).headers[0].headers;

export default defineConfig({
  // A demonstração fica em /frontend; o painel, na raiz.
  base: `${process.env.PUBLIC_URL || ""}/`,
  envPrefix: "REACT_APP_",
  plugins: [react()],
  server: { port: 3000 },
  preview: { headers: Object.fromEntries(cabecalhos.map(({ key, value }) => [key, value])) },
  build: {
    outDir: "build",
    // Os navegadores mais antigos que entendem o estilo.css.
    target: ["chrome105", "firefox121", "safari15.4"],
    // A política da demonstração não aceita letras embutidas no CSS.
    assetsInlineLimit: 0,
  },
  test: { include: ["src/**/*.test.{js,jsx}"], environment: "jsdom", globals: true, setupFiles: "./src/setupTests.js" },
});
