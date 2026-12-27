import React, { useCallback, useEffect, useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Erro } from "../components/Erro";
import { dataCompleta } from "../services/datas";
import { agoraNoCampus } from "../services/horarios";
import { fetchNotifications, fetchUnreadCount, markNotificationAsRead } from "../services/notifications";
import { contouAvisos } from "../store";

export const Avisos = () => {
  const dispatch = useDispatch();
  const [pagina, setPagina] = useState(0);
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState(null);
  const [feito, setFeito] = useState("");
  const titulo = useRef(null);
  const moverFoco = useRef(false);

  const carregar = useCallback(async () => {
    try {
      const [lista, total] = await Promise.all([fetchNotifications({ page: pagina }), fetchUnreadCount()]);
      setDados(lista);
      setErro(null);
      dispatch(contouAvisos(Number(total) || 0));
    } catch {
      setErro({ texto: "Não foi possível carregar os avisos.", repetir: carregar });
    }
  }, [dispatch, pagina]);

  useEffect(() => { carregar(); }, [carregar]);

  // O botão usado some: o foco vai para o próximo ou para o título.
  useEffect(() => {
    if (!moverFoco.current) return;
    moverFoco.current = false;
    (document.querySelector(".avisos button") || titulo.current).focus();
  }, [dados]);

  const marcar = async (aviso) => {
    try {
      await markNotificationAsRead(aviso.id);
      moverFoco.current = true;
      setFeito(`“${aviso.title}” marcado como lido.`);
      await carregar();
    } catch {
      setErro({ texto: "Não foi possível marcar como lido. Tente de novo.", repetir: () => marcar(aviso) });
    }
  };

  const lista = dados?.content || [];
  return (
    <>
      <h1 ref={titulo} tabIndex={-1}>Avisos</h1>
      <p role="status" className={feito ? "certo" : "oculto"}>{feito}</p>
      {erro && <Erro {...erro} />}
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
            {!aviso.read && (
              <button type="button" onClick={() => marcar(aviso)}>
                Marcar como lido<span className="oculto">: {aviso.title}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      {dados?.totalPages > 1 && (
        <div className="semana">
          <button type="button" disabled={pagina === 0} onClick={() => setPagina(pagina - 1)}>Mais recentes</button>
          <span>Página {pagina + 1} de {dados.totalPages}</span>
          <button type="button" disabled={pagina + 1 >= dados.totalPages} onClick={() => setPagina(pagina + 1)}>Mais antigos</button>
        </div>
      )}
    </>
  );
};
