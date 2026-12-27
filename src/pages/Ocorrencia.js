import React, { useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import { ListaDoDia } from "../components/ListaDoDia";
import { dataPorExtenso } from "../services/datas";
import { agoraNoCampus, DESTINOS, diaDaSemana, diasUteis, horariosDoDia, problemaDaOcorrencia, somarDias } from "../services/horarios";
import { desfez, registrou } from "../store";

export const Ocorrencia = () => {
  const dispatch = useDispatch();
  const hoje = agoraNoCampus().dia;
  const vazia = { tipo: "REMOVER", de: hoje, ate: hoje, inicio: "", fim: "", destino: "METRO", viagens: 1, motivo: "" };
  const [dados, setDados] = useState(vazia);
  const [erro, setErro] = useState(null);
  // Guarda o que foi registrado, para "Desfazer" devolver ao formulário.
  const [feito, setFeito] = useState(null);
  const [desfeita, setDesfeita] = useState(false);
  const titulo = useRef(null);
  const campo = (nome) => ({ id: nome, value: dados[nome], required: true, "aria-invalid": erro?.campo === nome, "aria-describedby": erro?.campo === nome ? "erro" : undefined, onChange: (e) => setDados({ ...dados, [nome]: e.target.value }) });

  // Prévia: o primeiro dia útil do período, com as mesmas regras que valem depois de registrar.
  const registradas = useSelector((state) => state.ocorrencias);
  let dia = dados.de || hoje;
  while ([0, 6].includes(diaDaSemana(dia))) dia = somarDias(dia, 1);
  const vale = dados.de && dados.ate && dados.inicio && dados.fim && dia <= dados.ate && !problemaDaOcorrencia(dados);
  if (!vale && dia > (dados.ate || dia)) dia = diasUteis(dia)[0];
  const previa = horariosDoDia(dia, vale ? [...registradas, { ...dados, viagens: Number(dados.viagens) }] : registradas);

  const enviar = (evento) => {
    evento.preventDefault();
    setFeito(null);
    setDesfeita(false);
    const problema = problemaDaOcorrencia(dados);
    setErro(problema);
    if (problema) {
      document.getElementById(problema.campo).focus();
      return;
    }
    dispatch(registrou({ ...dados, viagens: Number(dados.viagens) }));
    setFeito(dados);
    setDados(vazia);
    titulo.current.focus();
  };
  const desfazer = () => {
    dispatch(desfez());
    // Se a pessoa já começou outra ocorrência, o que ela digitou fica.
    if (Object.keys(vazia).every((nome) => dados[nome] === vazia[nome])) setDados(feito);
    setFeito(null);
    setErro(null);
    setDesfeita(true);
    titulo.current.focus();
  };

  return (
    <>
      <h1 ref={titulo} tabIndex={-1}>Registrar ocorrência</h1>
      <p>Mude os horários de alguns dias, como em feriado, manutenção ou evento.</p>
      <div className="dupla">
      <div>
      <p role="status" className={feito || desfeita ? "certo" : "oculto"}>
        {feito && <>Ocorrência registrada. <Link to="/viagens">Ver os horários</Link> <button type="button" onClick={desfazer}>Desfazer</button></>}
        {desfeita && "Ocorrência desfeita."}
      </p>
      <form onSubmit={enviar}>
        <fieldset className="opcoes juntas">
          <legend>O que muda?</legend>
          {[["REMOVER", "Cancelar viagens"], ["ADICIONAR", "Acrescentar viagens"]].map(([valor, nome]) => (
            <label key={valor}><input type="radio" name="tipo" checked={dados.tipo === valor} onChange={() => setDados({ ...dados, tipo: valor })} /><span>{nome}</span></label>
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
      </div>
      <section className="previa" aria-labelledby="titulo-previa">
        <h2 id="titulo-previa">Como o dia vai ficar</h2>
        <p className="dia">{dataPorExtenso(dia)}</p>
        <ListaDoDia horarios={previa} situacao={(h) => (h.cancelado ? ["cancelado muda", "Cancelado"] : h.extra ? ["muda", "extra"] : ["", ""])} />
        {!vale && <small>Escolha as horas para ver o que muda.</small>}
      </section>
      </div>
    </>
  );
};
