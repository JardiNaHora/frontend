import React from "react";
import { Link, useLocation } from "react-router";
import { Linha } from "../components/Linha";
import { endereco } from "../components/telas";

// O envio é um formulário comum: a API cria a sessão e devolve a pessoa ao painel.
export const Entrar = () => {
  const erro = new URLSearchParams(useLocation().search).get("error");
  return (
  <main className="entrada">
    <div className="letreiro"><p className="marca">JardiNaHora</p><p>Veja onde está a Jardineira entre o IFCE Maracanaú e o metrô.</p><Linha posicao={{ lat: -3.869545, lng: -38.61568 }} /></div>
    <div className="acesso">
      <h1>Entrar</h1>
      {erro !== null && (
        <p role="alert" className="erro">
          {erro === "limite" ? "Muitas tentativas. Espere 15 minutos para tentar com senha, ou entre com o Google." : "E-mail ou senha não conferem. Tente de novo."}
        </p>
      )}
      <form method="post" action={endereco("/sign-in")}>
        <div className="campo"><label htmlFor="username">E-mail</label><input id="username" name="username" type="email" autoComplete="username" required /></div>
        <div className="campo"><label htmlFor="password">Senha</label><input id="password" name="password" type="password" autoComplete="current-password" required /></div>
        <button className="principal">Entrar</button>
      </form>
      <a className="botao" href={endereco("/oauth2/authorization/google")}>Entrar com o Google</a>
      <p>Primeira vez? Entre com o Google para criar a conta.</p>
      <Link to="/demonstracao">Ver o mapa sem entrar</Link>
    </div>
  </main>
);
};
