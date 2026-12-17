import type { Receita } from '../../comum/tipos.js';
import { Html, html } from './html.js';

/** As do dia a dia (entram nas sugestões) e as para experimentar (novas, ainda não feitas). */
export const doDiaADia = (todas: Receita[]): Receita[] => todas.filter((r) => !r.nova);
export const paraExperimentar = (todas: Receita[]): Receita[] => todas.filter((r) => r.nova);

/** Ingredientes de uma receita nova que nenhuma receita do dia a dia usa: "nunca usei". */
export function ingredientesNovos(r: Receita, todas: Receita[]): Set<number> {
  const usados = new Set(doDiaADia(todas).flatMap((x) => x.itens.map((i) => i.ingredienteId)));
  return new Set(r.itens.filter((i) => !usados.has(i.ingredienteId)).map((i) => i.ingredienteId));
}

/** Grupo da receita na aba "Para experimentar", na ordem do prato. */
export const GRUPOS = ['Proteínas', 'Carboidratos', 'Feijões e grãos', 'Legumes', 'Saladas', 'Lanches da janta', 'Doces'] as const;
export function grupoDaReceita(r: Pick<Receita, 'tipo' | 'papel'>): (typeof GRUPOS)[number] {
  if (r.tipo === 'prato' || r.papel === 'proteina') return 'Proteínas';
  if (r.papel === 'carboidrato') return 'Carboidratos';
  if (r.papel === 'leguminosa') return 'Feijões e grãos';
  if (r.tipo === 'salada') return 'Saladas';
  if (r.tipo === 'lanche') return 'Lanches da janta';
  if (r.tipo === 'doce') return 'Doces';
  return 'Legumes';
}

/** Nome curto da fonte para mostrar: "youtube.com" → "YouTube". */
export function nomeDaFonte(url: string): string {
  let host: string;
  try { host = new URL(url).hostname.replace(/^www\.|^m\./, ''); } catch { return 'Fonte'; }
  const conhecidas: Record<string, string> = {
    'youtube.com': 'YouTube', 'youtu.be': 'YouTube', 'instagram.com': 'Instagram', 'tiktok.com': 'TikTok',
    'panelinha.com.br': 'Panelinha', 'tudogostoso.com.br': 'TudoGostoso', 'receiteria.com.br': 'Receiteria', 'receitasnestle.com.br': 'Receitas Nestlé',
  };
  return conhecidas[host] ?? host;
}

export const abasDeReceitas = (atual: 'todas' | 'experimentar', novas: number): Html => html`<nav class="abas" aria-label="Receitas">
  <a href="#/receitas" ${atual === 'todas' ? html`aria-current="page"` : ''}>Do dia a dia</a>
  <a href="#/experimentar" ${atual === 'experimentar' ? html`aria-current="page"` : ''}>Para experimentar${novas ? ` (${novas})` : ''}</a>
</nav>`;
