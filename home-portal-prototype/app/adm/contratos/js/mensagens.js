/* Contratos de Assinatura Digital: mensagens e pop-ups de texto fixo. A ADM edita título e texto em Mensagens ADM Interno, pelo
   número que aparece na própria mensagem. Carregado também por dashboard-adm/index.html, para todas aparecerem lá.
   Ficam fora daqui: janelas com o PDF, formulários (senha e variáveis), listas montadas com dados e as simulações da prévia.
   Na tela: ctMsg('<id>', { nome }) devolve { titulo, corpo, cod }. *assim* fica em negrito e cada linha em branco separa um parágrafo. */
(() => {
  'use strict';
  const ADM = 'ADM';
  const m = (quando, titulo, texto) => ({ setor: 'Jurídico', para: ADM, quando, titulo, texto });
  const MENSAGENS = {
    'editar-atencao': m('Ao clicar em Editar e no alto do cadastro em edição.', 'EDITAR CONTRATO · ATENÇÃO',
      '*Atenção*, quando você editar o conteúdo, pode ser que necessite de alguma *variável não prevista no cadastro* onde será originado o contrato.\n\n' +
      'Nesse caso, o melhor será *excluir o contrato e salvar outro feito em IA externamente*.\n\nAtt., *Armando*.'),
    'rascunho-outra-versao': m('Ao abrir o editor com um rascunho feito em outra versão. O texto do rascunho aparece depois.', 'Há um rascunho de outra versão',
      'O rascunho do texto foi feito na versão [versao_do_rascunho]. O texto do contrato mudou depois, e o rascunho não vale para a versão [versao_atual].\n\n' +
      'Copie o que quiser aproveitar. O rascunho só some se você descartar.'),
    'sair-perder-texto': m('Ao sair do editor quando o navegador não guardou o rascunho.', 'Sair e perder o texto?',
      'O navegador não conseguiu guardar o rascunho. Se sair agora, o que você escreveu nesta tela será perdido.\n\n' +
      'Para não perder, continue no editor e copie o texto.'),
    'sair-sem-salvar': m('Ao sair do cadastro ou das variáveis sem salvar.', 'Sair sem salvar?',
      'Você preencheu ou mudou o cadastro e ainda não salvou. Se sair agora, o que foi feito nesta tela será perdido.'),
    'sem-campos': m('Quando o arquivo enviado não tem campos para preencher.', 'Nenhum campo encontrado em “[arquivo]”',
      'O arquivo foi lido, mas não achamos dados para preencher, como nome, CPF ou valor. *Confira se este é o arquivo certo.*\n\n' +
      'Se for, tente enviar o mesmo contrato em [formato].'),
    'salvar-sem-campos': m('Ao salvar um contrato sem campos.', 'Salvar contrato sem campos?',
      'Este contrato *não tem nenhum campo para preencher*. Ele vai sair igual para todos os clientes.\n\nArquivo: *[arquivo]*.'),
    'word-sem-pdf': m('Quando o Word enviado não pôde virar PDF.', 'Este Word não virou PDF',
      'Motivo: o arquivo [motivo].\n\nO contrato entrou só como texto. Para manter o visual, abra o arquivo no Word, use *Salvar como PDF* e envie o PDF.'),
    'word-sem-pdf-simples': m('Quando o Word não pôde virar PDF e a numeração precisa ser conferida.', 'Este Word não virou PDF',
      'Motivo: o arquivo [motivo].\n\nO contrato entrou só como texto. *Confira se a numeração das cláusulas e todos os trechos estão aqui*. ' +
      'Para manter o visual, abra o arquivo no Word, use *Salvar como PDF* e envie o PDF.'),
    'trocar-arquivo': m('Ao trocar o arquivo depois de mexer na importação.', 'Trocar o arquivo?',
      'Você já mexeu nesta importação de *[arquivo]*:\n\n[lista]\n\n' +
      'Se escolher outro arquivo, *essas alterações serão substituídas* pelo conteúdo do novo arquivo. Módulo, título e resumo ficam como estão.'),
    'bloqueado-editar': m('Ao editar o texto de um contrato que já foi para assinatura.', 'Este contrato já foi para assinatura',
      'O contrato *[numero]* foi enviado para assinatura em [data].\n\nEditar o texto agora mudaria o que as partes estão assinando. ' +
      'Por isso, o texto só pode ser editado depois que todos assinarem ou o envio for cancelado.'),
    'bloqueado-trocar': m('Ao trocar o arquivo de um contrato que já foi para assinatura.', 'Este contrato já foi para assinatura',
      'O contrato *[numero]* foi enviado para assinatura em [data].\n\nTrocar o arquivo agora mudaria o texto que as partes estão assinando. ' +
      'Por isso, o arquivo só pode ser trocado depois que todos assinarem ou o envio for cancelado.'),
    'voltar-versao': m('Ao voltar o contrato para uma versão anterior.', 'Voltar o contrato [numero] para a versão [versao]?',
      'Será criada a *versão [versao_nova]*, igual à versão [versao]. A versão atual (v[versao_atual]) continua no Histórico.'),
    'tirar-do-grid': m('Ao clicar em Sair, no grid.', 'Tirar o contrato [numero] do grid?',
      'O contrato *[numero] · [titulo]* sai do grid e das telas de Variáveis e Assinatura. *Nada é apagado*: as versões e o histórico ficam guardados, ' +
      'o número [numero] nunca é reaproveitado e o contrato pode voltar ao grid.'),
    'sem-email': m('No grid, no aviso “sem e-mail das partes”.', '',
      'contrato não possui e-mail das partes. Não será possível o envio pelo e-mail ao cliente pelo D4Sign app.'),
    'envio-bloqueado': m('Na tela Assinatura digital, quando falta o e-mail de alguém. A lista de quem falta entra em [lista].', 'ENVIO BLOQUEADO:',
      'cada signatário precisa de um e-mail válido preenchido. Falta para:\n\n[lista]\n\nO contrato está salvo. Só o envio fica bloqueado.'),
    'envio-bloqueado-janela': m('Ao clicar em Enviar para assinatura quando falta o e-mail de alguém.', 'ENVIO BLOQUEADO · FALTA E-MAIL',
      '*Não dá para enviar para assinatura.* Cada signatário precisa de um e-mail válido. Falta para:\n\n[lista]\n\n' +
      'O contrato está salvo. Depois de preencher, volte aqui e envie.'),
    'enviar-assinatura': m('Antes de enviar para assinatura. A lista das partes entra em [lista].', 'ENVIAR PARA ASSINATURA',
      'O contrato *Nº [numero] · [titulo]* (versão [versao]) vai pelo e-mail de cada parte:\n\n[lista]'),
    'cancelar-envio': m('Antes de cancelar o envio.', 'CANCELAR ENVIO',
      'Cancelar o envio do contrato *Nº [numero]* (versão [versao])? Quem ainda não assinou não poderá mais assinar.'),
    'envio-cancelado': m('Depois de cancelar o envio.', 'ENVIO CANCELADO', 'Os detalhes das assinaturas ficam no Histórico.')
  };

  const LS = globalThis.LS;
  const lista = LS?.mensagensPadrao ? LS.mensagensPadrao.catalogar('contratos', MENSAGENS) : MENSAGENS;
  const escapar = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // O valor entra depois da formatação: nome com * ou < aparece como foi escrito.
  const preencher = (texto, valores, tratar) => texto.replace(/\[([^[\]\n]+)\]/g, (tudo, nome) => (valores[nome] != null ? tratar(valores[nome]) : tudo));
  // listaHTML: lista pronta que ocupa o lugar de [lista]. Se a ADM tirar o [lista] do texto, ela vai para o fim. pe: classe do último parágrafo.
  globalThis.ctMsg = (id, valores = {}, { classe = '', pe = '', listaHTML = '' } = {}) => {
    const { titulo, texto, codigo = '' } = lista[id];
    const partes = texto.split(/\n{2,}/).filter(p => p.trim());
    let usou = !listaHTML;
    const corpo = partes.map((p, i) => {
      if (listaHTML && p.trim() === '[lista]' && !usou) {
        usou = true;
        return listaHTML;
      }
      const c = pe && i && i === partes.length - 1 ? pe : classe;
      const html = escapar(p.trim()).replace(/\*([^*\n]+)\*/g, '<b>$1</b>').replace(/\n/g, '<br>');
      return `<p${c ? ` class="${c}"` : ''}>${preencher(html, valores, escapar)}</p>`;
    }).join('');
    return {
      titulo: preencher(titulo.replace(/\*/g, ''), valores, String),
      texto: preencher(texto.replace(/\*/g, ''), valores, String),
      corpo: corpo + (usou ? '' : listaHTML),
      cod: codigo ? `<p class="mcodigo">CÓD <b>${escapar(codigo)}</b></p>` : ''
    };
  };
})();
