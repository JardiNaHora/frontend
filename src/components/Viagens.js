import React from "react";
import { dataCompleta } from "../services/datas";
import { somar } from "../services/viagens";

export const Viagens = ({ viagens, children }) => {
  if (!viagens.length) return <p role="status">Nenhuma viagem nesse período. Escolha outras datas.</p>;
  const total = somar(viagens);
  const dias = new Set(viagens.map((v) => dataCompleta(v.date))).size;
  return (
    <>
      <p role="status" className="resumo">
        <b>{total.viagens}</b> viagens e <b>{total.km} km</b> em <b>{dias}</b> {dias === 1 ? "dia" : "dias"}
      </p>
      {children}
      <table role="table">
        <caption className="oculto">Viagens por dia</caption>
        <thead>
          <tr role="row"><th role="columnheader" scope="col">Data</th><th role="columnheader" scope="col">Motorista</th><th role="columnheader" scope="col">Veículo</th><th role="columnheader" scope="col" className="num">Viagens</th><th role="columnheader" scope="col" className="num">Km</th></tr>
        </thead>
        <tbody>
          {viagens.map((v) => (
            <tr role="row" key={v.id}>
              <th role="rowheader" scope="row">{dataCompleta(v.date)}</th>
              <td role="cell" data-nome="Motorista">{v.driver}</td>
              <td role="cell" data-nome="Veículo">{v.vehicle}</td>
              <td role="cell" data-nome="Viagens" className="num">{v.numberOfTrips}</td>
              <td role="cell" data-nome="Km" className="num">{v.distanceTraveled}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
};
