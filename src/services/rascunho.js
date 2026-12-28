import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { esquecer, guardar, ler } from "./local";

// "manter" lista os campos que, sozinhos, não valem um rascunho.
export const nadaDigitado = (dados, vazio, manter = []) =>
  !dados.id && Object.keys(vazio).every((nome) => manter.includes(nome) || dados[nome] === vazio[nome]);

// Como useState, mas o que a pessoa digita fica guardado neste aparelho até ela enviar, descartar ou sair.
// O rascunho é de quem digitou: outra pessoa que entre no mesmo aparelho não o vê.
export const useRascunho = (nome, vazio, manter) => {
  const chave = `rascunho:${nome}`;
  const autor = useSelector((state) => state.sessao.nome);
  const inicio = useRef(undefined);
  if (inicio.current === undefined) {
    const guardado = ler(chave);
    if (guardado && guardado.autor !== autor) esquecer(chave);
    inicio.current = guardado?.autor === autor ? guardado : null;
  }
  const [dados, setDados] = useState(inicio.current ? { ...vazio, ...inicio.current.dados } : vazio);
  const [situacao, setSituacao] = useState(inicio.current && { em: inicio.current.em, recuperado: true });
  const [descartado, setDescartado] = useState(null);
  const vistos = useRef(dados);

  useEffect(() => {
    if (vistos.current === dados) return;
    vistos.current = dados;
    if (nadaDigitado(dados, vazio, manter)) {
      esquecer(chave);
      setSituacao(null);
      return;
    }
    const em = Date.now();
    setDescartado(null);
    setSituacao(guardar(chave, { autor, em, dados }) ? { em } : { falhou: true });
  }, [autor, chave, dados, manter, vazio]);

  // Direto no aparelho: a pessoa pode ter saído da tela antes de a resposta chegar, e o rascunho já enviado não pode voltar.
  const enviado = (enviados, proximo) => {
    if (JSON.stringify(ler(chave)?.dados) === JSON.stringify(enviados)) {
      if (nadaDigitado(proximo, vazio, manter)) esquecer(chave);
      else guardar(chave, { autor, em: Date.now(), dados: proximo });
    }
    setDados((atual) => (atual === enviados ? proximo : atual)); // o que a pessoa mudou durante o envio fica
  };

  return [dados, setDados, {
    ...situacao,
    enviado,
    descartado: Boolean(descartado),
    descartar: () => { setDescartado(dados); setDados(vazio); },
    voltar: () => setDados(descartado),
  }];
};
