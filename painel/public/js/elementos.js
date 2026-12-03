'use strict';

/* ---------- elementos: tudo o que há no ecossistema, em uma tabela ---------- */
const EL = { busca: '', tipo: '', voltar: false };
const fmtTamanho = (t) => `${fmtN(Math.ceil(String(t).length / 1024))} KB`;

function arquivosDosElementos() {
  const usados = new Set(['ecosystem.yaml', ARQ_CANVAS, ...Object.keys(S.files).filter((p) => p.startsWith(PASTA_PROMPTS))]);
  for (const n of S.nodes) {
    usados.add(n.arquivo);
    const dir = dirDaSkill(n);
    if (dir) Object.keys(S.files).filter((p) => p.startsWith(dir)).forEach((p) => usados.add(p));
    if (n.tipo === 'rag') fontesDoRag(n).forEach((p) => usados.add(p));
  }
  return usados;
}
function estadoDe(id) {
  const lista = ISS.filter((i) => i.id === id);
  const erros = lista.filter((i) => i.sev === 'e').length;
  if (!lista.length) return '<span class="chip ok">Ok</span>';
  const texto = erros ? `${erros} ${erros === 1 ? 'erro' : 'erros'}` : `${lista.length} ${lista.length === 1 ? 'aviso' : 'avisos'}`;
  return `<span class="chip ${erros ? 'crit' : 'warn'}" title="${esc(lista.map((i) => i.m).join('\n'))}">${texto}</span>`;
}
function linhaElemento(n) {
  const t = TYPES[n.tipo];
  return `<tr data-linha="${esc(n.id)}"><td><span class="bdg" style="--c:${tcolor(n.tipo)}" title="${esc(t.label)}">${t.abbr}</span></td>
    <td class="el-nome"><button class="el-link" data-el="editar">${esc(n.nome)}</button><small>${esc(n.id)} · ${esc(n.arquivo)}</small></td>
    <td class="num">${n.usa.length}</td><td class="num">${usersOf(n.id).length}</td><td>${estadoDe(n.id)}</td>
    <td class="el-acoes"><button class="btn sm" data-el="editar">Editar</button><button class="btn sm" data-el="duplicar">Duplicar</button><button class="btn sm danger" data-el="excluir">Excluir</button></td></tr>`;
}
function renderElementos() {
  const q = EL.busca.toLowerCase();
  const seletor = $('#elTipo');
  seletor.innerHTML = `<option value="">Todos os tipos (${S.nodes.length})</option>${TYPE_ORDER.map((t) => {
    const qtd = S.nodes.filter((n) => n.tipo === t).length;
    return `<option value="${t}"${t === EL.tipo ? ' selected' : ''}>${TYPES[t].plural} (${qtd})</option>`;
  }).join('')}`;
  const lista = TYPE_ORDER.flatMap((t) => S.nodes.filter((n) => n.tipo === t)).filter((n) => (!EL.tipo || n.tipo === EL.tipo) && (!q || casaBusca(n, q)));
  const usados = arquivosDosElementos();
  const outros = Object.keys(S.files)
    .filter((p) => !usados.has(p) && (!q || p.toLowerCase().includes(q)))
    .sort();
  const tabela = lista.length
    ? `<table class="el-tabela"><thead><tr><th>Tipo</th><th>Elemento</th><th class="num">Usa</th><th class="num">Usado por</th><th>Estado</th><th><span class="sr">Ações</span></th></tr></thead><tbody>${lista.map(linhaElemento).join('')}</tbody></table>`
    : '<p class="empty">Nenhum elemento encontrado.</p>';
  const arquivos = outros
    .map(
      (p) =>
        `<tr data-arquivo="${esc(p)}"><td class="el-nome"><button class="el-link mono" data-arq="editar">${esc(p)}</button></td><td class="num">${fmtTamanho(S.files[p])}</td><td class="el-acoes"><button class="btn sm" data-arq="editar">Editar</button><button class="btn sm danger" data-arq="excluir">Excluir</button></td></tr>`,
    )
    .join('');
  $('#elCorpo').innerHTML = `${tabela}
    <div class="el-sub"><h3>Outros arquivos do pacote</h3><button class="btn sm" id="elNovoArq">+ Novo arquivo</button></div>
    ${arquivos ? `<table class="el-tabela"><tbody>${arquivos}</tbody></table>` : '<p class="empty">Nenhum outro arquivo.</p>'}`;
}
function duplicarElemento(id) {
  const c = duplicarNode(id);
  if (!c) return;
  renderAll();
  select(c.id);
  salvarAoCriar();
}
function excluirElemento(id) {
  const n = byId(id);
  if (!n || !confirm(`Excluir ${n.nome} (${n.id})? A exclusão chega à pasta quando você clicar em Salvar.`)) return;
  deleteNode(id);
}

