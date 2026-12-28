import React from "react";
import { useSelector } from "react-redux";
import { Link } from "react-router";
import { esquecerRascunhos } from "../services/local";
import { ADMINISTRACAO, endereco, OUTRAS } from "../components/telas";

const Lista = ({ telas }) => (
  <ul className="lista">
    {telas.map(({ para, nome, Icone }) => (
      <li key={para}><Link to={para}><Icone aria-hidden="true" /><span>{nome}</span></Link></li>
    ))}
  </ul>
);

export const Mais = ({ demonstracao }) => {
  const { admin, nome } = useSelector((state) => state.sessao);
  return (
    <>
      <h1>Mais</h1>
      <Lista telas={OUTRAS} />
      {admin && <><h2>Administração</h2><Lista telas={ADMINISTRACAO} /></>}
      {!demonstracao && <p>Você entrou como {nome}. <a href={endereco("/logout")} onClick={esquecerRascunhos}>Sair</a></p>}
    </>
  );
};
