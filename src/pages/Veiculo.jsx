import React, { useCallback, useEffect, useState } from "react";
import { Erro } from "../components/Erro";
import { Rascunho } from "../components/Rascunho";
import { Resultado } from "../components/Resultado";
import { useCadastro } from "../services/gravacao";
import { buscarVeiculos } from "../services/veiculos";

const VAZIO = { name: "", type: "", plate: "", passengers: "" };
const ficha = ({ name, type, plate, passengers }) => ({ name: name || "", type: type || "", plate: plate || "", passengers: String(passengers ?? "") });
const corpo = ({ name, type, plate, passengers }) => ({ name, type, plate, passengers: Number(passengers) });

export const Veiculo = () => {
  const [veiculos, setVeiculos] = useState(null);
  const [falhou, setFalhou] = useState(false);
  const carregar = useCallback(() => buscarVeiculos().then((lista) => { setVeiculos(lista); setFalhou(false); }, () => setFalhou(true)), []);
  useEffect(() => { carregar(); }, [carregar]);
  const cadastro = useCadastro({ rascunho: "veiculo", caminho: "/vehicle", vazio: VAZIO, corpo, ficha, nome: (v) => v.name, coisa: "o veículo", final: "o", recarregar: carregar });
  const { titulo, dados, setDados, situacao, salvar, corrigir, cancelar, apagar, desfazer } = cadastro;
  const campo = (nome) => ({ id: nome, value: dados[nome], required: true, maxLength: 255, onChange: (e) => setDados({ ...dados, [nome]: e.target.value }) });
  const corrigindo = Boolean(dados.id);

  return (
    <>
      <h1 ref={titulo} tabIndex={-1}>{corrigindo ? "Corrigir veículo" : "Registrar veículo"}</h1>
      <Resultado gravacao={cadastro} desfazer={desfazer} repetir={salvar} formulario="veiculo" />
      <div className="dupla">
        <form id="veiculo" onSubmit={(e) => { e.preventDefault(); salvar(); }} className="cartao">
          <div className="campos">
            <div className="campo"><label htmlFor="name">Nome</label><input type="text" {...campo("name")} /></div>
            <div className="campo"><label htmlFor="type">Tipo, como ônibus ou micro-ônibus</label><input type="text" {...campo("type")} /></div>
            <div className="campo"><label htmlFor="plate">Placa</label><input type="text" autoCapitalize="characters" autoComplete="off" {...campo("plate")} /></div>
            <div className="campo"><label htmlFor="passengers">Lugares, de 30 a 40</label><input type="number" inputMode="numeric" min="30" max="40" {...campo("passengers")} /></div>
          </div>
          <div className="acoes">
            <button className="principal">{corrigindo ? "Salvar correção" : "Registrar veículo"}</button>
            {corrigindo && <button type="button" onClick={cancelar}>Cancelar correção</button>}
          </div>
          <Rascunho situacao={situacao} corrigindo={corrigindo} />
        </form>
        <section className="registradas" aria-labelledby="titulo-veiculos">
          <h2 id="titulo-veiculos">Veículos registrados</h2>
          {falhou && <Erro texto="Não foi possível carregar os veículos." repetir={carregar} />}
          {!veiculos && !falhou && <p>Carregando…</p>}
          {veiculos?.length === 0 && <p>Nenhum veículo ainda.</p>}
          <ul className="avisos">
            {(veiculos || []).map((v) => (
              <li key={v.id}>
                <div>
                  <h3>{v.name}</h3>
                  <p>{[v.type, v.plate && `placa ${v.plate}`, v.passengers && `${v.passengers} lugares`].filter(Boolean).join(", ")}</p>
                </div>
                <div className="acoes">
                  <button type="button" onClick={() => corrigir(v)}>Corrigir<span className="oculto">: {v.name}</span></button>
                  <button type="button" onClick={() => apagar(v)}>Apagar<span className="oculto">: {v.name}</span></button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
};
