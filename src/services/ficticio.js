// Respostas da demonstração. Pessoas, veículo e viagens são inventados; nada sai do navegador.
import { simulate } from "./simulacao";
import { agoraNoCampus, diaDaSemana, proximoHorario, somarDias } from "./horarios";
import { horaAtual } from "./relogio";
import { daApi as paraOPainel } from "./ocorrencias";

const viagensDeExemplo = () => {
  const { dia } = agoraNoCampus();
  return Array.from({ length: 90 }, (_, i) => somarDias(dia, -1 - i))
    .filter((data) => ![0, 6].includes(diaDaSemana(data)))
    .map((data, i) => ({
      id: data,
      date: `${data}T12:00:00Z`,
      startTime: `${data}T07:00:00Z`,
      endTime: `${data}T22:00:00Z`,
      version: 0,
      driver: ["Carlos Exemplo", "Rita Exemplo"][i % 2],
      vehicle: "Jardineira 1",
      numberOfTrips: 20 + (i % 3),
      distanceTraveled: 2 * (20 + (i % 3)),
    }));
};

const avisos = () => [
    ["A Jardineira está chegando", "Ela está perto da estação Virgílio Távora.", 3, false],
    ["A Jardineira saiu do campus", "Ela está indo para a estação Virgílio Távora.", 9, false],
    ["A Jardineira chegou ao campus", "Ela está no IFCE Maracanaú.", 1440, true],
  ].map(([title, message, minutos, read], i) => ({
    id: String(i + 1), title, message, read, minutos,
  }));

const iso = (texto) => texto.slice(0, 10).split("/").reverse().join("-");

