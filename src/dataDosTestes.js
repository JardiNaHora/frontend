// Só para os testes: muda a data de "agora". O relógio continua andando a partir dela.
const DataReal = Date;

export const TERCA = "2026-12-22T10:30:00-03:00";
export const SABADO = "2026-12-26T10:00:00-03:00";

export const irPara = (texto) => {
  const salto = DataReal.parse(texto) - DataReal.now();
  global.Date = class extends DataReal {
    constructor(...partes) { if (partes.length) super(...partes); else super(DataReal.now() + salto); }
    static now() { return DataReal.now() + salto; }
  };
};
