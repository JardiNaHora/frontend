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
      setFalha(await (typeof falhar === "function" ? falhar(motivo) : falhar));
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
  const { enviado } = situacao;
  const limpo = () => ({ ...vazio, ...Object.fromEntries(manter.map((campo) => [campo, dados[campo]])) });

  const criar = async (registro) => (await api.post(caminho, corpo(registro))).data;
  const mudar = async (id, registro, version) =>
    (await api.put(`${caminho}/${id}`, { ...corpo(registro), ...(version === undefined ? {} : { version }) })).data;
  const tirar = (id) => api.delete(`${caminho}/${id}`);

  const salvar = () => {
    const { id, version, original, antes } = dados;
    return gravar(async () => {
      const gravado = id ? await mudar(id, dados, version) : await criar(dados);
      enviado(dados, antes || limpo());
      // Quem continuou digitando segue a partir do que acabou de ser gravado.
      if (id) setDados((atual) => (atual.id === id ? { ...atual, version: gravado?.version, original: ficha(gravado || dados) } : atual));
      await recarregar();
      return {
        texto: `${nome(dados)} foi ${id ? "corrigid" : "registrad"}${final}.`,
        desfazer: () => (id ? mudar(id, original, gravado?.version) : tirar(gravado.id)),
        desfeito: id ? `${nome(original)} voltou a ser como era.` : `${nome(dados)} não está mais na lista.`,
      };
    }, async (motivo) => {
      if (id && [404, 409].includes(motivo.response?.status)) {
        recarregar();
        // O digitado fica. A versão passa a ser a de agora: salvar de novo é uma escolha de quem já foi avisado.
        const atual = await api.get(`${caminho}/${id}`).then(({ data }) => data, (falha) => (falha.response?.status === 404 ? null : undefined));
        if (atual) {
          setDados((d) => (d.id === id ? { ...d, version: atual.version, original: ficha(atual) } : d));
          return { texto: `Outra pessoa mudou ${coisa} antes de você. Veja na lista como está agora. Se salvar de novo, vale o que está no formulário.`, fim: true };
        }
        if (atual === null) {
          setDados((d) => (d.id === id ? { ...Object.fromEntries(Object.keys(vazio).map((campo) => [campo, d[campo]])) } : d));
          return { texto: `Outra pessoa apagou ${coisa} antes de você. Os dados continuam aqui, se quiser registrar de novo.`, fim: true };
        }
      }
      return { texto: `Não foi possível ${id ? "corrigir" : "registrar"} ${coisa}. Os dados continuam aqui; tente de novo.` };
    });
  };
  // O que já estava digitado espera em "antes" e volta quando a correção termina.
  const corrigir = (registro) => {
    if (dados.id && dados.id !== registro.id && Object.keys(vazio).some((campo) => dados[campo] !== dados.original?.[campo])) {
      setFeito(null);
      setFalha({ texto: "Salve ou cancele a correção aberta antes de começar outra.", fim: true });
      return;
    }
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
    const repetir = () => gravar(async () => {
      await acao();
      await recarregar();
      return { texto: desfeito };
    }, (motivo) => (motivo.response?.status === 400
      ? { texto: "Não dá para desfazer: os dados de antes não seguem as regras de hoje. Tudo continua como está agora.", fim: true }
      : { texto: "Não foi possível desfazer.", repetir }));
    return repetir();
  };
  return { ...gravacao, dados, setDados, situacao, salvar, corrigir, cancelar, apagar, desfazer };
};
