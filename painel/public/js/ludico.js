'use strict';

/* ---------- narrador, conquistas e comemoração ---------- */
const CONQUISTAS = {
  'primeiro-passo': { ico: '🌱', nome: 'Primeiro passo', desc: 'Expandiu um recurso da hierarquia.', xp: 10 },
  explorador: { ico: '🧭', nome: 'Explorador', desc: 'Deixou todos os recursos à vista.', xp: 20 },
  'primeira-missao': { ico: '🚀', nome: 'Primeira missão', desc: 'Concluiu uma execução.', xp: 30 },
  bibliotecario: { ico: '📚', nome: 'Bibliotecário', desc: 'Viu um agente consultar uma base RAG.', xp: 15 },
  ajudante: { ico: '🐝', nome: 'Bom ajudante', desc: 'Viu uma tarefa chegar a um subagente.', xp: 15 },
  conselheiro: { ico: '🤝', nome: 'Conselheiro', desc: 'Acompanhou uma equipe multiagentes.', xp: 20 },
  guardiao: { ico: '🚧', nome: 'Guardião do portão', desc: 'Aprovou um portão de um workflow.', xp: 20 },
  passo: { ico: '👣', nome: 'Passo a passo', desc: 'Concluiu uma execução no modo passo a passo.', xp: 25 },
  detetive: { ico: '🕵️', nome: 'Detetive', desc: 'Abriu o conteúdo de uma chamada.', xp: 15 },
  real: { ico: '⚡', nome: 'Conexão real', desc: 'Concluiu uma chamada a um LLM de verdade.', xp: 30 },
  poliglota: { ico: '🌐', nome: 'Poliglota', desc: 'Usou 2 ou mais modelos na mesma execução.', xp: 40 },
};
const XP_POR_NIVEL = 100;
const CHAVE_CONQUISTAS = 'painel.conquistas';

const nomeDe = (id) => {
  if (!id) return 'você';
  if (id === 'fabrica') return 'a Fábrica';
  const n = byId(id);
  return n ? n.nome : id;
};
const avaDe = (id) => {
  if (!id) return '🙋';
  if (id === 'fabrica') return '🏭';
  const n = byId(id);
  return n ? TYPES[n.tipo].ava : '🧭';
};

