import React from "react";
import { DESTINOS } from "../services/horarios";

// Uma linha por horário do dia, nos dois sentidos.
export const ListaDoDia = ({ horarios, situacao }) => (
  <ol className="lista-dia">
    {horarios.map((h) => {
      const [classe, texto] = situacao(h);
      return (
        <li key={h.inicio + h.fim + h.destino} className={classe}>
          <span className="hora">{h.inicio} às {h.fim}</span>
          <span>{DESTINOS[h.destino]}{texto && <>, <b>{texto}</b></>}</span>
          {h.viagens && <span>{h.viagens} {h.viagens === 1 ? "viagem" : "viagens"}</span>}
        </li>
      );
    })}
  </ol>
);
