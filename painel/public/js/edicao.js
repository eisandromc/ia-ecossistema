'use strict';

/* ---------- edição ---------- */
function addEdge(a, b) {
  if (travado()) return;
  const A = byId(a),
    B = byId(b);
  if (!A || !B) return;
  if (a === b) return toast('Escolha um destino diferente da origem.', 'warn');
  if (A.usa.includes(b)) return toast(`${a} já usa ${b}.`, 'warn');
  if (!CAN_USE[A.tipo].includes(B.tipo))
    return toast(
      `${TYPES[A.tipo].label} não pode chamar ${TYPES[B.tipo].label}. ${TYPES[A.tipo].label} só chama: ${CAN_USE[A.tipo].map((t) => TYPES[t].plural.toLowerCase()).join(', ') || 'ninguém'}.`,
      'crit',
    );
  A.usa.push(b);
  syncUsa(A);
  S.sujo = true;
  // Ligações só aparecem em recursos expandidos; sem isto a nova ficaria invisível.
  S.expanded.add(a);
  acolherSoltos();
  renderSide();
  refreshTree(a, true);
  toast(`Ligação criada: ${a} → ${b}`, 'ok');
}
// Quem ganhou caminho desde a raiz deixa de aparecer como solto, para não sair duas vezes na árvore.
function acolherSoltos() {
  for (const id of [...S.extra]) {
    const caminho = pathTo(id);
    if (!caminho) continue;
    S.extra.delete(id);
    caminho.forEach((x) => S.expanded.add(x));
  }
  // Quem ficou sem nenhum chamador continua no mapa, para poder ser ligado de novo.
  for (const n of S.nodes) if (n.id !== rootId() && !usersOf(n.id).length && !pathTo(n.id)) S.extra.add(n.id);
}
function removeEdge(a, b) {
  const A = byId(a);
  if (!A || travado()) return;
  A.usa = A.usa.filter((x) => x !== b);
  syncUsa(A);
  S.sujo = true;
  acolherSoltos();
  renderGraph();
  renderSide();
}
// Apaga o arquivo do recurso e o que só ele usava: pasta da skill e fontes do RAG.
function removerArquivos(n) {
  const dir = n.tipo === 'skill' ? n.arquivo.replace(/SKILL\.md$/, '') : null;
  const fontes = n.tipo === 'rag' ? listaDe(parseFM(S.files[n.arquivo])?.fontes) : [];
  for (const p of Object.keys(S.files)) if (p === n.arquivo || (dir && p.startsWith(dir))) delete S.files[p];
  const emUso = S.nodes.filter((m) => m.tipo === 'rag').flatMap((m) => listaDe(parseFM(S.files[m.arquivo])?.fontes));
  for (const f of fontes) if (!emUso.includes(f)) delete S.files[f];
}
function deleteNode(id) {
  const n = byId(id);
  if (!n || travado()) return;
  if (id === S.meta.raiz && S.nodes.length > 1)
    return toast('Este domínio é a raiz. Escolha outra raiz em Arquivo → Gerenciar elementos → Propriedades antes de excluir.', 'warn');
  S.nodes = S.nodes.filter((x) => x !== n);
  removerArquivos(n);
  S.sujo = true;
  S.expanded.delete(id);
  S.extra.delete(id);
  delete S.nstate[id];
  for (const m of S.nodes)
    if (m.usa.includes(id)) {
      m.usa = m.usa.filter((x) => x !== id);
      syncUsa(m);
    }
  acolherSoltos();
  delete S.pos[id];
  if (S.fixos[id]) {
    delete S.fixos[id];
    gravarPosicoes();
  }
  S.sel = null;
  renderAll();
  toast(`${id} excluído.`, 'ok');
}
function templateBody(tipo, fill) {
  let b = bodyOf(
    S.files[TYPES[tipo].tpl] || S.kit[TYPES[tipo].tpl] || `# [${TYPES[tipo].label.toUpperCase()}] {{Nome}}\n`,
  );
  if (fill) b = b.replace(/\{\{([^}]*)\}\}/g, (m, x) => fill(x));
  return b;
}
function createNode(tipo, nome, id, parent) {
  const n = { id, tipo, nome, arquivo: '', usa: [] };
  n.arquivo = pathFor(n);
  S.nodes.push(n);
  let body = templateBody(tipo).replace(/^# (\[[^\]]+\] )?.*$/m, (_, rotulo = '') => `# ${rotulo}${nome}`);
  let extra = {};
  if (tipo === 'rag') {
    const f = `70-rag/fontes/${id.slice(4)}.md`;
    extra.fontes = [f];
    S.files[f] =
      `# ${nome} (EXEMPLO — substitua pelo documento real)\n\n**Resumo:** \n**Palavras-chave:** \n\n## Seção 1\n`;
  }
  if (parent) {
    const P = byId(parent);
    if (P && CAN_USE[P.tipo].includes(tipo)) {
      P.usa.push(id);
      syncUsa(P);
    }
  }
  S.files[n.arquivo] = headerFor(n, extra) + body;
  S.sujo = true;
  // Abre o caminho inteiro até o recurso novo: o pai pode estar recolhido.
  const caminho = parent ? pathTo(id) : null;
  if (caminho) caminho.forEach((x) => S.expanded.add(x));
  else if (id !== S.meta.raiz) S.extra.add(id);
  layout();
  return n;
}
const ID_RE = /^[a-z]+\.[a-z0-9]+(-[a-z0-9]+)*$/;
function idLivre(base) {
  let id = base;
  for (let i = 2; byId(id); i++) id = `${base}-${i}`;
  return id;
}
const reDoId = (id) => new RegExp(`(?<![\\w.-])${escRe(id)}(?![\\w-])`, 'g');
const dirDaSkill = (n) => (n.tipo === 'skill' ? n.arquivo.replace(/SKILL\.md$/, '') : null);
// A troca de id alcança as citações em todos os arquivos, menos o histórico de versões.
function renomearNode(antigo, novo) {
  const n = byId(antigo);
  const re = reDoId(antigo);
  const principal = n.arquivo;
  const dir = dirDaSkill(n);
  // O arquivo vai para a pasta padrão do tipo, com o nome do id novo.
  const novoArquivo = pathFor({ tipo: n.tipo, id: novo });
  const novoDir = dirDaSkill({ tipo: n.tipo, arquivo: novoArquivo });
  const destino = (p) => (p === principal ? novoArquivo : dir && p.startsWith(dir) ? novoDir + p.slice(dir.length) : p);
  let citados = 0;
  S.files = Object.fromEntries(
    Object.entries(S.files).map(([p, t]) => {
      if (/(^|\/)CHANGELOG/.test(p) || !/\.(md|ya?ml|json|txt)$/i.test(p) || !re.test(t)) return [destino(p), t];
      re.lastIndex = 0;
      citados++;
      return [destino(p), t.replace(re, novo)];
    }),
  );
  n.id = novo;
  n.arquivo = destino(principal);
  if (n.tipo === 'skill' && parseFM(S.files[n.arquivo])?._name === skillName(antigo))
    S.files[n.arquivo] = comCampoFM(S.files[n.arquivo], 'name', skillName(novo));
  for (const m of S.nodes) m.usa = m.usa.map((u) => (u === antigo ? novo : u));
  if (S.meta.raiz === antigo) S.meta.raiz = novo;
  if (S.sel === antigo) S.sel = novo;
  for (const conjunto of [S.expanded, S.extra]) if (conjunto.delete(antigo)) conjunto.add(novo);
  for (const mapa of [S.pos, S.fixos]) {
    if (mapa[antigo]) mapa[novo] = mapa[antigo];
    delete mapa[antigo];
  }
  if (ESCOLHA.no[antigo]) {
    ESCOLHA.no[novo] = ESCOLHA.no[antigo];
    delete ESCOLHA.no[antigo];
    salvarEscolha();
  }
  S.sujo = true;
  return citados;
}
// A cópia entra com os mesmos chamadores, para já nascer alcançável a partir da raiz.
function duplicarNode(id) {
  const n = byId(id);
  if (!n || travado()) return null;
  const novoId = idLivre(`${n.id}-copia`);
  const nome = `${n.nome} (cópia)`;
  // A cópia nasce na pasta padrão do tipo, mesmo que o original esteja em outra.
  const copia = { ...n, id: novoId, nome, usa: [...n.usa], arquivo: pathFor({ tipo: n.tipo, id: novoId }) };
  const dir = dirDaSkill(n);
  const novoDir = dirDaSkill(copia);
  const re = reDoId(n.id);
  for (const [p, t] of Object.entries(S.files))
    if (p !== n.arquivo && dir && p.startsWith(dir)) S.files[novoDir + p.slice(dir.length)] = t;
  let texto = S.files[n.arquivo].replace(re, novoId);
  if (parseFM(texto)?.nome && !parseFM(texto)._name) texto = comCampoFM(texto, 'nome', yq(nome));
  S.files[copia.arquivo] = texto.replace(new RegExp(`^(#\\s+.*)${escRe(n.nome)}\\s*$`, 'm'), (_, a) => a + nome);
  S.nodes.push(copia);
  for (const u of usersOf(id)) {
    u.usa.push(novoId);
    syncUsa(u);
  }
  S.extra.add(novoId);
  S.sujo = true;
  acolherSoltos();
  const origem = S.fixos[id] || S.pos[id];
  if (origem) fixarPosicao(novoId, { x: origem.x + 34, y: origem.y + 34 });
  layout();
  return copia;
}

/* ---------- validação ---------- */
function validate() {
  const iss = [],
    E = (id, m) => iss.push({ sev: 'e', id, m }),
    W = (id, m) => iss.push({ sev: 'w', id, m });
  const seen = new Set();
  for (const n of S.nodes) {
    if (seen.has(n.id)) E(n.id, 'id duplicado');
    seen.add(n.id);
    if (!ID_RE.test(n.id)) E(n.id, 'id fora do padrão prefixo.nome-em-kebab');
    if (!PREFIX[n.id.split('.')[0]]) E(n.id, 'prefixo desconhecido');
  }
  const root = byId(S.meta.raiz);
  if (!root || root.tipo !== 'dominio')
    E(S.meta.raiz || 'raiz', 'a raiz do manifesto não existe ou não é um domínio');
  for (const n of S.nodes) {
    const t = S.files[n.arquivo];
    if (t == null) {
      E(n.id, 'arquivo não encontrado: ' + n.arquivo);
      continue;
    }
    for (const u of n.usa) {
      const m = byId(u);
      if (!m) E(n.id, `usa "${u}", que não existe`);
      else if (!CAN_USE[n.tipo].includes(m.tipo))
        W(n.id, `${TYPES[n.tipo].label} chamando ${TYPES[m.tipo].label}: fora da matriz de chamadas (${u})`);
    }
    // Pacotes têm vocabulário próprio: seção com outro nome é compatibilidade, não falha.
    for (const nomes of SECTIONS[n.tipo] || []) if (!nomes.some((s) => t.includes(s))) W(n.id, `sem a seção "${nomes[0]}"`);
    if (n.tipo === 'multiagentes' && !/Rodadas m[aá]ximas/i.test(t)) W(n.id, 'sem "Rodadas máximas": o painel usa 2 rodadas');
    if (t.includes('{{')) E(n.id, 'há campos {{…}} por preencher');
    if (t.length > 7500) W(n.id, `${fmtN(t.length)} caracteres (acima de 7.500)`);
    if (n.tipo === 'rag') {
      const f = fontesDoRag(n);
      if (!f.length) (t.includes('Corpus autorizado') ? W : E)(n.id, 'base RAG sem fontes');
      f.forEach((x) => {
        if (S.files[x] == null) E(n.id, 'fonte não encontrada: ' + x);
      });
    }
    if (n.tipo === 'skill') {
      const fm = parseFM(t) || {};
      if (!fm._description && !t.includes('## Propósito')) W(n.id, 'skill sem description');
    }
    if (n.tipo === 'workflow')
      for (const st of parseSteps(t))
        if (!byId(st.executor)) W(n.id, `o passo ${st.n} aponta para "${clip(st.executor, 40)}", que não existe`);
  }
  if (root) {
    const vis = new Set(),
      st = [root.id];
    while (st.length) {
      const c = st.pop();
      if (vis.has(c)) continue;
      vis.add(c);
      (byId(c) || { usa: [] }).usa.forEach((u) => st.push(u));
    }
    S.nodes.forEach((n) => {
      if (!vis.has(n.id)) E(n.id, 'não é alcançável a partir da raiz');
    });
  }
  return iss;
}
