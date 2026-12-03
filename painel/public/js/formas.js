'use strict';

/* ---------- formas geométricas: a identidade visual de cada tipo ---------- */
// Desenhadas numa caixa de 24 × 24 e pintadas com a cor do tipo (currentColor).
const FORMA = {
  dominio: '<path d="M12 2.6 20.2 7.3v9.4L12 21.4 3.8 16.7V7.3z"/>',
  orquestrador: '<circle cx="12" cy="12" r="7.6" fill="none" stroke="currentColor" stroke-width="3.2"/><circle cx="12" cy="12" r="3"/>',
  multiagentes: '<circle cx="12" cy="7.2" r="4.3"/><circle cx="6.9" cy="16.2" r="4.3" opacity=".72"/><circle cx="17.1" cy="16.2" r="4.3" opacity=".5"/>',
  workflow: '<path d="M3.5 5.2 10.6 12l-7.1 6.8z" opacity=".55"/><path d="M11.6 5.2 18.7 12l-7.1 6.8z"/>',
  agente: '<rect x="4" y="4" width="16" height="16" rx="4.6"/>',
  subagente: '<path d="M12 3.6 20.4 12 12 20.4 3.6 12z"/>',
  skill: '<path d="M12 3.6 20.8 19.4H3.2z"/>',
  rag: '<rect x="3.6" y="4" width="16.8" height="4.4" rx="1.6"/><rect x="3.6" y="9.8" width="16.8" height="4.4" rx="1.6" opacity=".7"/><rect x="3.6" y="15.6" width="16.8" height="4.4" rx="1.6" opacity=".42"/>',
  voce: '<circle cx="12" cy="8.2" r="4.2"/><path d="M4.2 20.4c.6-4.4 3.9-6.9 7.8-6.9s7.2 2.5 7.8 6.9z"/>',
  fabrica: '<rect x="3.5" y="3.5" width="7.4" height="7.4" rx="2"/><rect x="13.1" y="3.5" width="7.4" height="7.4" rx="3.7" opacity=".7"/><rect x="3.5" y="13.1" width="7.4" height="7.4" rx="3.7" opacity=".7"/><rect x="13.1" y="13.1" width="7.4" height="7.4" rx="2" opacity=".45"/>',
};
const corDaForma = (tipo) => (TYPES[tipo] ? tcolor(tipo) : 'var(--ink-2)');
// Forma para usar dentro de HTML.
const forma = (tipo, px = 16) =>
  `<svg class="forma" viewBox="0 0 24 24" width="${px}" height="${px}" fill="currentColor" style="color:${corDaForma(tipo)}" aria-hidden="true">${FORMA[tipo] || FORMA.agente}</svg>`;
// Forma para usar dentro do SVG do mapa.
const formaSvg = (tipo, x, y, px) =>
  `<svg class="forma" x="${x}" y="${y}" width="${px}" height="${px}" viewBox="0 0 24 24" fill="currentColor" style="color:${corDaForma(tipo)}">${FORMA[tipo] || FORMA.agente}</svg>`;

