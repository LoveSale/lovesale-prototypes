/* Regressões da edição compartilhada e do arquivamento de testes. */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const versoes = require('../prototipo/versoes-testes.js');

const teste = {
  id: 'teste-1', atualizado: 1700000000000,
  texto: 'Descrição inicial', resposta: '', apagado: false, concluido: 0
};

const edicao = (campo, valor) => ({ campo, valor, base: versoes.versao(teste, campo) });

test('pergunta e resposta editadas em paralelo são preservadas nas duas ordens', () => {
  const pergunta = edicao('texto', 'Descrição do gestor');
  const resposta = edicao('resposta', 'Resposta do programador');
  for (const [primeira, segunda] of [[pergunta, resposta], [resposta, pergunta]]) {
    const resultado = versoes.editarCampo(versoes.editarCampo(teste, primeira).item, segunda);
    assert.equal(resultado.estado, 'salvo');
    assert.equal(resultado.item.texto, pergunta.valor);
    assert.equal(resultado.item.resposta, resposta.valor);
  }
});

test('segunda edição do mesmo campo exige revisão e o reenvio idêntico é seguro', () => {
  const primeira = edicao('resposta', 'Primeira resposta');
  const segunda = edicao('resposta', 'Segunda resposta');
  const salvo = versoes.editarCampo(teste, primeira).item;
  assert.deepEqual(versoes.editarCampo(salvo, primeira), { estado: 'salvo', item: salvo });
  assert.deepEqual(versoes.editarCampo(salvo, segunda), { estado: 'conflito', item: salvo });
  const revisado = { ...segunda, base: versoes.versao(salvo, 'resposta') };
  assert.equal(versoes.editarCampo(salvo, revisado).item.resposta, segunda.valor);
});

test('arquivar e mesclar alterações de outro navegador preservam o conteúdo', () => {
  const arquivado = versoes.marcar(teste, { apagado: true });
  const respondido = versoes.editarCampo(teste, edicao('resposta', 'Resposta salva')).item;
  const combinado = versoes.mesclar(arquivado, respondido);
  assert.equal(combinado.apagado, true);
  assert.equal(combinado.texto, teste.texto);
  assert.equal(combinado.resposta, 'Resposta salva');
  assert.equal(versoes.editarCampo(combinado, edicao('texto', 'Rascunho')).estado, 'indisponivel');
  const restaurado = versoes.marcar(combinado, { apagado: false });
  assert.equal(restaurado.apagado, false);
  assert.equal(restaurado.resposta, 'Resposta salva');
});
