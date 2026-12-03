'use strict';

let PKG = {};
let baseDisco = {}; // o pacote como veio do disco, para saber o que mudou na tela

const SEM_PREFIXO = 'Sem o prefixo ecossistema-';

/* ---------- ecossistema em que se trabalha ---------- */
// atual: a pasta escolhida. aberto: a pasta do pacote na tela, que fica vazia em pacote
// importado, gerado ou lido da conta; nesse caso salvar pede uma pasta nova.
const ECO = { diretorios: [], ativos: [], atual: '', aberto: '', versao: '' };
async function carregarDiretorios() {
  const r = await fetch('/api/ecossistemas');
  if (!r.ok) throw new Error('O servidor do painel não listou os ecossistemas.');
  const { diretorios, ativos, inicial } = await r.json();
  ECO.diretorios = diretorios;
  ECO.ativos = ativos;
  ECO.atual ||= inicial;
  renderMenuEcossistema();
}
function renderMenuEcossistema() {
  const itens = ECO.diretorios.map((d) => {
    if (!ECO.ativos.includes(d)) return `<button disabled title="${SEM_PREFIXO}">${esc(d)}<small>${SEM_PREFIXO}</small></button>`;
    return `<button data-eco="${esc(d)}">${esc(d)}${d === ECO.atual ? '<small>Aberto agora</small>' : ''}</button>`;
  });
  $('#ecoMenu').innerHTML = `${itens.join('')}<button class="menu-novo" data-novo>+ Criar novo ecossistema<small>Cria uma pasta com o prefixo ecossistema-</small></button>`;
  $('#ecoPasta').textContent = ECO.atual;
}
$('#ecoMenu').addEventListener('click', (e) => {
  if (e.target.closest('[data-novo]')) return pedirNovoEcossistema();
  const b = e.target.closest('[data-eco]');
  if (b) carregarEcossistema(b.dataset.eco);
});
async function pedirJSON(url, metodo, corpo) {
  const r = await fetch(url, {
    method: metodo,
    headers: { 'content-type': 'application/json' },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || `O servidor respondeu com erro ${r.status}.`), { status: r.status, ...j });
  return j;
}
const buscarPacote = (dir) => pedirJSON(`/api/ecossistema?dir=${encodeURIComponent(dir)}`, 'GET');
function abrirConectado(pacote) {
  const { arquivos = {}, versao } = pacote;
  for (const [p, c] of Object.entries(arquivos)) if (KIT_RE.test(p)) S.kit[p] = c;
  if (!loadPackage(normalizeFiles(arquivos))) return false;
  PKG = pacote;
  ECO.aberto = ECO.atual;
  ECO.versao = versao;
  baseDisco = exportFiles();
  renderEstadoSalvo();
  renderConnPill();
  novaConversa();
  return true;
}
// Modelos dos artefatos para pacotes sem _templates. Os do próprio pacote têm prioridade.
async function carregarModelos() {
  const { arquivos } = await pedirJSON('/api/modelos', 'GET');
  S.kit = { ...arquivos, ...S.kit };
}

