import { useRef, useState } from "react";
import api from "./api";
import { nadaDigitado, useRascunho } from "./rascunho";

// Uma gravação por vez. Se falhar, nada muda na tela, e dá para tentar de novo.
export const useGravacao = () => {
  const titulo = useRef(null);
  const gravando = useRef(false);
  const [feito, setFeito] = useState(null);
  const [falha, setFalha] = useState(null);
  const [enviando, setEnviando] = useState(false);

  // falhar: { texto, repetir }, ou uma função que recebe a falha e devolve isso.
  const gravar = async (acao, falhar) => {
    if (gravando.current) return;
    gravando.current = true;
    setEnviando(true);
    try {
      setFeito(await acao());
      setFalha(null);
      titulo.current?.focus();
    } catch (motivo) {
      // O botão "Desfazer" some: o foco dele vai para o título.
      if (document.activeElement?.closest("[role=status]")) titulo.current?.focus();
      setFeito(null);
      setFalha(typeof falhar === "function" ? falhar(motivo) : falhar);
    }
    gravando.current = false;
    setEnviando(false);
  };
  const repetivel = (acao, texto) => {
    const repetir = () => gravar(acao, { texto, repetir });
    return repetir();
  };
  return { titulo, gravando, feito, setFeito, falha, setFalha, enviando, gravar, repetivel };
};

const NENHUM = [];

// Registrar, corrigir, apagar e desfazer, em telas com um formulário e uma lista.
// corpo: do formulário para a API. ficha: da API para o formulário. final: "o" ou "a", para concordar com o nome.
export const useCadastro = ({ rascunho, caminho, vazio, corpo, ficha, nome, coisa, final, manter = NENHUM, recarregar }) => {
  const gravacao = useGravacao();
  const { gravar, repetivel, setFalha, setFeito, titulo } = gravacao;
  const [dados, setDados, situacao] = useRascunho(rascunho, vazio, manter);
  const limpo = () => ({ ...vazio, ...Object.fromEntries(manter.map((campo) => [campo, dados[campo]])) });

  const criar = async (registro) => (await api.post(caminho, corpo(registro))).data;
  const mudar = async (id, registro, version) =>
    (await api.put(`${caminho}/${id}`, { ...corpo(registro), ...(version === undefined ? {} : { version }) })).data;
  const tirar = (id) => api.delete(`${caminho}/${id}`);

  const salvar = () => {
    const { id, version, original, antes } = dados;
    return gravar(async () => {
      const gravado = id ? await mudar(id, dados, version) : await criar(dados);
      // O que a pessoa mudou durante o envio fica.
      setDados((atual) => (atual === dados ? antes || limpo() : atual));
      await recarregar();
      return {
        texto: `${nome(dados)} foi ${id ? "corrigid" : "registrad"}${final}.`,
        desfazer: () => (id ? mudar(id, original, gravado?.version) : tirar(gravado.id)),
        desfeito: id ? `${nome(original)} voltou a ser como era.` : `${nome(dados)} não está mais na lista.`,
      };
    }, (motivo) => {
      if (id && [404, 409].includes(motivo.response?.status)) {
        recarregar();
        return { texto: `Outra pessoa mudou ou apagou ${coisa} antes de você. Confira na lista e corrija de novo.`, fim: true };
      }
      return { texto: `Não foi possível ${id ? "corrigir" : "registrar"} ${coisa}. Os dados continuam aqui; tente de novo.` };
    });
  };
  // O que já estava digitado espera em "antes" e volta quando a correção termina.
  const corrigir = (registro) => {
    const { antes, ...digitado } = dados;
    setFalha(null);
    setFeito(null);
    setDados({ ...ficha(registro), id: registro.id, version: registro.version, original: ficha(registro), antes: dados.id ? antes : nadaDigitado(digitado, vazio, manter) ? undefined : digitado });
    titulo.current?.focus();
  };
  const cancelar = () => {
    setFalha(null);
    setDados(dados.antes || limpo());
    titulo.current?.focus();
  };
  const apagar = (registro) =>
    repetivel(async () => {
      await tirar(registro.id);
      if (dados.id === registro.id) setDados(dados.antes || limpo());
      await recarregar();
      return {
        texto: `${nome(ficha(registro))} foi apagad${final}.`,
        // Sem lixeira na API, o registro volta como novo.
        desfazer: () => api.post(`${caminho}/${registro.id}/restore`).catch((motivo) => {
          if (![404, 405].includes(motivo.response?.status)) throw motivo;
          return criar(ficha(registro));
        }),
        desfeito: `${nome(ficha(registro))} voltou.`,
      };
    }, `Não foi possível apagar ${coisa}.`);
  const desfazer = () => {
    const { desfazer: acao, desfeito } = gravacao.feito;
    return repetivel(async () => {
      await acao();
      await recarregar();
      return { texto: desfeito };
    }, "Não foi possível desfazer.");
  };
  return { ...gravacao, dados, setDados, situacao, salvar, corrigir, cancelar, apagar, desfazer };
};
