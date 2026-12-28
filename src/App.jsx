import React from "react";
import { Navigate, Route, Routes } from "react-router";
import { Moldura } from "./components/Moldura";
import { Avisos } from "./pages/Avisos";
import { Cadastros } from "./pages/Cadastros";
import { Entrar } from "./pages/Entrar";
import { Historico } from "./pages/Historico";
import { Horarios } from "./pages/Horarios";
import { Mais } from "./pages/Mais";
import { Ocorrencia } from "./pages/Ocorrencia";
import { Rastreio } from "./pages/Rastreio";
import { RegistrarViagem } from "./pages/RegistrarViagem";
import { Relatorio } from "./pages/Relatorio";
import { Veiculo } from "./pages/Veiculo";

export default function App({ demonstracao }) {
  return (
    <Routes>
      {!demonstracao && <Route path="/login" element={<Entrar />} />}
      {!demonstracao && <Route path="/demonstracao" element={<Moldura publica><Rastreio /></Moldura>} />}
      <Route element={<Moldura demonstracao={demonstracao} />}>
        <Route path="/home" element={<Rastreio demonstracao={demonstracao} />} />
        <Route path="/viagens" element={<Horarios />} />
        <Route path="/notificacoes" element={<Avisos />} />
        <Route path="/historico-viagens" element={<Historico />} />
        <Route path="/mais" element={<Mais demonstracao={demonstracao} />} />
        <Route path="/relatorio-criar" element={<Relatorio />} />
        <Route path="/registrar-viagem" element={<RegistrarViagem />} />
        <Route path="/ocorrencia" element={<Ocorrencia demonstracao={demonstracao} />} />
        <Route path="/registrar-veiculo" element={<Veiculo />} />
        <Route path="/gerenciar-cadastro" element={<Cadastros />} />
      </Route>
      <Route path="*" element={<Navigate to="/home" replace />} />
    </Routes>
  );
}
