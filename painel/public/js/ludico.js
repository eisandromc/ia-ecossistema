'use strict';

/* ---------- narrador ---------- */
const nomeDe = (id) => {
  if (!id) return 'você';
  if (id === 'fabrica') return 'a Fábrica';
  const n = byId(id);
  return n ? n.nome : id;
};
const avaDe = (id) => {
  if (!id) return forma('voce', 14);
  if (id === 'fabrica') return forma('fabrica', 14);
  const n = byId(id);
  return forma(n ? n.tipo : 'agente', 14);
};

/* ---------- ritmo: velocidade e passo a passo ---------- */
function passo(texto) {
  const r = S.run;
  if (!r || !$('#optStep').checked) return Promise.resolve();
  // Com a execução já parada, o aviso de abort não dispara de novo e a promessa ficaria presa.
  if (r.abort.signal.aborted) return Promise.reject(abortErr());
  $('#btnNext').title = `Próximo: ${texto}. Atalho: barra de espaço`;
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
