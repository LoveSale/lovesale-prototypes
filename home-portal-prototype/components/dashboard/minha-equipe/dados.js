/* Minha Equipe (PDF v1, 29/12/2026) · textos, campos e exemplos do cadastro que o líder faz de cada corretor da equipe.
   Regras em lib/api/minha-equipe.js; telas do líder e quadros do corretor em telas.js; ADM em dashboard-adm/minha-equipe-adm.js.
   Mensagens P1, P6 e P9: o texto oficial fica em Tecnologia › Mensagens ADM Interno. Lá a ADM também marca como enviar (Zap, E-mail ou Área de trabalho). */
window.MinhaEquipeDados = (() => {
  'use strict';

  const LS = window.LS;
  const VENDAS = 'Somente vendas';
  const LOCACOES = 'Somente locações';
  const AMBOS = 'Ambos';
  const AVISO_MAXIMO = maximo => 'Máximo de ' + maximo + ' corretores nesta equipe. Ao chegar em ' + maximo + ', a inclusão de novos corretores fica travada.';
  // Pedido do líder com a equipe cheia: chega no Suporte da ADM com este assunto e aparece em Todas equipes › Avisos dos líderes.
  const ASSUNTO_AUMENTO = 'Aumentar o tamanho da equipe';
  const LIMITE_PEDIDO = { linhas: 5, letras: 500 };
  const SEM_VAGA = 'Sua equipe está completa. Para convidar outro corretor, é preciso ter uma vaga na equipe.';

  const MENSAGENS = LS.mensagensPadrao.catalogar('minha-equipe', {
    P1: {
      para: 'Líder',
      quando: 'Quando o líder abre Abrir cadastro corretor, em Equipe.',
      titulo: 'ATENÇÃO LÍDER DE VENDAS',
      texto: 'Faça o cadastro do seu novo liderado com as informações necessárias para seu próprio entendimento e que possam ajudar você durante os trabalhos futuros com esse corretor.\n\nEsse cadastro será visualizado somente por você e pelo gestor da rede.',
      botao: 'FAZER O CADASTRO'
    },
    P6: {
      para: 'Líder',
      quando: 'Quando o líder abre Distribuir cliente, em Equipe.',
      titulo: 'DISTRIBUIR COMPRADOR',
      texto: 'Favor distribuir os compradores de maneira que possa ter o melhor aproveitamento.\n\nSe o comprador vier do imóvel captado por alguém da sua equipe, o comprador deve seguir para o captador.\n\nSeja o mais justo possível com sua equipe.',
      botao: 'VER NOVOS COMPRADORES'
    },
    P9: {
      para: 'Líder',
      quando: 'Quando o líder abre Distribuir captação, em Equipe.',
      titulo: 'DISTRIBUIR CAPTAÇÃO',
      texto: 'Favor distribuir as captações de maneira que possa ter o melhor aproveitamento.\n\nSeja o mais justo possível com sua equipe.',
      botao: 'VER NOVAS CAPTAÇÕES'
    },
    'nova-captacao': {
      para: 'Corretor',
      quando: 'Quando o líder envia a captação a um corretor.',
      titulo: 'Nova captação para você trabalhar',
      texto: 'Seu líder enviou para você a captação [codigo] ([imovel]).\nEla está no quadro Nova captação da sua área de trabalho.'
    },
    'captacao-cancelada': {
      para: 'Corretor',
      quando: 'Quando o líder cancela o envio da captação e o corretor já tinha lido o aviso.',
      titulo: 'Envio de captação cancelado',
      texto: 'O envio da captação [codigo] ([imovel]) para você foi cancelado.\nEla saiu do quadro Nova captação da sua área de trabalho.'
    },
    'tamanho-equipe': {
      para: 'Líder',
      quando: 'Quando a ADM muda o tamanho da equipe do líder.',
      titulo: 'Tamanho da sua equipe',
      texto: '[nome], a ADM mudou o tamanho da sua equipe.\nAgora ela pode ter até [maximo] corretores.'
    }
  });
  const RODAPE = tela => ({ esquerda: 'M – MINHA EQUIPE', direita: tela + ' · CÓD ' + LS.mensagensPadrao.exibir('minha-equipe', tela) });

  // ---------- cadastro do corretor (P3) ----------
  const AUTOMATICO = '🔒 O sistema já traz automático';
  const F = (id, l, tipo, extra = {}) => ({ id: 'eq_' + id, l, tipo, span: 3, ...extra });
  const automatico = (id, l) => F(id, l, 'texto', { travado: true, req: false });
  const opiniao = (id, l) => F(id, l, 'area', { linhas: 2 });
  const EM_CONSTRUCAO = '<span class="selo s-amarelo">Em construção</span>';
  const CAMPOS = [
    automatico('nome', '2. Nome completo do corretor'),
    automatico('cidade', '3. Qual cidade opera?'),
    automatico('bairros', '4. Quais os bairros opera vendas?'),
    F('operacoes', '5. Operações desse corretor', 'chips', { opcoes: [VENDAS, LOCACOES, AMBOS] }),
    opiniao('experiencia', '6. Qual a experiência desse corretor, na sua opinião?'),
    opiniao('pontos_fortes', '7. Quais os pontos fortes desse corretor?'),
    opiniao('pontos_fracos', '8. Quais os pontos fracos, na sua opinião?'),
    F('confia', '9. Você confiaria mais nesse corretor:', 'chips', { opcoes: ['Em vendas', 'Captando imóveis'] }),
    opiniao('especializacao', '10. Qual a especialização desse corretor em relação ao tipo de imóvel trabalhado?'),
    opiniao('etica', '11. Você tem dúvidas sobre ética e moral desse corretor nos negócios? Explique.'),
    opiniao('tempo', '12. Há quanto tempo conhece esse corretor?')
  ];
  const TERMOS = [
    F('termo_equipe', 'Foi lido por mim os termos de responsabilidade sobre minha equipe e concordo.', 'aceite', {
      html: 'Foi lido por mim os termos de responsabilidade sobre minha equipe e concordo. ' + EM_CONSTRUCAO
    }),
    F('termo_lgpd', 'Aceito respeitar a Lei de Proteção de Dados do meu liderado na íntegra.', 'aceite'),
    F('termo_negocios', 'Li e aceito as responsabilidades dos negócios futuros.', 'aceite', {
      html: 'Li e aceito as responsabilidades dos negócios futuros. <button type="button" class="link" data-act="eq-ver-termo">Ver termo</button>'
    })
  ];
  // Coluna de botões da tela Equipe, ao lado do cadastro: os cinco do PDF, na ordem dele. O balão de cada um é editável em lib/baloes-textos.js (menu Testes › Editar balões).
  const BOTOES = [
    { act: 'eq-abrir-corretor', ico: '📋', txt: 'Abrir cadastro corretor' },
    { act: 'eq-comissao', ico: '💰', txt: 'Ver regras de comissão' },
    { act: 'eq-minha-equipe', ico: '👥', txt: 'Minha equipe' },
    { act: 'eq-distribuir-cliente', ico: '🔀', txt: 'Distribuir cliente' },
    { act: 'eq-distribuir-captacao', ico: '🏘️', txt: 'Distribuir captação' }
  ];

  // ---------- exemplos fictícios ----------
  // A equipe de LID-0001 tem 9 corretores (lib/api/corretores.js): sobra uma vaga. CRT-0008 ainda não tem o cadastro feito pelo líder.
  const LIDER_EXEMPLO = 'LID-0001';
  const FICHAS_EXEMPLO = [
    ['CRT-0017', AMBOS, 'Em vendas', 'Imóveis de temporada e terrenos', 'Há 2 anos'],
    ['CRT-0001', VENDAS, 'Captando imóveis', 'Apartamentos em condomínio', 'Há 5 anos'],
    ['CRT-0002', AMBOS, 'Captando imóveis', 'Imóveis de leilão', 'Há 3 anos'],
    ['CRT-0003', LOCACOES, 'Em vendas', 'Locação e alto padrão', 'Há 1 ano'],
    ['CRT-0004', VENDAS, 'Em vendas', 'Salas e lojas', 'Há 4 anos'],
    ['CRT-0005', AMBOS, 'Em vendas', 'Lançamentos', 'Há 8 meses'],
    ['CRT-0006', LOCACOES, 'Captando imóveis', 'Casas e terrenos', 'Há 2 anos'],
    ['CRT-0007', AMBOS, 'Em vendas', 'Imóveis de temporada', 'Há 6 anos']
  ];
  const fichaExemplo = ([corretor, operacoes, confia, especializacao, tempo]) => ({
    lider: LIDER_EXEMPLO,
    corretor,
    d: {
      eq_operacoes: operacoes,
      eq_experiencia: 'Boa experiência com atendimento e visitas.',
      eq_pontos_fortes: 'Responde rápido e conhece bem a região.',
      eq_pontos_fracos: 'Precisa registrar melhor as conversas com o cliente.',
      eq_confia: confia,
      eq_especializacao: especializacao,
      eq_etica: 'Não tenho dúvidas.',
      eq_tempo: tempo,
      eq_termo_equipe: true,
      eq_termo_lgpd: true,
      eq_termo_negocios: true
    }
  });
  // Captações que a ADM já enviou aos líderes: líder, código, imóvel e o corretor, quando o líder já distribuiu.
  const CAPTACOES_EXEMPLO = [
    [LIDER_EXEMPLO, 'APT-0002', 'Apartamento · Gonzaga, Santos', ''],
    [LIDER_EXEMPLO, 'CAS-0002', 'Casa · Gonzaga, Santos', ''],
    [LIDER_EXEMPLO, 'SAL-0002', 'Sala comercial · Gonzaga, Santos', 'CRT-0017'],
    [LIDER_EXEMPLO, 'T-0002', 'Terreno · Gonzaga, Santos', ''],
    [LIDER_EXEMPLO, 'SIT-0002', 'Sítio ou chácara · Rio Preto, Itanhaém', '']
  ];
  // Quantas captações cada captador tem nos exemplos de um módulo de imóvel que ainda não foi aberto neste navegador.
  const CAPTACOES_POR_MODULO = { 'LID-0002': 1, 'CRT-0001': 3, 'CRT-0002': 2 };

  return Object.freeze({
    VENDAS, LOCACOES, AMBOS, AVISO_MAXIMO, SEM_VAGA, ASSUNTO_AUMENTO, LIMITE_PEDIDO, MENSAGENS, RODAPE, AUTOMATICO, CAMPOS, TERMOS, BOTOES,
    PREENCHER: fichaExemplo(['', '', 'Em vendas', 'Apartamentos e casas', 'Há 2 anos']).d,
    FICHAS_EXEMPLO: FICHAS_EXEMPLO.map(fichaExemplo), CAPTACOES_EXEMPLO, CAPTACOES_POR_MODULO
  });
})();