/* ---------- outros arquivos ---------- */
const CAMINHO_RE = /^[\w-][\w. -]*(\/[\w-][\w. -]*)*\.(md|ya?ml|py|txt|json|csv)$/i;
function abrirArquivo(caminho) {
  if (travado()) return;
  const m = $('#modal');
  const novo = caminho == null;
  let texto = novo ? '' : S.files[caminho];
  m.innerHTML = `<form class="box ed ed-arquivo" id="arqForm">
    <div class="ed-topo"><h3>${novo ? 'Novo arquivo' : esc(caminho)}</h3>${modosHtml(['editor', 'split', 'preview'], 'editor')}</div>
    ${novo ? '<label class="fld">Caminho no pacote<input type="text" id="arqCaminho" class="mono" required placeholder="85-guias/guia.md"></label>' : ''}
    <div class="ed-corpo" id="arqCorpo"></div>
    <div class="row-btns ed-rodape"><button type="button" class="btn" id="arqCancelar">Cancelar</button><button class="btn primary">Aplicar</button></div></form>`;
  m.hidden = false;
  const estudio = criarEstudio($('#arqCorpo'), { texto, aoMudar: (t) => { texto = t; } });
  ligarModos($('#arqForm'), (modo) => estudio.modo(modo));
  $('#arqCancelar').onclick = fecharModal;
  $('#arqForm').onsubmit = (e) => {
    e.preventDefault();
    if (travado()) return;
    const alvo = novo ? $('#arqCaminho').value.trim() : caminho;
    if (novo && !CAMINHO_RE.test(alvo)) return toast('Use um caminho relativo, com extensão .md, .yaml, .txt, .json, .csv ou .py.', 'crit');
    if (novo && S.files[alvo] != null) return toast('Já existe um arquivo nesse caminho.', 'crit');
    if (alvo === 'ecosystem.yaml' || alvo === ARQ_CANVAS) return toast('Este arquivo é gerado pelo painel.', 'crit');
    S.files[alvo] = texto;
    S.sujo = true;
    concluirModal();
    renderSide();
    toast('Aplicado. Clique em Salvar, no topo, para gravar na pasta.', 'ok');
  };
}

