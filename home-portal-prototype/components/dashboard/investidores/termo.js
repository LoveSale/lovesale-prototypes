/* Investidores de Leilão · Termo de consentimento e proteção de dados (LGPD), do PDF "Termo LGPD".
   Texto de demonstração: razão social, CNPJ e encarregado de dados ficam entre colchetes até a Love Sale definir.
   O aceite fica gravado com a versão abaixo. Usa o componente de documento do kit (.contrato-fot-papel). */
window.InvestidoresTermo = (() => {
  'use strict';
  const versao = 'LGPD-investidor-prototipo-v4';
  const SECOES = [
    [
      '1. Dados coletados',
      [
        'Identificação e contato: nome, CPF, data de nascimento, WhatsApp e e-mail.',
        'Atividade atual: trabalho, tempo de serviço, ocupação e cidades de investimento.',
        'Dados bancários (opcionais): banco, agência, conta, PIX e favorecido, guardados mascarados.',
        'Perfil de compra e financeiro: tipo de imóvel, cidades, finalidade, formas de compra, crédito aprovado, valores disponíveis, FGTS, experiência e imóveis para vender.'
      ]
    ],
    [
      '2. Para que os dados serão usados',
      [
        'Atender o investidor e apresentar imóveis compatíveis com o seu perfil.',
        'Contato pelo WhatsApp, e-mail e telefone sobre o andamento do atendimento.',
        'Envio de oportunidades pelo WhatsApp e e-mail quando o investidor autorizar. Essa preferência pode ser alterada na área de trabalho.',
        'Simulação de financiamento quando houver interesse em compra financiada. O envio ao correspondente para análise de crédito depende de autorização específica.',
        'Captação e venda do imóvel, quando precisar vender antes de comprar.',
        'Elaboração de propostas, contratos e documentos da compra.'
      ]
    ],
    [
      '3. Com quem os dados podem ser compartilhados',
      [
        'Corretor ou Líder da Rede Love Sale responsável pelo atendimento (quem indicou você ou quem a Rede designar).',
        'Correspondente bancária e bancos: somente nome e CPF, e somente com autorização do investidor.',
        'Cartórios, advogados e órgãos públicos, quando necessário para concluir a compra.',
        'A Rede Love Sale não vende, não aluga e não repassa os dados para fins de propaganda de terceiros.'
      ]
    ],
    [
      '4. Segurança e guarda',
      [
        'Os dados ficam em ambiente protegido, com acesso só para quem precisa deles no atendimento.',
        'CPF e dados bancários aparecem ocultos e todo acesso a eles é registrado.',
        'Dados guardados enquanto durar o atendimento e pelo prazo exigido por lei; depois eliminados ou anonimizados.'
      ]
    ],
    [
      '5. Direitos do investidor (art. 18 da LGPD)',
      [
        'Confirmar e acessar os dados; corrigir informações incompletas ou erradas.',
        'Pedir eliminação e portabilidade; saber com quem os dados foram compartilhados.',
        'Retirar o consentimento a qualquer momento, sem custo.',
        'Contato do encarregado: [NOME_ENCARREGADO_DADOS] · [EMAIL_ENCARREGADO_DADOS].'
      ]
    ]
  ];
  const html = d =>
    '<article class="contrato-fot-papel"><p><b>Termo de consentimento e proteção de dados – Investidor</b></p><p>Lei Geral de Proteção de Dados Pessoais · Lei nº 13.709/2018 (LGPD)</p>' +
    '<p>' +
    'Eu, {nome}, CPF {cpf}, ao finalizar meu cadastro de investidor, declaro que li e concordo com este termo, autorizando a REDE LOVE SALE – [RAZAO_SOCIAL_LOVESALE], CNPJ [CNPJ_LOVESALE], a tratar meus dados pessoais nas condições abaixo.'
      .replace('{nome}', LS.esc(d.nome_completo || '[NOME_INVESTIDOR]'))
      .replace('{cpf}', LS.esc(d.cpf || '[CPF_INVESTIDOR]')) +
    '</p>' +
    SECOES.map(([t, itens]) => '<h3>' + t + '</h3><ul>' + itens.map(i => '<li>' + i + '</li>').join('') + '</ul>').join('') +
    '<p class="aviso">' +
    'Documento reproduzido para teste. Parâmetros institucionais e revisão pendentes; o aceite é somente de demonstração.' +
    '</p></article>';
  return { versao, html };
})();
