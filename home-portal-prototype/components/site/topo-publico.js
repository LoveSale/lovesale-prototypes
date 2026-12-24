/* Cabeçalho público padrão: o mesmo LS.ui.topo das telas internas, sem o coração do tutorial.
   A página declara [data-topo-publico] e, para o link de retorno, data-voltar e data-rotulo-voltar.
   Com data-conta-cadastro e lib/auth/contas-cadastro.js carregado, mostra a conta de cadastro logada:
   o título ganha o papel (ex.: "Área de trabalho · Advogado") e o menu da conta entra no lugar do vazio. */
(() => {
  'use strict';
  const LS = window.LS;
  const alvo = document.querySelector('[data-topo-publico]');
  if (!alvo || !LS?.ui?.topo) return;
  const dados = alvo.dataset;
  const usaConta = Object.hasOwn(dados, 'contaCadastro') && Boolean(LS.contaCadastro);
  const conta = usaConta ? LS.contaCadastro.atual() : null;
  const titulo = dados.titulo || '';

  const mensagens = conta ? LS.contaCadastro.menuMensagens(conta) : null;
  const menu = conta
    ? LS.ui.menuConta({
        nome: conta.nome,
        papel: conta.rotulo,
        avisos: mensagens.avisos,
        itens: [{ rotulo: 'Meu cadastro', icone: 'documento', act: 'abrir-meu-cadastro' }, ...(mensagens.item ? [mensagens.item] : [])]
      })
    : '';

  alvo.outerHTML = LS.ui.topo({
    titulo: conta && titulo ? titulo + ' · ' + conta.papel : titulo,
    trilha: dados.trilha || '',
    conta: menu,
    voltar: dados.voltar || LS.raiz + 'index.html',
    rotuloVoltar: dados.rotuloVoltar,
    tutorial: false
  });

  if (!usaConta) return;

  LS.acao('abrir-meu-cadastro', () => {
    const agora = LS.contaCadastro.atual();
    if (agora) location.href = LS.raiz + agora.cadastro;
  });
  LS.acao('abrir-mensagens', () => {
    const agora = LS.contaCadastro.atual();
    if (agora?.mensagens) location.href = LS.raiz + agora.mensagens;
  });
  LS.acao('sair', () => {
    LS.contaCadastro.sair();
    LS.irHome();
  });
  // Entrou ou saiu em outra aba: o cabeçalho é montado uma vez, então a página recarrega.
  const assinatura = c => (c ? c.modulo + '|' + c.email + '|' + c.reg : '');
  LS.contaCadastro.observar(() => {
    if (assinatura(LS.contaCadastro.atual()) !== assinatura(conta)) location.reload();
  });
})();
