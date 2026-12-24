import React, { useCallback, useEffect, useState } from "react";
import { useDispatch } from "react-redux";
import { dataCompleta } from "../services/datas";
import { fetchNotifications, fetchUnreadCount, markNotificationAsRead } from "../services/notifications";
import { contouAvisos } from "../store";

export const Avisos = () => {
  const dispatch = useDispatch();
  const [pagina, setPagina] = useState(0);
  const [dados, setDados] = useState(null);
  const [erro, setErro] = useState("");
  const [feito, setFeito] = useState("");

  const carregar = useCallback(async () => {
    try {
      const [lista, total] = await Promise.all([fetchNotifications({ page: pagina }), fetchUnreadCount()]);
      setDados(lista);
      setErro("");
      dispatch(contouAvisos(Number(total) || 0));
    } catch {
      setErro("Não foi possível carregar os avisos. Recarregue a página para tentar de novo.");
    }
  }, [dispatch, pagina]);

  useEffect(() => { carregar(); }, [carregar]);

  const marcar = async (aviso) => {
    try {
      await markNotificationAsRead(aviso.id);
      setFeito(`“${aviso.title}” marcado como lido.`);
      await carregar();
    } catch {
      setErro("Não foi possível marcar como lido. Tente de novo.");
    }
  };

  const lista = dados?.content || [];
  return (
    <>
      <h1>Avisos</h1>
      <p role="status" className={feito ? "certo" : "oculto"}>{feito}</p>
      {erro && <p role="alert" className="erro">{erro}</p>}
      {!dados && !erro && <p>Carregando…</p>}
      {dados && !lista.length && <p>Nenhum aviso ainda. Eles aparecem aqui quando a Jardineira estiver perto.</p>}
      <ul className="avisos">
        {lista.map((aviso) => (
          <li key={aviso.id} className={aviso.read ? "" : "novo"}>
            <div>
              <h2>{!aviso.read && <span className="etiqueta">Novo</span>} {aviso.title || "Aviso"}</h2>
              <p>{aviso.message}</p>
              {aviso.sendDate && <small>{dataCompleta(aviso.sendDate)}</small>}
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