const Lud = {
  ganhas: (() => {
    try {
      return new Set(JSON.parse(store.get(CHAVE_CONQUISTAS) || '[]'));
    } catch {
      return new Set();
    }
  })(),

  xp() {
    return [...this.ganhas].reduce((s, k) => s + (CONQUISTAS[k]?.xp || 0), 0);
  },
  renderXP() {
    const xp = this.xp();
    $('#xpLabel').textContent = `Nível ${1 + Math.floor(xp / XP_POR_NIVEL)} · ${xp} XP`;
  },
  conquista(k) {
    if (this.ganhas.has(k) || !CONQUISTAS[k]) return;
    this.ganhas.add(k);
    store.set(CHAVE_CONQUISTAS, JSON.stringify([...this.ganhas]));
    this.renderXP();
    toast(`${CONQUISTAS[k].ico} Conquista: ${CONQUISTAS[k].nome} (+${CONQUISTAS[k].xp} XP)`, 'ok');
  },
  aoExplorar() {
    if (S.nodes.length && S.visible.size === S.nodes.length) this.conquista('explorador');
  },
  abrirConquistas() {
    const m = $('#modal');
    const itens = Object.entries(CONQUISTAS)
      .map(([k, c]) => {
        const ok = this.ganhas.has(k);
        return `<li class="${ok ? 'ok' : ''}"><span class="ico">${ok ? c.ico : '🔒'}</span><span><b>${c.nome}</b><small>${c.desc}</small></span><span class="xp">+${c.xp} XP</span></li>`;
      })
      .join('');
    m.innerHTML = `<div class="box"><h3>Conquistas (${this.ganhas.size} de ${Object.keys(CONQUISTAS).length})</h3><ul class="achv">${itens}</ul><div class="row-btns" style="justify-content:flex-end"><button class="btn" id="mFechar">Fechar</button></div></div>`;
    m.hidden = false;
    $('#mFechar').onclick = () => (m.hidden = true);
  },

  // Cada evento do motor vira uma frase em linguagem simples.
  aoEvento(e) {
    const de = `<b>${esc(nomeDe(e.from))}</b>`,
      para = `<b>${esc(nomeDe(e.to))}</b>`;
    const tipoDestino = byId(e.to)?.tipo;
    if (e.type === 'handoff') {
      if (tipoDestino === 'subagente') this.conquista('ajudante');
      if (tipoDestino === 'multiagentes') this.conquista('conselheiro');
      this.narrar('✉️', `${de} entregou um envelope para ${para}: ${esc(clip(e.text, 90))}`);
    } else if (e.type === 'retorno') {
      this.narrar('✅', `${de} devolveu o resultado para ${para}.`);
    } else if (e.type === 'consulta') {
      if (tipoDestino === 'rag') this.conquista('bibliotecario');
      this.narrar('🔎', `${de} consultou ${para}: ${esc(e.text)}.`);
    } else if (e.type === 'portao') {
      this.narrar('🚧', `Portão! A execução parou e espera sua aprovação no painel à direita.`);
    } else if (e.type === 'erro') {
      this.narrar('⚠️', esc(clip(e.text, 140)));
    } else if (e.type === 'info' && e.from) {
      this.narrar(avaDe(e.from), `${de}: ${esc(clip(e.text, 110))}`);
    }
  },
  narrar(ava, html) {
    $('#narAva').textContent = ava;
    $('#narTxt').innerHTML = html;
  },
  narrarBoasVindas() {
    this.narrar(
      '🧭',
      `Clique no <b>+</b> do domínio para ver quem ele chama, ou assista à <b>Demonstração</b>, sem custo.`,
    );
  },
  aoTerminar(r) {
    const modelos = new Set(r.calls.filter((c) => c.ok && c.provider !== 'sim').map((c) => c.alvo));
    if (modelos.size) this.conquista('real');
    if (modelos.size >= 2) this.conquista('poliglota');
    if (r.status === 'ok') {
      this.conquista('primeira-missao');
      if (r.usouPasso) this.conquista('passo');
      this.narrar('🎉', `Missão concluída: <b>${r.calls.length} chamada(s)</b> em ${fmtMs(r.t1)}. Clique na linha do tempo para abrir qualquer chamada.`);
      this.confete();
    } else if (r.status === 'stopped') {
      this.narrar('⏹️', 'Execução interrompida.');
    }
  },

  confete() {
    if (reduced || document.hidden) return;
    const box = $('#canvasWrap').getBoundingClientRect();
    const tela = document.createElement('canvas');
    tela.className = 'confete';
    tela.width = box.width;
    tela.height = box.height;
    $('#canvasWrap').append(tela);
    const c = tela.getContext('2d');
    const cores = ['#1D5FC2', '#0F6B5C', '#E5A541', '#A3233F', '#6B3FB0', '#2D7A3E'];
    const pecas = Array.from({ length: 90 }, () => ({
      x: box.width / 2 + (Math.random() - 0.5) * 120,
      y: box.height * 0.32,
      vx: (Math.random() - 0.5) * 9,
      vy: -Math.random() * 8 - 2,
      r: Math.random() * 6,
      vr: (Math.random() - 0.5) * 0.4,
      cor: cores[Math.floor(Math.random() * cores.length)],
    }));
    const t0 = performance.now();
    (function passo(t) {
      const p = (t - t0) / 1800;
      c.clearRect(0, 0, tela.width, tela.height);
      for (const q of pecas) {
        q.vy += 0.22;
        q.x += q.vx;
        q.y += q.vy;
        q.r += q.vr;
        c.save();
        c.globalAlpha = Math.max(0, 1 - p);
        c.translate(q.x, q.y);
        c.rotate(q.r);
        c.fillStyle = q.cor;
        c.fillRect(-4, -3, 8, 6);
        c.restore();
      }
      if (p < 1) requestAnimationFrame(passo);
      else tela.remove();
    })(t0);
  },
};

/* ---------- ritmo: velocidade e passo a passo ---------- */
function passo(texto) {
  const r = S.run;
  if (!r || !$('#optStep').checked) return Promise.resolve();
  // Com a execução já parada, o aviso de abort não dispara de novo e a promessa ficaria presa.
  if (r.abort.signal.aborted) return Promise.reject(abortErr());
  r.usouPasso = true;
  Lud.narrar('⏸️', `<b>Próximo:</b> ${esc(texto)}`);
  $('#btnNext').hidden = false;
  return new Promise((ok, falha) => {
    const item = { ok };
    r.fila.push(item);
    r.abort.signal.addEventListener(
      'abort',
      () => {
        $('#btnNext').hidden = true;
        falha(abortErr());
      },
      { once: true },
    );
  });
}
function proximoPasso() {
  const r = S.run;
  const item = r && r.fila.shift();
  if (!item) return;
  if (!r.fila.length) $('#btnNext').hidden = true;
  item.ok();
}
$('#btnNext').onclick = proximoPasso;
$('#btnDemo').onclick = () => demonstrar();
$('#btnXP').onclick = () => Lud.abrirConquistas();
$$('[data-speed]').forEach((b) =>
  b.addEventListener('click', () => {
    S.speed = +b.dataset.speed;
    $$('[data-speed]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  }),
);
document.addEventListener('keydown', (e) => {
  if (e.code !== 'Space' || $('#btnNext').hidden) return;
  if (e.target.closest('input,textarea,select,button,[role=button]')) return;
  e.preventDefault();
  proximoPasso();
});
