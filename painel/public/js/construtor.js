'use strict';

/* ---------- construir no mapa: paleta, posições e ligações arrastadas ---------- */
const ARQ_CANVAS = 'canvas.json';
const LIMIAR_ARRASTE = 5;
const CLIQUE_DUPLO_MS = 350;
const NOME_NOVO = {
  dominio: 'Novo domínio',
  orquestrador: 'Novo orquestrador',
  multiagentes: 'Nova formação',
  workflow: 'Novo workflow',
  agente: 'Novo agente',
  subagente: 'Novo subagente',
  skill: 'Nova skill',
  rag: 'Nova base RAG',
};
const gAcoes = $('#gAcoes');
const mapaRascunho = $('#mapaRascunho');
const caixaMapa = $('#caixaMapa');
const paleta = $('#paleta');

/* ---------- posições escolhidas à mão: ficam em canvas.json, dentro do pacote ---------- */
function lerPosicoes(files) {
  try {
    const pos = JSON.parse(files[ARQ_CANVAS] || '{}').posicoes;
    const validas = Object.entries(objeto(pos) ? pos : {}).filter(([, p]) => Number.isFinite(p?.x) && Number.isFinite(p?.y));
    return Object.fromEntries(validas);
  } catch {
    return {};
  }
}
function gravarPosicoes() {
  const posicoes = Object.fromEntries(S.nodes.filter((n) => S.fixos[n.id]).map((n) => [n.id, S.fixos[n.id]]));
  if (Object.keys(posicoes).length) S.files[ARQ_CANVAS] = `${JSON.stringify({ posicoes }, null, 2)}\n`;
  else delete S.files[ARQ_CANVAS];
  S.sujo = true;
  renderEstadoSalvo();
}
function fixarPosicao(id, p = S.pos[id]) {
  S.fixos[id] = { x: Math.round(p.x), y: Math.round(p.y) };
  S.pos[id] = { ...S.fixos[id] };
  gravarPosicoes();
}
function reorganizar() {
  S.fixos = {};
  gravarPosicoes();
  animateLayout(rootId());
}

/* ---------- paleta ---------- */
// Os botões são criados uma vez só. Trocá-los durante um arraste deixaria a cópia presa na tela.
function renderPaleta() {
  if (!paleta.children.length) {
    paleta.innerHTML = TYPE_ORDER.map(
      (t) =>
        `<button class="pal-item" data-tipo="${t}" style="--c:${tcolor(t)}" title="${esc(TYPES[t].papel)}"><span class="ava">${forma(t, 16)}</span><span class="nm">${TYPES[t].label}</span><span class="n"></span></button>`,
    ).join('');
  }
  const qtd = {};
  S.nodes.forEach((n) => (qtd[n.tipo] = (qtd[n.tipo] || 0) + 1));
  paleta.querySelectorAll('[data-tipo]').forEach((b) => (b.querySelector('.n').textContent = qtd[b.dataset.tipo] || 0));
}
const mundo = (cx, cy) => {
  const r = svg.getBoundingClientRect();
  return { x: (cx - r.left - S.view.x) / S.view.k, y: (cy - r.top - S.view.y) / S.view.k };
};
function novoNoMapa(tipo, x, y) {
  if (travado()) return;
  const nome = NOME_NOVO[tipo];
  const id = idLivre(`${TYPES[tipo].p}.${slugify(nome)}`);
  if (tipo === 'dominio' && !byId(S.meta.raiz)) S.meta.raiz = id;
  S.foco = null;
  createNode(tipo, nome, id, null);
  fixarPosicao(id, { x: x - NW / 2, y: y - NH / 2 });
  layout();
  renderAll();
  select(id);
  rtab('insp');
  salvarAoCriar();
}
let arrastoPaleta = null;
let ignorarClique = false;
paleta.addEventListener('pointerdown', (e) => {
  const b = e.target.closest('[data-tipo]');
  if (!b || e.button !== 0) return;
  const r = b.getBoundingClientRect();
  ignorarClique = false;
  arrastoPaleta = { origem: b, tipo: b.dataset.tipo, sx: e.clientX, sy: e.clientY, ox: e.clientX - r.left, oy: e.clientY - r.top, copia: null, dentro: false };
});
// A cópia é o próprio item da barra, para o arraste ter a mesma aparência dos demais.
function criarCopia(a) {
  a.copia = a.origem.cloneNode(true);
  a.copia.classList.add('pal-fantasma');
  a.copia.removeAttribute('data-tipo');
  a.copia.removeAttribute('title');
  a.copia.tabIndex = -1;
  a.copia.setAttribute('aria-hidden', 'true');
  a.copia.style.width = `${a.origem.getBoundingClientRect().width}px`;
  document.body.append(a.copia);
}
// Mover e soltar ficam na janela: o arraste continua mesmo fora da barra.
addEventListener('pointermove', (e) => {
  const a = arrastoPaleta;
  if (!a) return;
  if (!a.copia) {
    if (Math.abs(e.clientX - a.sx) + Math.abs(e.clientY - a.sy) < LIMIAR_ARRASTE) return;
    criarCopia(a);
    ignorarClique = true;
  }
  a.copia.style.transform = `translate(${e.clientX - a.ox}px, ${e.clientY - a.oy}px)`;
  const r = svg.getBoundingClientRect();
  a.dentro = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  caixaMapa.classList.toggle('alvo-soltar', a.dentro);
});
function encerrarArrasto() {
  const a = arrastoPaleta;
  arrastoPaleta = null;
  a?.copia?.remove();
  caixaMapa.classList.remove('alvo-soltar');
  return a;
}
addEventListener('pointerup', (e) => {
  const a = encerrarArrasto();
  // O clique que vem depois do arraste não pode criar outro cartão.
  setTimeout(() => (ignorarClique = false));
  if (!a?.dentro) return;
  const p = mundo(e.clientX, e.clientY);
  novoNoMapa(a.tipo, p.x, p.y);
});
addEventListener('pointercancel', encerrarArrasto);
addEventListener('blur', encerrarArrasto);
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') encerrarArrasto();
});
// Pelo teclado, ou com um clique simples, o cartão entra no centro da área visível.
paleta.addEventListener('click', (e) => {
  const b = e.target.closest('[data-tipo]');
  if (!b || ignorarClique) return;
  const r = svg.getBoundingClientRect();
  const p = mundo(r.left + r.width / 2, r.top + r.height / 2);
  const desvio = (S.nodes.length % 6) * 14;
  novoNoMapa(b.dataset.tipo, p.x + desvio, p.y + desvio);
});