/* ---------- gravação na pasta ---------- */
function mudancas() {
  const atual = exportFiles();
  const arquivos = Object.fromEntries(Object.entries(atual).filter(([p, t]) => t !== baseDisco[p]));
  const removidos = Object.keys(baseDisco).filter((p) => atual[p] == null);
  return { arquivos, removidos, atual };
}
function temAlteracoes() {
  const { arquivos, removidos } = mudancas();
  return Object.keys(arquivos).length + removidos.length > 0;
}
function renderEstadoSalvo() {
  const { arquivos, removidos } = mudancas();
  const n = Object.keys(arquivos).length + removidos.length;
  const b = $('#btnSalvar');
  b.disabled = !S.nodes.length || (!!ECO.aberto && !n);
  b.classList.toggle('pendente', !b.disabled);
  b.textContent = !ECO.aberto ? 'Salvar como…' : n ? `Salvar (${n})` : 'Salvo';
  b.title = ECO.aberto ? `Grava na pasta ${ECO.aberto}. Atalho: Ctrl ou ⌘ + S` : 'Este pacote não veio de uma pasta: salva em um ecossistema novo';
}
async function salvarEcossistema(forcar = false) {
  if (travado()) return;
  if (!ECO.aberto) return S.nodes.length ? pedirNovoEcossistema({ arquivos: exportFiles() }) : undefined;
  const { arquivos, removidos, atual } = mudancas();
  if (!Object.keys(arquivos).length && !removidos.length) return;
  // Manifesto novo passa a citar o pacote como a tela o vê: todos os arquivos dele precisam estar na pasta.
  const envio = arquivos['ecosystem.yaml'] ? atual : arquivos;
  $('#btnSalvar').disabled = true;
  try {
    const j = await pedirJSON('/api/ecossistema/arquivos', 'PUT', { dir: ECO.aberto, versao: ECO.versao, arquivos: envio, removidos, forcar });
    ECO.versao = j.versao;
    PKG = { arquivos: atual, versao: j.versao };
    baseDisco = atual;
    S.sujo = false;
    const erros = ISS.filter((i) => i.sev === 'e').length;
    toast(`Gravado em ${ECO.aberto}: ${j.gravados} arquivo(s) alterado(s), ${j.removidos} removido(s).${erros ? ` A validação ainda aponta ${erros} erro(s).` : ''}`, erros ? 'warn' : 'ok');
  } catch (e) {
    if (e.status === 409 && !forcar) {
      renderEstadoSalvo();
      if (confirm(`A pasta ${ECO.aberto} mudou fora do painel depois de aberta. Gravar assim mesmo substitui as alterações feitas nos mesmos arquivos. Continuar?`)) return salvarEcossistema(true);
      return toast('Nada foi gravado. Use Arquivo → Exportar pacote .zip para guardar o que está na tela antes de reabrir a pasta.', 'warn');
    }
    toast(`Não consegui gravar: ${e.message}`, 'crit');
  }
  renderEstadoSalvo();
}
$('#btnSalvar').onclick = () => salvarEcossistema();
// Elemento criado vai para a pasta na hora. Pacote sem pasta segue para o Salvar como….
function salvarAoCriar() {
  if (ECO.aberto) salvarEcossistema();
}

/* ---------- novo ecossistema ---------- */
const pastaPrevista = (nome) => {
  const s = slugify(nome).replace(/^ecossistema-?/, '');
  return s ? `ecossistema-${s}` : '';
};
// Sem arquivos, a pasta nasce com o domínio e os modelos. Com arquivos, guarda o pacote que está na tela.
function pedirNovoEcossistema({ arquivos } = {}) {
  if (travado()) return;
  const m = $('#modal');
  m.innerHTML = `<form class="box" id="ecoForm"><h3>${arquivos ? 'Salvar como novo ecossistema' : 'Novo ecossistema'}</h3>
    <label class="fld">Nome<input type="text" id="ecoNome" maxlength="60" required placeholder="Ex.: Jurídico" value="${arquivos ? esc(S.meta.nome || '') : ''}"></label>
    <p class="hint-txt">Pasta: <code id="ecoPastaNova"></code>, ao lado do painel.</p>
    ${arquivos ? '' : '<label class="fld">Descrição<textarea id="ecoDescricao" rows="3" placeholder="Para quem é e o que entrega"></textarea></label><p class="hint-txt">O ecossistema nasce com o domínio raiz, o protocolo e os modelos. Os elementos você monta no mapa.</p>'}
    <div class="row-btns" style="justify-content:flex-end"><button type="button" class="btn" id="ecoCancelar">Cancelar</button><button class="btn primary">Criar pasta</button></div></form>`;
  m.hidden = false;
  const atualizar = () => ($('#ecoPastaNova').textContent = pastaPrevista($('#ecoNome').value) || 'ecossistema-…');
  $('#ecoNome').oninput = atualizar;
  atualizar();
  $('#ecoNome').select();
  $('#ecoCancelar').onclick = fecharModal;
  $('#ecoForm').onsubmit = async (e) => {
    e.preventDefault();
    const corpo = { nome: $('#ecoNome').value, ...(arquivos ? { arquivos } : { descricao: $('#ecoDescricao').value }) };
    try {
      const { dir } = await pedirJSON('/api/ecossistemas', 'POST', corpo);
      m.hidden = true;
      if (arquivos) baseDisco = arquivos;
      await carregarDiretorios();
      await carregarEcossistema(dir);
    } catch (erro) {
      toast(`Não consegui criar o ecossistema: ${erro.message}`, 'crit');
    }
  };
}

