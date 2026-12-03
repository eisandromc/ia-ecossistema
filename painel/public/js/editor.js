'use strict';

/* ---------- editor de elementos: formulário, Markdown completo e conteúdo ---------- */
// O texto do arquivo é a fonte: o formulário constrói o artefato e o editor mostra o resultado.
const ED = { id: null, aba: 'form', texto: '', entrada: '', partes: null, nome: '', novoId: '', usa: [], chamadores: [], anexos: [], removidos: [], anexosMudaram: false, estudio: null };
const MODOS = {
  form: ['formulario', 'Formulário'],
  editor: ['lapis', 'Markdown completo'],
  split: ['lado', 'Lado a lado'],
  preview: ['olho', 'Visualizar conteúdo'],
};
const LACUNA_RE = /(\{\{[^{}]*\}\})/;
const PREFIXOS_ID = Object.keys(PREFIX);

function modosHtml(lista, ativo) {
  const botoes = lista.map((m) => `<button type="button" data-modo="${m}" aria-pressed="${m === ativo}">${esIcone(MODOS[m][0])}<span>${MODOS[m][1]}</span></button>`);
  return `<div class="es-modos" role="group" aria-label="Modo de visualização">${botoes.join('')}</div>`;
}
function ligarModos(raiz, aoTrocar) {
  const botoes = raiz.querySelectorAll('[data-modo]');
  botoes.forEach((b) =>
    b.addEventListener('click', () => {
      botoes.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      aoTrocar(b.dataset.modo);
    }),
  );
}

