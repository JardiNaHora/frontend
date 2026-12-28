import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { Erro } from "../components/Erro";
import { Rascunho } from "../components/Rascunho";
import { Resultado } from "../components/Resultado";
import { dataCompleta } from "../services/datas";
import { useCadastro } from "../services/gravacao";
import { agoraNoCampus, diaDaSemana } from "../services/horarios";
import { buscarVeiculos } from "../services/veiculos";
import { buscarViagens } from "../services/viagens";

// As mesmas regras da API: dia útil, das 07:00 às 22:00.
const ABRE = "07:00";
const FECHA = "22:00";
const problema = (v) => {
  if ([0, 6].includes(diaDaSemana(v.dia))) return { campo: "dia", texto: "Escolha um dia de segunda a sexta." };
  if (v.inicio < ABRE || v.inicio > FECHA) return { campo: "inicio", texto: `O início fica entre ${ABRE} e ${FECHA}.` };
  if (v.fim <= v.inicio) return { campo: "fim", texto: "O fim precisa ser depois do início." };
  if (v.fim > FECHA) return { campo: "fim", texto: `O fim fica entre ${ABRE} e ${FECHA}.` };
  return null;
};

const corpo = (v) => ({
  driver: v.motorista, vehicle: v.veiculo, date: `${dataCompleta(v.dia)} 12:00`,
  startTime: `${dataCompleta(v.dia)} ${v.inicio}`, endTime: `${dataCompleta(v.dia)} ${v.fim}`,
  numberOfTrips: Number(v.viagens), distanceTraveled: Number(v.km),
});
const ficha = (t) => ({
  dia: t.date.slice(0, 10), inicio: (t.startTime || "").slice(11, 16), fim: (t.endTime || "").slice(11, 16),
  motorista: t.driver || "", veiculo: t.vehicle || "", viagens: String(t.numberOfTrips ?? ""), km: String(t.distanceTraveled ?? ""),
});
// Depois de registrar, o dia fica: é comum anotar várias viagens do mesmo dia.
const MANTER = ["dia"];
const horas = (v) => (v.inicio && v.fim ? `${v.inicio} às ${v.fim}` : "sem horário");
const nome = (v) => `A viagem de ${dataCompleta(v.dia)}, ${horas(v)},`;

export const RegistrarViagem = () => {
  const hoje = agoraNoCampus().dia;
  const vazio = { dia: hoje, inicio: "", fim: "", motorista: "", veiculo: "", viagens: "", km: "" };
  const [veiculos, setVeiculos] = useState([]);
  const [lista, setLista] = useState(null);
  const [falhou, setFalhou] = useState(false);
  const [erro, setErro] = useState(null);
  const pedido = useRef(0);
  const dia = useRef(hoje);

  // Sem a lista de veículos, o campo continua aceitando o nome digitado.
  useEffect(() => { buscarVeiculos().then(setVeiculos, () => {}); }, []);
  // Só vale a resposta do último pedido.
  const carregar = useCallback(async () => {
    const este = ++pedido.current;
    try {
      const viagens = await buscarViagens(dia.current, dia.current);
      if (este !== pedido.current) return;
      setLista({ dia: dia.current, viagens });
      setFalhou(false);
    } catch {
      if (este === pedido.current) { setLista(null); setFalhou(true); }
    }
  }, []);
  const cadastro = useCadastro({ rascunho: "viagem", caminho: "/travel", vazio, corpo, ficha, nome, coisa: "a viagem", final: "a", manter: MANTER, recarregar: carregar });
  const { titulo, dados, setDados, situacao, salvar, corrigir, cancelar, apagar, desfazer, setFeito, setFalha } = cadastro;
  useEffect(() => {
    if (!dados.dia) return;
    dia.current = dados.dia;
    carregar();
  }, [carregar, dados.dia]);

  const enviar = () => {
    setFeito(null);
    const achado = problema(dados);
    setErro(achado);
    if (!achado) return salvar();
    setFalha(null);
    document.getElementById(achado.campo).focus();
    return undefined;
  };
  const campo = (id) => ({ id, value: dados[id], required: true, "aria-invalid": erro?.campo === id, "aria-describedby": erro?.campo === id ? "erro" : undefined, onChange: (e) => setDados({ ...dados, [id]: e.target.value }) });
  const corrigindo = Boolean(dados.id);

  return (
    <>
      <h1 ref={titulo} tabIndex={-1}>{corrigindo ? "Corrigir viagens" : "Registrar viagens"}</h1>
      <p>Anote as viagens já feitas. Elas aparecem no histórico e no relatório.</p>
      <Resultado gravacao={cadastro} desfazer={desfazer} repetir={enviar} formulario="viagem"> <Link to="/historico-viagens">Ver o histórico</Link></Resultado>
      <div className="dupla">
        <form id="viagem" onSubmit={(e) => { e.preventDefault(); enviar(); }} className="cartao">
          <div className="campos">
            <div className="campo inteiro"><label htmlFor="dia">Dia</label><input type="date" max={hoje} {...campo("dia")} /></div>
            <div className="campo"><label htmlFor="inicio">Das</label><input type="time" {...campo("inicio")} /></div>
            <div className="campo"><label htmlFor="fim">Às</label><input type="time" {...campo("fim")} /></div>
            <div className="campo inteiro"><label htmlFor="motorista">Motorista</label><input type="text" maxLength={255} autoComplete="off" {...campo("motorista")} /></div>
            <div className="campo inteiro"><label htmlFor="veiculo">Veículo</label><input type="text" maxLength={255} autoComplete="off" list="veiculos" {...campo("veiculo")} /></div>
            <datalist id="veiculos">{veiculos.map((v) => <option key={v.id} value={v.name} />)}</datalist>
            <div className="campo"><label htmlFor="viagens">Número de viagens</label><input type="number" inputMode="numeric" min="1" max="99" {...campo("viagens")} /></div>
            <div className="campo"><label htmlFor="km">Quilômetros</label><input type="number" inputMode="numeric" min="0" max="9999" {...campo("km")} /></div>
          </div>
          {erro && <p id="erro" className="erro" role="alert">{erro.texto}</p>}
          <div className="acoes">
            <button className="principal">{corrigindo ? "Salvar correção" : "Registrar viagens"}</button>
            {corrigindo && <button type="button" onClick={() => { setErro(null); cancelar(); }}>Cancelar correção</button>}
          </div>
          <Rascunho situacao={situacao} corrigindo={corrigindo} />
        </form>
        <section className="registradas" aria-labelledby="titulo-viagens">
          <h2 id="titulo-viagens">Já registradas em {dataCompleta(lista?.dia || dados.dia || hoje)}</h2>
          {falhou && <Erro texto="Não foi possível carregar as viagens desse dia." repetir={carregar} />}
          {!lista && !falhou && <p>Carregando…</p>}
          {lista?.viagens.length === 0 && <p>Nenhuma viagem registrada nesse dia.</p>}
          <ul className="avisos">
            {(lista?.viagens || []).map((t) => {
              const v = ficha(t);
              return (
                <li key={t.id}>
                  <div>
                    <h3>{horas(v)}</h3>
                    <p>{v.motorista}, {v.veiculo}</p>
                    <p>{v.viagens} {v.viagens === "1" ? "viagem" : "viagens"}, {v.km} km</p>
                  </div>
                  <div className="acoes">
                    <button type="button" onClick={() => { setErro(null); corrigir(t); }}>Corrigir<span className="oculto">: {horas(v)}, {v.motorista}</span></button>
                    <button type="button" onClick={() => apagar(t)}>Apagar<span className="oculto">: {horas(v)}, {v.motorista}</span></button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
};