// Busca a pasta escolhida e aplica ao painel.
async function carregarEcossistema(dir) {
  const alterado = S.nodes.length && temAlteracoes();
  if (travado() || (alterado && !confirm('O ecossistema aberto tem alterações. Carregar agora vai descartá-las. Continuar?'))) return;
  const botao = $('#btnEco');
  botao.disabled = true;
  try {
    let pacote;
    try {
      pacote = await buscarPacote(dir);
    } catch (e) {
      if (!e.semManifesto || !confirm(`${dir} ainda não tem ecosystem.yaml. Criar a estrutura inicial nesta pasta? O que já existe nela não é alterado.`)) throw e;
      await pedirJSON('/api/ecossistemas', 'POST', { dir });
      pacote = await buscarPacote(dir);
    }
    const anterior = ECO.atual;
    ECO.atual = dir;
    if (!abrirConectado(pacote)) {
      ECO.atual = anterior;
      throw new Error('o pacote não pôde ser aberto');
    }
    VISTA.leitura = null;
    renderLeitura();
    renderMenuEcossistema();
    toast(`${dir}: ${S.nodes.length} recursos carregados.`, 'ok');
  } catch (e) {
    toast(`Não consegui carregar o ecossistema: ${e.message}`, 'crit');
  } finally {
    botao.disabled = false;
  }
}

