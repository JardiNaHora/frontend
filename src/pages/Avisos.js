import React, { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Erro } from "../components/Erro";
import { dataCompleta } from "../services/datas";
import { agoraNoCampus } from "../services/horarios";
import { fetchNotifications, fetchUnreadCount, markNotificationAsRead } from "../services/notifications";
import { contouAvisos, segurou, soltou } from "../store";

export const Avisos = () => {
  const dispatch = useDispatch();
  const [pagina, setPagina] = useState(0);
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [feito, setFeito] = useState(null);
  const titulo = useRef(null);
  const segurado = useRef(null);

  const carregar = useCallback(async () => {
    try {
      const [lista, total] = await Promise.all([fetchNotifications({ page: pagina }), fetchUnreadCount()]);
      setDados(lista);
      setErro((antes) => (antes?.aviso ? antes : null));
      dispatch(contouAvisos(Number(total) || 0));
    } catch {
      setErro({ texto: "Não foi possível carregar os avisos.", repetir: carregar });
    }
  }, [dispatch, pagina]);

  useEffect(() => { carregar(); }, [carregar]);

  const trocar = (id, read) =>
    setDados((antes) => antes && { ...antes, content: antes.content.map((a) => (a.id === id ? { ...a, read } : a)) });

  const gravar = async (aviso) => {
    try {
      await markNotificationAsRead(aviso.id);
      trocar(aviso.id, true);
      setErro(null);
      const total = await fetchUnreadCount().catch(() => null);
      if (total !== null) dispatch(contouAvisos(Number(total) || 0));
    } catch {
      trocar(aviso.id, false);
      setFeito((antes) => (antes?.aviso === aviso ? null : antes));
      setErro({ aviso, texto: "Não foi possível marcar como lido. Tente de novo.", repetir: () => { dispatch(segurou()); return gravar(aviso); } });
    }
    dispatch(soltou());
  };

  // A API não volta um aviso para "novo". Por isso o envio espera a pessoa seguir em frente:
  // marcar outro, mudar de página, sair da tela ou sair da aba. Até lá, dá para desfazer.
  const enviar = () => {
    const aviso = segurado.current;
    if (!aviso) return;
    segurado.current = null;
    // O botão "Desfazer" some: se o foco estava nele, vai para o título, sem rolar a tela.
    if (document.activeElement?.id === `aviso-${aviso.id}`) titulo.current?.focus({ preventScroll: true });
    setFeito((antes) => antes && { ...antes, desfaz: false });
    gravar(aviso);
  };
  const enviarAgora = useRef(enviar);
  enviarAgora.current = enviar;
  useEffect(() => {
    const aoEsconder = () => { if (document.visibilityState === "hidden") enviarAgora.current(); };
    document.addEventListener("visibilitychange", aoEsconder);
    return () => {
      document.removeEventListener("visibilitychange", aoEsconder);
      enviarAgora.current();
    };
  }, []);

  const marcar = (aviso) => {
    enviar();
    segurado.current = aviso;
    dispatch(segurou());
    trocar(aviso.id, true);
    setErro(null);
    setFeito({ aviso, texto: `“${aviso.title}” marcado como lido.`, desfaz: true });
  };
  const desfazer = () => {
    const aviso = segurado.current;
    segurado.current = null;
    dispatch(soltou());
    trocar(aviso.id, false);
    setFeito({ aviso, texto: `“${aviso.title}” voltou a ser novo.` });
  };
  const irParaPagina = (numero) => { enviar(); setPagina(numero); };

  const podeDesfazer = (aviso) => Boolean(feito?.desfaz) && feito.aviso.id === aviso.id;
  const lista = dados?.content || [];
  return (
    <>
      <h1 ref={titulo} tabIndex={-1}>Avisos</h1>
      <p role="status" className={feito ? "certo" : "oculto"}>{feito?.texto}</p>
      {erro && <Erro texto={erro.texto} repetir={erro.repetir} />}
      {!dados && !erro && <p>Carregando…</p>}
      {dados && !lista.length && <p>Nenhum aviso ainda.</p>}
      <ul className="avisos">
        {lista.map((aviso) => (
          <li key={aviso.id} className={aviso.read ? "" : "novo"}>
            <div>
              <h2>{!aviso.read && <span className="etiqueta">Novo</span>} {aviso.title || "Aviso"}</h2>
              <p>{aviso.message}</p>
              {aviso.sendDate && <small>{dataCompleta(agoraNoCampus(new Date(aviso.sendDate)).dia)}</small>}
            </div>
            {(!aviso.read || podeDesfazer(aviso)) && (
              <button type="button" id={`aviso-${aviso.id}`} onClick={(e) => {
                if (podeDesfazer(aviso)) desfazer();
                else marcar(aviso);
                e.currentTarget.focus(); // O Safari não põe o foco no botão clicado.
              }}>
                {podeDesfazer(aviso) ? "Desfazer" : "Marcar como lido"}<span className="oculto">: {aviso.title}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      {dados?.totalPages > 1 && (
        <div className="semana">
          <button type="button" disabled={pagina === 0} onClick={() => irParaPagina(pagina - 1)}>Mais recentes</button>
          <span>Página {pagina + 1} de {dados.totalPages}</span>
          <button type="button" disabled={pagina + 1 >= dados.totalPages} onClick={() => irParaPagina(pagina + 1)}>Mais antigos</button>
        </div>
      )}
    </>
  );
};
