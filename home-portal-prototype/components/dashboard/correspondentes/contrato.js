/* Correspondentes Bancários · textos do contrato (Termo 1, pp. 2–4) e dos termos 2–4 (pp. 5–7) — Termos de Aceitação v2.
   Os valores entre colchetes são parâmetros do modelo e precisam de confirmação e revisão jurídica.
   Usa o componente de contrato do kit (.contrato-fot-aviso + .contrato-fot-papel). */
(() => {
  const esc = LS.esc;
  const val = (d, k) => esc(d[k] || '[' + k + ']');
  const p = (t, s) => '<p><strong>' + t + '</strong> ' + s + '</p>';
  const h = t => '<p><strong>' + t.toUpperCase() + '</strong></p>';
  const VERSAO = 'v2-prototipo';
  // CPF ou, para quem atua como pessoa jurídica, o CNPJ informado no cadastro 2.
  const doc = d => esc(window.CorrespondentesDados?.documento(d) || '[cpf_cnpj]');
  function contrato(d, codigo) {
    return (
      '<div class="contrato-fot-aviso">Modelo para demonstração: a razão social e o CNPJ da Rede Love Sale e os valores entre colchetes ainda precisam de confirmação e revisão jurídica. O aceite deste protótipo é simulado.</div><article class="contrato-fot-papel"><header><img src="' +
      LS.asset('logo-h.png') +
      '" alt="Love Sale"><h2>Termo de Prestação de Serviços de Correspondente Bancário</h2><small>Versão ' +
      VERSAO +
      ' · Correspondente bancário</small></header>' +
      '<p>Pelo presente termo, a <strong>[REDE_LOVE_SALE_RAZAO_SOCIAL]</strong>, CNPJ <strong>[CNPJ_LOVE_SALE]</strong>, doravante REDE LOVE SALE, e <strong>' +
      val(d, 'nome_completo') +
      '</strong>, CPF/CNPJ <strong>' +
      doc(d) +
      '</strong>, doravante CORRESPONDENTE, ajustam o que segue.</p>' +
      h('1. Objeto e cadastro') +
      p('1.1 Referência.', 'Este termo trata do módulo de correspondentes bancários da Rede Love Sale.') +
      p('1.2 Cadastro.', 'A REDE LOVE SALE declara que o CORRESPONDENTE está cadastrado na rede sob o código <strong>' + esc(codigo) + '</strong>.') +
      p(
        '1.3 Aprovação.',
        'O CORRESPONDENTE está aprovado para atender os compradores indicados pela rede e pelos corretores da rede e conduzir seus financiamentos imobiliários junto aos bancos em que é credenciado.'
      ) +
      h('2. Remuneração da rede') +
      p('2.1 Percentual da rede.', '') +
      '<p class="contrato-bloq">O CORRESPONDENTE PAGARÁ À REDE LOVE SALE, PELA INDICAÇÃO DO NEGÓCIO, 10% (DEZ POR CENTO) DOS VALORES PAGOS PELOS BANCOS A TÍTULO DE SERVIÇOS DE CORRESPONDÊNCIA BANCÁRIA, DEPOIS DE DESCONTADOS OS TRIBUTOS DO CORRESPONDENTE.</p>' +
      p(
        '2.2 Informação honesta.',
        'Após o fechamento e a assinatura do contrato de venda e compra com financiamento bancário, o CORRESPONDENTE deverá inserir no sistema, de forma honesta e em até [2 dias úteis] do recebimento, o valor pago pelo banco e os tributos descontados.'
      ) +
      p(
        '2.3 Comprovação.',
        'A REDE LOVE SALE poderá pedir, se assim se fizer necessário, o extrato ou demonstrativo de remuneração do banco para conferir o valor informado.'
      ) +
      p('2.4 Pagamento.', 'O valor devido à rede deverá ser pago em até [3 dias] após o recebimento dos valores pagos pelo banco ao correspondente.') +
      p('2.5 Atraso.', 'O atraso gera multa de [5%] e juros de [1% ao mês] sobre o valor devido.') +
      h('3. Proteção da indicação') +
      p(
        '3.1 Cliente da rede.',
        'O cliente indicado por corretor da rede é considerado indicação da REDE LOVE SALE por [12 meses] a partir do primeiro contato e do envio das informações do cliente (art. 727 do Código Civil).'
      ) +
      p(
        '3.2 Negócio por fora.',
        'Atender o cliente indicado pela REDE sem registrar o negócio no sistema, ou informar valor menor que o recebido, obriga ao pagamento do valor devido mais multa de [30%] sobre ele, além do possível descadastramento da rede.'
      ) +
      h('4. Sem vínculo entre as partes') +
      p(
        '4.1 Prestação autônoma.',
        'A relação é de prestação de serviços, sem vínculo empregatício, societário ou de representação entre a REDE LOVE SALE e o CORRESPONDENTE.'
      ) +
      p(
        '4.2 O que afasta o vínculo.',
        'O CORRESPONDENTE não tem subordinação, horário, metas impostas ou exclusividade; organiza o próprio trabalho, pode ter equipe e atender clientes fora da rede, arca com seus custos e riscos e recebe dos bancos, não da rede.'
      ) +
      p('4.3 Tributos e encargos.', 'Cada parte responde pelos próprios tributos, encargos e obrigações trabalhistas de sua equipe.') +
      h('5. Responsabilidades') +
      p(
        '5.1 Relação com corretores e clientes.',
        'A relação entre o CORRESPONDENTE, os corretores e os clientes não gera responsabilidade civil ou criminal para a REDE LOVE SALE, que atua apenas como meio de indicação.'
      ) +
      p(
        '5.2 Ressarcimento integral.',
        'Se a REDE LOVE SALE for cobrada, notificada ou condenada por ato ou omissão do CORRESPONDENTE ou de sua equipe, ele ressarcirá integralmente condenações, acordos, multas, custas e honorários de advogado, corrigidos desde o desembolso.'
      ) +
      p(
        '5.3 Ação judicial contra a rede.',
        'Se alguém processar a REDE LOVE SALE por fato ligado ao trabalho do CORRESPONDENTE, a rede poderá chamá-lo ao processo (denunciação da lide, art. 125, II, do Código de Processo Civil) ou cobrá-lo em ação própria, como principal responsável. O CORRESPONDENTE deverá assumir a defesa e pedir a exclusão da rede do processo, arcando com todos os custos.'
      ) +
      p(
        '5.4 Normas bancárias.',
        'O CORRESPONDENTE mantém seu credenciamento em dia e segue as normas do Banco Central e dos bancos que representa, inclusive a Resolução CMN nº 4.935/2021.'
      ) +
      p(
        '5.5 Conduta e sigilo.',
        'O CORRESPONDENTE não poderá cobrar do cliente valores proibidos, devendo guardar sigilo das informações financeiras e não usar os dados dos clientes fora do financiamento.'
      ) +
      h('6. Vigência, rescisão e foro') +
      p('6.1 Vigência.', 'Este termo vale por prazo indeterminado a partir do aceite.') +
      p(
        '6.2 Rescisão.',
        'Qualquer parte pode encerrar com aviso de [30 dias] pelo app. Os pagamentos de negócios indicados antes do encerramento continuam devidos.'
      ) +
      p(
        '6.3 Descadastramento imediato.',
        'Fraude, valor omitido, negócio por fora ou conduta que prejudique clientes ou a rede permitem o descadastramento imediato.'
      ) +
      p(
        '6.4 Aceite eletrônico.',
        'O aceite por clique tem validade jurídica (MP 2.200-2/2001 e Lei 14.063/2020). O sistema registra data, hora, IP e versão deste termo (' + VERSAO + ').'
      ) +
      p('6.5 Foro.', 'Fica eleito o foro da comarca de Santos/SP para resolver questões deste termo.') +
      '</article>'
    );
  }
  const termos = {
    lgpd: d =>
      p(
        '2.1 Finalidade.',
        'Os dados do cadastro de ' + val(d, 'nome_completo') + ' serão usados somente pela Rede Love Sale para análise, aprovação e indicação de clientes.'
      ) +
      p('2.2 Quem vê.', 'A ADM interna vê o cadastro; os corretores veem só nome, bancos, modalidades, cidades e serviços.') +
      p('2.3 Sem venda de dados.', 'A rede não vende nem repassa os dados a terceiros fora do funcionamento da rede.') +
      p(
        '2.4 Direitos.',
        'O CORRESPONDENTE pode pedir acesso, correção ou exclusão dos dados pela área de trabalho, respeitada a guarda exigida por lei (Lei 13.709/2018).'
      ),
    banco: d =>
      p(
        '3.1 Uso exclusivo.',
        'A conta ' +
          val(d, 'banco') +
          ' · agência ' +
          val(d, 'agencia') +
          ' · conta ' +
          val(d, 'numero_conta') +
          ' e a chave Pix ' +
          val(d, 'chave_pix') +
          ' serão usadas somente para pagamentos e cobranças da Rede Love Sale.'
      ) +
      p('3.2 Titularidade.', 'O favorecido ' + val(d, 'favorecido_nome') + ' tem o mesmo CPF/CNPJ do cadastro.') +
      p('3.3 Acesso restrito.', 'Somente o financeiro da rede vê os dados completos; cada acesso fica registrado.'),
    credito: d =>
      p(
        '4.1 Consulta.',
        '' + val(d, 'nome_completo') + ' autoriza a Rede Love Sale a consultar seu nome e CPF/CNPJ ' + doc(d) + ' no SPC/Serasa.'
      ) +
      p('4.2 Finalidade.', 'A consulta serve somente para a análise do cadastro de correspondente.') +
      p('4.3 Veracidade.', 'O CORRESPONDENTE declara que as informações dos cadastros são verdadeiras.')
  };
  window.CorrespondentesTermos = { contrato, termos, VERSAO };
})();
