import React from "react";
import { dataCompleta } from "../services/datas";
import { somar } from "../services/viagens";

export const Viagens = ({ viagens }) => {
  if (!viagens.length) return <p role="status">Nenhuma viagem nesse período. Escolha outras datas.</p>;
  const total = somar(viagens);
  const dias = new Set(viagens.map((v) => dataCompleta(v.date))).size;
  return (
    <>
      <p role="status" className="resumo">
        <b>{total.viagens}</b> viagens e <b>{total.km} km</b> em <b>{dias}</b> {dias === 1 ? "dia" : "dias"}
      </p>
      <table>
        <caption className="oculto">Viagens por dia</caption>
        <thead>
          <tr><th scope="col">Data</th><th scope="col">Motorista</th><th scope="col">Veículo</th><th scope="col" className="num">Viagens</th><th scope="col" className="num">Km</th></tr>
        </thead>
        <tbody>
          {viagens.map((v) => (
            <tr key={v.id}>
              <th scope="row">{dataCompleta(v.date)}</th>
              <td data-nome="Motorista">{v.driver}</td>
              <td data-nome="Veículo">{v.vehicle}</td>
              <td data-nome="Viagens" className="num">{v.numberOfTrips}</td>
              <td data-nome="Km" className="num">{v.distanceTraveled}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
};
