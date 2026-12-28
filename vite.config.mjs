import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // A demonstração fica em /frontend; o painel, na raiz.
  base: `${process.env.PUBLIC_URL || ""}/`,
  envPrefix: "REACT_APP_",
  plugins: [react()],
  server: { port: 3000 },
  build: {
    outDir: "build",
    // Os navegadores mais antigos que entendem o estilo.css.
    target: ["chrome105", "firefox121", "safari15.4"],
    // A política da demonstração não aceita letras embutidas no CSS.
    assetsInlineLimit: 0,
  },
  test: { environment: "jsdom", globals: true, setupFiles: "./src/setupTests.js" },
});
