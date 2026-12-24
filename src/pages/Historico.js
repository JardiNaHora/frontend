import React, { useEffect, useState } from "react";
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

  useEffect(() => {
    if (!/^\d{4}-\d{2}$/.test(mes)) return undefined;
    let ativo = true;
    setErro(false);
    buscarViagens(`${mes}-01`, ultimoDia(mes))
      .then((lista) => ativo && setViagens(lista))
      .catch(() => ativo && setErro(true));
    return () => { ativo = false; };
  }, [mes]);

  return (
    <>
      <h1>Histórico de viagens</h1>
      <div className="campo curto">
        <label htmlFor="mes">Mês</label>
        <input id="mes" type="month" value={mes} max={mesAtual} onChange={(e) => setMes(e.target.value)} />
      </div>
      {erro && <p role="alert" className="erro">Não foi possível buscar as viagens. Tente de novo.</p>}
      {!erro && viagens && <Viagens viagens={viagens} />}
    </>
  );
};
