import React from "react";
import { createRoot } from "react-dom/client";
import { Provider } from "react-redux";
import "@fontsource/barlow/latin-400.css";
import "@fontsource/barlow/latin-600.css";
import "@fontsource/barlow-semi-condensed/latin-700.css";
import "leaflet/dist/leaflet.css";
import "./estilo.css";
import App from "./App";
import { criarStore } from "./store";

export const iniciar = (Router, demonstracao = false) =>
  createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <Provider store={criarStore()}>
        <Router>
          <App demonstracao={demonstracao} />
        </Router>
      </Provider>
    </React.StrictMode>
  );
