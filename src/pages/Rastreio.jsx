import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import api from "../services/api";
import { Erro } from "../components/Erro";
import { Folha } from "../components/Folha";
import { Fonte } from "../components/Fonte";
import { Linha } from "../components/Linha";
import { ListaDoDia } from "../components/ListaDoDia";
import { dataCurta, dataPorExtenso } from "../services/datas";
import { agoraNoCampus, DESTINOS, horariosDoDia, proximoHorario } from "../services/horarios";
import { CAMPUS, METRO } from "../services/mapa";
import { useOcorrencias } from "../services/ocorrencias";
import { simularHorario, useHorarioSimulado } from "../services/relogio";

const INTERVALO = 2000;
const PARADAS = [
  { nome: "IFCE Maracanaú", em: CAMPUS, lado: "bottom", recuo: [-14, 12] },
  { nome: "Estação Virgílio Távora", em: METRO, lado: "top", recuo: [44, -12] },
];
const ONIBUS = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 18h38q6 0 7 6l3 13v9H8z" fill="#ffd23f"/><path d="M13 23h9v10h-9zm13 0h9v10h-9zm13 0h7l3 10H39z" fill="#0b5128"/><circle cx="20" cy="46" r="6" fill="#fff"/><circle cx="45" cy="46" r="6" fill="#fff"/></svg>`;
const LUGAR = { METRO: "o metrô", CAMPUS: "o campus" };

// A hora fica em destaque; o dia vem embaixo, menor.
const diaDaViagem = (horario, hoje) => {
  if (horario.agora) return `até ${horario.fim}`;
  if (horario.dia === hoje) return `hoje, até ${horario.fim}`;
  return `${dataPorExtenso(horario.dia).split(",")[0]}, ${dataCurta(horario.dia)}, até ${horario.fim}`;
};
const SETAS = [["cima", 0, -1, "↑"], ["a esquerda", -1, 0, "←"], ["a direita", 1, 0, "→"], ["baixo", 0, 1, "↓"]];

const buscarPosicao = () => api.get("/position").then(({ data }) => data);

