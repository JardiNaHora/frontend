import React, { useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router";
import { Erro } from "../components/Erro";
import { ListaDoDia } from "../components/ListaDoDia";
import { Rascunho } from "../components/Rascunho";
import { Resultado } from "../components/Resultado";
import { dataCompleta, dataPorExtenso } from "../services/datas";
import { useGravacao } from "../services/gravacao";
import { agoraNoCampus, DESTINOS, diaInteiro, diaDaSemana, diasUteis, horariosDoDia, problemaDaOcorrencia, somarDias } from "../services/horarios";
import { apagarOcorrencia, registrarOcorrencia, useOcorrencias } from "../services/ocorrencias";
import { useRascunho } from "../services/rascunho";

const resumo = (o) =>
  o.tipo === "REMOVER"
    ? `Cancela viagens das ${o.inicio} às ${o.fim}`
    : `Acrescenta ${o.viagens} ${o.viagens === 1 ? "viagem" : "viagens"} ${DESTINOS[o.destino].toLowerCase()}, das ${o.inicio} às ${o.fim}`;
const periodo = (o) => (o.de === o.ate ? dataCompleta(o.de) : `${dataCompleta(o.de)} a ${dataCompleta(o.ate)}`);

export const Ocorrencia = ({ demonstracao }) => {
  const dispatch = useDispatch();
  const hoje = agoraNoCampus().dia;
  const vazia = { tipo: "REMOVER", de: hoje, ate: hoje, inicio: "", fim: "", destino: "METRO", viagens: 1, motivo: "", diaInteiro: false };
  const [digitados, setDados, situacao] = useRascunho("ocorrencia", vazia);
  const { ocorrencias: registradas, falhou, carregar } = useOcorrencias();
  // No dia inteiro, as horas acompanham o período escolhido. As que a pessoa digitou ficam guardadas para voltar.
  const tudo = diaInteiro(registradas, digitados.de, digitados.ate);
  const cheio = digitados.diaInteiro && digitados.tipo === "REMOVER";
  const dados = cheio ? { ...digitados, ...tudo } : digitados;
  const [erro, setErro] = useState(null);
  const gravacao = useGravacao();
  const { titulo, gravando, feito, setFeito, setFalha, gravar, repetivel } = gravacao;
  const campo = (nome) => ({ id: nome, value: dados[nome], required: true, "aria-invalid": erro?.campo === nome, "aria-describedby": erro?.campo === nome ? "erro" : undefined, onChange: (e) => mudar(nome, e.target.value) });
  const mudar = (nome, valor) => {
    const mudouHora = nome === "inicio" || nome === "fim";
    const novos = mudouHora ? { ...dados, diaInteiro: false, [nome]: valor } : { ...digitados, [nome]: valor };
    // O último dia acompanha o primeiro, para o período não ficar ao contrário.
    if (nome === "de" && valor > novos.ate) novos.ate = valor;
    setDados(novos);
  };

  // Prévia: o primeiro dia útil do período, com as mesmas regras que valem depois de registrar.
  let dia = dados.de || hoje;
  while ([0, 6].includes(diaDaSemana(dia))) dia = somarDias(dia, 1);
  const vale = dados.de && dados.ate && dados.inicio && dados.fim && dia <= dados.ate && !problemaDaOcorrencia(dados);
  if (!vale && dia > (dados.ate || dia)) dia = diasUteis(dia)[0];
  const alternarDia = () => { setErro(null); setDados({ ...digitados, diaInteiro: !cheio }); };
  const previa = horariosDoDia(dia, vale ? [...registradas, { ...dados, viagens: Number(dados.viagens) }] : registradas);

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
      situacao.enviado(digitados, vazia);
      return { texto: "Ocorrência registrada.", registrada: id, dados: digitados, desfazer: true };
    }, { texto: "Não foi possível registrar a ocorrência. Os dados continuam aqui." });
  };
  const enviar = (evento) => {
    evento.preventDefault();
    registrar();
  };
  const apagar = (ocorrencia) =>
    repetivel(async () => {
      await dispatch(apagarOcorrencia(ocorrencia.id));
      return { texto: "Ocorrência apagada.", apagada: ocorrencia, desfazer: true };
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
      <Resultado gravacao={gravacao} desfazer={desfazer} repetir={registrar} formulario="ocorrencia">
        {feito?.registrada && <> <Link to="/viagens">Ver os horários</Link></>}
      </Resultado>
      {falhou && <Erro texto="Não foi possível carregar as ocorrências já registradas." repetir={carregar} />}
      <form id="ocorrencia" onSubmit={enviar}>
        <fieldset className="opcoes juntas">
          <legend>O que muda?</legend>
          {[["REMOVER", "Cancelar viagens"], ["ADICIONAR", "Acrescentar viagens"]].map(([valor, nome]) => (
            <label key={valor}><input type="radio" name="tipo" checked={dados.tipo === valor} onChange={() => setDados({ ...digitados, tipo: valor })} /><span>{nome}</span></label>
          ))}
        </fieldset>
        <div className="campos">
          <div className="campo"><label htmlFor="de">Do dia</label><input type="date" {...campo("de")} /></div>
          <div className="campo"><label htmlFor="ate">Até o dia</label><input type="date" min={dados.de} {...campo("ate")} /></div>
          <div className="campo"><label htmlFor="inicio">Das</label><input type="time" {...campo("inicio")} /></div>
          <div className="campo"><label htmlFor="fim">Às</label><input type="time" {...campo("fim")} /></div>
          {dados.tipo === "REMOVER" && <button type="button" className="inteiro dia-inteiro" aria-pressed={cheio} onClick={alternarDia}>Dia inteiro, das {tudo.inicio} às {tudo.fim}</button>}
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
        <Rascunho situacao={situacao} />
        <small>{demonstracao ? "Na demonstração, vale só até recarregar a página." : "Todos veem a mudança nos horários, mesmo sem entrar. O motivo só aparece para quem entrou."}</small>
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
