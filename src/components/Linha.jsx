import React from "react";
import { CAMPUS, METRO } from "../services/mapa";

// Onde a posição cai na linha entre o campus (0) e o metrô (1). Só repete o mapa: não calcula chegada.
export const parteDoCaminho = ({ lat, lng }) => {
  const [dy, dx] = [METRO[0] - CAMPUS[0], METRO[1] - CAMPUS[1]];
  const parte = ((lat - CAMPUS[0]) * dy + (lng - CAMPUS[1]) * dx) / (dx * dx + dy * dy);
  return Math.min(1, Math.max(0, parte));
};

export const Linha = ({ posicao }) => (
  <div className="linha" aria-hidden="true">
    <span>Campus</span>
    <div>{posicao && <i style={{ left: `${parteDoCaminho(posicao) * 100}%` }} />}</div>
    <span>Metrô</span>
  </div>
);