export const Rastreio = ({ demonstracao }) => {
  const caixa = useRef(null);
  const { ocorrencias, falhou: semOcorrencias, carregar } = useOcorrencias();
  const [posicao, setPosicao] = useState(null);
  const [falhou, setFalhou] = useState(false);
  const [semFundo, setSemFundo] = useState(false);
  const [setas, setSetas] = useState(false);
  const [coberto, setCoberto] = useState(false);
  const mapaRef = useRef(null);
  const onibusRef = useRef(null);
  const simulado = useHorarioSimulado();

  useEffect(() => {
    const mapa = L.map(caixa.current, { scrollWheelZoom: false, zoomControl: false, zoomSnap: 0.5 });
    L.control.zoom({ position: "topright", zoomInTitle: "Aproximar", zoomOutTitle: "Afastar" }).addTo(mapa);
    // O trajeto inteiro cabe na parte do mapa que o painel do celular não cobre.
    const enquadrar = () => {
      const painel = window.matchMedia?.("(min-width: 960px)").matches ? 0 : 56;
      mapa.fitBounds([CAMPUS, METRO], { paddingTopLeft: [50, 56], paddingBottomRight: [76, 50 + painel], animate: false });
      mapa.mexeu = false;
    };
    enquadrar();
    const fundo = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    });
    // Avisa só quando nenhum pedaço do mapa chegou.
    let chegou = false;
    fundo.on("tileload", () => { chegou = true; setSemFundo(false); });
    fundo.on("tileerror", () => { if (!chegou) setSemFundo(true); });
    fundo.addTo(mapa);
    mapa.recarregarFundo = () =>
      new Promise((pronto) => {
        fundo.once("load", pronto);
        setTimeout(pronto, 10000);
        fundo.redraw();
      });
    mapa.enquadrar = enquadrar;
    mapaRef.current = mapa;
    mapa.attributionControl.setPosition("bottomleft").setPrefix(false);
    mapa.on("dragstart", () => { mapa.mexeu = true; });
    const vigia = window.ResizeObserver && new ResizeObserver(() => { if (!mapaRef.current || !caixa.current?.clientWidth) return; mapa.invalidateSize({ animate: false }); if (!mapa.mexeu) enquadrar(); });
    vigia?.observe(caixa.current);
    // Um dedo na vertical rola a página; na horizontal, move o mapa. Dois dedos movem e ampliam o mapa.
    const elemento = caixa.current;
    let dedo = null;
    const tocou = (e) => {
      if (e.touches.length > 1) { mapa.mexeu = true; if (e.cancelable) e.preventDefault(); }
      dedo = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    };
    const arrastou = (e) => {
      if (e.touches.length > 1) { if (e.cancelable) e.preventDefault(); return; }
      if (!dedo) return;
      if (dedo.pagina === undefined) dedo.pagina = Math.abs(e.touches[0].clientY - dedo.y) > Math.abs(e.touches[0].clientX - dedo.x);
      if (dedo.pagina) e.stopPropagation();
    };
    elemento.addEventListener("touchstart", tocou, { passive: false });
    elemento.addEventListener("touchmove", arrastou, { passive: false });
    for (const { nome, em, lado, recuo } of PARADAS) {
      L.circleMarker(em, { radius: 10, color: "#0B5128", weight: 5, fillColor: "#fff", fillOpacity: 1, interactive: false })
        .bindTooltip(nome, { permanent: true, direction: lado, offset: recuo })
        .addTo(mapa);
    }
    let ativo = true;
    const atualizar = async () => {
      if (document.hidden) return;
      try {
        const dados = await buscarPosicao();
        if (!ativo) return;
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
      vigia?.disconnect();
      elemento.removeEventListener("touchstart", tocou);
      elemento.removeEventListener("touchmove", arrastou);
      mapaRef.current = null;
      onibusRef.current = null;
      mapa.remove();
    };
  }, []);

  const agora = agoraNoCampus();
  const primeiro = proximoHorario(agora, ocorrencias);
  // A posição simulada anda o dia todo: fora das viagens, ela não aparece. Uma posição real aparece sempre.
  const parado = Boolean(posicao?.simulated) && !primeiro?.agora;
  useEffect(() => {
    if (!posicao || parado) {
      onibusRef.current?.remove();
      onibusRef.current = null;
      return;
    }
    const em = [posicao.lat, posicao.lng];
    if (onibusRef.current) onibusRef.current.setLatLng(em);
    else
      onibusRef.current = L.marker(em, {
        icon: L.divIcon({ html: ONIBUS, className: "onibus", iconSize: [48, 48] }),
        keyboard: false,
        alt: "Jardineira",
      }).addTo(mapaRef.current);
  }, [posicao, parado]);

  let estado = "Procurando a Jardineira";
  if (falhou) estado = "O servidor não respondeu. Tentando de novo";
  else if (parado) estado = "Sem viagem agora";
  else if (posicao) {
    // Entre uma viagem e outra do mesmo horário, o ônibus faz o caminho contrário: está voltando.
    const voltando = primeiro?.agora && !proximoHorario(agora, ocorrencias, posicao.destination)?.agora;
    const lugar = LUGAR[posicao.destination];
    estado = lugar ? `${voltando ? "Voltando" : "Indo"} para ${lugar}` : "A Jardineira está a caminho";
  }

  const mover = (x, y) => {
    const semMovimento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    mapaRef.current.mexeu = true;
    mapaRef.current.panBy([x * 90, y * 90], { animate: !semMovimento });
  };
  const ehPrimeiro = (h, dia) => primeiro?.dia === dia && primeiro.inicio === h.inicio && primeiro.destino === h.destino;
  const dia = primeiro?.dia || agora.dia;
  const situacao = (h) => {
    if (h.cancelado) return ["cancelado", "Cancelado"];
    if (ehPrimeiro(h, dia)) return ["proximo", primeiro.agora ? "Agora" : "Próximo"];
    if (dia === agora.dia && h.fim <= agora.hora) return ["passou", "já passou"];
    return ["", h.extra ? "extra" : ""];
  };
  return (
    <div className="rastreio">
      <div className="cheia">
        <section className="placa" aria-label="Onde está e quando sai">
          <h1><span role="status">{estado}</span></h1>
          <Linha posicao={parado ? null : posicao} />
          {posicao?.simulated && !falhou && (
            <p>{parado ? "O ônibus aparece no mapa durante as viagens." : "Posição simulada, em linha direta. Não é um veículo real."}</p>
          )}
          {falhou && posicao && !parado && <p>O mapa mostra a última posição recebida.</p>}
          {semFundo && <Erro texto="O fundo do mapa não carregou. As paradas continuam no lugar certo." repetir={() => mapaRef.current.recarregarFundo()} />}
          {demonstracao && parado && !simulado && (
            <button type="button" className="ver" onClick={() => simularHorario(true)}>Ver em funcionamento</button>
          )}
          {semOcorrencias && <Erro texto="Não foi possível conferir se há viagens canceladas ou extras." repetir={carregar} />}
          <h2>Próximas viagens</h2>
          <dl id="saidas">
            {["METRO", "CAMPUS"].map((destino) => {
              const horario = proximoHorario(agora, ocorrencias, destino);
              return (
                <div key={destino} className={horario && ehPrimeiro(horario, horario.dia) ? "primeiro" : ""}>
                  <dt>{DESTINOS[destino]}</dt>
                  <dd>{horario ? <><b className="hora">{horario.agora ? "Agora" : horario.inicio}</b> {diaDaViagem(horario, agora.dia)}</> : "Sem viagens nos próximos dias"}</dd>
                </div>
              );
            })}
          </dl>
          <small><Fonte /></small>
        </section>
        <div className="palco" {...(coberto ? { inert: "" } : {})}>
          <div className="mapa" ref={caixa} role="region" aria-label="Mapa com a posição da Jardineira" />
          <div className="controles">
            <button type="button" aria-label="Mostrar o trajeto inteiro" onClick={() => mapaRef.current.enquadrar()}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" /><path d="M12 2v5M12 17v5M2 12h5M17 12h5" /></svg>
            </button>
            <button type="button" aria-label="Setas para mover o mapa" aria-expanded={setas} onClick={() => setSetas(!setas)}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" /></svg>
            </button>
          </div>
          {setas && (
            <div className="setas" role="group" aria-label="Mover o mapa">
              {SETAS.map(([nome, x, y, sinal]) => <button key={nome} type="button" aria-label={`Mover para ${nome}`} onClick={() => mover(x, y)}>{sinal}</button>)}
            </div>
          )}
        </div>
        <Folha titulo={`Viagens de ${dia === agora.dia ? "hoje" : `${dataPorExtenso(dia).split(",")[0]}, ${dataCurta(dia)}`}`} aoAbrir={setCoberto}>
          <ListaDoDia horarios={horariosDoDia(dia, ocorrencias)} situacao={situacao} />
        </Folha>
      </div>
      <small className="privacidade">
        O mapa vem do OpenStreetMap, que recebe o seu endereço IP.{" "}
        <a href="https://osmfoundation.org/wiki/Privacy_Policy">Política de privacidade</a>
      </small>
    </div>
  );
};