// Separa o arquivo nas seções ##. Juntar de volta devolve exatamente o mesmo texto.
function partesDe(texto) {
  const fm = FM_RE.exec(texto)?.[0] || '';
  const blocos = [{ linhas: [] }];
  let cerca = false;
  for (const linha of texto.slice(fm.length).split('\n')) {
    if (/^\s*(```|~~~)/.test(linha)) cerca = !cerca;
    const m = !cerca && /^## +(.*)$/.exec(linha);
    if (m) blocos.push({ titulo: m[1], linhas: [] });
    else blocos.at(-1).linhas.push(linha);
  }
  const [abertura, ...secoes] = blocos;
  return {
    fm,
    abertura: abertura.linhas.length ? abertura.linhas.join('\n') : null,
    secoes: secoes.map((s) => ({ titulo: s.titulo, corpo: s.linhas.join('\n') })),
  };
}
function montarTexto({ fm, abertura, secoes }) {
  const blocos = secoes.map((s) => `## ${s.titulo}\n${s.corpo}`);
  return fm + (abertura == null ? blocos : [abertura, ...blocos]).join('\n');
}
// Preserva a linha em branco depois do título, que muda de um pacote para outro.
const corpoEditado = (original, valor) => `${/^\s*\n/.exec(original)?.[0] || ''}${valor.trimEnd()}\n`;
const mesmaLista = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const camposPendentes = (t) => (t.match(/\{\{[^}]*\}\}/g) || []).length;

function anexosDe(n) {
  const dir = dirDaSkill(n);
  const caminhos = n.tipo === 'rag' ? fontesDoRag(n) : dir ? Object.keys(S.files).filter((p) => p.startsWith(dir) && p !== n.arquivo) : [];
  return caminhos.map((caminho) => ({ caminho, texto: S.files[caminho] ?? '' }));
}
const pastaAnexos = (n) => (n.tipo === 'rag' ? '70-rag/fontes/' : `${dirDaSkill(n)}references/`);
const aceitaAnexos = (n) => n.tipo === 'rag' || (n.tipo === 'skill' && n.arquivo.endsWith('SKILL.md'));

function abrirEditor(id, aba = 'form') {
  const n = byId(id);
  if (!n || travado()) return;
  const texto = S.files[n.arquivo] ?? '';
  Object.assign(ED, {
    id,
    aba,
    texto,
    partes: partesDe(texto),
    nome: n.nome,
    novoId: n.id,
    usa: [...n.usa],
    chamadores: usersOf(id).map((u) => u.id),
    anexos: anexosDe(n),
    removidos: [],
    anexosMudaram: false,
    estudio: null,
  });
  const m = $('#modal');
  m.innerHTML = `<form class="box ed" id="edForm" novalidate>
    <div class="ed-topo"><span class="ava-g" style="--c:${tcolor(n.tipo)}">${forma(n.tipo, 22)}</span><div class="ed-tit"><h3 id="edTitulo">${esc(n.nome)}</h3><div class="id">${esc(TYPES[n.tipo].label)} · ${esc(n.arquivo)}</div></div><span class="chip warn" id="edPendentes" hidden></span>${modosHtml(Object.keys(MODOS), aba)}</div>
    <div class="ed-corpo" id="edCorpo"></div>
    <div class="row-btns ed-rodape"><button type="button" class="btn" id="edCancelar">Cancelar</button><button class="btn primary">Aplicar</button></div></form>`;
  m.hidden = false;
  renderAbaEditor();
  ligarModos(m, (modo) => {
    if ((ED.aba === 'form') !== (modo === 'form')) sairDaAba();
    ED.aba = modo;
    renderAbaEditor();
  });
  $('#edCancelar').onclick = fecharModal;
  $('#edForm').onsubmit = aplicarEditor;
  const corpo = $('#edCorpo');
  corpo.addEventListener('input', aoDigitarEditor);
  corpo.addEventListener('change', aoEscolherEditor);
  corpo.addEventListener('click', aoClicarEditor);
}
const noEditado = () => byId(ED.id);
function marcarRascunho() {
  $('#edForm').dataset.rascunho = '1';
}
function atualizarPendentes() {
  const n = camposPendentes(ED.texto);
  const c = $('#edPendentes');
  c.hidden = !n;
  c.textContent = `${n} ${n === 1 ? 'campo' : 'campos'} {{…}} por preencher`;
}
// Consolida a aba atual em ED.texto antes de trocar entre formulário e editor, ou de aplicar.
function sairDaAba() {
  const n = noEditado();
  if (ED.aba === 'form') {
    ED.texto = montarTexto(ED.partes);
    if (!mesmaLista(ED.usa, n.usa) && n.tipo !== 'skill') ED.texto = comCampoFM(ED.texto, 'usa', `[${ED.usa.join(', ')}]`);
  } else if (ED.texto !== ED.entrada) {
    const fm = parseFM(ED.texto);
    if (Array.isArray(fm?.usa) && n.tipo !== 'skill') ED.usa = listaDe(fm.usa);
    ED.nome = String(nomeNoArquivo(ED.texto) || ED.nome);
  }
  ED.partes = partesDe(ED.texto);
}
function renderAbaEditor() {
  const el = $('#edCorpo');
  atualizarPendentes();
  if (ED.aba === 'form') {
    ED.estudio = null;
    el.innerHTML = formularioHtml();
    return;
  }
  if (!ED.estudio) {
    el.innerHTML = '<div class="ed-estudio"></div>';
    ED.entrada = ED.texto;
    ED.estudio = criarEstudio(el.firstChild, {
      texto: ED.texto,
      aoMudar: (t) => {
        ED.texto = t;
        marcarRascunho();
        atualizarPendentes();
      },
    });
  }
  ED.estudio.modo(ED.aba);
}
function formularioHtml() {
  const fm = parseFM(ED.texto);
  const n = noEditado();
  const versao = ED.partes.fm ? `<label class="fld">Versão<input type="text" id="edVersao" class="mono" value="${esc(fm?.versao ?? '')}"></label>` : '';
  const descricao = /^description:/m.test(ED.partes.fm)
    ? `<label class="fld">Quando usar (description)<textarea id="edDescricao" rows="3">${esc(fm?._description ?? '')}</textarea></label>`
    : '';
  const listas = PREFIXOS_ID.map(
    (p) => `<datalist id="edIds-${p}">${S.nodes.filter((m) => m.id.startsWith(`${p}.`)).map((m) => `<option value="${esc(m.id)}">${esc(m.nome)}</option>`).join('')}</datalist>`,
  ).join('');
  return `${listas}<div class="ed-grade">
    <div class="ed-lado">
      <label class="fld">Nome<input type="text" id="edNome" value="${esc(ED.nome)}"></label>
      <label class="fld">Id<input type="text" id="edId" class="mono" value="${esc(ED.novoId)}"></label>
      ${versao}${descricao}
      ${blocoLigacoes('Quem chama', 'chamadores', 'Ninguém chama este elemento.')}
      ${blocoLigacoes('Usa', 'usa', CAN_USE[n.tipo].length ? 'Nenhuma ligação.' : 'Este tipo é consultado e não chama ninguém.')}
      ${aceitaAnexos(n) ? blocoAnexos(n) : ''}
    </div>
    <div class="ed-secoes" id="edSecoes">${secoesHtml()}</div>
  </div>`;
}
function opcoesLigacao(n, lista) {
  const elegiveis = lista === 'usa' ? (m) => CAN_USE[n.tipo].includes(m.tipo) : (m) => CAN_USE[m.tipo].includes(n.tipo);
  return S.nodes.filter((m) => m.id !== n.id && elegiveis(m) && !ED[lista].includes(m.id));
}
function blocoLigacoes(titulo, lista, vazio) {
  const n = noEditado();
  const chips = ED[lista]
    .map((id) => {
      const m = byId(id);
      return `<span class="rchip"><span class="bdg" style="--c:${m ? tcolor(m.tipo) : 'var(--crit)'}">${m ? TYPES[m.tipo].abbr : '??'}</span>${esc(id)}<button type="button" class="x" data-tirar="${lista}" data-valor="${esc(id)}" aria-label="Remover ${esc(id)}">×</button></span>`;
    })
    .join('');
  const opcoes = opcoesLigacao(n, lista);
  return `<div class="rel" id="ed-${lista}"><h4>${titulo} (${ED[lista].length})</h4><div class="chips">${chips || `<span class="hint-txt">${vazio}</span>`}</div>${opcoes.length ? `<select data-por="${lista}" aria-label="Adicionar em ${titulo}"><option value="">+ Adicionar…</option>${opcoes.map((m) => `<option value="${esc(m.id)}">${esc(m.nome)} (${esc(m.id)})</option>`).join('')}</select>` : ''}</div>`;
}
function blocoAnexos(n) {
  const titulo = n.tipo === 'rag' ? 'Fontes' : 'Arquivos de apoio';
  const itens = ED.anexos
    .map(
      (a, i) =>
        `<details class="ed-anexo"><summary><span>${esc(a.caminho)}</span><button type="button" class="x" data-tirar-anexo="${i}" aria-label="Remover ${esc(a.caminho)}">×</button></summary><textarea data-anexo="${i}" rows="8" spellcheck="false" aria-label="Conteúdo de ${esc(a.caminho)}">${esc(a.texto)}</textarea></details>`,
    )
    .join('');
  return `<div class="rel" id="ed-anexos"><h4>${titulo} (${ED.anexos.length})</h4>${itens || '<span class="hint-txt">Nenhum arquivo.</span>'}<div class="ed-novo"><input type="text" id="edAnexoNome" placeholder="nome-do-arquivo" aria-label="Nome do novo arquivo"><button type="button" class="btn sm" id="edAnexoAdd">+ Arquivo</button></div></div>`;
}
const capitalizar = (t) => t.charAt(0).toUpperCase() + t.slice(1);
// {{...}} não diz o que pede: o nome vem da palavra que vem antes, como em "Tom: {{...}}".
function rotuloLacuna(nome, antes) {
  const prefixo = /^([a-z]+)\.id$/.exec(nome)?.[1];
  if (PREFIX[prefixo]) return TYPES[PREFIX[prefixo]].label;
  if (/^[.…]+$/.test(nome)) return capitalizar(/([\p{L}-]+)[^\p{L}]*$/u.exec(antes)?.[1] || 'Complemento');
  return capitalizar(clip(nome, 44));
}
// Cada {{campo}} do modelo vira um campo do formulário. O texto da seção é refeito a cada tecla.
function lacunasHtml(s, i) {
  s.pedacos ??= s.corpo.split(LACUNA_RE);
  s.valores ??= {};
  return s.pedacos
    .map((p, j) => {
      if (j % 2 === 0) return '';
      const nome = p.slice(2, -2).trim();
      const prefixo = /^([a-z]+)\.id$/.exec(nome)?.[1];
      const lista = PREFIX[prefixo] ? ` list="edIds-${prefixo}"` : '';
      return `<label class="fld">${esc(rotuloLacuna(nome, s.pedacos[j - 1]))}<input type="text" data-lacuna="${i}:${j}" value="${esc(s.valores[j] ?? '')}" placeholder="${esc(nome)}"${lista}></label>`;
    })
    .join('');
}
const composto = (s) => s.pedacos.map((p, j) => (j % 2 && s.valores[j] ? s.valores[j] : p)).join('');
function secoesHtml() {
  const { abertura, secoes } = ED.partes;
  const linhas = (t) => Math.min(14, Math.max(3, t.split('\n').length + 1));
  const inicio = abertura?.trim() && !/^#[^\n]*$/.test(abertura.trim()) ? `<label class="fld">Abertura<textarea data-abertura rows="${linhas(abertura.trim())}">${esc(abertura.trim())}</textarea></label>` : '';
  const itens = secoes
    .map((s, i) => {
      const corpo = s.corpo.trim();
      const lacunas = lacunasHtml(s, i);
      const area = `<textarea data-corpo="${i}" rows="${linhas(corpo)}" aria-label="Conteúdo da seção ${esc(s.titulo)}">${esc(corpo)}</textarea>`;
      return `<div class="ed-sec"><div class="ed-sec-t"><input type="text" data-titulo="${i}" value="${esc(s.titulo)}" aria-label="Título da seção"><button type="button" class="x" data-tirar-secao="${i}" aria-label="Remover a seção ${esc(s.titulo)}">×</button></div><div class="ed-lacunas" data-lacunas="${i}">${lacunas}</div>${lacunas ? `<details class="ed-texto"><summary>Ver o texto desta seção</summary>${area}</details>` : area}</div>`;
    })
    .join('');
  return `${inicio}${itens}<button type="button" class="btn sm" id="edSecaoAdd">+ Seção</button>`;
}
function renomearNoTexto(p, antigo, novo) {
  if (/^name:/m.test(p.fm)) p.fm = comCampoFM(p.fm, 'name', skillName(`x.${slugify(novo)}`));
  else if (p.fm) p.fm = comCampoFM(p.fm, 'nome', yq(novo));
  if (antigo && p.abertura != null) {
    p.abertura = p.abertura.replace(new RegExp(`^(#\\s+(?:\\[[^\\]]+\\]\\s+)?)${escRe(antigo)}\\s*$`, 'm'), (_, a) => a + novo);
  }
}
function aoDigitarEditor(e) {
  const t = e.target;
  const p = ED.partes;
  if (t.id === 'esMarkdown' || t.id === 'edAnexoNome') return;
  if (t.id === 'edId') ED.novoId = t.value;
  else if (t.id === 'edNome') {
    renomearNoTexto(p, ED.nome, t.value);
    ED.nome = t.value;
    $('#edTitulo').textContent = t.value;
  } else if (t.id === 'edVersao') {
    p.fm = /^ {2}versao:/m.test(p.fm) ? comCampoFM(p.fm, 'versao', JSON.stringify(t.value), '  ') : comCampoFM(p.fm, 'versao', yq(t.value));
  } else if (t.id === 'edDescricao') p.fm = comCampoFM(p.fm, 'description', JSON.stringify(t.value));
  else if (t.dataset.abertura !== undefined) p.abertura = corpoEditado(p.abertura, t.value);
  else if (t.dataset.titulo) p.secoes[+t.dataset.titulo].titulo = t.value;
  else if (t.dataset.lacuna) {
    const [i, j] = t.dataset.lacuna.split(':').map(Number);
    const s = p.secoes[i];
    s.valores[j] = t.value;
    s.corpo = composto(s);
    $(`[data-corpo="${i}"]`).value = s.corpo.trim();
  } else if (t.dataset.corpo) {
    const s = p.secoes[+t.dataset.corpo];
    s.corpo = corpoEditado(s.corpo, t.value);
    s.pedacos = s.valores = null;
  } else if (t.dataset.anexo) {
    ED.anexos[+t.dataset.anexo].texto = t.value;
    ED.anexosMudaram = true;
  }
  ED.texto = montarTexto(p);
  atualizarPendentes();
}
function redesenharForm() {
  ED.texto = montarTexto(ED.partes);
  marcarRascunho();
  renderAbaEditor();
}
function aoEscolherEditor(e) {
  if (e.target.dataset.corpo) {
    const i = +e.target.dataset.corpo;
    return void ($(`[data-lacunas="${i}"]`).innerHTML = lacunasHtml(ED.partes.secoes[i], i));
  }
  const lista = e.target.dataset.por;
  if (!lista || !e.target.value) return;
  ED[lista].push(e.target.value);
  redesenharForm();
}
function aoClicarEditor(e) {
  const b = e.target.closest('button');
  if (!b) return;
  const p = ED.partes;
  const { tirar, valor, tirarAnexo, tirarSecao } = b.dataset;
  if (tirar) ED[tirar] = ED[tirar].filter((x) => x !== valor);
  else if (tirarAnexo) {
    e.preventDefault();
    ED.removidos.push(...ED.anexos.splice(+tirarAnexo, 1).map((a) => a.caminho));
    ED.anexosMudaram = true;
  } else if (tirarSecao) {
    const s = p.secoes[+tirarSecao];
    if (s.corpo.trim() && !confirm(`Remover a seção "${s.titulo}" e o conteúdo dela?`)) return;
    p.secoes.splice(+tirarSecao, 1);
  } else if (b.id === 'edSecaoAdd') {
    p.secoes.push({ titulo: 'Nova seção', corpo: '\n' });
  } else if (b.id === 'edAnexoAdd') {
    const nome = slugify($('#edAnexoNome').value);
    if (!nome) return toast('Informe o nome do arquivo.', 'warn');
    const caminho = `${pastaAnexos(noEditado())}${nome}.md`;
    if (S.files[caminho] != null || ED.anexos.some((a) => a.caminho === caminho)) return toast('Já existe um arquivo com esse nome.', 'warn');
    ED.anexos.push({ caminho, texto: `# ${$('#edAnexoNome').value.trim()}\n` });
    ED.removidos = ED.removidos.filter((x) => x !== caminho);
    ED.anexosMudaram = true;
  } else return;
  redesenharForm();
}
function aplicarAnexos(n) {
  for (const a of ED.anexos) S.files[a.caminho] = a.texto;
  const outros = S.nodes.filter((m) => m !== n && m.tipo === 'rag').flatMap(fontesDoRag);
  for (const c of ED.removidos) if (!outros.includes(c)) delete S.files[c];
  if (n.tipo === 'rag') S.files[n.arquivo] = comCampoFM(S.files[n.arquivo], 'fontes', `[${ED.anexos.map((a) => a.caminho).join(', ')}]`);
}
function aplicarEditor(e) {
  e.preventDefault();
  if (travado()) return;
  sairDaAba();
  const n = noEditado();
  const novoId = ED.novoId.trim();
  if (!ID_RE.test(novoId) || novoId.split('.')[0] !== TYPES[n.tipo].p) {
    return toast(`O id precisa começar com "${TYPES[n.tipo].p}." e usar letras minúsculas, números e hífens.`, 'crit');
  }
  if (novoId !== n.id && byId(novoId)) return toast('Já existe um elemento com esse id.', 'crit');
  if (ED.partes.fm && !parseFM(ED.texto)) return toast('O cabeçalho YAML tem erro de sintaxe. Corrija na aba Markdown.', 'crit');
  const nome = String(nomeNoArquivo(ED.texto)).trim();
  if (!nome) return toast('Informe o nome do elemento.', 'crit');
  S.files[n.arquivo] = ED.texto;
  n.nome = nome;
  if (ED.anexosMudaram) aplicarAnexos(n);
  if (!mesmaLista(ED.usa, n.usa)) {
    n.usa = [...ED.usa];
    syncUsa(n);
    S.expanded.add(n.id);
  }
  for (const m of S.nodes) {
    const chama = ED.chamadores.includes(m.id);
    if (m === n || chama === m.usa.includes(n.id)) continue;
    m.usa = chama ? [...m.usa, n.id] : m.usa.filter((u) => u !== n.id);
    syncUsa(m);
    if (chama) S.expanded.add(m.id);
  }
  const citados = novoId === n.id ? 0 : renomearNode(n.id, novoId);
  acolherSoltos();
  S.sujo = true;
  concluirModal();
  layout();
  renderAll();
  select(novoId);
  toast(`Aplicado${citados ? `, com o id atualizado em ${citados} arquivo(s)` : ''}. Clique em Salvar, no topo, para gravar na pasta.`, 'ok');
}
