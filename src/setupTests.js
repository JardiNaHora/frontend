// O Jest carrega este arquivo antes de cada arquivo de teste.
// Todo teste começa em uma terça-feira, para o resultado não depender do dia em que ele roda.
import { irPara, TERCA } from "./dataDosTestes";

irPara(TERCA);
beforeEach(() => irPara(TERCA));
