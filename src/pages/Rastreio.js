import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import L from "leaflet";
import api from "../services/api";
import { dataPorExtenso } from "../services/datas";
import { agoraNoCampus, DESTINOS, proximoHorario } from "../services/horarios";

const INTERVALO = 2000;
const CAMPUS = [-3.871737, -38.612374];
const METRO = [-3.867573, -38.619985];
const PARADAS = [
  { nome: "IFCE Maracanaú", em: CAMPUS, lado: "left", recuo: [-14, 0] },
  { nome: "Estação Virgílio Távora", em: METRO, lado: "right", recuo: [14, -20] },
];
const ONIBUS = `<svg viewBox="0 0 104 58" width="60" height="33" aria-hidden="true"><path d="M6 8a6 6 0 0 1 6-6h74q9 0 11 9l5 22v13H6z" fill="#B3261E" stroke="#fff" stroke-width="3"/><path d="M13 10h16v15H13zm21 0h16v15H34zm21 0h16v15H55zm21 0h10q4 0 5 4l3 11H76z" fill="#fff"/><circle cx="27" cy="47" r="10" fill="#12261A"/><circle cx="80" cy="47" r="10" fill="#12261A"/></svg>`;
const INDO = {
  METRO: "Indo para o metrô",
  CAMPUS: "Indo para o campus",
};

const quando = (horario, hoje) => {
  if (horario.agora) return `Agora, até ${horario.fim}`;
  if (horario.dia === hoje) return `Hoje, a partir das ${horario.inicio}`;
  return `${dataPorExtenso(horario.dia)}, a partir das ${horario.inicio}`;
};

const buscarPosicao = () => api.get("/position").then(({ data }) => data);

export const Rastreio = () => {
  const caixa = useRef(null);
  const ocorrencias = useSelector((state) => state.ocorrencias);
  const [posicao, setPosicao] = useState(null);
  const [falhou, setFalhou] = useState(false);

  useEffect(() => {
    const mapa = L.map(caixa.current, { scrollWheelZoom: false, zoomControl: false });
    L.control.zoom({ position: "bottomleft", zoomInTitle: "Aproximar", zoomOutTitle: "Afastar" }).addTo(mapa);
    mapa.fitBounds([CAMPUS, METRO], { padding: [56, 56] });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(mapa);
    for (const { nome, em, lado, recuo } of PARADAS) {
      L.circleMarker(em, { radius: 10, color: "#0B5128", weight: 5, fillColor: "#fff", fillOpacity: 1, interactive: false })
        .bindTooltip(nome, { permanent: true, direction: lado, offset: recuo })
        .addTo(mapa);
    }
    let onibus = null;
    let ativo = true;
    const atualizar = async () => {
      if (document.hidden) return;
      try {
        const dados = await buscarPosicao();
        if (!ativo) return;
        const em = [dados.lat, dados.lng];
        if (onibus) onibus.setLatLng(em);
        else
          onibus = L.marker(em, {
            icon: L.divIcon({ html: ONIBUS, className: "onibus", iconSize: [60, 33] }),
            keyboard: false,
            alt: "Jardineira",
          }).addTo(mapa);
        setPosicao(dados);
        setFalhou(false);
      } catch {
        if (ativo) setFalhou(true);
      }
    };
    atualizar();
    const relogio = setInterval(atualizar, INTERVALO);
    return () => {
      ativo = false;
      clearInterval(relogio);
      mapa.remove();
    };
  }, []);

  let estado = "Procurando a Jardineira";
  if (falhou) estado = "O servidor não respondeu. Tentando de novo";
  else if (posicao) estado = INDO[posicao.destination] || "A Jardineira está a caminho";

  const agora = agoraNoCampus();
  return (
    <div className="rastreio">
      <div className="mapa" ref={caixa} role="region" aria-label="Mapa com a posição da Jardineira" />
      <section className="placa">
        <h1><span role="status">{estado}</span></h1>
        {posicao?.simulated && !falhou && (
          <p>Posição simulada, em linha direta. Não é um veículo real.</p>
        )}
        <h2>Próximas viagens</h2>
        <dl>
          {Object.entries(DESTINOS).map(([destino, nome]) => {
            const horario = proximoHorario(agora, ocorrencias, destino);
            return (
              <div key={destino}>
                <dt>{nome}</dt>
                <dd>{horario ? quando(horario, agora.dia) : "Sem viagens nos próximos dias"}</dd>
              </div>
            );
          })}
        </dl>
        <small>Horários do projeto, de 2023. Confira os atuais com o campus.</small>
        <small>
          O mapa vem do OpenStreetMap, que recebe o seu endereço IP.{" "}
          <a href="https://osmfoundation.org/wiki/Privacy_Policy">Política de privacidade</a>
        </small>
      </section>
    </div>
  );
};
