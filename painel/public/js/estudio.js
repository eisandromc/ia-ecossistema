'use strict';

/* ---------- editor de Markdown: mesmo código e formato de tools/markdown ---------- */
const ES_ICONE = {
  codigo: '<path d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-12-2 14"/>',
  olho: '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  copiar: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
  citacao: '<path d="M10 7H5v5h5c0 3-1 4-3 5m12-10h-5v5h5c0 3-1 4-3 5"/>',
  marcadores: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  numerada: '<path d="M10 6h10m-10 6h10m-10 6h10M4 4h1v5M3.5 14c.4-2 4-1.8 3 1L4 18h3"/>',
  tarefa: '<rect x="3" y="5" width="6" height="6" rx="1"/><path d="M13 8h8m-8 9h8M3 17l2 2 4-5"/>',
  bloco: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m7 9 3 3-3 3m6 0h4"/>',
  link: '<path d="M10 13a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.7-5.7l-1.7 1.7m2.4 4.5a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.7 5.7l1.7-1.7"/>',
  imagem: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9" r="1.5"/><path d="m4 17 5-4 4 3 4-6 4 5"/>',
  tabela: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 15h18M11 9v11"/>',
  linha: '<path d="M4 12h16"/>',
  nota: '<path d="M3 17h9m-9-4h6m6-7 2-2v9m-2 0h4"/>',
  seta: '<path d="m7 10 5 5 5-5"/>',
  quebra: '<path d="M4 6h16M4 12h13a3 3 0 0 1 0 6h-4m2-2-2 2 2 2M4 18h5"/>',
  formulario: '<path d="M4 5h16M4 12h16M4 19h10"/>',
  lapis: '<path d="m14 5 5 5M5 19l4-1 11-11-4-4L5 14z"/>',
  lado: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 5v14"/>',
};
const CHAVE_QUEBRA = 'painel.quebraLinha';
const esIcone = (nome) => `<svg class="es-icone" viewBox="0 0 24 24" aria-hidden="true">${ES_ICONE[nome]}</svg>`;
const esFerramenta = (comando, titulo, conteudo, classe = '') =>
  `<button type="button" class="es-tool ${classe}" data-command="${comando}" aria-label="${titulo}" title="${titulo}">${conteudo}</button>`;
const ES_TITULOS = [1, 2, 3, 4, 5, 6].map((n) => `<button type="button" data-command="h${n}"><span>${'#'.repeat(n)}</span> Título ${n}</button>`).join('');
const ES_DIVISOR = '<span class="es-divisor" aria-hidden="true"></span>';

function estudioHtml() {
  return `<div class="estudio"><div class="es-area" data-mode="editor">
    <section class="es-painel es-editor" aria-label="Editor">
      <div class="es-cabeca"><div>${esIcone('codigo')}<h2>Editor</h2></div><span class="es-chip">MARKDOWN</span></div>
      <div class="es-formato" role="group" aria-label="Ferramentas de formatação">
        <button type="button" class="es-tool es-gatilho-h" popovertarget="esTitulos" aria-label="Títulos de nível 1 a 6" title="Títulos"><span aria-hidden="true">H</span>${esIcone('seta')}</button>
        <div id="esTitulos" popover class="es-menu-h">${ES_TITULOS}</div>
        ${esFerramenta('bold', 'Negrito (Ctrl/⌘ B)', 'B', 'es-forte')}${esFerramenta('italic', 'Itálico (Ctrl/⌘ I)', 'I', 'es-italico')}${esFerramenta('strike', 'Tachado', 'S', 'es-riscado')}
        ${ES_DIVISOR}
        ${esFerramenta('quote', 'Citação', esIcone('citacao'))}${esFerramenta('ul', 'Lista com marcadores', esIcone('marcadores'))}${esFerramenta('ol', 'Lista numerada', esIcone('numerada'))}${esFerramenta('task', 'Lista de tarefas', esIcone('tarefa'))}
        ${ES_DIVISOR}
        ${esFerramenta('inline-code', 'Código em linha', esIcone('codigo'))}${esFerramenta('code', 'Bloco de código', esIcone('bloco'))}${esFerramenta('link', 'Link', esIcone('link'))}${esFerramenta('image', 'Imagem', esIcone('imagem'))}${esFerramenta('table', 'Tabela', esIcone('tabela'))}${esFerramenta('rule', 'Linha horizontal', esIcone('linha'))}${esFerramenta('footnote', 'Nota de rodapé', esIcone('nota'))}
        ${ES_DIVISOR}
        <button type="button" class="es-tool" data-es-quebra aria-pressed="false" aria-label="Quebra de linha" title="Quebra de linha (Alt Z)">${esIcone('quebra')}</button>
      </div>
      <div class="es-edicao">
        <div class="es-linhas" aria-hidden="true"></div>
        <div class="es-fonte">
          <div class="es-janela" aria-hidden="true"><pre class="es-sintaxe"></pre><div class="es-medida"></div></div>
          <textarea id="esMarkdown" wrap="off" aria-label="Código Markdown" autocomplete="off" autocapitalize="off" spellcheck="false"></textarea>
        </div>
      </div>
    </section>
    <section class="es-painel es-visual" aria-label="Visualizador">
      <div class="es-cabeca"><div>${esIcone('olho')}<h2>Visualizador</h2></div><span class="es-chip es-vivo"><span></span> AO VIVO</span></div>
      <div class="es-barra-previa"><span>DOCUMENTO FORMATADO</span><button type="button" class="es-copiar" data-es-copiar>${esIcone('copiar')}Copiar Markdown</button></div>
      <div class="es-previa markdown-body" tabindex="0" aria-label="Documento formatado"></div>
    </section>
  </div>
  <div class="es-status"><span data-es-posicao>Lin 1, Col 1</span><span data-es-contagem></span><span class="es-motor"><span></span> CommonMark + GFM</span></div></div>`;
}

