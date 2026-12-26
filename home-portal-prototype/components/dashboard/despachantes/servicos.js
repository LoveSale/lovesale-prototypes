/* Despachante Imobiliário · os 15 serviços da área de atuação (documento v3).
   adv: true quando o serviço precisa de advogado. objetivo e resumo: textos do botão Resumo. */
window.DespachantesServicos = Object.freeze([
  {
    nome: 'Regularização da obra na prefeitura (habite-se)',
    objetivo: 'Aprovar a construção na prefeitura e conseguir o habite-se.',
    resumo: 'Para casa construída, ampliada ou reformada sem projeto aprovado. Um engenheiro ou arquiteto levanta o que existe e faz o pedido, ' +
      'com ART ou RRT. Se a obra não couber nas regras de recuo e ocupação, pode depender de lei de anistia ou de demolição parcial.'
  },
  {
    nome: 'Averbação da construção na matrícula',
    objetivo: 'Fazer a construção constar na matrícula do imóvel.',
    resumo: 'Para quando a matrícula mostra só o terreno ou uma área menor que a real. O proprietário leva o habite-se ao Registro de Imóveis, ' +
      'que faz a averbação.'
  },
  {
    nome: 'Escritura e registro que ficaram pendentes',
    objetivo: 'Passar o imóvel para o nome de quem comprou.',
    resumo: 'Para quem pagou, mas parou no contrato de gaveta ou na escritura sem registro. Faz a escritura no Tabelionato de Notas e depois ' +
      'registra no Registro de Imóveis. Só o registro transfere a propriedade. Há ITBI a recolher.'
  },
  {
    nome: 'Adjudicação compulsória extrajudicial',
    adv: true,
    objetivo: 'Registrar o imóvel quitado quando o vendedor não assina a escritura.',
    resumo: 'Para quando o vendedor recusou, sumiu, faleceu ou a empresa fechou. É feita em cartório, com advogado e ata notarial. ' +
      'Exige o contrato e a prova de quitação. Serve só quando não há disputa.'
  },
  {
    nome: 'Usucapião extrajudicial',
    adv: true,
    objetivo: 'Registrar o imóvel em nome de quem tem a posse há anos.',
    resumo: 'Para quem mora ou cuida do imóvel como dono, sem oposição e sem documento que permita a escritura. Precisa de advogado, ' +
      'engenheiro e ata notarial. O prazo de posse vai, em geral, de 5 a 15 anos. Imóvel público não pode ser usucapido.'
  },
  {
    nome: 'Inventário e partilha em cartório',
    adv: true,
    objetivo: 'Passar o imóvel do proprietário falecido para os herdeiros.',
    resumo: 'Sem a partilha registrada, os herdeiros não conseguem passar a escritura normalmente. É feito no Tabelionato de Notas, ' +
      'com advogado, quando todos estão de acordo. Depois vai para o Registro de Imóveis. Há ITCMD a recolher.'
  },
  {
    nome: 'Divórcio, partilha e estado civil na matrícula',
    adv: true,
    objetivo: 'Atualizar na matrícula o estado civil e a partilha do casal.',
    resumo: 'Para quando a matrícula ainda mostra "casado" ou o nome de solteiro, ou o imóvel nunca foi partilhado. A averbação do divórcio ' +
      'muda só o estado civil. Para o imóvel ficar com um dos dois, é preciso a escritura de partilha, com advogado, e o registro.'
  },
  {
    nome: 'Retificação de área',
    objetivo: 'Corrigir as medidas do terreno na matrícula.',
    resumo: 'Para quando as medidas não batem com o terreno real ou a descrição é antiga. Um engenheiro ou agrimensor faz a planta e o memorial. ' +
      'Os vizinhos assinam ou são notificados. Não serve para incorporar área de outra pessoa.'
  },
  {
    nome: 'Desdobro ou desmembramento',
    objetivo: 'Dividir um terreno em dois ou mais lotes, cada um com sua matrícula.',
    resumo: 'Comum quando há duas casas no mesmo terreno. Precisa de engenheiro ou arquiteto, aprovação da prefeitura e Registro de Imóveis. ' +
      'Cada lote tem que respeitar a área e a frente mínimas do município.'
  },
  {
    nome: 'Unificação de matrículas (remembramento)',
    objetivo: 'Juntar dois ou mais terrenos vizinhos em uma só matrícula.',
    resumo: 'Comum antes de uma construção maior. Precisa de engenheiro ou arquiteto, prefeitura e Registro de Imóveis. ' +
      'Os terrenos têm que ser encostados um no outro e do mesmo proprietário.'
  },
  {
    nome: 'Instituição de condomínio e matrículas individuais',
    objetivo: 'Dar a cada unidade a sua própria matrícula.',
    resumo: 'Para prédio, sobrepostas ou casas no mesmo terreno que ainda têm uma única matrícula. O engenheiro faz o quadro de áreas e frações. ' +
      'A construção precisa estar regular na prefeitura e averbada.'
  },
  {
    nome: 'REURB – Regularização Fundiária Urbana',
    objetivo: 'Regularizar um bairro, loteamento ou núcleo inteiro ocupado sem registro.',
    resumo: 'Atende muitas famílias de uma vez. A prefeitura emite a CRF, o engenheiro faz o projeto e o Registro de Imóveis registra. ' +
      'A REURB-S é para baixa renda, com registro gratuito. A REURB-E é paga pelos interessados.'
  },
  {
    nome: 'Baixa de hipoteca, alienação fiduciária ou penhora',
    adv: true,
    objetivo: 'Limpar a matrícula depois que a dívida foi quitada.',
    resumo: 'Para quando o gravame continua na matrícula e trava a venda ou o financiamento. O banco dá o termo de quitação. ' +
      'Na penhora, a ordem de baixa é do juiz, e o pedido precisa de advogado. Depois, o documento vai ao Registro de Imóveis.'
  },
  {
    nome: 'Terreno de marinha (SPU)',
    objetivo: 'Regularizar o imóvel que fica em área da União.',
    resumo: 'Comum em Santos, São Vicente e no litoral. Trata do cadastro (RIP), da ocupação ou do aforamento e da transferência. ' +
      'Antes de vender, é preciso conferir débitos, laudêmio e a CAT, certidão que autoriza a transferência.'
  },
  {
    nome: 'Regularização de imóvel rural',
    objetivo: 'Atualizar o cadastro e a descrição de chácara, sítio ou fazenda.',
    resumo: 'Para cadastro vencido ou descrição imprecisa. Envolve CCIR, ITR, CAR e georreferenciamento. Precisa de engenheiro ou agrimensor ' +
      'credenciado, INCRA, Receita Federal, órgão ambiental e Registro de Imóveis.'
  }
]);
