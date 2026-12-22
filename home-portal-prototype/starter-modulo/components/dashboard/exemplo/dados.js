/* Starter · especificação do módulo: etapas, campos, status, mensagens e tutorial.
   Só descreve o módulo. O desenho vem do kit (lib/kit) e as regras ficam em lib/api/<modulo>.js.
   Troque os textos pelos do documento aprovado do módulo (docs/modulos/<modulo>.md). Não invente códigos de mensagem. */
(() => {
  'use strict';

  // Atalhos para descrever campos (formato em docs/KIT-E-MODULOS.md §5).
  const f = (id, l, tipo = 'texto', o = {}) => ({ id, l, tipo, ...o });
  const chips = (id, l, opcoes, o = {}) => f(id, l, 'chips', { opcoes, ...o });
  const sec = (titulo, sub, campos) => ({ titulo, sub, campos });
  const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ');

  // Status internos (chaves) usados pela API e pelas telas.
  const ST = Object.freeze({
    ANALISE: 'analise',
    AJUSTE: 'ajuste',
    ATIVO: 'ativo',
    RECUSADO: 'recusado'
  });

  // Etapas do cadastro: título "n · Nome" e descrição curta no imperativo.
  const etapas = [
    {
      slug: 'basico',
      nome: 'Básico',
      titulo: 'Cadastro básico',
      sub: 'Preencha seus dados para cadastrar-se na rede.',
      secoes: [
        sec('PARTE 1 · SEUS DADOS', 'Preencha como está no seu documento.', [
          f('nome_completo', 'Nome completo', 'texto', { span: 2 }),
          f('data_nascimento', 'Data de nascimento', 'texto', { mask: 'data' }),
          f('cpf', 'CPF', 'texto', { mask: 'cpf' }),
          f('telefone', 'WhatsApp com DDD', 'texto', { mask: 'tel' }),
          f('email', 'E-mail de login', 'email', { travado: true, dica: 'É o e-mail da sua conta.' })
        ])
      ]
    },
    {
      slug: 'atuacao',
      nome: 'Atuação',
      titulo: 'Atuação e documento',
      sub: 'Informe onde atende e anexe o documento com foto.',
      secoes: [
        sec('PARTE 1 · ONDE ATENDE', 'Informe a cidade e a área principal.', [
          f('cidade', 'Cidade', 'texto', { span: 2 }),
          f('uf', 'Estado', 'select', { opcoes: UFS }),
          chips('area_atuacao', 'Área principal', ['Residencial', 'Comercial', 'Rural'], { span: 3 })
        ]),
        sec('PARTE 2 · DOCUMENTO', 'Anexe um documento com foto (PDF ou JPG até 5 MB).', [
          f('documento', 'Documento com foto', 'upload', { span: 3 })
        ]),
        sec('PARTE 3 · AUTORIZAÇÃO', 'Leia e marque a autorização obrigatória.', [
          f('declaracao', 'Declaro que as informações são verdadeiras', 'aceite', { span: 3 })
        ])
      ]
    }
  ];

  // Aceites exigidos no resumo antes de ENVIAR CADASTRO.
  const aceitesEnvio = [
    f('aceite_lgpd', 'Li e aceito o Termo de Uso de Dados (LGPD)', 'aceite', { span: 3 })
  ];

  // Selo de cada status: cor pelo significado (amarelo aguardando · vermelho problema · verde ok · cinza inativo).
  const STATUS = Object.freeze({
    [ST.ANALISE]: { txt: 'AGUARDANDO APROVAÇÃO', cor: 'amarelo', desc: 'O cadastro foi enviado e aguarda a conferência da ADM.' },
    [ST.AJUSTE]: { txt: 'FALTA INFORMAÇÕES', cor: 'vermelho', desc: 'A ADM pediu um ajuste. O cadastro volta para a ADM quando a pessoa reenviar.' },
    [ST.ATIVO]: { txt: 'ATIVO', cor: 'verde', desc: 'Cadastro aprovado. A pessoa já faz parte da rede.' },
    [ST.RECUSADO]: { txt: 'RECUSADO', cor: 'cinza', desc: 'A ADM recusou o cadastro. O motivo fica no histórico.' }
  });

  // Mensagens padrão. No módulo de verdade, envolva a lista: cada mensagem entra sozinha em Mensagens ADM Interno e ganha número.
  // LS.mensagensPadrao.catalogar('<módulo>', [...]). Guia: Design Kit → Mensagens com código.
  const MENSAGENS = [
    { id: 'Cód. 1', para: 'usuario', tag: 'CADASTRO', titulo: 'Cadastro enviado',
      texto: '[nome_completo], recebemos o seu cadastro [codigo]. A equipe Love Sale vai conferir os dados e o documento.' },
    { id: 'Cód. 2', para: 'ADM', tag: 'CADASTRO', titulo: 'Novo cadastro',
      texto: 'Novo cadastro: [nome_completo] ([codigo]), [cidade]/[uf]. Confira os documentos e aprove na grade.' },
    { id: 'Cód. 3', para: 'usuario', tag: 'CADASTRO', titulo: 'Cadastro aprovado',
      texto: 'Parabéns, [nome_completo]! O cadastro [codigo] foi aprovado. Seja bem-vindo(a) à Rede Love Sale.' },
    { id: 'Cód. 4', para: 'usuario', tag: 'CADASTRO', titulo: 'Ajuste solicitado',
      texto: 'A equipe Love Sale pediu um ajuste no cadastro [codigo]: [motivo]\n\nCorrija e reenvie pelo menu da conta.' },
    { id: 'Cód. 5', para: 'usuario', tag: 'AVISOS', titulo: 'Cadastro recusado',
      texto: '[nome_completo], o cadastro [codigo] não foi aprovado. Motivo: [motivo]' }
  ];

  const TUTORIAL = [
    { titulo: 'Para que serve', itens: ['Descreva em uma frase para que serve o módulo.'] },
    { titulo: 'Vantagens do prestador de serviços', itens: ['Liste as vantagens aprovadas pelo gestor.'] },
    { titulo: 'Regras do módulo em resumo', itens: [
      'Cadastro em 2 etapas, resumo com EDITAR por bloco e aceite antes de ENVIAR CADASTRO.',
      'A ADM confere o documento e aprova, pede ajuste ou recusa.'
    ] }
  ];

  window.ExemploDados = Object.freeze({ ST, etapas, aceitesEnvio, STATUS, MENSAGENS, TUTORIAL });
})();