// Monta o editor dentro de raiz. O cabeçalho YAML aparece no editor, mas não no conteúdo formatado.
function criarEstudio(raiz, { texto, aoMudar }) {
  const { boldSelection, highlightMarkdown, renderMarkdown } = window.MarkdownStudio;
  raiz.innerHTML = estudioHtml();
  const editor = raiz.querySelector('#esMarkdown');
  const syntaxLayer = raiz.querySelector('.es-sintaxe');
  const preview = raiz.querySelector('.es-previa');
  const workspace = raiz.querySelector('.es-area');
  const lineNumbers = raiz.querySelector('.es-linhas');
  const position = raiz.querySelector('[data-es-posicao]');
  const stats = raiz.querySelector('[data-es-contagem]');
  const headingMenu = raiz.querySelector('#esTitulos');
  const medida = raiz.querySelector('.es-medida');
  const botaoQuebra = raiz.querySelector('[data-es-quebra]');
  const medidor = document.createElement('div');
  const formatNumber = new Intl.NumberFormat('pt-BR').format;
  let renderedLines = 0;
  let previewFrame = 0;
  // A quebra de linha vem ligada: a linha se ajusta à largura do editor até alguém desligar.
  let quebra = store.get(CHAVE_QUEBRA) !== '0';

  const setMode = (mode) => (workspace.dataset.mode = mode);
  function updatePosition() {
    const offset = editor.selectionDirection === 'backward' ? editor.selectionStart : editor.selectionEnd;
    const preceding = editor.value.slice(0, offset);
    const line = preceding.split('\n').length;
    const column = Array.from(preceding.slice(preceding.lastIndexOf('\n') + 1)).length + 1;
    position.textContent = `Lin ${formatNumber(line)}, Col ${formatNumber(column)}`;
  }
  function syncEditorScroll() {
    lineNumbers.scrollTop = editor.scrollTop;
    syntaxLayer.style.transform = `translate(${-editor.scrollLeft}px, ${-editor.scrollTop}px)`;
  }
  // Com a quebra ligada, cada número precisa ter a altura que a linha ocupa na tela.
  function medirLinhas() {
    const largura = editor.clientWidth;
    if (!quebra || !largura) return;
    raiz.querySelector('.es-edicao').style.setProperty('--es-largura', `${largura}px`);
    const linhas = editor.value.split('\n').map((texto) => {
      const d = document.createElement('div');
      d.textContent = texto || '\u200b';
      return d;
    });
    medida.replaceChildren(...linhas);
    const numeros = linhas.map((d, i) => {
      const n = document.createElement('div');
      n.textContent = i + 1;
      n.style.height = `${d.getBoundingClientRect().height}px`;
      return n;
    });
    lineNumbers.replaceChildren(...numeros);
    medida.replaceChildren();
    syncEditorScroll();
  }
  function aplicarQuebra() {
    editor.wrap = quebra ? 'soft' : 'off';
    raiz.querySelector('.es-edicao').toggleAttribute('data-quebra', quebra);
    botaoQuebra.setAttribute('aria-pressed', String(quebra));
    editor.scrollLeft = 0;
    renderedLines = 0;
    updateDocument();
    medirLinhas();
  }
  function alternarQuebra() {
    quebra = !quebra;
    store.set(CHAVE_QUEBRA, quebra ? '1' : '0');
    aplicarQuebra();
    editor.focus({ preventScroll: true });
  }
  function updateDocument() {
    const source = editor.value;
    const lines = source.split('\n').length;
    const words = (source.match(/[\p{L}\p{N}]+(?:[’'-][\p{L}\p{N}]+)*/gu) ?? []).length;
    const characters = Array.from(source).length;
    stats.textContent = `${formatNumber(words)} ${words === 1 ? 'palavra' : 'palavras'} · ${formatNumber(characters)} ${characters === 1 ? 'caractere' : 'caracteres'}`;
    if (!quebra && lines !== renderedLines) {
      lineNumbers.textContent = Array.from({ length: lines }, (_, index) => index + 1).join('\n');
      renderedLines = lines;
    }
    syncEditorScroll();
    updatePosition();
    cancelAnimationFrame(previewFrame);
    previewFrame = requestAnimationFrame(() => {
      renderMarkdown(bodyOf(source), preview);
      highlightMarkdown(source, renderMarkdown(source, medidor), syntaxLayer);
      medirLinhas();
      syncEditorScroll();
    });
  }
  function saveAndUpdate() {
    aoMudar(editor.value);
    updateDocument();
  }

  function replaceText(start, end, replacement, selectionStart = replacement.length, selectionEnd = selectionStart) {
    editor.focus({ preventScroll: true });
    editor.setSelectionRange(start, end);

    // A edição nativa mantém os comandos da barra no histórico de desfazer.
    if (!document.execCommand('insertText', false, replacement)) {
      editor.setRangeText(replacement, start, end, 'end');
      saveAndUpdate();
    }
    editor.setSelectionRange(start + selectionStart, start + selectionEnd);
    updatePosition();
  }

  function wrapSelection(open, close, placeholder) {
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const selected = editor.value.slice(start, end);
    const core = selected.trim() || placeholder;
    const leading = selected.trim() ? (selected.match(/^\s*/)?.[0] ?? '') : '';
    const trailing = selected.trim() ? (selected.match(/\s*$/)?.[0] ?? '') : '';
    const from = leading.length + open.length;
    replaceText(start, end, leading + open + core + close + trailing, from, from + core.length);
  }

  function addBold() {
    const { value, selectionStart, selectionEnd } = editor;
    if (selectionStart === selectionEnd) {
      wrapSelection('**', '**', 'texto em negrito');
      return;
    }

    const selection = boldSelection(value, selectionStart, selectionEnd);
    if (selection.text === value.slice(selectionStart, selectionEnd)) {
      editor.focus({ preventScroll: true });
      return;
    }
    replaceText(selectionStart, selectionEnd, selection.text, selection.start, selection.end);
  }

  function addInlineCode() {
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const selected = editor.value.slice(start, end) || 'código';
    const longestRun = (selected.match(/`+/g) ?? []).reduce((longest, run) => Math.max(longest, run.length), 0);
    const delimiter = '`'.repeat(longestRun + 1);
    const needsPadding = /^`|`$/.test(selected) || (selected.startsWith(' ') && selected.endsWith(' ') && selected.trim());
    const padding = needsPadding ? ' ' : '';
    const from = delimiter.length + padding.length;
    replaceText(start, end, delimiter + padding + selected + padding + delimiter, from, from + selected.length);
  }

  function activeLines() {
    const { value, selectionStart, selectionEnd } = editor;
    const start = selectionStart === 0 ? 0 : value.lastIndexOf('\n', selectionStart - 1) + 1;
    const lastSelected = selectionEnd > selectionStart && value[selectionEnd - 1] === '\n'
      ? selectionEnd - 1
      : selectionEnd;
    const nextLine = value.indexOf('\n', lastSelected);
    const end = nextLine === -1 ? value.length : nextLine;
    return { start, end, lines: value.slice(start, end).split('\n') };
  }

  function transformLines(transform, placeholder) {
    const { start, end, lines } = activeLines();
    if (lines.length === 1 && !lines[0].trim()) {
      const replacement = transform(placeholder, 0);
      const from = replacement.length - placeholder.length;
      replaceText(start, end, replacement, from, replacement.length);
      return;
    }

    let item = 0;
    const replacement = lines.map(line => line.trim() ? transform(line, item++) : line).join('\n');
    if (editor.selectionStart !== editor.selectionEnd) {
      replaceText(start, end, replacement, 0, replacement.length);
    } else {
      replaceText(start, end, replacement);
    }
  }

  function prefixLine(prefix, line) {
    const indent = line.match(/^[\t ]*/)?.[0] ?? '';
    return indent + prefix + line.slice(indent.length);
  }

  function insertBlock(content, startOffset = content.length, endOffset = startOffset) {
    const { value, selectionStart, selectionEnd } = editor;
    const left = value.slice(0, selectionStart);
    const right = value.slice(selectionEnd);
    const leading = !left || left.endsWith('\n\n') ? '' : left.endsWith('\n') ? '\n' : '\n\n';
    const trailing = !right || right.startsWith('\n\n') ? '' : right.startsWith('\n') ? '\n' : '\n\n';
    replaceText(selectionStart, selectionEnd, leading + content + trailing, leading.length + startOffset, leading.length + endOffset);
  }

  function addFencedCode() {
    const selected = editor.value.slice(editor.selectionStart, editor.selectionEnd) || '// Escreva seu código aqui';
    let longestRun = 2;
    for (const [, run] of selected.matchAll(/^ {0,3}(`{3,})/gm)) {
      longestRun = Math.max(longestRun, run.length);
    }
    const fence = '`'.repeat(longestRun + 1);
    const opening = fence + 'js\n';
    const closing = selected.endsWith('\n') ? fence : '\n' + fence;
    insertBlock(opening + selected + closing, opening.length, opening.length + selected.length);
  }

  function addLink(isImage) {
    const start = editor.selectionStart;
    const end = editor.selectionEnd;
    const selected = editor.value.slice(start, end).trim().replace(/\s*\n\s*/g, ' ');
    const label = (selected || (isImage ? 'Descrição da imagem' : 'Texto do link'))
      .replace(/[\\[\]]/g, '\\$&');
    const url = isImage ? 'https://' : 'https://exemplo.com';
    const opening = (isImage ? '![' : '[') + label + '](';
    replaceText(start, end, opening + url + ')', opening.length, opening.length + url.length);
  }

  function addFootnote() {
    const { value, selectionStart, selectionEnd } = editor;
    let number = 1;
    const references = new Set([...value.matchAll(/\[\^([^\]\n]+)\]/g)].map(match => match[1]));
    while (references.has(`nota-${number}`)) number += 1;

    const reference = `[^nota-${number}]`;
    const body = 'Texto da nota';
    const right = value.slice(selectionEnd);
    const selected = value.slice(selectionStart, selectionEnd);
    const withReference = selected + reference + right;
    const separator = withReference.endsWith('\n\n') ? '' : withReference.endsWith('\n') ? '\n' : '\n\n';
    const definition = withReference + separator + reference + ': ';
    replaceText(selectionStart, value.length, definition + body, definition.length, definition.length + body.length);
  }

  const table = '| Coluna A | Coluna B |\n| --- | --- |\n| Valor A | Valor B |';
  const commands = {
    bold: addBold,
    italic: () => wrapSelection('*', '*', 'texto em itálico'),
    strike: () => wrapSelection('~~', '~~', 'texto riscado'),
    quote: () => transformLines(line => prefixLine('> ', line), 'Citação'),
    ul: () => transformLines(line => prefixLine('- ', line), 'Item'),
    ol: () => transformLines((line, index) => prefixLine(`${index + 1}. `, line), 'Item'),
    task: () => transformLines(line => prefixLine('- [ ] ', line), 'Tarefa'),
    'inline-code': addInlineCode,
    code: addFencedCode,
    link: () => addLink(false),
    image: () => addLink(true),
    table: () => insertBlock(table, 2, 10),
    rule: () => insertBlock('---'),
    footnote: addFootnote,
  };

  function applyCommand(command) {
    if (/^h[1-6]$/.test(command)) {
      headingMenu.hidePopover?.();
      const marker = '#'.repeat(Number(command[1])) + ' ';
      transformLines(line => prefixLine(marker, line.replace(/^([\t ]*)#{1,6}(?:[\t ]+|$)/, '$1')), 'Título');
      return;
    }
    commands[command]?.();
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(editor.value);
      toast('Markdown copiado.', 'ok');
    } catch {
      toast('O navegador não permitiu copiar o texto.', 'warn');
    }
  }
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.command) applyCommand(b.dataset.command);
    if (b.dataset.esCopiar !== undefined) copiar();
    if (b.dataset.esQuebra !== undefined) alternarQuebra();
  });
  editor.addEventListener('keydown', (e) => {
    if (e.altKey && !e.ctrlKey && !e.metaKey && e.code === 'KeyZ') {
      e.preventDefault();
      return alternarQuebra();
    }
    if (e.isComposing || e.altKey || e.shiftKey || (!e.ctrlKey && !e.metaKey)) return;
    const tecla = e.key.toLowerCase();
    if (tecla !== 'b' && tecla !== 'i') return;
    e.preventDefault();
    applyCommand(tecla === 'b' ? 'bold' : 'italic');
  });
  editor.addEventListener('input', saveAndUpdate);
  editor.addEventListener('scroll', syncEditorScroll);
  for (const evento of ['select', 'click', 'keyup']) editor.addEventListener(evento, updatePosition);

  // A largura muda com o modo Lado a lado, com a janela e com a barra de rolagem.
  new ResizeObserver(medirLinhas).observe(editor);

  editor.value = texto;
  aplicarQuebra();
  return {
    valor: () => editor.value,
    modo: (m) => {
      setMode(m);
      syncEditorScroll();
      if (m !== 'preview') editor.focus({ preventScroll: true });
    },
  };
}
