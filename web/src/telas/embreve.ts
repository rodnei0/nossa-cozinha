/** Domingo e Congelador chegam na entrega 4. Até lá, a aba explica o que vem. */
import { html, icone } from '../html.js';
import type { Tela } from '../main.js';

const TEXTOS = {
  domingo: {
    titulo: 'Domingo', icone: 'panela' as const,
    texto: 'O roteiro do preparo, com o que vai na pressão, na airfryer e no fogão ao mesmo tempo, timers e o passo atual em destaque.',
  },
  congelador: {
    titulo: 'Congelador', icone: 'floco' as const,
    texto: 'O estoque de porções com data e prazo, o aviso do que vence e "montar refeição com o que tem".',
  },
};

export const telaEmBreve = (qual: keyof typeof TEXTOS): Tela => async (alvo) => {
  const t = TEXTOS[qual];
  alvo.innerHTML = html`
    <header class="topo"><div><p class="sobre">Em breve</p><h1>${t.titulo}</h1></div></header>
    <section class="cartao em-breve">
      ${icone(t.icone, 40)}
      <p style="font-size:15px;font-weight:700">Chega na próxima etapa do app.</p>
      <p class="sobre" style="line-height:1.5">${t.texto}</p>
      <p class="sobre" style="line-height:1.5">Os passos de cada receita já estão no banco de receitas.</p>
      <a class="botao claro" href="#/receitas">Ver receitas</a>
    </section>`.texto;
};