/* ---------- ligar arrastando ---------- */
const LIG = { de: null };
function iniciarLigacao(de) {
  const A = byId(de);
  LIG.de = de;
  gN.classList.add('ligando');
  gN.querySelectorAll('.node').forEach((el) => {
    const m = byId(el.dataset.id);
    if (!m || m.id === de) return;
    const pode = CAN_USE[A.tipo].includes(m.tipo) && !A.usa.includes(m.id);
    el.classList.add(pode ? 'pode' : 'nao');
  });
}
const noSob = (x, y) => document.elementFromPoint(x, y)?.closest?.('.node');
function moverLigacao(e) {
  const o = { x: S.pos[LIG.de].x + NW, y: S.pos[LIG.de].y + alturaDe(LIG.de) / 2 };
  const p = mundo(e.clientX, e.clientY);
  mapaRascunho.setAttribute('d', `M${o.x} ${o.y} C${o.x + 70} ${o.y} ${p.x} ${p.y - 70} ${p.x} ${p.y}`);
  mapaRascunho.style.display = '';
  const sob = noSob(e.clientX, e.clientY);
  gN.querySelectorAll('.node.sobre').forEach((el) => el !== sob && el.classList.remove('sobre'));
  sob?.classList.add('sobre');
}
function limparLigacao() {
  LIG.de = null;
  gN.classList.remove('ligando');
  gN.querySelectorAll('.node').forEach((el) => el.classList.remove('pode', 'nao', 'sobre'));
  mapaRascunho.style.display = 'none';
}
function concluirLigacao(e) {
  const de = LIG.de;
  const alvo = noSob(e.clientX, e.clientY)?.dataset.id;
  limparLigacao();
  if (alvo && alvo !== de) addEdge(de, alvo);
}

/* ---------- ações sobre o que está selecionado ---------- */
function desligarSelecionada() {
  const [a, b] = S.aresta.split('>');
  S.aresta = null;
  removeEdge(a, b);
}
function executarAcao(acao) {
  if (acao === 'editar') abrirEditor(S.sel);
  if (acao === 'excluir') excluirElemento(S.sel);
  if (acao === 'desligar') desligarSelecionada();
}
function selecionarAresta(chave) {
  S.aresta = chave;
  select(null);
}
function renderAcoes() {
  let h = '';
  const p = S.sel && S.pos[S.sel];
  if (p) {
    h += `<g class="acao" data-acao="editar" transform="translate(${p.x + NW - 54} ${p.y - 30})"><title>Editar</title><rect width="24" height="24" rx="6"/><text x="12" y="17">✎</text></g>`;
    h += `<g class="acao perigo" data-acao="excluir" transform="translate(${p.x + NW - 26} ${p.y - 30})"><title>Excluir</title><rect width="24" height="24" rx="6"/><text x="12" y="17">×</text></g>`;
  }
  const linha = S.aresta && gE.querySelector(`[data-toque="${CSS.escape(S.aresta)}"]`);
  if (linha) {
    const m = linha.getPointAtLength(linha.getTotalLength() / 2);
    h += `<g class="acao perigo" data-acao="desligar" transform="translate(${m.x - 12} ${m.y - 12})"><title>Remover a ligação</title><rect width="24" height="24" rx="12"/><text x="12" y="17">×</text></g>`;
  }
  gAcoes.innerHTML = h;
}
document.addEventListener('keydown', (e) => {
  if ((e.key !== 'Delete' && e.key !== 'Backspace') || !$('#modal').hidden || e.target.closest('input,textarea,select')) return;
  const no = e.target.closest('.node')?.dataset.id;
  if (S.aresta) desligarSelecionada();
  else if (no) excluirElemento(no);
});