/* ---------- provedores: logotipo, cor e loader ---------- */
// Os logotipos vêm de vendor/logos-llm.js. Os monocromáticos seguem a cor do texto, nos dois temas.
const PROVEDOR_VISUAL = {
  anthropic: { nome: 'Claude', cor: '#d97757' },
  openai: { nome: 'OpenAI', cor: '#10a37f', mono: true },
  gemini: { nome: 'Gemini', cor: '#4285f4' },
  mistral: { nome: 'Mistral', cor: '#fa520f' },
  groq: { nome: 'Groq', cor: '#f55036', mono: true },
  deepseek: { nome: 'DeepSeek', cor: '#4d6bfe' },
  xai: { nome: 'Grok', cor: '#64748b', mono: true },
  openrouter: { nome: 'OpenRouter', cor: '#6467f2', mono: true },
  ollama: { nome: 'Ollama', cor: '#78716c', mono: true },
  custom: { nome: 'Compatível com OpenAI', cor: '#0ea5e9' },
  sim: { nome: 'Simulação', cor: '#8b5cf6' },
};
// Sem logotipo oficial: uma tomada para o servidor próprio e a forma da Fábrica para a Simulação.
const LOGO_PROPRIO = {
  custom: '<path d="M8.5 3v4.5M15.5 3v4.5M6 7.5h12v3.2a6 6 0 0 1-12 0zM12 16.7V21" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>',
  sim: '<path d="M12 2.6 20.2 7.3v9.4L12 21.4 3.8 16.7V7.3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="12" r="3.4"/>',
};
const visualDe = (provedor) => PROVEDOR_VISUAL[provedor] || { nome: provedor || 'Modelo', cor: 'var(--accent)' };
// "anthropic:claude-haiku-5-5", "sim" ou { provider } → id do provedor.
const provedorDoAlvo = (alvo) => (typeof alvo === 'string' ? (alvo === 'sim' ? 'sim' : alvo.split(':')[0]) : alvo?.provider || '');
// Cada cópia ganha ids próprios: dois gradientes com o mesmo id quebrariam um ao outro.
let logoSeq = 0;
function desenhoDoLogo(provedor) {
  const bruto = window.LOGOS_LLM?.[provedor] || LOGO_PROPRIO[provedor] || LOGO_PROPRIO.custom;
  const k = ++logoSeq;
  return bruto.replace(/id="([^"]+)"/g, (_, id) => `id="${id}-${k}"`).replace(/url\(#([^)]+)\)/g, (_, id) => `url(#${id}-${k})`);
}
const corDoLogo = (provedor) => (visualDe(provedor).mono ? 'var(--ink)' : visualDe(provedor).cor);
// Logotipo para usar dentro de HTML.
function logoLLM(provedor, px = 16) {
  const v = visualDe(provedor);
  return `<svg class="logo-llm" viewBox="0 0 24 24" width="${px}" height="${px}" fill="currentColor" style="color:${corDoLogo(provedor)}" role="img" aria-label="${esc(v.nome)}"><title>${esc(v.nome)}</title>${desenhoDoLogo(provedor)}</svg>`;
}
// Logotipo para usar dentro do SVG do mapa.
const logoLLMSvg = (provedor, x, y, px) =>
  `<svg class="logo-llm" x="${x}" y="${y}" width="${px}" height="${px}" viewBox="0 0 24 24" fill="currentColor" style="color:${corDoLogo(provedor)}">${desenhoDoLogo(provedor)}</svg>`;
// Logotipo seguido do nome do modelo, onde quer que o modelo apareça.
function comLogo(alvo, texto) {
  const provedor = provedorDoAlvo(alvo);
  return `<span class="com-logo">${logoLLM(provedor, 14)}<span>${esc(texto)}</span></span>`;
}
// O logotipo gira, para e gira de novo; um arco na cor do provedor gira no sentido contrário.
const ARCO_LLM = '<circle class="arco" r="16" pathLength="100"/>';
function loaderSvg(provedor, x, y) {
  const v = visualDe(provedor);
  return `<g class="llm-loader" transform="translate(${x} ${y})" style="--p:${v.cor}"><circle class="halo-llm" r="17"/>${ARCO_LLM}<g class="logo-gira">${logoLLMSvg(provedor, -10, -10, 20)}</g></g>`;
}
function loaderHtml(provedor, px = 22) {
  const v = visualDe(provedor || 'sim');
  return `<svg class="llm-loader-html" viewBox="-18 -18 36 36" width="${px}" height="${px}" style="--p:${v.cor}" role="img" aria-label="${esc(v.nome)} processando"><g class="llm-loader">${ARCO_LLM}<g class="logo-gira">${logoLLMSvg(provedor || 'sim', -10, -10, 20)}</g></g></svg>`;
}
// Marca do provedor em Configurações: o mesmo logotipo do loader, parado.
function marcaProvedor(provedor) {
  return `<span class="marca-provedor" style="--p:${visualDe(provedor).cor}">${logoLLM(provedor, 18)}</span>`;
}