/* ---------- propriedades do ecossistema ---------- */
function abrirPropriedades() {
  if (travado()) return;
  const m = $('#modal');
  const dominios = S.nodes.filter((n) => n.tipo === 'dominio');
  const autonomias = ['perguntar-antes', 'agir-e-relatar'];
  const autonomia = S.meta.autonomia && !autonomias.includes(S.meta.autonomia) ? [S.meta.autonomia, ...autonomias] : autonomias;
  m.innerHTML = `<form class="box" id="propForm"><h3>Propriedades do ecossistema</h3>
    <label class="fld">Nome<input type="text" id="propNome" required value="${esc(S.meta.nome || '')}"></label>
    <label class="fld">Versão<input type="text" id="propVersao" class="mono" required value="${esc(S.meta.versao || '')}"></label>
    <label class="fld">Descrição<textarea id="propDescricao" rows="3">${esc(S.meta.descricao || '')}</textarea></label>
    <label class="fld">Autonomia<select id="propAutonomia">${autonomia.map((a) => `<option${a === S.meta.autonomia ? ' selected' : ''}>${esc(a)}</option>`).join('')}</select></label>
    <label class="fld">Domínio raiz<select id="propRaiz">${dominios.map((d) => `<option value="${esc(d.id)}"${d.id === S.meta.raiz ? ' selected' : ''}>${esc(d.nome)} (${esc(d.id)})</option>`).join('')}</select></label>
    <p class="hint-txt">${ECO.aberto ? `Pasta: <code>${esc(ECO.aberto)}</code>` : 'Este pacote ainda não tem pasta.'}</p>
    <div class="row-btns" style="justify-content:flex-end"><button type="button" class="btn" id="propCancelar">Cancelar</button><button class="btn primary">Aplicar</button></div></form>`;
  m.hidden = false;
  $('#propNome').focus();
  $('#propCancelar').onclick = fecharModal;
  $('#propForm').onsubmit = (e) => {
    e.preventDefault();
    if (travado()) return;
    Object.assign(S.meta, {
      nome: $('#propNome').value.trim(),
      versao: $('#propVersao').value.trim(),
      autonomia: $('#propAutonomia').value,
    });
    const descricao = $('#propDescricao').value.trim();
    if (descricao) S.meta.descricao = descricao;
    else delete S.meta.descricao;
    if ($('#propRaiz').value) S.meta.raiz = $('#propRaiz').value;
    S.sujo = true;
    concluirModal();
    renderAll();
    toast('Aplicado. Clique em Salvar, no topo, para gravar na pasta.', 'ok');
  };
}

function abrirElementos() {
  EL.voltar = false;
  const m = $('#modal');
  m.innerHTML = `<div class="box el-caixa" data-sem-rascunho><div class="cfg-topo"><h3>Elementos do ecossistema</h3><button class="btn sm" id="elFechar">Fechar</button></div>
    <div class="el-barra">
      <input type="search" id="elBusca" placeholder="Buscar por nome ou id" aria-label="Buscar elementos" value="${esc(EL.busca)}">
      <select id="elTipo" aria-label="Filtrar por tipo"></select>
      <button class="btn sm primary" id="elNovo">+ Novo elemento</button>
      <button class="btn sm" id="elProps">Propriedades</button>
    </div>
    <div class="el-corpo" id="elCorpo"></div></div>`;
  m.hidden = false;
  renderElementos();
  $('#elFechar').onclick = fecharModal;
  $('#elBusca').oninput = (e) => {
    EL.busca = e.target.value.trim();
    renderElementos();
  };
  $('#elTipo').onchange = (e) => {
    EL.tipo = e.target.value;
    renderElementos();
  };
  $('#elNovo').onclick = () => {
    EL.voltar = true;
    abrirNovoElemento(EL.tipo || undefined);
  };
  $('#elProps').onclick = () => {
    EL.voltar = true;
    abrirPropriedades();
  };
  $('#elCorpo').onclick = aoClicarElementos;
}
function aoClicarElementos(e) {
  if (e.target.id === 'elNovoArq') {
    EL.voltar = true;
    return abrirArquivo();
  }
  const el = e.target.closest('[data-el]');
  if (el) {
    const id = el.closest('[data-linha]').dataset.linha;
    if (el.dataset.el === 'editar') {
      EL.voltar = true;
      abrirEditor(id);
    }
    if (el.dataset.el === 'duplicar') duplicarElemento(id);
    if (el.dataset.el === 'excluir') excluirElemento(id);
    return;
  }
  const arq = e.target.closest('[data-arq]');
  if (!arq) return;
  const caminho = arq.closest('[data-arquivo]').dataset.arquivo;
  if (arq.dataset.arq === 'editar') {
    EL.voltar = true;
    return abrirArquivo(caminho);
  }
  if (travado() || !confirm(`Excluir ${caminho}? A exclusão chega à pasta quando você clicar em Salvar.`)) return;
  delete S.files[caminho];
  S.sujo = true;
  renderSide();
}
