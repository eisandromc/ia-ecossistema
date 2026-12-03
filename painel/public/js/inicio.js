'use strict';

/* ---------- início ---------- */
(async () => {
  try {
    await carregarProvedores();
  } catch (e) {
    toast(e.message, 'crit');
  }
  let pacote;
  try {
    await Promise.all([carregarDiretorios(), carregarModelos()]);
    renderConn();
    pacote = await buscarPacote(ECO.atual);
  } catch (e) {
    return toast(`Não consegui carregar o ecossistema: ${e.message}`, 'crit');
  }
  abrirConectado(pacote);
})();
