// O Vitest carrega este arquivo antes de cada arquivo de teste.
// Todo teste começa em uma terça-feira, para o resultado não depender do dia em que ele roda.
import * as conferencias from "@testing-library/jest-dom/matchers";
import { irPara, TERCA } from "./dataDosTestes";

expect.extend(conferencias);
irPara(TERCA);
beforeEach(() => { irPara(TERCA); localStorage.clear(); });
