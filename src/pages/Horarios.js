import React, { useState } from "react";
import { useSelector } from "react-redux";
import { dataCurta, dataPorExtenso, diaCurto } from "../services/datas";
import { agoraNoCampus, DESTINOS, diasUteis, horariosDoDia, proximoHorario, somarDias } from "../services/horarios";

export const Horarios = () => {
  const ocorrencias = useSelector((state) => state.ocorrencias);
  const agora = agoraNoCampus();
  const semanaAtual = diasUteis(agora.dia);
  const [dia, setDia] = useState(semanaAtual.includes(agora.dia) ? agora.dia : semanaAtual[0]);
  const semana = diasUteis(dia);
  const horarios = horariosDoDia(dia, ocorrencias);
  const proximo = proximoHorario(agora, ocorrencias);
  const ehProximo = (h) => proximo?.dia === dia && proximo.inicio === h.inicio && proximo.destino === h.destino;

  return (
    <>
      <h1>Horários</h1>
      <div className="semana">
        <button type="button" onClick={() => setDia(somarDias(dia, -7))}>Semana anterior</button>
        <button type="button" onClick={() => setDia(somarDias(dia, 7))}>Próxima semana</button>
      </div>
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
      <p role="status" className="dia">{dataPorExtenso(dia)}{dia === agora.dia ? ", hoje" : ""}</p>
      <div className="quadro">
        {Object.entries(DESTINOS).map(([destino, nome]) => (
          <section key={destino}>
            <h2>{nome}</h2>
            <ul>
              {horarios.filter((h) => h.destino === destino).map((h) => (
                <li key={h.inicio + h.fim} className={h.cancelado ? "cancelado" : ehProximo(h) ? "proximo" : ""}>
                  <span className="hora">{h.inicio} às {h.fim}</span>
                  <span>
                    {h.cancelado ? "Cancelado" : `${h.viagens} ${h.viagens === 1 ? "viagem" : "viagens"}`}
                    {h.extra && ", extra"}
                  </span>
                  {ehProximo(h) && <b>{proximo.agora ? "Agora" : "Próximo"}</b>}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <small>Horários do projeto, de 2023. Confira os atuais com o campus. Não há viagens no fim de semana.</small>
    </>
  );
};
