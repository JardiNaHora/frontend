import React from "react";
import { createRoot } from "react-dom/client";
import { Demo } from "./pages/Demo";
import { simulate } from "./services/simulacao";
import "./demonstracao.css";

createRoot(document.getElementById("root")).render(
  <Demo getPosition={async () => simulate(Date.now())} serverless />
);
