import React, { useEffect, useRef, useState } from "react";

// Aviso de falha. Com `repetir`, ganha o botão. `formulario` é o id do formulário que precisa estar preenchido antes.
export const Erro = ({ texto, repetir, formulario }) => {
  const [tentando, setTentando] = useState(false);
  const usou = useRef(false);

  // Quando dá certo, o aviso some com o botão: o foco vai para o conteúdo.
  useEffect(() => () => {
    if (usou.current && document.activeElement === document.body) document.getElementById("conteudo")?.focus();
  }, []);

  const tentar = async () => {
    if (tentando || (formulario && !document.getElementById(formulario).reportValidity())) return;
    usou.current = true;
    setTentando(true);
    await repetir();
    setTentando(false);
  };

  return (
    <div className="falha">
      <p role="alert" className="erro">{tentando ? "Tentando de novo…" : navigator.onLine === false && repetir ? `Sem internet. ${texto}` : texto}</p>
      {repetir && <button type="button" aria-disabled={tentando} onClick={tentar}>Tentar de novo</button>}
    </div>
  );
};
