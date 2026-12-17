/** Contas das telas Domingo e Congelador (puras, testadas em domingo-tela.test.ts). */
import type { Lote, UnidadePorcao } from '../../comum/tipos.js';

/** Tempo que falta, "14:32" (ou "1:05:00" acima de uma hora). */
export function relogio(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const seg = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${seg}` : `${String(m).padStart(2, '0')}:${seg}`;
}

const PLURAL: Record<UnidadePorcao, string> = { cubo: 'cubos', pote: 'potes', saco: 'sacos', fatia: 'fatias', unidade: 'unidades' };
/** "6 cubos", "1 pote". */
export const comUnidade = (n: number, u: UnidadePorcao): string => `${n} ${n === 1 ? u : PLURAL[u]}`;
/** Só a palavra, para o rótulo embaixo do número. */
export const palavraDaUnidade = (n: number, u: UnidadePorcao): string => (n === 0 ? 'acabou' : n === 1 ? u : PLURAL[u]);

/** "20/12". */
export const ddmm = (data: string): string => `${data.slice(8, 10)}/${data.slice(5, 7)}`;

/** "9h40" no horário do aparelho. */
export const hora = (iso: string): string => {
  const d = new Date(iso);
  return `${d.getHours()}h${String(d.getMinutes()).padStart(2, '0')}`;
};

export interface NoCongelador {
  receitaId: number;
  nome: string;
  total: number;
  unidade: UnidadePorcao;
  lotes: Lote[];
  /** A data mais antiga de feitura e o vencimento mais próximo. */
  feitaEm: string;
  venceEm: string | null;
}

/** Junta os lotes por receita, na ordem do nome. */
export function porReceita(lotes: Lote[]): NoCongelador[] {
  const m = new Map<number, NoCongelador>();
  for (const l of lotes) {
    const x = m.get(l.receitaId) ?? { receitaId: l.receitaId, nome: l.nome, total: 0, unidade: l.unidade, lotes: [], feitaEm: l.feitaEm, venceEm: l.venceEm };
    x.total += l.quantidade;
    x.lotes.push(l);
    if (l.feitaEm < x.feitaEm) x.feitaEm = l.feitaEm;
    if (l.venceEm && (!x.venceEm || l.venceEm < x.venceEm)) x.venceEm = l.venceEm;
    m.set(l.receitaId, x);
  }
  return [...m.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}
