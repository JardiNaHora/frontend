import React, { useCallback, useEffect, useRef, useState } from "react";
import { Erro } from "../components/Erro";
import { Viagens } from "../components/Viagens";
import { agoraNoCampus, somarDias } from "../services/horarios";
import { buscarViagens } from "../services/viagens";

const ultimoDia = (mes) => {
  const [ano, numero] = mes.split("-").map(Number);
  return somarDias(new Date(Date.UTC(ano, numero, 1)).toISOString().slice(0, 10), -1);
};

export const Historico = () => {
  const mesAtual = agoraNoCampus().dia.slice(0, 7);
  const [mes, setMes] = useState(mesAtual);
  const [viagens, setViagens] = useState(null);
  const [erro, setErro] = useState(false);

  const pedido = useRef(0);

  // Só vale a resposta do último pedido.
  const buscar = useCallback(async () => {
    if (!/^\d{4}-\d{2}$/.test(mes)) return;
    const este = ++pedido.current;
    try {
      const lista = await buscarViagens(`${mes}-01`, ultimoDia(mes));
      if (este !== pedido.current) return;
      setViagens(lista);
      setErro(false);
    } catch {
      if (este === pedido.current) setErro(true);
    }
  }, [mes]);
  useEffect(() => {
    if (/^\d{4}-\d{2}$/.test(mes)) setErro(false);
    buscar();
    return () => { pedido.current += 1; };
  }, [buscar, mes]);

  return (
    <>
      <h1>Histórico de viagens</h1>
      <div className="campo curto">
        <label htmlFor="mes">Mês</label>
        <input id="mes" type="month" value={mes} max={mesAtual} onChange={(e) => setMes(e.target.value)} />
      </div>
      {erro && <Erro texto="Não foi possível buscar as viagens. Tente de novo." repetir={buscar} />}
      {!erro && viagens && <Viagens viagens={viagens} />}
    </>
  );
};
