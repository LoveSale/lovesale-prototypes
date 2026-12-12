/* Love Sale · Mesclagem das alterações de cada campo no navegador e no servidor. */
(() => {
  'use strict';

  const campos = ['texto', 'resposta', 'concluido', 'apagado'];

  function versao(item, campo) {
    return item.versoes?.[campo] ?? (item[campo] == null ? '' : String(item.atualizado).padStart(13, '0'));
  }

  function maisRecente(local, remoto) {
    return !remoto || campos.some(campo => versao(local, campo) > versao(remoto, campo));
  }

  function mesclar(base, entrada) {
    if (!base) return entrada;
    const resultado = { ...base, atualizado: Math.max(base.atualizado, entrada.atualizado), versoes: {} };
    for (const campo of campos) {
      const vencedor = versao(entrada, campo) > versao(base, campo) ? entrada : base;
      resultado[campo] = vencedor[campo];
      resultado.versoes[campo] = versao(vencedor, campo);
    }
    return resultado;
  }

  function marcar(item, mudancas) {
    const atualizado = Math.max(Date.now(), item.atualizado + 1);
    const carimbo = String(atualizado).padStart(13, '0') + '-' + Math.random().toString(36).slice(2);
    const versoes = Object.fromEntries(campos.map(campo => [
      campo, Object.hasOwn(mudancas, campo) ? carimbo : versao(item, campo)
    ]));
    return { ...item, ...mudancas, atualizado, versoes };
  }

  function editarCampo(item, { campo, base, valor }) {
    if (!item || item.apagado) return { estado: 'indisponivel', item };
    if ((item[campo] || '') === valor) return { estado: 'salvo', item };
    if (versao(item, campo) !== base) return { estado: 'conflito', item };
    return { estado: 'salvo', item: marcar(item, { [campo]: valor }) };
  }

  const api = { campos, versao, maisRecente, mesclar, marcar, editarCampo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else window.LS.versoesTestes = api;
})();
