// Respostas da demonstração. Pessoas, veículo e viagens são inventados; nada sai do navegador.
import { simulate } from "./simulacao";
import { agoraNoCampus, diaDaSemana, somarDias } from "./horarios";

const viagens = () => {
  const { dia } = agoraNoCampus();
  return Array.from({ length: 90 }, (_, i) => somarDias(dia, -1 - i))
    .filter((data) => ![0, 6].includes(diaDaSemana(data)))
    .map((data, i) => ({
      id: data,
      date: `${data}T12:00:00Z`,
      driver: ["Carlos Exemplo", "Rita Exemplo"][i % 2],
      vehicle: "Jardineira 1",
      numberOfTrips: 20 + (i % 3),
      distanceTraveled: 2 * (20 + (i % 3)),
    }));
};

const avisos = () => {
  const { dia } = agoraNoCampus();
  return [
    ["A Jardineira está chegando", "Ela está perto da estação Virgílio Távora.", 0, false],
    ["A Jardineira saiu do campus", "Ela está indo para a estação Virgílio Távora.", 0, false],
    ["A Jardineira chegou ao campus", "Ela está no IFCE Maracanaú.", 1, true],
  ].map(([title, message, dias, read], i) => ({
    id: String(i + 1), title, message, read, sendDate: `${somarDias(dia, -dias)}T12:0${i}:00Z`,
  }));
};

const iso = (texto) => texto.slice(0, 10).split("/").reverse().join("-");

export function respostasFicticias() {
  const lista = avisos();
  const ocorrencias = [];
  let numero = 0;
  const rotas = [
    ["get", /^\/home\/auth$/, () => ({ isAuthenticated: true, username: "ana@exemplo.test", roles: [{ authority: "USER" }, { authority: "ADMIN" }] })],
    ["get", /^\/position$/, () => simulate(Date.now())],
    ["get", /unread-count$/, () => lista.filter((a) => !a.read).length],
    ["get", /^\/api\/notifications$/, () => ({ content: lista.map((a) => ({ ...a })), totalPages: 1 })],
    ["put", /notifications\/(.+)\/read$/, (_, [, id]) => { lista.find((a) => a.id === id).read = true; }],
    ["get", /byDateRange$/, ({ params }) =>
      viagens().filter((v) => v.date.slice(0, 10) >= iso(params.startDate) && v.date.slice(0, 10) <= iso(params.endDate))],
    ["get", /check-register\/(.+)$/, (_, [, email]) => (email === "rita@exemplo.test" ? { username: email } : null)],
    ["get", /^\/special-occurrence$/, () => [...ocorrencias]],
    ["post", /^\/special-occurrence$/, ({ data }) => {
      numero += 1;
      const nova = { createdAt: `${new Date().toISOString().slice(0, -1)}${String(numero).padStart(3, "0")}Z`, ...JSON.parse(data), id: String(numero) };
      ocorrencias.push(nova);
      ocorrencias.sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
      return nova;
    }],
    ["delete", /^\/special-occurrence\/(.+)$/, (_, [, id]) => { ocorrencias.splice(0, ocorrencias.length, ...ocorrencias.filter((o) => o.id !== id)); }],
    ["post", /^\/(vehicle|user\/.+)$/, () => ({})],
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
