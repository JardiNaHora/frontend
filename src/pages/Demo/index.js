import React, { useEffect, useRef, useState } from "react";
import axios from "axios";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "./styles.css";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const INTERVAL = 2000;

const CAMPUS = [-3.871737, -38.612374];
const METRO = [-3.867573, -38.619985];
const STOPS = [
  { name: "IFCE Maracanaú", at: CAMPUS, side: "left" },
  { name: "Estação Virgílio Távora", at: METRO, side: "right" },
];

const VAN = `<svg viewBox="0 0 104 58" width="52" height="29" aria-hidden="true"><path d="M6 8a6 6 0 0 1 6-6h74q9 0 11 9l5 22v13H6z" fill="#b3261e"/><path d="M13 10h16v15H13zm21 0h16v15H34zm21 0h16v15H55zm21 0h10q4 0 5 4l3 11H76z" fill="#fff"/><circle cx="27" cy="47" r="10" fill="#1d2634"/><circle cx="80" cy="47" r="10" fill="#1d2634"/></svg>`;

const DESTINATIONS = {
  METRO: "Indo para a estação Virgílio Távora",
  CAMPUS: "Indo para o IFCE Maracanaú",
};

const fromApi = () =>
  axios.get(BACKEND_URL + "/position").then(({ data }) => data);

export const Demo = ({ getPosition = fromApi, serverless = false }) => {
  const box = useRef(null);
  const [position, setPosition] = useState(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const map = L.map(box.current, { scrollWheelZoom: false });
    map.fitBounds([CAMPUS, METRO], { padding: [48, 48] });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    for (const { name, at, side } of STOPS) {
      L.circleMarker(at, {
        radius: 9,
        color: "#1d2634",
        weight: 4,
        fillColor: "#fff",
        fillOpacity: 1,
        interactive: false,
      })
        .bindTooltip(name, { permanent: true, direction: side, offset: [side === "left" ? -10 : 10, 0] })
        .addTo(map);
    }

    let van = null;
    const update = async () => {
      if (document.hidden) return;
      try {
        const data = await getPosition();
        const at = [data.lat, data.lng];
        if (van) van.setLatLng(at);
        else
          van = L.marker(at, {
            icon: L.divIcon({ html: VAN, className: "van", iconSize: [52, 29] }),
            keyboard: false,
            alt: "Jardineira",
          }).addTo(map);
        setPosition(data);
        setFailed(false);
      } catch {
        setFailed(true);
      }
    };
    update();
    const intervalId = setInterval(update, INTERVAL);
    return () => {
      clearInterval(intervalId);
      map.remove();
    };
  }, [getPosition]);

  let status = "Procurando a Jardineira. A primeira resposta pode demorar.";
  if (failed) status = "O servidor não respondeu. Tentando de novo.";
  else if (position)
    status = DESTINATIONS[position.destination] || "A Jardineira está em movimento";

  return (
    <main className="demo">
      <header>
        <h1>JardiNaHora</h1>
        <p>A Jardineira leva quem estuda no IFCE Maracanaú até o metrô.</p>
      </header>
      <div className="demo-estado">
        <p role="status">{status}</p>
        {position?.simulated && (
          <p>Demonstração: a posição é simulada e segue em linha direta, sem acompanhar as ruas.</p>
        )}
      </div>
      <div className="demo-mapa" ref={box} role="region" aria-label="Mapa da Jardineira" />
      {serverless ? (
        <footer>
          <p>
            Esta página não pede login, não usa a sua localização e não grava cookies. O fundo do
            mapa vem do OpenStreetMap, que recebe o endereço IP de quem acessa (
            <a href="https://osmfoundation.org/wiki/Privacy_Policy">política de privacidade</a>). A
            hospedagem também registra acessos.
          </p>
          <a href="https://github.com/JardiNaHora">Ver o código no GitHub</a>
        </footer>
      ) : (
        <a href="/login">Entrar no painel</a>
      )}
    </main>
  );
};
