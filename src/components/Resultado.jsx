import React from "react";
import { Erro } from "./Erro";

// O que aconteceu com a última gravação, sempre no mesmo lugar: enviando, pronto (com "Desfazer") ou falha.
export const Resultado = ({ gravacao, desfazer, repetir, formulario, children }) => {
  const { feito, falha, enviando } = gravacao;
  return (
    <>
      <p role="status" className={feito || enviando ? "certo" : "oculto"}>
        {enviando ? "Enviando…" : feito?.texto}
        {feito && children}
        {feito?.desfazer && <> <button type="button" onClick={desfazer}>Desfazer</button></>}
      </p>
      {falha && <Erro texto={falha.texto} repetir={falha.fim ? undefined : falha.repetir || repetir} formulario={falha.repetir ? undefined : formulario} />}
    </>
  );
};
