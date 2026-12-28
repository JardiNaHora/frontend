import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { useOutletContext } from "react-router";
import { Erro } from "../components/Erro";
import { Fonte } from "../components/Fonte";
import { dataCurta, dataPorExtenso, diaCurto } from "../services/datas";
import { agoraNoCampus, DESTINOS, diaDaSemana, diasUteis, horariosDoDia, proximoHorario, somarDias } from "../services/horarios";
import { useOcorrencias } from "../services/ocorrencias";

const ESPACO = 16;

export const Horarios = () => {
  const { ocorrencias, falhou, carregar } = useOcorrencias();
  const semServidor = useSelector((state) => state.sessao.estado === "erro");
  const reabrir = useOutletContext()?.abrir;
  const agora = agoraNoCampus();
  const semanaAtual = diasUteis(agora.dia);
  const inicial = semanaAtual.includes(agora.dia) ? agora.dia : semanaAtual[0];
  const [dia, setDia] = useState(inicial);
  const semana = diasUteis(dia);
  const proximo = proximoHorario(agora, ocorrencias);

  // Os cinco dias ficam lado a lado em um trilho: arrastar rola o trilho, e o trilho parado escolhe o dia.
  const trilho = useRef(null);
  const espera = useRef(0);
  const arrasto = useRef(null);
  const antes = useRef("");
  const posicao = semana.indexOf(dia);
  useEffect(() => {
    const t = trilho.current;
    const parado = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const mesmaSemana = antes.current === semana[0];
    antes.current = semana[0];
    const irPara = (behavior) => t.scrollTo?.({ left: posicao * (t.clientWidth + ESPACO), behavior });
    irPara(mesmaSemana && !parado ? "smooth" : "auto");
    if (!window.ResizeObserver) return undefined;
    let largura = t.clientWidth;
    const vigia = new ResizeObserver(() => { if (t.clientWidth !== largura) { largura = t.clientWidth; irPara("auto"); } });
    vigia.observe(t);
    return () => vigia.disconnect();
  }, [posicao, semana[0]]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(espera.current), []);

  const rolou = () => {
    clearTimeout(espera.current);
    if (arrasto.current) return;
    espera.current = setTimeout(() => {
      const t = trilho.current;
      const novo = t?.clientWidth && semana[Math.round(t.scrollLeft / (t.clientWidth + ESPACO))];
      if (novo && novo !== dia) setDia(novo);
    }, 120);
  };
  // No toque, quem rola é o navegador. Com o mouse, é preciso acompanhar o arrasto.
  const segurar = (e) => {
    if (e.pointerType !== "mouse" || e.button) return;
    arrasto.current = { x: e.clientX, de: trilho.current.scrollLeft };
    trilho.current.setPointerCapture(e.pointerId);
    trilho.current.classList.add("arrastando");
  };
  const arrastar = (e) => { if (arrasto.current) trilho.current.scrollLeft = arrasto.current.de + arrasto.current.x - e.clientX; };
  const soltar = (e) => {
    if (!arrasto.current) return;
    const andou = arrasto.current.x - e.clientX;
    arrasto.current = null;
    trilho.current.classList.remove("arrastando");
    const novo = semana[posicao + (Math.abs(andou) > 50 ? Math.sign(andou) : 0)] || dia;
    if (novo !== dia) setDia(novo);
    else trilho.current.scrollTo({ left: posicao * (trilho.current.clientWidth + ESPACO), behavior: "smooth" });
  };
  const passo = (quantos) => {
    let novo = somarDias(dia, quantos);
    while ([0, 6].includes(diaDaSemana(novo))) novo = somarDias(novo, quantos);
    setDia(novo);
  };

  const situacao = (h, d) => {
    if (h.cancelado) return ["cancelado", "Cancelado"];
    if (proximo?.dia === d && proximo.inicio === h.inicio && proximo.destino === h.destino) return ["proximo", proximo.agora ? "Agora" : "Próximo"];
    if (d < agora.dia || (d === agora.dia && h.fim <= agora.hora)) return ["passou", "já passou"];
    return ["", ""];
  };

  return (
    <>
      <div className="cabeca">
        <h1>Horários</h1>
        <div className="semana">
          <button type="button" onClick={() => setDia(somarDias(dia, -7))}>Semana anterior</button>
          <button type="button" className="hoje" onClick={() => setDia(inicial)}>Hoje</button>
          <button type="button" onClick={() => setDia(somarDias(dia, 7))}>Próxima semana</button>
        </div>
      </div>
      {falhou && <Erro texto="Não foi possível conferir se há viagens canceladas ou extras." repetir={carregar} />}
      {semServidor && <Erro texto="O servidor não respondeu. Estes são os horários previstos: não foi possível conferir se há viagens canceladas ou extras." repetir={reabrir} />}
      <fieldset className="dias">
        <legend className="oculto">Dia da semana</legend>
        {semana.map((d) => (
          <label key={d}>
            <input type="radio" name="dia" checked={d === dia} onChange={() => setDia(d)} />
            <span>
              <b>{diaCurto(d)}</b>
              {dataCurta(d)}
              <span className="oculto">{d === agora.dia ? ", hoje" : ""}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="dia-atual">
        <button type="button" aria-label="Dia anterior" onClick={() => passo(-1)}>‹</button>
        <p role="status" className="dia">{dataPorExtenso(dia)}{dia === agora.dia ? ", hoje" : ""}</p>
        <button type="button" aria-label="Próximo dia" onClick={() => passo(1)}>›</button>
      </div>
      <div className="trilho" ref={trilho} tabIndex={0} role="group" aria-label="Horários do dia. Arraste para o lado para trocar de dia." onScroll={rolou} onPointerDown={segurar} onPointerMove={arrastar} onPointerUp={soltar} onPointerCancel={soltar}>
        {semana.map((d) => (
          <div key={d} className="quadro" {...(d === dia ? {} : { inert: "", "aria-hidden": true })}>
            {["METRO", "CAMPUS"].map((destino) => (
              <section key={destino}>
                <h2>{DESTINOS[destino]}</h2>
                <ul>
                  {horariosDoDia(d, ocorrencias).filter((h) => h.destino === destino).map((h) => {
                    const [classe, texto] = situacao(h, d);
                    return (
                      <li key={h.inicio + h.fim} className={classe}>
                        <span className="hora">{h.inicio}</span>
                        <span className="ate">
                          até {h.fim}{h.viagens && !h.cancelado && `, ${h.viagens} ${h.viagens === 1 ? "viagem" : "viagens"}`}{h.extra && ", extra"}
                        </span>
                        {/* Nos dias vizinhos, escondidos, a palavra é só desenho: a busca e o leitor de tela acham apenas o dia escolhido. */}
                        {texto && (d === dia ? <b>{texto}</b> : <b data-texto={texto} />)}
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        ))}
      </div>
      <small><Fonte /> Não há viagens no fim de semana.</small>
    </>
  );
};
