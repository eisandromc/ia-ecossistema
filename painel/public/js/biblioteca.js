'use strict';

/* ---------- biblioteca de prompts de execução ---------- */
// Cada prompt é um arquivo .md em 99-prompts/, dentro do ecossistema, e é gravado com o Salvar.
// A pasta não precisa existir: o servidor a cria ao gravar o primeiro prompt.
const PASTA_PROMPTS = '99-prompts/';
const EXECUTAVEIS = ['dominio', 'orquestrador', 'multiagentes', 'workflow', 'agente', 'subagente'];
const CAMPO_PROMPT_RE = /\{\{([^{}]*)\}\}/g;
const BIB = { sel: null, busca: '', voltar: false, modo: 'split', sugestoes: null };

function lerPrompt(caminho) {
  const arquivo = S.files[caminho] ?? '';
  const fm = parseFM(arquivo) || {};
  return {
    caminho,
    titulo: String(fm.titulo || tituloDe(arquivo) || caminho.slice(PASTA_PROMPTS.length, -3)),
    descricao: String(fm.descricao || ''),
    entrada: fm.entrada ? String(fm.entrada) : '',
    texto: bodyOf(arquivo).trim(),
  };
}
const promptsDaBiblioteca = () =>
  Object.keys(S.files)
    .filter((p) => p.startsWith(PASTA_PROMPTS) && p.endsWith('.md'))
    .map(lerPrompt)
    .sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR'));
function arquivoDoPrompt({ titulo, descricao, entrada, texto }) {
  const cabecalho = { titulo, ...(descricao ? { descricao } : {}), ...(entrada ? { entrada } : {}) };
  return `---\n${jsyaml.dump(cabecalho, { lineWidth: -1 })}---\n${texto.trim()}\n`;
}
function caminhoLivre(titulo) {
  const base = slugify(titulo) || 'prompt';
  let caminho = `${PASTA_PROMPTS}${base}.md`;
  for (let i = 2; S.files[caminho] != null; i++) caminho = `${PASTA_PROMPTS}${base}-${i}.md`;
  return caminho;
}
// Campos {{…}} do prompt, sem repetir: o mesmo nome é preenchido uma vez só.
const camposDoPrompt = (texto) => [...new Set([...texto.matchAll(CAMPO_PROMPT_RE)].map((m) => m[1].trim()))];
// Os "Iniciadores de conversa" do domínio raiz viram sugestões prontas para a biblioteca.
function sugestoesDoDominio() {
  const raiz = byId(S.meta.raiz);
  if (!raiz) return [];
  const existentes = new Set(promptsDaBiblioteca().map((p) => p.texto));
  return sectionOf(S.files[raiz.arquivo] || '', /iniciadores/i)
    .split('\n')
    .map((l) => /^\s*[-*]\s+(.+)$/.exec(l)?.[1].trim())
    .filter((t) => t && !existentes.has(t));
}
const tituloDaSugestao = (t) => t.split(/\s+/).slice(0, 6).join(' ').replace(/[.,:;!?]+$/, '');
const nomeDaEntrada = (id) => (byId(id) ? `${byId(id).nome} (${id})` : `${id}, que não existe neste ecossistema`);

/* ---------- escolha rápida, junto do prompt ---------- */
function renderEscolhaBiblioteca() {
  const lista = promptsDaBiblioteca();
  const campo = $('#bibEscolha');
  campo.innerHTML =
    `<option value="">${lista.length ? `Incorporar da biblioteca… (${lista.length})` : 'Biblioteca vazia'}</option>` +
    lista.map((p) => `<option value="${esc(p.caminho)}">${esc(p.titulo)}</option>`).join('');
  campo.disabled = !lista.length;
}
$('#bibEscolha').addEventListener('change', (e) => {
  const caminho = e.target.value;
  e.target.value = '';
  if (caminho) incorporarPrompt(caminho);
});
$('#bibAbrir').onclick = () => abrirBiblioteca();