export function respostasFicticias() {
  const lista = avisos();
  const ocorrencias = [];
  const veiculos = [
    { id: "v1", name: "Jardineira 1", type: "Ônibus", plate: "AAA0A00", passengers: 40, version: 0 },
    { id: "v2", name: "Jardineira 2", type: "Micro-ônibus", plate: "BBB0B00", passengers: 30, version: 0 },
  ];
  const apagados = [];
  // As viagens de exemplo mudam com o dia; por cima delas, ficam as registradas, corrigidas e apagadas na tela.
  const mudadas = new Map();
  const viagensApagadas = new Map();
  const viagens = () => [...viagensDeExemplo().filter((v) => !mudadas.has(v.id)), ...[...mudadas.values()].filter(Boolean)];
  const viagem = ({ driver, vehicle, date, startTime, endTime, numberOfTrips, distanceTraveled }) => {
    const instante = (texto) => `${iso(texto)}T${texto.slice(11, 16)}:00Z`;
    return { driver, vehicle, numberOfTrips, distanceTraveled, date: instante(date), startTime: instante(startTime), endTime: instante(endTime) };
  };
  const papeis = { "rita@exemplo.test": ["USER"], "ana@exemplo.test": ["USER", "ADMIN"] };
  const recusar = (status) => { throw Object.assign(new Error("Recusado"), { response: { status } }); };
  // Corrige se ninguém mudou antes, como a API.
  const corrigida = (atual, { version, ...novos }) => {
    if (!atual) recusar(404);
    if (version !== undefined && version !== atual.version) recusar(409);
    return { ...atual, ...novos, version: atual.version + 1 };
  };
  const frota = () => {
    const agora = proximoHorario(agoraNoCampus(), ocorrencias.map(paraOPainel))?.agora;
    return veiculos.map((v) => {
      const { lat, lng } = simulate(Date.now());
      const naRua = v.id === "v1" && agora;
      return { vehicleId: v.id, vehicleName: v.name, vehiclePlate: v.plate, latitude: lat, longitude: lng, status: naRua ? "online" : "offline", secondsSinceLastUpdate: naRua ? 0 : v.id === "v1" ? 7200 : 259200 };
    });
  };
  let numero = 0;
  const rotas = [
    ["get", /^\/home\/auth$/, () => ({ isAuthenticated: true, username: "ana@exemplo.test", roles: [{ authority: "USER" }, { authority: "ADMIN" }] })],
    ["get", /^\/position$/, () => ({ ...simulate(Date.now()), updatedAt: new Date().toISOString(), vehicleId: "v1" })],
    ["get", /unread-count$/, () => lista.filter((a) => !a.read).length],
    ["get", /^\/api\/notifications$/, () => ({ content: lista.map(({ minutos, ...a }) => ({ ...a, sendDate: new Date(horaAtual().getTime() - minutos * 60000).toISOString() })), totalPages: 1 })],
    ["put", /notifications\/(.+)\/read$/, (_, [, id]) => { lista.find((a) => a.id === id).read = true; }],
    ["get", /byDateRange$/, ({ params }) =>
      viagens().filter((v) => v.date.slice(0, 10) >= iso(params.startDate) && v.date.slice(0, 10) <= iso(params.endDate))],
    ["get", /check-register\/(.+)$/, (_, [, email]) => (papeis[email] ? { username: email, roles: papeis[email].map((name) => ({ name })) } : null)],
    ["get", /^\/special-occurrence$/, () => [...ocorrencias]],
    ["get", /^\/special-occurrence\/public$/, () => ocorrencias.map(({ id, reason, createdAt, ...publica }) => publica)],
    ["post", /^\/special-occurrence$/, ({ data }) => {
      numero += 1;
      const nova = { createdAt: `${new Date().toISOString().slice(0, -1)}${String(numero).padStart(3, "0")}Z`, ...JSON.parse(data), id: String(numero) };
      ocorrencias.push(nova);
      ocorrencias.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
      return nova;
    }],
    ["delete", /^\/special-occurrence\/(.+)$/, (_, [, id]) => { ocorrencias.splice(0, ocorrencias.length, ...ocorrencias.filter((o) => o.id !== id)); }],
    ["get", /^\/vehicle\/all\/current-locations$/, () => frota()],
    ["get", /^\/vehicle(\?.*)?$/, () => ({ content: [...veiculos].sort((a, b) => a.name.localeCompare(b.name)), totalPages: 1 })],
    ["get", /^\/vehicle\/(.+)$/, (_, [, id]) => veiculos.find((v) => v.id === id) || recusar(404)],
    ["get", /^\/travel\/([^/?]+)$/, (_, [, id]) => viagens().find((v) => v.id === id) || recusar(404)],
    ["post", /^\/vehicle$/, ({ data }) => { numero += 1; const novo = { ...JSON.parse(data), id: `n${numero}`, version: 0 }; veiculos.push(novo); return novo; }],
    ["put", /^\/vehicle\/(.+)$/, ({ data }, [, id]) => {
      const i = veiculos.findIndex((v) => v.id === id);
      veiculos[i < 0 ? veiculos.length : i] = corrigida(veiculos[i], JSON.parse(data));
      return veiculos[i];
    }],
    ["delete", /^\/vehicle\/(.+)$/, (_, [, id]) => { const i = veiculos.findIndex((v) => v.id === id); if (i < 0) recusar(404); apagados.push(...veiculos.splice(i, 1)); }],
    ["post", /^\/vehicle\/(.+)\/restore$/, (_, [, id]) => { const i = apagados.findIndex((v) => v.id === id); if (i < 0) recusar(404); veiculos.push(...apagados.splice(i, 1)); }],
    ["post", /^\/travel$/, ({ data }) => { numero += 1; const nova = { ...viagem(JSON.parse(data)), id: `n${numero}`, version: 0 }; mudadas.set(nova.id, nova); return nova; }],
    ["put", /^\/travel\/(.+)$/, ({ data }, [, id]) => {
      const pedido = JSON.parse(data);
      const nova = corrigida(viagens().find((v) => v.id === id), { ...viagem(pedido), version: pedido.version });
      mudadas.set(id, nova);
      return nova;
    }],
    ["delete", /^\/travel\/(.+)$/, (_, [, id]) => { const v = viagens().find((v) => v.id === id) || recusar(404); viagensApagadas.set(id, v); mudadas.set(id, null); }],
    ["post", /^\/travel\/(.+)\/restore$/, (_, [, id]) => { if (!viagensApagadas.has(id)) recusar(404); mudadas.set(id, viagensApagadas.get(id)); }],
    ["post", /^\/user\/(.+)\/(.+)$/, (_, [, email, papel]) => { papeis[email] = [...new Set([...papeis[email] || [], papel])]; }],
    ["delete", /^\/user\/(.+)\/(.+)$/, (_, [, email, papel]) => {
      if (papel === "ADMIN" && !Object.keys(papeis).some((e) => e !== email && papeis[e].includes("ADMIN"))) recusar(409);
      papeis[email] = (papeis[email] || []).filter((p) => p !== papel);
    }],
  ];
  return async (config) => {
    for (const [metodo, caminho, resposta] of rotas) {
      const achou = config.method === metodo && decodeURIComponent(config.url).match(caminho);
      if (achou) {
        const data = resposta(config, achou);
        if (data !== null) return { data, status: 200, statusText: "OK", headers: {}, config };
      }
    }
    throw Object.assign(new Error("Não encontrado"), { response: { status: 404 }, config });
  };
}