/* ---------- arquivo: importar / exportar ---------- */
function marcarMenu(menu, aberto) {
  menu.hidden = !aberto;
  menu.previousElementSibling.setAttribute('aria-expanded', String(aberto));
}
for (const [botao, menu] of [['#btnFile', '#fileMenu'], ['#btnEco', '#ecoMenu'], ['#btnExibir', '#exibirMenu']]) {
  $(botao).addEventListener('click', () => marcarMenu($(menu), $(menu).hidden));
}
// Clicar fora ou escolher uma ação fecha o menu; marcar uma opção mantém aberto.
document.addEventListener('click', (e) => {
  const dentro = e.target.closest('.menu-wrap');
  const acao = e.target.closest('.menu button');
  $$('.menu').forEach((m) => {
    if (m.closest('.menu-wrap') !== dentro || acao) marcarMenu(m, false);
  });
});
$('#fileMenu').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  $('#fileMenu').hidden = true;
  const a = b.dataset.act;
  if (a === 'import') $('#fileImport').click();
  if (a === 'elementos') abrirElementos();
  if (a === 'biblioteca') abrirBiblioteca();
  if (a === 'example') {
    if (abrirConectado(PKG)) toast(`${ECO.atual || S.meta.nome} reaberto.`, 'ok');
  }
  if (a === 'gen' || a === 'evo') pedirFabrica(a);
  if (a === 'zip') exportZip();
  if (a === 'single') {
    const f = exportFiles();
    const order = [
      'ecosystem.yaml',
      ...Object.keys(f)
        .filter((p) => p !== 'ecosystem.yaml')
        .sort(),
    ];
    const txt =
      `# ${S.meta.nome} v${S.meta.versao} — pacote em arquivo único\n\nCada arquivo começa com \`===== ARQUIVO: <caminho> =====\`. Para instalar, anexe este arquivo e cole o INSTALL.md.\n` +
      order.map((p) => `\n===== ARQUIVO: ${p} =====\n${f[p].trimEnd()}`).join('\n') +
      '\n';
    saveFile(
      `${slugify(S.meta.nome) || 'ecossistema'}-completo.md`,
      new Blob([txt], { type: 'text/markdown' }),
    );
    S.sujo = false;
  }
  if (a === 'telemetry') {
    if (!S.run) return toast('Nenhuma execução registrada ainda.', 'warn');
    const r = S.run;
    saveFile(
      `telemetria-${slugify(S.meta.nome)}-${Date.now()}.json`,
      new Blob(
        [
          JSON.stringify(
            {
              ecossistema: S.meta.nome,
              versao: S.meta.versao,
              modo: r.kind,
              pedido: r.label,
              modelos: [...new Set(r.calls.map((c) => c.alvo))],
              status: r.status,
              duracao_ms: Math.round(r.t1 ?? now()),
              chamadas: r.calls.map((c) => ({
                recurso: c.node,
                tipo: c.kind,
                modelo: c.alvo,
                inicio_ms: Math.round(c.start),
                fim_ms: Math.round(c.end ?? 0),
                tokens_entrada: c.tin,
                tokens_saida: c.tout,
                estimado: c.est,
                ok: c.ok,
                erro: c.err,
              })),
              eventos: r.events.map((e) => ({
                t_ms: Math.round(e.t),
                tipo: e.type,
                de: e.from,
                para: e.to,
                texto: e.text,
              })),
              tarefas: r.tasks,
            },
            null,
            2,
          ),
        ],
        { type: 'application/json' },
      ),
    );
  }
});
$('#fileImport').onchange = async (e) => {
  const fl = [...e.target.files];
  if (!fl.length) return;
  const raw = {};
  try {
    for (const f of fl) {
      if (/\.zip$/i.test(f.name)) {
        const z = await JSZip.loadAsync(f);
        for (const [p, en] of Object.entries(z.files)) {
          if (en.dir || !/\.(md|ya?ml|py|txt|json|csv)$/i.test(p)) continue;
          raw[p] = await en.async('string');
        }
      } else {
        const t = await f.text();
        if (/^=====\s*ARQUIVO:/m.test(t)) Object.assign(raw, splitSingle(t));
        else raw[f.webkitRelativePath || f.name] = t;
      }
    }
  } catch (err) {
    e.target.value = '';
    toast('Não consegui ler o arquivo: ' + err.message, 'crit');
    return;
  }
  if (loadPackage(normalizeFiles(raw)))
    toast(`${S.nodes.length} recursos carregados de ${fl.map((f) => f.name).join(', ')}.`, 'ok');
  e.target.value = '';
};
const cw = $('#canvasWrap');
cw.addEventListener('dragover', (e) => {
  e.preventDefault();
  document.body.classList.add('drop-over');
});
cw.addEventListener('dragleave', () => document.body.classList.remove('drop-over'));
cw.addEventListener('drop', (e) => {
  e.preventDefault();
  document.body.classList.remove('drop-over');
  const dt = new DataTransfer();
  [...e.dataTransfer.files].forEach((f) => dt.items.add(f));
  $('#fileImport').files = dt.files;
  $('#fileImport').dispatchEvent(new Event('change'));
});
async function exportZip() {
  const zip = new JSZip();
  const root = slugify(S.meta.nome) || 'ecossistema';
  const f = exportFiles();
  for (const [p, c] of Object.entries(f)) zip.file(`${root}/${p}`, c);
  const blob = await zip.generateAsync({ type: 'blob' });
  saveFile(`${root}-v${S.meta.versao || '1.0.0'}.zip`, blob);
  S.sujo = false;
}
// As alterações ficam na página até serem salvas: avisa antes de fechar com trabalho pendente.
addEventListener('beforeunload', (e) => {
  if (S.sujo || emExecucao()) e.preventDefault();
});
async function saveFile(name, blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  toast(`${name} gerado.`, 'ok');
}