/* ---------- incorporar no prompt ---------- */
function inserirNoPrompt(texto, p) {
  BIB.voltar = false;
  $('#modal').hidden = true;
  const campo = $('#prompt');
  campo.value = campo.value.trim() ? `${campo.value.trimEnd()}\n\n${texto}` : texto;
  rtab('prompt');
  if (p.entrada && byId(p.entrada)) {
    S.entrada = p.entrada;
    statusLine(`O próximo envio começa em <b>${esc(byId(p.entrada).nome)}</b>.`);
  } else if (p.entrada) {
    toast(`O prompt começa em ${p.entrada}, que não existe neste ecossistema. O envio começa pelo domínio.`, 'warn');
  }
  campo.focus();
  campo.setSelectionRange(campo.value.length, campo.value.length);
  toast(`"${p.titulo}" incorporado. Revise o texto e clique em Enviar.`, 'ok');
}
function incorporarPrompt(caminho) {
  const p = lerPrompt(caminho);
  const nomes = camposDoPrompt(p.texto);
  if (!nomes.length) return inserirNoPrompt(p.texto, p);
  const m = $('#modal');
  const campos = nomes
    .map((nome, i) => {
      const antes = p.texto.slice(0, p.texto.indexOf(`{{${nome}`));
      return `<label class="fld">${esc(rotuloLacuna(nome, antes))}<input type="text" data-campo="${i}" placeholder="${esc(nome)}"${i ? '' : ' autofocus'}></label>`;
    })
    .join('');
  m.innerHTML = `<form class="box" id="bibCampos"><h3>${esc(p.titulo)}</h3><p class="hint-txt">Preencha os campos deste prompt. O que ficar em branco entra como está, para você completar no texto.</p>${campos}
    <div class="row-btns" style="justify-content:flex-end"><button type="button" class="btn" id="bibCamposCancelar">Cancelar</button><button class="btn primary">Incorporar</button></div></form>`;
  m.hidden = false;
  m.querySelector('[data-campo]').focus();
  $('#bibCamposCancelar').onclick = fecharModal;
  $('#bibCampos').onsubmit = (e) => {
    e.preventDefault();
    const valores = Object.fromEntries(nomes.map((nome, i) => [nome, m.querySelector(`[data-campo="${i}"]`).value.trim()]));
    inserirNoPrompt(p.texto.replace(CAMPO_PROMPT_RE, (todo, nome) => valores[nome.trim()] || todo), p);
  };
}

/* ---------- gravação automática na pasta ---------- */
// Cada edição de prompt vai para a pasta sozinha, sem esperar o Salvar. Só os arquivos de
// prompt entram nesse envio: o resto do ecossistema continua pendente até o Salvar.
const BIB_ESPERA_MS = 700;
const bibPendentes = new Set();
let bibTimer = null;
let bibFila = Promise.resolve();
function estadoBiblioteca(texto, tipo = '') {
  const el = $('#bibEstado');
  if (!el) return;
  el.textContent = texto;
  el.className = `bib-estado ${tipo}`;
}
// O nome do arquivo acompanha o título; prova.md e prova-2.md já servem para o título "Prova".
function caminhoDoTitulo(caminho) {
  if (S.files[caminho] == null) return caminho;
  const base = slugify(lerPrompt(caminho).titulo) || 'prompt';
  if (new RegExp(`^${escRe(PASTA_PROMPTS + base)}(-\\d+)?\\.md$`).test(caminho)) return caminho;
  const novo = caminhoLivre(lerPrompt(caminho).titulo);
  S.files[novo] = S.files[caminho];
  delete S.files[caminho];
  bibPendentes.add(caminho);
  if (BIB.sel === caminho) BIB.sel = novo;
  return novo;
}
function agendarGravacao(caminho) {
  bibPendentes.add(caminho);
  S.sujo = true;
  renderEstadoSalvo();
  estadoBiblioteca('Salvando…');
  clearTimeout(bibTimer);
  bibTimer = setTimeout(() => (bibFila = bibFila.then(gravarPendentes)), BIB_ESPERA_MS);
}
async function gravarPendentes() {
  for (const c of [...bibPendentes]) bibPendentes.add(caminhoDoTitulo(c));
  const lista = [...bibPendentes];
  bibPendentes.clear();
  if ($('#bibItens')) {
    $('#bibItens').innerHTML = itensBibliotecaHtml();
    renderResumo();
    if ($('#bibCaminho')) $('#bibCaminho').textContent = BIB.sel;
  }
  renderEscolhaBiblioteca();
  if (!ECO.aberto) return estadoBiblioteca('Aplicado. Este pacote não veio de uma pasta: use Salvar como…, no topo.', 'warn');
  const arquivos = Object.fromEntries(lista.filter((c) => S.files[c] != null).map((c) => [c, S.files[c]]));
  const removidos = lista.filter((c) => S.files[c] == null && baseDisco[c] != null);
  if (!Object.keys(arquivos).length && !removidos.length) return estadoBiblioteca('Salvo na pasta', 'ok');
  try {
    const j = await pedirJSON('/api/ecossistema/arquivos', 'PUT', { dir: ECO.aberto, versao: ECO.versao, arquivos, removidos });
    ECO.versao = j.versao;
    for (const [c, t] of Object.entries(arquivos)) baseDisco[c] = t;
    for (const c of removidos) delete baseDisco[c];
    PKG = { arquivos: { ...baseDisco }, versao: j.versao };
    if (!temAlteracoes()) S.sujo = false;
    estadoBiblioteca('Salvo na pasta', 'ok');
  } catch (e) {
    const motivo = e.status === 409 ? 'a pasta mudou fora do painel' : e.message;
    estadoBiblioteca(`Não foi gravado: ${motivo}. Clique em Salvar, no topo.`, 'crit');
  }
  renderEstadoSalvo();
}

