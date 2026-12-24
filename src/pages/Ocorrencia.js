import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { agoraNoCampus, DESTINOS, problemaDaOcorrencia } from "../services/horarios";
import { registrou } from "../store";

export const Ocorrencia = () => {
  const dispatch = useDispatch();
  const hoje = agoraNoCampus().dia;
  const vazia = { tipo: "REMOVER", de: hoje, ate: hoje, inicio: "", fim: "", destino: "METRO", viagens: 1, motivo: "" };
  const [dados, setDados] = useState(vazia);
  const [erro, setErro] = useState(null);
  const [feito, setFeito] = useState(false);
  const campo = (nome) => ({ id: nome, value: dados[nome], required: true, "aria-invalid": erro?.campo === nome, "aria-describedby": erro?.campo === nome ? "erro" : undefined, onChange: (e) => setDados({ ...dados, [nome]: e.target.value }) });

  const enviar = (evento) => {
    evento.preventDefault();
    setFeito(false);
    const problema = problemaDaOcorrencia(dados);
    setErro(problema);
    if (problema) {
      document.getElementById(problema.campo).focus();
      return;
    }
    dispatch(registrou({ ...dados, viagens: Number(dados.viagens) }));
    setFeito(true);
    setDados(vazia);
  };

  return (
    <>
      <h1>Registrar ocorrência</h1>
      <p>Mude os horários de alguns dias, como em feriado, manutenção ou evento.</p>
      <p role="status" className={feito ? "certo" : "oculto"}>{feito && <>Ocorrência registrada. <Link to="/viagens">Ver os horários</Link></>}</p>
      <form onSubmit={enviar}>
        <fieldset className="opcoes">
          <legend>O que muda?</legend>
          {[["REMOVER", "Cancelar viagens"], ["ADICIONAR", "Acrescentar viagens"]].map(([valor, nome]) => (
            <label key={valor}><input type="radio" name="tipo" checked={dados.tipo === valor} onChange={() => setDados({ ...dados, tipo: valor })} />{nome}</label>
          ))}
        </fieldset>
        <div className="campos">
          <div className="campo"><label htmlFor="de">Do dia</label><input type="date" {...campo("de")} /></div>
          <div className="campo"><label htmlFor="ate">Até o dia</label><input type="date" min={dados.de} {...campo("ate")} /></div>
          <div className="campo"><label htmlFor="inicio">Das</label><input type="time" {...campo("inicio")} /></div>
          <div className="campo"><label htmlFor="fim">Às</label><input type="time" {...campo("fim")} /></div>
          {dados.tipo === "ADICIONAR" && (
            <>
              <div className="campo"><label htmlFor="destino">Sentido</label><select {...campo("destino")}>{Object.entries(DESTINOS).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}</select></div>
              <div className="campo"><label htmlFor="viagens">Número de viagens</label><input type="number" min="1" max="99" {...campo("viagens")} /></div>
            </>
          )}
        </div>
        <div className="campo"><label htmlFor="motivo">Motivo</label><textarea rows="3" {...campo("motivo")} /></div>
        {erro && <p id="erro" className="erro" role="alert">{erro.texto}</p>}
        <button className="principal">Registrar ocorrência</button>
        <small>Vale só neste navegador, até recarregar a página. A API ainda não guarda ocorrências.</small>
      </form>
    </>
  );
};
