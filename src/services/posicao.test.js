import { ehAtual, haQuanto, lugarDoOnibus } from "./posicao";
import { CAMPUS, METRO } from "./mapa";

const entre = (parte) => ({ lat: CAMPUS[0] + (METRO[0] - CAMPUS[0]) * parte, lng: CAMPUS[1] + (METRO[1] - CAMPUS[1]) * parte });

test.each([
  [0, "Perto do campus"], [0.32, "Perto do campus"], [0.35, "No meio do caminho"],
  [0.65, "No meio do caminho"], [0.68, "Perto do metrô"], [1, "Perto do metrô"], [1.5, "Fora do trajeto"], [-1, "Fora do trajeto"],
])("em %s do trajeto, diz %s", (parte, texto) => expect(lugarDoOnibus(entre(parte))).toBe(texto));

test("a posição é atual até 30 segundos, como na API", () => {
  const de = (segundos) => ({ momento: Date.now() - segundos * 1000 });
  expect(ehAtual(de(29))).toBe(true);
  expect(ehAtual(de(31))).toBe(false);
  expect(ehAtual({ momento: null })).toBe(true);
  expect([0, 59, 60, 3599, 7300].map((s) => haQuanto(de(s)))).toEqual(["há 1 s", "há 59 s", "há 1 min", "há 59 min", "há 2 h"]);
});
