/* Love Sale · Contas a Pagar e Contas a Receber · textos, diferenças entre os dois lados e dados de exemplo.
   Um módulo só: tudo o que muda entre pagar e receber fica em LADOS. As regras estão em lib/api/contas.js.
   Dados fictícios. Nos exemplos, "hoje" é 12/01/2027, como no PDF do Armando. */
(() => {
  'use strict';

  // Dia fixo da prévia. No sistema real fica vazio e vale a data do servidor, no horário de Brasília.
  const HOJE_EXEMPLO = '2027-01-12';
  const CUIDADO = 'Nunca colocar sua senha financeira no sistema, mantenha somente em sua posse.';

  const LADOS = {
    pagar: {
      nome: 'A pagar',
      botao: 'A PAGAR?',
      tituloCadastro: 'CADASTRO DE CONTA A PAGAR',
      cartao: 'Conta para pagamento',
      quem: 'Quem vai receber',
      como: 'Como será paga',
      comoFoi: 'Como foi paga',
      unico: 'Pagamento único',
      referencias: null,
      cancelar: 'Cancelar conta a pagar?',
      confirmar: 'Pagar',
      pergunta: 'Você já pagou esta conta?',
      sim: 'Sim, já paguei',
      explica: 'Este botão só registra o pagamento. Ele não movimenta dinheiro.',
      feita: 'paga',
      feitas: 'pagas',
      feito: 'pago',
      tituloFeita: 'CONTA PAGA',
      tituloFeitas: 'CONTAS PAGAS',
      tarja: 'PAGO COM SUCESSO - PARABÉNS',
      desfazer: 'Desfazer pagamento',
      data: 'Data do pagamento',
      balaoAnual: 'ct-anual-pagar',
      alerta: { titulo: 'ATENÇÃO! NÃO PAGUE MULTAS', texto: 'Você tem uma conta a pagar em aberto hoje.' },
      referenciaExemplo: 'Aluguel do escritório'
    },
    receber: {
      nome: 'A receber',
      botao: 'A RECEBER?',
      tituloCadastro: 'CADASTRO DE CONTA A RECEBER',
      cartao: 'Conta para recebimento',
      quem: 'Quem vai pagar',
      como: 'Como será recebida',
      comoFoi: 'Como foi recebida',
      unico: 'Recebimento único',
      referencias: ['Comissões', 'Outros'],
      cancelar: 'Cancelar conta a receber?',
      confirmar: 'Receber',
      pergunta: 'Você já recebeu esta conta?',
      sim: 'Sim, já recebi',
      explica: 'Este botão só registra o recebimento. Ele não movimenta dinheiro.',
      feita: 'recebida',
      feitas: 'recebidas',
      feito: 'recebido',
      tituloFeita: 'CONTA RECEBIDA',
      tituloFeitas: 'CONTAS RECEBIDAS',
      tarja: 'RECEBIDO COM SUCESSO - PARABÉNS',
      desfazer: 'Desfazer recebimento',
      data: 'Data do recebimento',
      balaoAnual: 'ct-anual-receber',
      alerta: { titulo: 'ATENÇÃO! CONTA A RECEBER HOJE', texto: 'Você tem uma conta a receber em aberto hoje.' },
      referenciaExemplo: 'Aluguel do imóvel'
    }
  };

  const FORMAS = { pix: 'Pix', boleto: 'Boleto', transferencia: 'Transferência bancária' };
  const RECORRENCIAS = { quinzenal: 'Quinzenal', mensal: 'Mensal', trimestral: 'Trimestral', unico: '' };
  const TIPOS_CONTA = { corrente: 'Conta corrente', poupanca: 'Conta poupança' };
  const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  const TRES_ANOS = {
    titulo: 'CONTA COM 3 ANOS NO SISTEMA',
    texto: 'Favor efetuar o cadastro dessa conta novamente, que já tem 3 anos no sistema.'
  };

  // ---------- contas de exemplo do PDF ----------
  // [letra, referência, valor em centavos, recorrência, vencimento, forma, documento, link, observação]
  const EXEMPLOS = {
    pagar: [
      ['A', 'Conta de luz', 32000, 'mensal', '2027-01-12', 'boleto', 'conta-de-luz.pdf', 'exemplo-a.example.invalid', 'Conta de teste 1'],
      ['B', 'Internet', 15000, 'mensal', '2027-01-12', 'pix'],
      ['C', 'Aluguel do escritório', 250000, 'mensal', '2027-01-14', 'transferencia', 'aluguel.pdf', 'exemplo-c.example.invalid', 'Conta de teste 2'],
      ['D', 'Material de escritório', 23000, 'unico', '2027-01-15', 'pix', 'nota.pdf', 'exemplo-d.example.invalid', 'Conta de teste 3'],
      ['E', 'Contador', 90000, 'mensal', '2027-01-20', 'pix'],
      ['F', 'Anúncios', 60000, 'unico', '2027-01-25', 'boleto'],
      ['G', 'Conta de água', 18000, 'unico', '2026-12-15', 'boleto'],
      ['H', 'Telefone', 12000, 'unico', '2026-12-20', 'pix'],
      ['I', 'Seguro', 40000, 'unico', '2026-12-28', 'boleto']
    ],
    receber: [
      ['A', 'Comissões', 32000, 'mensal', '2027-01-12', 'boleto', 'comissao.pdf', 'exemplo-a.example.invalid', 'Conta de teste 1'],
      ['B', 'Taxa de contrato', 15000, 'unico', '2027-01-12', 'pix'],
      ['C', 'Aluguel do imóvel', 250000, 'mensal', '2027-01-14', 'transferencia', 'aluguel.pdf', 'exemplo-c.example.invalid', 'Conta de teste 2'],
      ['D', 'Reembolso de despesa', 23000, 'unico', '2027-01-15', 'pix', 'recibo.pdf', 'exemplo-d.example.invalid', 'Conta de teste 3'],
      ['E', 'Comissões', 90000, 'mensal', '2027-01-20', 'pix'],
      ['F', 'Parceria de venda', 60000, 'unico', '2027-01-25', 'boleto'],
      ['G', 'Reembolso de água', 18000, 'unico', '2026-12-15', 'boleto'],
      ['H', 'Taxa de vistoria', 12000, 'unico', '2026-12-20', 'pix'],
      ['I', 'Comissões', 40000, 'unico', '2026-12-28', 'boleto']
    ]
  };
  const PESSOA = { pagar: 'Fornecedor Exemplo ', receber: 'Cliente Exemplo ' };
  // Contas já pagas ou recebidas em 2026, de janeiro a dezembro: [quantidade, total em centavos].
  const ANO_EXEMPLO = {
    ano: 2026,
    meses: [[7, 385000], [6, 342000], [8, 461000], [7, 398000], [9, 524000], [7, 415000],
      [8, 472000], [6, 356000], [7, 408000], [9, 539000], [8, 486000], [10, 614000]]
  };
  const BANCOS = [
    { titular: 'Usuário Exemplo A', banco: 'Banco Exemplo 1', agencia: '0001', conta: '00001-1', tipo: 'corrente', pix: 'teste1@example.invalid' },
    { titular: 'Usuário Exemplo A', banco: 'Banco Exemplo 2', agencia: '0002', conta: '00002-2', tipo: 'poupanca', pix: 'teste2@example.invalid' },
    { titular: 'Usuário Exemplo A', banco: 'Banco Exemplo 3', agencia: '0003', conta: '00003-3', tipo: 'corrente', pix: '(00) 00000-0000' }
  ];

  const TUTORIAL = [
    { titulo: 'O que é', itens: [
      'Aqui você controla as suas contas a pagar e a receber.',
      'Só você vê as suas contas, os seus totais e os seus dados bancários.',
      'Nesta prévia, os dados são de exemplo e hoje é 12/01/2027.'
    ] },
    { titulo: 'Cadastro da conta', itens: [
      'Nenhum campo é obrigatório. O que você digita fica salvo automático: veja o aviso "Salvo".',
      'A conta quinzenal, mensal ou trimestral se repete por no máximo 3 anos.',
      'Vencimento no dia 31: nos meses mais curtos vale o último dia do mês.',
      'A multa por atraso é em %. O sistema faz a conta.'
    ] },
    { titulo: 'Pagar e receber', itens: [
      'Clique em "Pagar" ou "Receber" só depois que o dinheiro saiu ou entrou. O botão só registra.',
      'Errou? Abra a conta e use "Desfazer".',
      '"Cancelar conta" tira a conta das listas e dos totais.'
    ] },
    { titulo: 'Relatórios', itens: [
      'Contas por período: o que vence hoje, na semana (segunda a domingo) e no mês.',
      'Vencidas: valor principal, multa e valor com multa.',
      'Resumo das contas anual: clique em um mês para ver as contas dele.'
    ] },
    { titulo: 'Contas bancárias e Pix', itens: [
      'Cuidado! ' + CUIDADO,
      'Selecione a conta, clique em "Copiar Pix para envio" e confira o titular antes de copiar.'
    ] }
  ];

  window.ContasDados = Object.freeze({
    HOJE_EXEMPLO, CUIDADO, LADOS, FORMAS, RECORRENCIAS, TIPOS_CONTA, MESES, TRES_ANOS, EXEMPLOS, PESSOA, ANO_EXEMPLO, BANCOS, TUTORIAL
  });
})();