/* ---------- ver e editar ---------- */
function itensBibliotecaHtml() {
  const q = BIB.busca.toLowerCase();
  const todos = promptsDaBiblioteca();
  const lista = todos.filter((p) => !q || `${p.titulo} ${p.descricao} ${p.texto}`.toLowerCase().includes(q));
  const itens = lista
    .map((p) => {
      const campos = camposDoPrompt(p.texto).length;
      const marcas = [p.entrada && `Começa em ${byId(p.entrada)?.nome || p.entrada}`, campos && `${campos} campo(s)`].filter(Boolean);
      return `<div class="bib-item${p.caminho === BIB.sel ? ' sel' : ''}" data-bib="${esc(p.caminho)}">
        <button class="bib-abrir" data-bib-abrir><b>${esc(p.titulo || 'Sem título')}</b><small>${esc(clip(p.descricao || p.texto || 'Sem texto', 110))}</small>${marcas.length ? `<span class="bib-marcas">${marcas.map((m) => `<span>${esc(m)}</span>`).join('')}</span>` : ''}</button>
        <div class="bib-item-acoes"><button class="btn xs" data-bib-duplicar title="Duplicar este prompt">Duplicar</button><button class="btn xs danger" data-bib-excluir title="Excluir este prompt">Excluir</button></div>
      </div>`;
    })
    .join('');
  const sugestoes = sugestoesDoDominio();
  // Aberta quando a biblioteca está vazia; depois, lembra o que a pessoa escolheu.
  const abertas = BIB.sugestoes ?? !todos.length;
  const blocoSugestoes = sugestoes.length
    ? `<details class="bib-sugestoes" id="bibSugestoes"${abertas ? ' open' : ''}><summary>Sugestões do domínio <span class="n">${sugestoes.length}</span></summary>${sugestoes
        .map((t, i) => `<div class="bib-sugestao"><span>${esc(t)}</span><button class="btn xs" data-sugestao="${i}">+ Adicionar</button></div>`)
        .join('')}</details>`
    : '';
  const vazio = todos.length ? 'Nenhum prompt encontrado.' : 'A biblioteca ainda está vazia. Crie um prompt ou adicione uma sugestão.';
  return `${itens || `<p class="empty">${vazio}</p>`}${blocoSugestoes}`;
}
function camposChip(texto) {
  const n = camposDoPrompt(texto).length;
  return n ? `${n} campo(s) para preencher ao incorporar` : '';
}
// O prompt escolhido abre direto no editor de Markdown, com o visualizador ao lado.
function renderDetalhe() {
  const el = $('#bibDetalhe');
  if (!BIB.sel || S.files[BIB.sel] == null) {
    el.innerHTML = '<p class="empty">Escolha um prompt na lista para editar.</p>';
    return;
  }
  const p = lerPrompt(BIB.sel);
  const opcoes = S.nodes
    .filter((n) => EXECUTAVEIS.includes(n.tipo))
    .map((n) => `<option value="${esc(n.id)}"${n.id === p.entrada ? ' selected' : ''}>${esc(n.nome)} (${esc(n.id)})</option>`)
    .join('');
  const perdida = p.entrada && !byId(p.entrada) ? `<option value="${esc(p.entrada)}" selected>${esc(p.entrada)} (não existe)</option>` : '';
  const gravado = ECO.aberto && baseDisco[p.caminho] === S.files[p.caminho];
  el.innerHTML = `<div class="bib-form">
      <div class="bib-linha">
        <input type="text" id="bibTitulo" class="bib-titulo" maxlength="80" value="${esc(p.titulo)}" placeholder="Título do prompt" aria-label="Título do prompt">
        <span class="bib-estado ok" id="bibEstado" role="status">${gravado ? 'Salvo na pasta' : ''}</span>
        <button class="btn primary" data-bib-incorporar>Incorporar no prompt</button>
      </div>
      <div class="bib-linha bib-dados">
        <label class="fld">Descrição<input type="text" id="bibDescricao" maxlength="160" value="${esc(p.descricao)}" placeholder="Quando usar este prompt"></label>
        <label class="fld">Começar em<select id="bibEntrada"><option value="">Domínio raiz (padrão)</option>${perdida}${opcoes}</select></label>
      </div>
      <div class="bib-linha bib-ferramentas">
        <span class="chip mono" id="bibCaminho" title="Arquivo do prompt">${esc(p.caminho)}</span>
        <span class="chip warn" id="bibCampos" title="Cada {{campo}} vira uma pergunta na hora de incorporar"${camposChip(p.texto) ? '' : ' hidden'}>${camposChip(p.texto)}</span>
        <span class="bib-dica">Use <code>{{campo}}</code> para pedir um dado ao incorporar.</span>
        ${modosHtml(['editor', 'split', 'preview'], BIB.modo)}
      </div>
    </div>
    <div class="bib-editor" id="bibEditor"></div>`;
  const estudio = criarEstudio($('#bibEditor'), {
    texto: p.texto,
    aoMudar: (texto) => atualizarPrompt({ texto }),
  });
  estudio.modo(BIB.modo);
  ligarModos(el, (modo) => {
    BIB.modo = modo;
    estudio.modo(modo);
  });
}
function atualizarPrompt(mudanca) {
  const caminho = BIB.sel;
  if (S.files[caminho] == null) return;
  const p = { ...lerPrompt(caminho), ...mudanca };
  S.files[caminho] = arquivoDoPrompt(p);
  const chip = $('#bibCampos');
  if (chip) {
    chip.textContent = camposChip(p.texto);
    chip.hidden = !chip.textContent;
  }
  const item = $(`#bibItens [data-bib="${CSS.escape(caminho)}"]`);
  if (item) {
    item.querySelector('b').textContent = p.titulo || 'Sem título';
    item.querySelector('small').textContent = clip(p.descricao || p.texto || 'Sem texto', 110);
  }
  agendarGravacao(caminho);
}
function renderResumo() {
  const n = promptsDaBiblioteca().length;
  const onde = ECO.aberto ? `${ECO.aberto}/${PASTA_PROMPTS}` : PASTA_PROMPTS;
  if ($('#bibResumo')) $('#bibResumo').textContent = `${n} ${n === 1 ? 'prompt' : 'prompts'} · ${onde}`;
}
function renderBiblioteca() {
  if (!$('#bibItens')) return;
  $('#bibItens').innerHTML = itensBibliotecaHtml();
  renderResumo();
  renderDetalhe();
}
function abrirBiblioteca(sel = BIB.sel) {
  BIB.voltar = false;
  const lista = promptsDaBiblioteca();
  BIB.sel = lista.some((p) => p.caminho === sel) ? sel : lista[0]?.caminho || null;
  const m = $('#modal');
  m.innerHTML = `<div class="box bib" data-sem-rascunho role="dialog" aria-modal="true" aria-labelledby="bibTituloModal">
    <div class="bib-topo"><div><h3 id="bibTituloModal">Biblioteca de prompts</h3><small id="bibResumo"></small></div><button class="btn sm" id="bibFechar">Fechar</button></div>
    <div class="bib-grade">
      <aside class="bib-lista"><div class="bib-acoes"><input type="search" id="bibBusca" placeholder="Buscar prompts" aria-label="Buscar prompts" value="${esc(BIB.busca)}"><button class="btn sm primary" id="bibNovo">+ Novo</button></div><div class="bib-itens" id="bibItens"></div></aside>
      <section class="bib-detalhe" id="bibDetalhe"></section>
    </div></div>`;
  m.hidden = false;
  renderBiblioteca();
  $('#bibFechar').onclick = fecharModal;
  $('#bibNovo').onclick = novoPrompt;
  $('#bibBusca').oninput = (e) => {
    BIB.busca = e.target.value.trim();
    $('#bibItens').innerHTML = itensBibliotecaHtml();
  };
  $('#bibItens').addEventListener('toggle', (e) => {
    if (e.target.id === 'bibSugestoes') BIB.sugestoes = e.target.open;
  }, true);
  $('#bibItens').onclick = (e) => {
    const caminho = e.target.closest('[data-bib]')?.dataset.bib;
    if (e.target.closest('[data-bib-duplicar]')) return duplicarPrompt(caminho);
    if (e.target.closest('[data-bib-excluir]')) return excluirPrompt(caminho);
    if (e.target.closest('[data-bib-abrir]') && caminho !== BIB.sel) {
      BIB.sel = caminho;
      return renderBiblioteca();
    }
    const sugestao = e.target.closest('[data-sugestao]');
    if (sugestao) adicionarSugestao(sugestoesDoDominio()[+sugestao.dataset.sugestao]);
  };
  const detalhe = $('#bibDetalhe');
  detalhe.oninput = (e) => {
    if (e.target.id === 'bibTitulo') atualizarPrompt({ titulo: e.target.value.trim() });
    if (e.target.id === 'bibDescricao') atualizarPrompt({ descricao: e.target.value.trim() });
  };
  detalhe.onchange = (e) => {
    if (e.target.id === 'bibEntrada') atualizarPrompt({ entrada: e.target.value });
  };
  detalhe.onclick = (e) => {
    if (e.target.closest('[data-bib-incorporar]')) incorporarPrompt(BIB.sel);
  };
}
function criarPrompt(dados) {
  const caminho = caminhoLivre(dados.titulo);
  S.files[caminho] = arquivoDoPrompt(dados);
  BIB.sel = caminho;
  renderSide();
  renderBiblioteca();
  agendarGravacao(caminho);
  return caminho;
}
function novoPrompt() {
  criarPrompt({ titulo: 'Novo prompt', descricao: '', entrada: '', texto: '' });
  $('#bibTitulo').focus();
  $('#bibTitulo').select();
}
function adicionarSugestao(texto) {
  if (!texto) return;
  criarPrompt({ titulo: tituloDaSugestao(texto), descricao: 'Iniciador de conversa do domínio.', entrada: '', texto });
}
function duplicarPrompt(caminho) {
  const p = lerPrompt(caminho);
  criarPrompt({ ...p, titulo: `${p.titulo} (cópia)` });
}
function excluirPrompt(caminho) {
  if (!confirm(`Excluir o prompt "${lerPrompt(caminho).titulo}"?`)) return;
  delete S.files[caminho];
  if (BIB.sel === caminho) BIB.sel = promptsDaBiblioteca()[0]?.caminho || null;
  renderSide();
  renderBiblioteca();
  agendarGravacao(caminho);
}
