/* Starter · especificação do módulo: etapas, campos, status, mensagens e tutorial.
   Só descreve o módulo. O desenho vem do kit (lib/kit) e as regras ficam em lib/api/<modulo>.js.
   Troque os textos pelos do documento aprovado do módulo (docs/modulos/<modulo>.md).
   O Cadastro Básico e os termos do resumo são iguais em todos os cadastros: não recrie esses campos. */
(() => {
  'use strict';

  // Atalhos para descrever campos (formato em docs/KIT-E-MODULOS.md §5).
  const f = (id, l, tipo = 'texto', o = {}) => ({ id, l, tipo, ...o });
  const chips = (id, l, opcoes, o = {}) => f(id, l, 'chips', { opcoes, ...o });
  const sec = (titulo, sub, campos, extra = {}) => ({ titulo, sub, campos, ...extra });
  const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

  // Status internos (chaves) usados pela API e pelas telas.
  const ST = Object.freeze({
    ANALISE: 'analise',
    AJUSTE: 'ajuste',
    ATIVO: 'ativo',
    RECUSADO: 'recusado'
  });

  // Etapas do cadastro. A primeira é sempre o Cadastro Básico do kit.
  const etapas = [
    LS.cadastroBasico.etapa({ modulo: 'exemplo' }),
    {
      slug: 'atuacao',
      nome: 'Atuação',
      titulo: 'Atuação e documento',
      sub: 'Informe seus dados, onde atende e anexe o documento com foto.',
      secoes: [
        // identidade: mostra o nome e o CPF do Básico, travados. Onde há RG, peça o órgão emissor.
        sec('PARTE 1 · DADOS PESSOAIS', '', [
          f('data_nascimento', 'Data de nascimento', 'texto', { mask: 'data' }),
          f('rg', 'RG'),
          f('rg_orgao', 'Órgão emissor', 'texto', { ph: 'Ex.: SSP/SP' })
        ], { identidade: true }),
        // Cidade e bairro são sempre lista com busca (LS.lugares). lista: true permite escolher vários.
        sec('PARTE 2 · ONDE ATENDE', '', [
          f('uf', 'Estado', 'select', { opcoes: UFS }),
          f('cidade', 'Cidade onde mora', 'select', { span: 2, opcoesDe: d => LS.lugares.cidades(d.uf) }),
          f('cidades_atuacao', 'Cidades onde atende', 'texto', { span: 3, lista: true, item: 'cidade', opcoesDe: () => LS.lugares.cidadesRede() }),
          chips('area_atuacao', 'Área principal', ['Residencial', 'Comercial', 'Rural'], { span: 3 })
        ]),
        sec('PARTE 3 · DOCUMENTO', '', [
          f('documento', 'Documento com foto (PDF ou JPG até 5 MB)', 'upload', { camera: true, span: 3, anexoLocal: true })
        ])
      ]
    }
  ];

  // Termos do fim do resumo, iguais em todos os cadastros: LGPD, SPC/Serasa e oportunidades (opcional).
  // Termo próprio do módulo entra em extras. O texto oficial fica em lib/termos-cadastros.js (Controle de Termos).
  const aceitesEnvio = LS.aceitesResumo.campos({ modulo: 'exemplo' });

  // Selo de cada status: cor pelo significado (amarelo aguardando · vermelho problema · verde ok · cinza inativo).
  const STATUS = Object.freeze({
    [ST.ANALISE]: { txt: 'AGUARDANDO APROVAÇÃO', cor: 'amarelo', desc: 'O cadastro foi enviado e aguarda a conferência da ADM.' },
    [ST.AJUSTE]: { txt: 'FALTA INFORMAÇÕES', cor: 'vermelho', desc: 'A ADM pediu um ajuste. O cadastro volta para a ADM quando a pessoa reenviar.' },
    [ST.ATIVO]: { txt: 'ATIVO', cor: 'verde', desc: 'Cadastro aprovado. A pessoa já faz parte da rede.' },
    [ST.RECUSADO]: { txt: 'RECUSADO', cor: 'cinza', desc: 'A ADM recusou o cadastro. O motivo fica no histórico.' }
  });

  // Mensagens padrão. Escreva só um id único no módulo: o número é automático (Design Kit → Mensagens com código).
  // Não troque o id depois de publicado. para: 'usuario' chega em Minhas Mensagens da pessoa; 'ADM' fica na aba do módulo.
  // No starter as mensagens não ocupam números do catálogo oficial. O gerador troca a primeira linha pela segunda.
  const catalogar = lista => lista.map(m => ({ ...m, codigo: m.id })); // STARTER
  // NO-MODULO: const catalogar = lista => LS.mensagensPadrao.catalogar('exemplo', lista);
  const MENSAGENS = catalogar([
    {
      id: 'cadastro-recebido',
      para: 'usuario',
      tag: 'CADASTRO',
      titulo: 'Cadastro enviado',
      quando: 'A pessoa envia o cadastro.',
      texto: '[nome_completo], recebemos o seu cadastro [codigo]. A equipe Love Sale vai conferir os dados e o documento.'
    },
    {
      id: 'novo-cadastro',
      para: 'ADM',
      tag: 'CADASTRO',
      titulo: 'Novo cadastro',
      quando: 'A pessoa envia ou reenvia o cadastro.',
      texto: 'Novo cadastro: [nome_completo] ([codigo]), [cidade]/[uf]. Confira o documento e aprove na grade.'
    },
    {
      id: 'cadastro-aprovado',
      para: 'usuario',
      tag: 'CADASTRO',
      titulo: 'Cadastro aprovado',
      quando: 'A ADM aprova o cadastro.',
      texto: 'Parabéns, [nome_completo]! O cadastro [codigo] foi aprovado. Seja bem-vindo(a) à Rede Love Sale.'
    },
    {
      id: 'ajuste-solicitado',
      para: 'usuario',
      tag: 'CADASTRO',
      titulo: 'Ajuste solicitado',
      quando: 'A ADM pede um ajuste ou recusa o documento.',
      texto: 'A equipe Love Sale pediu um ajuste no cadastro [codigo]: [motivo]\n\nEntre na sua conta, corrija e reenvie.'
    },
    {
      id: 'cadastro-recusado',
      para: 'usuario',
      tag: 'AVISOS',
      titulo: 'Cadastro recusado',
      quando: 'A ADM recusa o cadastro.',
      texto: '[nome_completo], o cadastro [codigo] não foi aprovado. Motivo: [motivo]'
    }
  ]);

  const TUTORIAL = [
    { titulo: 'Para que serve', itens: ['Descreva em uma frase para que serve o módulo.'] },
    { titulo: 'Vantagens do prestador de serviços', itens: ['Liste as vantagens aprovadas pelo gestor.'] },
    {
      titulo: 'Regras do módulo em resumo',
      itens: [
        'Cadastro completo de uma vez: ' + etapas.length + ' etapas, resumo com EDITAR por bloco e termos antes de ENVIAR CADASTRO.',
        'A ADM confere o documento e aprova, pede ajuste ou recusa.'
      ]
    }
  ];

  // Atalhos do alto de Meu cadastro: um por etapa, menos o Básico. secao desce até a etapa; v abre a página.
  const ATALHOS = Object.freeze([
    { ico: '🧰', txt: 'Área de atuação', secao: 'atuacao' },
    { ico: '🕘', txt: 'Histórico', v: 'acompanhamento' }
  ]);
  window.ExemploDados = Object.freeze({ ST, ATALHOS, etapas, aceitesEnvio, STATUS, MENSAGENS, TUTORIAL });
})();
