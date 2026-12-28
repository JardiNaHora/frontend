import React from "react";
import { dataCurta } from "../services/datas";
import { agoraNoCampus } from "../services/horarios";

const quando = (em) => {
  const { dia, hora } = agoraNoCampus(new Date(em));
  return dia === agoraNoCampus(new Date()).dia ? `às ${hora}` : `em ${dataCurta(dia)}, às ${hora}`;
};

// Diz onde está o que a pessoa digitou. Só a volta do rascunho é anunciada: o resto muda a cada letra.
// Na correção de um registro, quem desfaz é o "Cancelar correção".
export const Rascunho = ({ situacao, corrigindo }) => {
  const { em, recuperado, falhou, descartado, descartar, voltar } = situacao;
  if (descartado) return <p className="rascunho" role="status">Rascunho descartado. <button type="button" onClick={voltar}>Trazer de volta</button></p>;
  if (falhou) return <p className="rascunho">Este navegador não guarda rascunhos. Envie antes de sair da tela.</p>;
  if (!em) return null;
  return (
    <p className="rascunho" role={recuperado ? "status" : undefined}>
      {recuperado ? `Você tinha um rascunho, guardado ${quando(em)}.` : `Rascunho guardado neste aparelho ${quando(em)}.`}{" "}
      {!corrigindo && <button type="button" onClick={descartar}>Descartar</button>}
    </p>
  );
};
