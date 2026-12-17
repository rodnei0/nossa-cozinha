/** Domingo: roteiro do preparo com timers por equipamento, passo da vez e finalizar. */
import { somaDias, textoDaSemana, textoDoDia } from '../../../comum/datas.js';
import { passoDaVez } from '../../../comum/regras.js';
import { NOMES_EQUIPAMENTO, type Domingo, type PassoDoRoteiro } from '../../../comum/tipos.js';
import { api } from '../api.js';
import { comUnidade, hora, relogio } from '../domingo-tela.js';
import { html, icone } from '../html.js';
import { mostraErro, redesenha } from './comum.js';

const duracao = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}` : `${min} min`);

export async function telaDomingo(alvo: HTMLElement, [segunda]: string[]): Promise<void> {
  const d = await api<Domingo>(segunda ? `/domingo/${segunda}` : '/domingo');
  const domingo = somaDias(d.segunda, -1);
  const sobre = html`<p class="sobre">${textoDoDia(domingo)} · semana de ${textoDaSemana(d.segunda)}</p>`;
  const setas = html`<div class="setas">
    <a class="icone-botao" href="#/domingo/${somaDias(d.segunda, -7)}" aria-label="Domingo anterior">${icone('voltar')}</a>
    <a class="icone-botao" href="#/domingo/${somaDias(d.segunda, 7)}" aria-label="Próximo domingo">${icone('avancar')}</a></div>`;

  if (d.status === 'rascunho') {
    alvo.innerHTML = html`<header class="topo"><div>${sobre}<h1>Preparo da semana</h1></div>${setas}</header>
      <div class="aviso info">O roteiro sai do cardápio aprovado. <a href="#/semana/${d.segunda}">Montar e aprovar a semana</a></div>`.texto;
    return;
  }
  if (d.status !== 'aprovada') {
    const total = d.porcoes.reduce((s, p) => s + p.quantidade, 0);
    alvo.innerHTML = html`<header class="topo"><div>${sobre}<h1>Domingo feito</h1></div>${setas}</header>
      <section class="cartao destaque-escuro"><span class="chapeu">Preparo concluído${d.domingoFeitoEm ? ` às ${hora(d.domingoFeitoEm)}` : ''}</span>
        <h2>${total} porções guardadas</h2><p>Bom trabalho! A sequência de domingos subiu.</p>
        <a class="botao" href="#/congelador">Ver o congelador</a></section>
      <section class="lista">${d.porcoes.map((p) => html`<div class="item"><span class="nome">${p.nome}</span><span class="qtd-receita">${comUnidade(p.quantidade, p.unidade)}${p.local === 'geladeira' ? ' · geladeira' : ''}</span></div>`)}</section>`.texto;
    return;
  }

  const passos = d.passos;
  const feitos = passos.filter((p) => p.feitoEm).length;
  const rodando = passos.filter((p) => p.inicioEm && !p.feitoEm);
  const atual = passoDaVez(passos);
  const seguintes = passos.filter((p) => !p.feitoEm && !p.inicioEm && p !== atual).slice(0, 3);
  const comecou = passos.map((p) => p.inicioEm ?? p.feitoEm).filter((x): x is string => !!x).sort()[0];
  const total = d.porcoes.reduce((s, p) => s + p.quantidade, 0);
  const temTimer = (p: PassoDoRoteiro) => p.minutos > 0;

  const cartaoTimer = (p: PassoDoRoteiro) => html`<button class="equip" data-concluir="${p.id}" aria-label="Concluir: ${p.texto}">
    <span class="rotulo">${NOMES_EQUIPAMENTO[p.equipamento]}</span><span class="receita">${p.receita}</span>
    <span class="tempo" data-fim="${p.fimEm ?? ''}">${p.fimEm ? relogio(new Date(p.fimEm).getTime() - Date.now()) : ''}</span></button>`;

  alvo.innerHTML = html`
    <header class="topo"><div><p class="sobre">${textoDoDia(domingo)}${comecou ? ` · começou às ${hora(comecou)}` : ''}</p><h1>Preparo da semana</h1></div>${setas}</header>
    <div class="progresso">
      <div class="textos"><span>${feitos === passos.length ? 'Tudo feito' : `Passo ${Math.min(feitos + 1, passos.length)} de ${passos.length}`}</span><span>${total} porções no fim</span></div>
      <div class="barra"><div style="width:${passos.length ? Math.round((feitos / passos.length) * 100) : 0}%;background:var(--laranja)"></div></div>
    </div>
    ${feitos === 0 && !rodando.length ? html`<p class="sobre" style="font-weight:500">Roteiro de ${passos.length} passos, cerca de ${duracao(d.minutosPrevistos)} com a pressão e a airfryer trabalhando juntas.</p>` : ''}
    ${rodando.length ? html`<div class="equipamentos">${rodando.map(cartaoTimer)}</div>` : ''}
    ${atual ? html`<section class="cartao destaque-escuro">
        <span class="chapeu">Agora · passo ${atual.posicao + 1} · ${NOMES_EQUIPAMENTO[atual.equipamento]}</span>
        <h2>${atual.receita}</h2>
        <p>${atual.texto}</p>
        <p class="meta">${atual.minutos} min${atual.podeParalelo ? ' · roda sozinho: inicie o timer e siga para o próximo' : ''}</p>
        ${temTimer(atual) ? html`<button class="botao ${atual.podeParalelo ? '' : 'contorno-claro'}" data-timer="${atual.id}">${icone('relogio', 18)}Iniciar timer de ${atual.minutos} min</button>` : ''}
        <button class="botao ${temTimer(atual) && atual.podeParalelo ? 'contorno-claro' : ''}" data-concluir="${atual.id}">Concluir passo</button>
      </section>`
    : feitos < passos.length ? html`<div class="aviso info">Esperando os timers. Toque no equipamento quando terminar.</div>` : ''}
    ${seguintes.length ? html`<section class="secao-lista"><h2 class="titulo-secao">A seguir</h2>
      ${seguintes.map((p) => html`<div class="proximo"><span class="num">${p.posicao + 1}</span><span><strong>${p.receita}</strong> · ${p.texto}</span></div>`)}</section>` : ''}
    <div class="aviso erro" id="erro" role="alert" hidden></div>
    <button class="botao ${feitos === passos.length ? '' : 'claro'}" id="finalizar">Finalizar o domingo</button>
    <p class="sobre" style="font-weight:500;text-align:center">Ao finalizar, as ${total} porções entram no congelador e o domingo conta na sequência.</p>
    ${feitos ? html`<details class="feitos"><summary>Passos feitos (${feitos})</summary>
      ${passos.filter((p) => p.feitoEm).map((p) => html`<div class="item"><span class="nome">${p.posicao + 1}. ${p.receita}: ${p.texto}</span><button class="botao claro pequeno" data-desfazer="${p.id}">Desfazer</button></div>`)}</details>` : ''}`.texto;

  const erro = alvo.querySelector<HTMLElement>('#erro');
  const muda = async (id: string, corpo: object) => {
    try { await api(`/roteiro/${id}`, 'PATCH', corpo); redesenha(); } catch (e) { mostraErro(erro, (e as Error).message); }
  };
  alvo.addEventListener('click', async (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLButtonElement>('button');
    if (!b) return;
    if (b.dataset.timer) { b.disabled = true; await muda(b.dataset.timer, { timer: true }); }
    else if (b.dataset.concluir) { b.disabled = true; await muda(b.dataset.concluir, { feito: true }); }
    else if (b.dataset.desfazer) { b.disabled = true; await muda(b.dataset.desfazer, { feito: false }); }
    else if (b.id === 'finalizar') {
      const faltam = passos.length - feitos;
      if (faltam && !confirm(`Ainda ${faltam === 1 ? 'falta 1 passo' : `faltam ${faltam} passos`}. Finalizar mesmo assim?`)) return;
      b.disabled = true;
      try { await api(`/domingo/${d.segunda}/finalizar`, 'POST'); redesenha(); } catch (e) { mostraErro(erro, (e as Error).message); b.disabled = false; }
    }
  });

  // Relógios a cada segundo; o roteiro é relido a cada 30 s (o outro celular pode ter mexido).
  const avisados = new Set<string>();
  let contas = 0;
  const relogios = setInterval(() => {
    if (!alvo.isConnected) { clearInterval(relogios); return; }
    for (const el of alvo.querySelectorAll<HTMLElement>('[data-fim]')) {
      if (!el.dataset.fim) continue;
      const falta = new Date(el.dataset.fim).getTime() - Date.now();
      el.textContent = falta > 0 ? relogio(falta) : 'pronto';
      el.classList.toggle('pronto', falta <= 0);
      if (falta <= 0 && !avisados.has(el.dataset.fim)) { avisados.add(el.dataset.fim); navigator.vibrate?.([300, 150, 300]); }
    }
    if (++contas % 30 === 0 && document.visibilityState === 'visible' && !document.activeElement?.closest('details')) redesenha();
  }, 1000);
}

