'use strict';

/* ---------- configurações: conexões, modelos, animações e execução ---------- */
const CHAVE_CONFIG = 'painel.config';
const CAIXAS_CONFIG = ['optGates', 'optAnim', 'optCam'];
const NUMEROS_CONFIG = ['optBudget', 'optTasks'];
const config = $('#config');

function mostrarAbaConfig(aba) {
  $$('[data-cfg]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.cfg === aba)));
  $$('[data-cfg-painel]').forEach((p) => (p.hidden = p.dataset.cfgPainel !== aba));
  if (aba === 'custos') renderCustos();
}
function abrirConfig(aba = 'conexoes') {
  mostrarAbaConfig(aba);
  config.hidden = false;
  $('#cfgFechar').focus();
}
function fecharConfig() {
  config.hidden = true;
}
function guardarConfig() {
  const valores = { velocidade: S.speed };
  for (const id of CAIXAS_CONFIG) valores[id] = $(`#${id}`).checked;
  for (const id of NUMEROS_CONFIG) valores[id] = $(`#${id}`).value;
  store.set(CHAVE_CONFIG, JSON.stringify(valores));
}
function restaurarConfig() {
  let valores = {};
  try {
    valores = JSON.parse(store.get(CHAVE_CONFIG) || '{}');
  } catch {}
  for (const id of CAIXAS_CONFIG) if (typeof valores[id] === 'boolean') $(`#${id}`).checked = valores[id];
  for (const id of NUMEROS_CONFIG) if (valores[id]) $(`#${id}`).value = valores[id];
  $(`[data-speed="${CSS.escape(String(valores.velocidade ?? ''))}"]`)?.click();
}
$('#btnConfig').onclick = () => abrirConfig();
$('#cfgFechar').onclick = fecharConfig;
config.addEventListener('click', (e) => {
  if (e.target === config) fecharConfig();
  const aba = e.target.closest('[data-cfg]');
  if (aba) mostrarAbaConfig(aba.dataset.cfg);
  if (e.target.closest('[data-speed]')) guardarConfig();
});
$('[data-cfg-painel="animacoes"]').addEventListener('change', guardarConfig);
restaurarConfig();
