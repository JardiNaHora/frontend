import React, { useState } from "react";
import { useSelector } from "react-redux";
import { Viagens } from "../components/Viagens";
import { agoraNoCampus, somarDias } from "../services/horarios";
import { baixarRelatorio } from "../services/pdf";
import { buscarViagens } from "../services/viagens";

export const Relatorio = () => {
  const hoje = agoraNoCampus().dia;
  const autor = useSelector((state) => state.sessao.nome);
  const [de, setDe] = useState(somarDias(hoje, -7));
  const [ate, setAte] = useState(hoje);
  const [observacao, setObservacao] = useState("");
  const [resultado, setResultado] = useState(null);
  const [erro, setErro] = useState("");

  const buscar = async (evento) => {
    evento.preventDefault();
    try {
      setErro("");
      setResultado({ de, ate, viagens: await buscarViagens(de, ate) });
    } catch {
      setErro("Não foi possível buscar as viagens. Tente de novo.");
    }
  };
  const baixar = () =>
    baixarRelatorio({ ...resultado, autor, observacao }).catch(() => setErro("Não foi possível gerar o PDF. Tente de novo."));

  return (
    <>
      <h1>Relatório de viagens</h1>
      <form onSubmit={buscar}>
        <div className="campos">
          <div className="campo"><label htmlFor="de">De</label><input id="de" type="date" required max={ate} value={de} onChange={(e) => setDe(e.target.value)} /></div>
          <div className="campo"><label htmlFor="ate">Até</label><input id="ate" type="date" required min={de} value={ate} onChange={(e) => setAte(e.target.value)} /></div>
        </div>
        <button className="principal">Buscar viagens</button>
      </form>
      {erro && <p role="alert" className="erro">{erro}</p>}
      {resultado && <Viagens viagens={resultado.viagens} />}
      {resultado?.viagens.length > 0 && (
        <div className="baixar">
          <div className="campo"><label htmlFor="obs">Observação no PDF (opcional)</label><textarea id="obs" rows="3" value={observacao} onChange={(e) => setObservacao(e.target.value)} /></div>
          <button type="button" className="principal" onClick={baixar}>Baixar PDF</button>
        </div>
      )}
    </>
  );
};
