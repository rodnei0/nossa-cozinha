/**
 * Datas da semana, sempre como texto AAAA-MM-DD (sem fuso no meio das contas).
 * Funções puras; testes em web/src/datas.test.ts.
 */
import type { Dia } from './tipos.js';

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

/** Data de hoje (AAAA-MM-DD) no fuso da casa. */
export function dataNoFuso(fuso: string, agora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).format(agora);
}

const emUtc = (data: string) => new Date(`${data}T12:00:00Z`);
const paraTexto = (d: Date) => d.toISOString().slice(0, 10);

export const ehData = (v: unknown): v is string =>
  typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && paraTexto(emUtc(v)) === v;

export function somaDias(data: string, dias: number): string {
  const d = emUtc(data);
  d.setUTCDate(d.getUTCDate() + dias);
  return paraTexto(d);
}

/** 0 = domingo ... 6 = sábado. */
export const diaDaSemana = (data: string): number => emUtc(data).getUTCDay();

/** A segunda-feira da semana da data (domingo pertence à semana que termina nele). */
export function segundaDe(data: string): string {
  const d = diaDaSemana(data);
  return somaDias(data, d === 0 ? -6 : 1 - d);
}

/** A semana que se planeja agora: a que começa na próxima segunda. */
export const proximaSegunda = (data: string): string => somaDias(segundaDe(data), 7);

export const ehSegunda = (data: string): boolean => ehData(data) && diaDaSemana(data) === 1;

/** Data de um dia da grade (1 = segunda). */
export const dataDoDia = (segunda: string, dia: Dia): string => somaDias(segunda, dia - 1);

/** Dia da grade de uma data, ou null no fim de semana. */
export function diaDaGrade(data: string): Dia | null {
  const d = diaDaSemana(data);
  return d >= 1 && d <= 5 ? (d as Dia) : null;
}

/** "21 a 25 de dezembro" ou "29 de dezembro a 2 de janeiro". */
export function textoDaSemana(segunda: string): string {
  const ini = emUtc(segunda);
  const fim = emUtc(somaDias(segunda, 4));
  if (ini.getUTCMonth() === fim.getUTCMonth()) return `${ini.getUTCDate()} a ${fim.getUTCDate()} de ${MESES[fim.getUTCMonth()]}`;
  return `${ini.getUTCDate()} de ${MESES[ini.getUTCMonth()]} a ${fim.getUTCDate()} de ${MESES[fim.getUTCMonth()]}`;
}

/** "Quinta, 17 de dezembro". */
export function textoDoDia(data: string): string {
  const d = emUtc(data);
  return `${DIAS_SEMANA[d.getUTCDay()]}, ${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
}

/** "20 de dezembro". */
export function textoCurto(data: string): string {
  const d = emUtc(data);
  return `${d.getUTCDate()} de ${MESES[d.getUTCMonth()]}`;
}

/**
 * Domingos seguidos com o preparo feito. `feitas` são as segundas das semanas com `domingo_feito_em`
 * (o domingo de preparo é o da véspera da segunda). Conta para trás a partir da semana atual ou,
 * se o domingo de hoje já foi feito, da próxima.
 */
export function sequenciaDeDomingos(feitas: string[], hoje: string): number {
  const set = new Set(feitas);
  let s = [proximaSegunda(hoje), segundaDe(hoje)].find((x) => set.has(x));
  let n = 0;
  while (s && set.has(s)) { n++; s = somaDias(s, -7); }
  return n;
}

/** Soma meses (dia 31 + 1 mês cai no último dia do mês seguinte). */
export function somaMeses(data: string, meses: number): string {
  const [a, m, d] = data.split('-').map(Number) as [number, number, number];
  const alvo = new Date(Date.UTC(a, m - 1 + meses, 1));
  const ultimo = new Date(Date.UTC(alvo.getUTCFullYear(), alvo.getUTCMonth() + 1, 0)).getUTCDate();
  alvo.setUTCDate(Math.min(d, ultimo));
  return alvo.toISOString().slice(0, 10);
}
