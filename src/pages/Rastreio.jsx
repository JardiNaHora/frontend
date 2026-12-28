import React, { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import L from "leaflet";
import { useOutletContext } from "react-router";
import { Erro } from "../components/Erro";
import { Folha } from "../components/Folha";
import { Fonte } from "../components/Fonte";
import { Linha } from "../components/Linha";
import { ListaDoDia } from "../components/ListaDoDia";
import { dataCurta, dataPorExtenso } from "../services/datas";
import { agoraNoCampus, canceladasAntes, DESTINOS, faltam, horariosDoDia, proximoHorario, somarDias } from "../services/horarios";
import { esquecer, guardar, ler } from "../services/local";
import { CAMPUS, METRO } from "../services/mapa";
import { AVENIDAS, RIO, RUAS, TRILHO } from "../services/ruas";
import { useOcorrencias } from "../services/ocorrencias";
import { buscarPosicao, ehAtual, haQuanto, horaDaPosicao, lugarDoOnibus } from "../services/posicao";
import { simularHorario, useHorarioSimulado } from "../services/relogio";
import { buscarFrota, naRua, situacaoDoVeiculo } from "../services/veiculos";

const INTERVALO = 2000;
const INTERVALO_DA_FROTA = 10000;
const LONGE = 3000; // metros: daí em diante, a pessoa não cabe em um mapa útil do trajeto
const PARADAS = [
  { nome: "IFCE Maracanaú", em: CAMPUS, lado: "bottom", recuo: [-14, 12] },
  { nome: "Estação Virgílio Távora", em: METRO, lado: "top", recuo: [44, -12] },
];
const ONIBUS = `<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M8 18h38q6 0 7 6l3 13v9H8z" fill="#ffd23f"/><path d="M13 23h9v10h-9zm13 0h9v10h-9zm13 0h7l3 10H39z" fill="#0b5128"/><circle cx="20" cy="46" r="6" fill="#fff"/><circle cx="45" cy="46" r="6" fill="#fff"/></svg>`;
const LUGAR = { METRO: "o metrô", CAMPUS: "o campus" };

// O desenho das ruas fica embaixo das imagens do mapa e não recebe toque.
const DESENHO = [["rio", RIO, 9], ["rua", RUAS, 3], ["avenida", AVENIDAS, 7], ["trilho", TRILHO, 3]];
const CREDITO = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const nomeDoDia = (dia, hoje) => {
  if (dia === hoje) return "hoje";
  if (dia === somarDias(hoje, 1)) return "amanhã";
  return `${dataPorExtenso(dia).split(",")[0]}, ${dataCurta(dia)}`;
};
// A hora fica em destaque; o dia vem embaixo, menor.
const diaDaViagem = (horario, hoje) => {
  if (horario.agora) return `até ${horario.fim}`;
  return `${nomeDoDia(horario.dia, hoje)}, até ${horario.fim}`;
};
const SETAS = [["cima", 0, -1, "↑"], ["a esquerda", -1, 0, "←"], ["a direita", 1, 0, "→"], ["baixo", 0, 1, "↓"]];

// "11:40 cancelada" ou "11:40 e 15:30 canceladas". O dia só aparece quando não é hoje.
const textoDasCanceladas = (canceladas, hoje) => {
  if (!canceladas.length) return "";
  const horas = canceladas.map((h) => (h.dia === hoje ? h.inicio : `${dataCurta(h.dia)}, ${h.inicio}`));
  return `${new Intl.ListFormat("pt-BR").format(horas)} ${horas.length === 1 ? "cancelada" : "canceladas"}`;
};
const SIMULADA = "Posição simulada, em linha direta. Não é um veículo real.";
// A idade da posição, contada a cada segundo. Fica fora do anúncio do leitor de tela, que repetiria sem parar.
const Idade = ({ posicao, perdida }) => {
  const [, contar] = useState(0);
  useEffect(() => { const relogio = setInterval(() => contar((n) => n + 1), 1000); return () => clearInterval(relogio); }, []);
  const lugar = lugarDoOnibus(posicao);
  if (posicao.momento === null) return <p>{lugar}. {posicao.simulated && SIMULADA}</p>;
  if (perdida || !ehAtual(posicao)) return <p><b>Última posição às {horaDaPosicao(posicao)}</b>, {haQuanto(posicao)}: {lugar.toLowerCase()}. {posicao.simulated && SIMULADA}</p>;
  if (posicao.simulated) return <p>{lugar}, {haQuanto(posicao)}. {SIMULADA}</p>;
  return <p>{posicao.destination && `${lugar}. `}<b>Ao vivo</b>, {haQuanto(posicao)}.</p>;
};
const icone = () => L.divIcon({ html: ONIBUS, className: "onibus", iconSize: [48, 48] });

export const Rastreio = ({ demonstracao }) => {
  const caixa = useRef(null);
  const { ocorrencias, falhou: semOcorrencias, carregar } = useOcorrencias();
  const [posicao, setPosicao] = useState(null);
  const [ultima, setUltima] = useState(null);
  const [respondeu, setRespondeu] = useState(false);
  const [falhou, setFalhou] = useState(false);
  const [ruas, setRuas] = useState(() => ler("ruas") === true);
  // Em tela larga há lugar para o convite já aberto; no celular ele cobriria o mapa.
  const [convite, setConvite] = useState(() => Boolean(window.matchMedia?.("(min-width: 960px)").matches));
  const [frota, setFrota] = useState([]);
  const [eu, setEu] = useState(null);
  const estadoDaSessao = useSelector((state) => state.sessao.estado);
  const dentro = estadoDaSessao === "dentro";
  const semServidor = estadoDaSessao === "erro";
  const reabrir = useOutletContext()?.abrir;
  const [semFundo, setSemFundo] = useState(false);
  const [setas, setSetas] = useState(false);
  const [coberto, setCoberto] = useState(false);
  const mapaRef = useRef(null);
  const onibusRef = useRef(null);
  const fundoRef = useRef(null);
  const botaoRuas = useRef(null);
  const euRef = useRef(null);
  const pedidoDeLugar = useRef(0);
  const simulado = useHorarioSimulado();

  useEffect(() => {
    const mapa = L.map(caixa.current, { scrollWheelZoom: false, zoomControl: false, zoomSnap: 0.5 });
    L.control.zoom({ position: "topright", zoomInTitle: "Aproximar", zoomOutTitle: "Afastar" }).addTo(mapa);
    // O trajeto inteiro cabe na parte do mapa que o painel do celular não cobre.
    const enquadrar = () => {
      const painel = window.matchMedia?.("(min-width: 960px)").matches ? 0 : document.querySelector(".puxador")?.offsetHeight || 56;
      mapa.fitBounds([CAMPUS, METRO], { paddingTopLeft: [50, 56], paddingBottomRight: [caixa.current.clientWidth < 340 ? 110 : 76, 50 + painel], animate: false });
      mapa.mexeu = false;
    };
    enquadrar();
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
    mapa.createPane("desenho").style.zIndex = 150;
    for (const [nome, linhas, weight] of DESENHO)
      L.polyline(linhas, { pane: "desenho", className: `desenho-${nome}`, weight, interactive: false, attribution: CREDITO }).addTo(mapa);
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
        if (dados) setUltima(dados);
        setRespondeu(true);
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
      fundoRef.current = null;
      euRef.current = null;
      mapa.remove();
    };
  }, []);

  // O servidor voltou: entra de novo sem esperar o toque, e insiste enquanto só parte dele responde.
  useEffect(() => {
    if (!semServidor || !respondeu || falhou || !reabrir) return undefined;
    reabrir();
    const relogio = setInterval(reabrir, INTERVALO_DA_FROTA);
    return () => clearInterval(relogio);
  }, [semServidor, respondeu, falhou, reabrir]);

  // As imagens das ruas vêm de outro site, que recebe o IP: só depois de a pessoa pedir. A escolha fica no aparelho.
  useEffect(() => {
    if (!ruas) return undefined;
    const fundo = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: CREDITO,
    });
    // Avisa só quando nenhum pedaço do mapa chegou.
    let chegou = false;
    fundo.on("tileload", () => { chegou = true; setSemFundo(false); });
    fundo.on("tileerror", () => { if (!chegou) setSemFundo(true); });
    fundo.addTo(mapaRef.current);
    fundoRef.current = fundo;
    return () => { fundo.remove(); fundoRef.current = null; setSemFundo(false); };
  }, [ruas]);
  const recarregarFundo = () =>
    new Promise((pronto) => {
      fundoRef.current.once("load", pronto);
      setTimeout(pronto, 10000);
      fundoRef.current.redraw();
    });
  const mostrarRuas = () => {
    guardar("ruas", true);
    setRuas(true);
    setConvite(false);
    botaoRuas.current.focus({ preventScroll: true }); // o botão usado some
  };
  const alternarRuas = () => {
    if (!ruas) return setConvite(!convite);
    esquecer("ruas");
    return setRuas(false);
  };

  // Os outros veículos. Quem não entrou não pode ver a lista.
  useEffect(() => {
    if (!dentro) return undefined;
    let ativo = true;
    const buscar = () => { if (!document.hidden) buscarFrota().then((lista) => { if (ativo) setFrota(lista); }, () => {}); };
    buscar();
    const relogio = setInterval(buscar, INTERVALO_DA_FROTA);
    return () => { ativo = false; clearInterval(relogio); };
  }, [dentro]);
  // O da posição principal já está no mapa.
  const principal = posicao?.vehicleId;
  useEffect(() => {
    if (!principal) return undefined;
    const outros = frota.filter((v) => naRua(v) && v.vehicleId !== principal).map((v) =>
      L.marker([v.latitude, v.longitude], { icon: icone(), keyboard: false, alt: v.vehicleName })
        .bindTooltip(v.vehicleName, { permanent: true, direction: "top", offset: [0, -26] })
        .addTo(mapaRef.current));
    return () => outros.forEach((marca) => marca.remove());
  }, [frota, principal]);

  // A posição da pessoa não sai do aparelho: nenhum pedido a leva.
  const ondeEstou = () => {
    const este = ++pedidoDeLugar.current;
    euRef.current?.remove();
    euRef.current = null;
    if (eu && !eu.falhou) return setEu(null);
    if (!navigator.geolocation) return setEu({ falhou: true, texto: "Este navegador não informa onde você está." });
    setEu({ texto: "Procurando você…" });
    return navigator.geolocation.getCurrentPosition(({ coords }) => {
      const mapa = mapaRef.current;
      if (!mapa || este !== pedidoDeLugar.current) return;
      const em = [coords.latitude, coords.longitude];
      const metros = Math.min(...PARADAS.map((parada) => mapa.distance(em, parada.em)));
      if (metros > LONGE) {
        setEu({ texto: `Você está a ${Math.round(metros / 1000)} km do trajeto, fora deste mapa.` });
        return;
      }
      euRef.current = L.circleMarker(em, { radius: 9, color: "#fff", weight: 3, fillColor: "#12261a", fillOpacity: 1, interactive: false })
        .bindTooltip("Você", { permanent: true, direction: "top", offset: [0, -10] }).addTo(mapa);
      mapa.mexeu = true;
      mapa.fitBounds([CAMPUS, METRO, em], { paddingTopLeft: [50, 56], paddingBottomRight: [130, 106], animate: false });
      setEu({ texto: "Você está no mapa. Sua posição fica só neste aparelho." });
    }, (falha) => {
      if (este !== pedidoDeLugar.current) return;
      setEu({ falhou: true, texto: falha.code === 1 ? "O navegador não deixou ver onde você está. Você pode mudar isso nas permissões do site." : "Não foi possível achar onde você está. Tente de novo." });
    }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
  };

  // "em 1 h 10 min" conta mesmo quando nenhuma posição chega.
  const [, contar] = useState(0);
  useEffect(() => { const relogio = setInterval(() => contar((n) => n + 1), INTERVALO_DA_FROTA); return () => clearInterval(relogio); }, []);
  const agora = agoraNoCampus();
  const primeiro = proximoHorario(agora, ocorrencias);
  // A posição simulada anda o dia todo: fora das viagens, ela não aparece. Uma posição real aparece sempre.
  const semSinal = respondeu && !posicao;
  const parado = (semSinal || Boolean(posicao?.simulated)) && !primeiro?.agora;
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
        icon: icone(),
        keyboard: false,
        alt: "Jardineira",
      }).addTo(mapaRef.current);
  }, [posicao, parado]);

  let estado = "Procurando a Jardineira";
  if (falhou) estado = "O servidor não respondeu. Tentando de novo";
  else if (parado) estado = "Sem viagem agora";
  else if (semSinal) estado = "Sem sinal do ônibus";
  else if (posicao) {
    // Entre uma viagem e outra do mesmo horário, o ônibus faz o caminho contrário: está voltando.
    const voltando = primeiro?.agora && !proximoHorario(agora, ocorrencias, posicao.destination)?.agora;
    const lugar = LUGAR[posicao.destination];
    estado = lugar ? `${voltando ? "Voltando" : "Indo"} para ${lugar}` : lugarDoOnibus(posicao);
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
          {parado && !falhou && <p>O ônibus aparece no mapa durante as viagens.</p>}
          {semSinal && !parado && !falhou && <p>Há viagem prevista agora, mas a posição não está chegando. Siga os horários.</p>}
          {semSinal && !parado && !falhou && ultima && <Idade posicao={ultima} perdida />}
          {posicao && !parado && <Idade posicao={posicao} perdida={falhou} />}
          {falhou && posicao && !parado && <p>O mapa mostra a última posição recebida.</p>}
          {semFundo && <Erro texto="O fundo do mapa não carregou. As paradas continuam no lugar certo." repetir={recarregarFundo} />}
          {demonstracao && parado && !simulado && (
            <button type="button" className="ver" onClick={() => simularHorario(true)}>Ver em funcionamento</button>
          )}
          {semOcorrencias && <Erro texto="Não foi possível conferir se há viagens canceladas ou extras." repetir={carregar} />}
          {semServidor && <Erro texto="Horários previstos. Não foi possível conferir se há viagens canceladas ou extras." repetir={reabrir} />}
          <h2>Próximas viagens</h2>
          <dl id="saidas">
            {["METRO", "CAMPUS"].map((destino) => {
              const horario = proximoHorario(agora, ocorrencias, destino);
              const depois = horario?.agora && proximoHorario(agora, ocorrencias, destino, true);
              const hoje = horario && !horario.agora && horario.dia === agora.dia;
              const canceladas = textoDasCanceladas(canceladasAntes(agora, ocorrencias, destino, horario?.agora), agora.dia);
              return (
                <div key={destino} className={horario && ehPrimeiro(horario, horario.dia) ? "primeiro" : ""}>
                  <dt>{DESTINOS[destino]}</dt>
                  <dd>{horario ? <><b className="hora">{horario.agora ? "Agora" : horario.inicio}</b> {diaDaViagem(horario, agora.dia)}</> : "Sem viagens nos próximos dias"}{hoje && <b className="a-mais">{faltam(horario.inicio, agora.hora)}</b>}{depois && <b className="a-mais">Depois, {depois.dia === agora.dia ? "" : `${nomeDoDia(depois.dia, agora.dia)}, `}{depois.inicio}</b>}{canceladas && <b className="cancelada">{canceladas}</b>}</dd>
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
            <button type="button" aria-label="Mostrar onde eu estou" aria-pressed={Boolean(eu && !eu.falhou)} onClick={ondeEstou}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21s-6-6.2-6-11a6 6 0 0 1 12 0c0 4.8-6 11-6 11z" /><circle cx="12" cy="10" r="2" /></svg>
            </button>
            <button type="button" ref={botaoRuas} className="ruas" aria-pressed={ruas} aria-expanded={ruas ? undefined : convite} onClick={alternarRuas}>Ruas</button>
          </div>
          <div className="sobre-mapa">
            <p role="status" className={eu ? "recado" : "oculto"}>{eu?.texto}</p>
            {convite && !ruas && (
              <div className="recado">
                <p>O mapa completo vem do OpenStreetMap, que recebe o seu IP.</p>
                <button type="button" onClick={mostrarRuas}>Mostrar o mapa completo</button>
              </div>
            )}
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
      <div className="rodape">
        {frota.length > 0 && (
          <section aria-labelledby="titulo-frota">
            <h2 id="titulo-frota">Ônibus</h2>
            <ul className="frota">
              {frota.map((v) => <li key={v.vehicleId}><b>{v.vehicleName}</b>{v.vehiclePlate && `, placa ${v.vehiclePlate}`}: {situacaoDoVeiculo(v)}</li>)}
            </ul>
          </section>
        )}
        <small className="privacidade">
          O mapa completo vem do OpenStreetMap, que recebe o seu endereço IP quando você pede para vê-lo.{" "}
          <a href="https://osmfoundation.org/wiki/Privacy_Policy">Política de privacidade</a>
        </small>
      </div>
    </div>
  );
};
