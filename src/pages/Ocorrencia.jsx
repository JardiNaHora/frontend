import React, { useRef, useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import { Erro } from "../components/Erro";
import { ListaDoDia } from "../components/ListaDoDia";
import { dataCompleta, dataPorExtenso } from "../services/datas";
import { agoraNoCampus, DESTINOS, diaDaSemana, diasUteis, horariosDoDia, problemaDaOcorrencia, somarDias } from "../services/horarios";
import { apagarOcorrencia, registrarOcorrencia, useOcorrencias } from "../services/ocorrencias";

const resumo = (o) =>
  o.tipo === "REMOVER"
    ? `Cancela viagens das ${o.inicio} às ${o.fim}`
    : `Acrescenta ${o.viagens} ${o.viagens === 1 ? "viagem" : "viagens"} ${DESTINOS[o.destino].toLowerCase()}, das ${o.inicio} às ${o.fim}`;
const periodo = (o) => (o.de === o.ate ? dataCompleta(o.de) : `${dataCompleta(o.de)} a ${dataCompleta(o.ate)}`);

export const Ocorrencia = ({ demonstracao }) => {
  const dispatch = useDispatch();
  const hoje = agoraNoCampus().dia;
  const vazia = { tipo: "REMOVER", de: hoje, ate: hoje, inicio: "", fim: "", destino: "METRO", viagens: 1, motivo: "" };
  const [dados, setDados] = useState(vazia);
  const [erro, setErro] = useState(null);
  const [feito, setFeito] = useState(null);
  const [falha, setFalha] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const gravando = useRef(false);
  const titulo = useRef(null);
  const campo = (nome) => ({ id: nome, value: dados[nome], required: true, "aria-invalid": erro?.campo === nome, "aria-describedby": erro?.campo === nome ? "erro" : undefined, onChange: (e) => mudar(nome, e.target.value) });
  const mudar = (nome, valor) => {
    const novos = { ...dados, [nome]: valor };
    // O último dia acompanha o primeiro, para o período não ficar ao contrário.
    if (nome === "de" && valor > novos.ate) novos.ate = valor;
    setDados(novos);
  };

  // Prévia: o primeiro dia útil do período, com as mesmas regras que valem depois de registrar.
  const { ocorrencias: registradas, falhou, carregar } = useOcorrencias();
  let dia = dados.de || hoje;
  while ([0, 6].includes(diaDaSemana(dia))) dia = somarDias(dia, 1);
  const vale = dados.de && dados.ate && dados.inicio && dados.fim && dia <= dados.ate && !problemaDaOcorrencia(dados);
  if (!vale && dia > (dados.ate || dia)) dia = diasUteis(dia)[0];
  const previa = horariosDoDia(dia, vale ? [...registradas, { ...dados, viagens: Number(dados.viagens) }] : registradas);

  // Uma gravação por vez. Se falhar, nada muda na lista, e dá para tentar de novo.
  const gravar = async (acao, falhar) => {
    if (gravando.current) return;
    gravando.current = true;
    setEnviando(true);
    try {
      setFeito(await acao());
      setFalha(null);
      titulo.current?.focus();
    } catch {
      // O botão "Desfazer" some: o foco dele vai para o título.
      if (document.activeElement?.closest("[role=status]")) titulo.current?.focus();
      setFeito(null);
      setFalha(falhar);
    }
    gravando.current = false;
    setEnviando(false);
  };
  const registrar = () => {
    if (gravando.current) return undefined;
    setFeito(null);
    const problema = problemaDaOcorrencia(dados);
    setErro(problema);
    if (problema) {
      setFalha(null);
      document.getElementById(problema.campo).focus();
      return undefined;
    }
    return gravar(async () => {
      const { id } = await dispatch(registrarOcorrencia(dados));
      // O que a pessoa mudou durante o envio fica.
      setDados((atual) => (atual === dados ? vazia : atual));
      return { texto: "Ocorrência registrada.", registrada: id, dados };
    }, { texto: "Não foi possível registrar a ocorrência. Os dados continuam aqui." });
  };
  const enviar = (evento) => {
    evento.preventDefault();
    registrar();
  };
  const repetivel = (acao, texto) => {
    const repetir = () => gravar(acao, { texto, repetir });
    return repetir();
  };
  const apagar = (ocorrencia) =>
    repetivel(async () => {
      await dispatch(apagarOcorrencia(ocorrencia.id));
      return { texto: "Ocorrência apagada.", apagada: ocorrencia };
    }, "Não foi possível apagar a ocorrência.");
  const desfazer = () => {
    const { apagada, registrada, dados: antes } = feito;
    setErro(null);
    return repetivel(async () => {
      if (apagada) {
        await dispatch(registrarOcorrencia(apagada));
        return { texto: "A ocorrência voltou." };
      }
      await dispatch(apagarOcorrencia(registrada));
      // Se a pessoa já começou outra ocorrência, o que ela digitou fica.
      setDados((atual) => (Object.keys(vazia).every((nome) => atual[nome] === vazia[nome]) ? antes : atual));
      return { texto: "Ocorrência desfeita." };
    }, "Não foi possível desfazer.");
  };

  return (
    <>
      <h1 ref={titulo} tabIndex={-1}>Registrar ocorrência</h1>
      <p>Mude os horários de alguns dias, como em feriado, manutenção ou evento.</p>
      <div className="dupla">
      <div>
      <p role="status" className={feito || enviando ? "certo" : "oculto"}>
        {enviando ? "Enviando…" : feito?.texto}
        {feito?.registrada && <> <Link to="/viagens">Ver os horários</Link></>}
        {(feito?.registrada || feito?.apagada) && <> <button type="button" onClick={desfazer}>Desfazer</button></>}
      </p>
      {falha && <Erro texto={falha.texto} repetir={falha.repetir || registrar} formulario={falha.repetir ? undefined : "ocorrencia"} />}
      {falhou && <Erro texto="Não foi possível carregar as ocorrências já registradas." repetir={carregar} />}
      <form id="ocorrencia" onSubmit={enviar}>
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
        <div className="campo"><label htmlFor="motivo">Motivo</label><textarea rows="3" maxLength={255} {...campo("motivo")} /></div>
        {erro && <p id="erro" className="erro" role="alert">{erro.texto}</p>}
        <button className="principal">Registrar ocorrência</button>
        <small>{demonstracao ? "Na demonstração, vale só até recarregar a página." : "Quem entra no painel vê a mudança nos horários."}</small>
      </form>
      </div>
      <section className="previa" aria-labelledby="titulo-previa">
        <h2 id="titulo-previa">Como o dia vai ficar</h2>
        <p className="dia">{dataPorExtenso(dia)}</p>
        <ListaDoDia horarios={previa} situacao={(h) => (h.cancelado ? ["cancelado muda", "Cancelado"] : h.extra ? ["muda", "extra"] : ["", ""])} />
        {!vale && <small>Escolha as horas para ver o que muda.</small>}
      </section>
      </div>
      {registradas.length > 0 && (
        <section className="registradas" aria-labelledby="titulo-registradas">
          <h2 id="titulo-registradas">Ocorrências registradas</h2>
          <ul className="avisos">
            {registradas.map((o) => (
              <li key={o.id}>
                <div>
                  <h3>{resumo(o)}</h3>
                  <p>{periodo(o)}</p>
                  <p>Motivo: {o.motivo}</p>
                </div>
                <button type="button" onClick={() => apagar(o)}>Apagar<span className="oculto">: {resumo(o)}, {periodo(o)}</span></button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
};
