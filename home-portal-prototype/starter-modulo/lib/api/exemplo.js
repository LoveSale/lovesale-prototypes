/* Starter · camada de dados e REGRAS do módulo (vira o backend na Fase 2).
   Toda ação que muda um cadastro fica em API.acoes, com status, histórico e mensagem padrão.
   As telas (usuário e ADM) só chamam estas funções: nunca mudam um registro por conta própria.
   Dados 100% fictícios, guardados no navegador (localStorage), na chave ns do catálogo (lib/modulos.js). */
window.ApiExemplo = (() => {
  'use strict';

  const D = window.ExemploDados;
  const ST = D.ST;
  const MOD = LS.modulos.obter('exemplo');
  const codigo = n => MOD.sigla + '-' + String(n).padStart(4, '0');
  const DOCUMENTO = 'documento';
  const ETAPA_DOCUMENTO = D.etapas.findIndex(e => e.secoes.some(s => s.campos.some(campo => campo.id === DOCUMENTO)));

  // ---------- cadastros fictícios iniciais (nomes variados, e-mails @example.invalid) ----------
  // Deixe um registro em cada situação e um completo (ATIVO): ele vira a conta demo do botão Quem sou eu.
  const ADM_EXEMPLO = 'Armando (ADM)';
  const pessoa = (n, nome, cidade, area, nascimento) => ({
    nome_completo: nome,
    cpf: LS.cpfTeste(431200000 + n),
    whatsapp: LS.mascara('tel', '1399' + String(7104000 + n * 1371)),
    email: nome.split(' ')[0].toLowerCase() + '.' + n + '@example.invalid',
    origem: 'Instagram',
    observacoes_basico: '',
    aceite_lgpd: true,
    aceite_whatsapp: true,
    data_nascimento: nascimento,
    rg: '4' + n + '.215.63' + n + '-' + n,
    rg_orgao: 'SSP/SP',
    uf: 'SP',
    cidade,
    cidades_atuacao: cidade,
    area_atuacao: area,
    documento: 'documento-com-foto.pdf',
    autoriza_consulta_spc: true,
    autoriza_oportunidades: false
  });
  const semente = () => [
    {
      id: codigo(1),
      status: ST.ANALISE,
      docsOk: false,
      criado: '02/12/2026 09:40',
      d: pessoa(1, 'Renata Albuquerque Siqueira', 'Santos', 'Residencial', '14/03/1988'),
      hist: [['02/12/2026 09:40', 'Cadastro enviado']]
    },
    {
      id: codigo(2),
      status: ST.ANALISE,
      docsOk: true,
      criado: '03/12/2026 14:05',
      d: pessoa(2, 'Marcos Vinícius Toledo', 'Guarujá', 'Comercial', '02/07/1979'),
      hist: [
        ['03/12/2026 14:05', 'Cadastro enviado'],
        ['04/12/2026 10:12', 'Documentos conferidos · ' + ADM_EXEMPLO]
      ]
    },
    {
      id: codigo(3),
      status: ST.AJUSTE,
      docsOk: false,
      criado: '04/12/2026 16:22',
      ajuste: {
        motivo: 'Documento com foto ilegível. Envie uma nova imagem.',
        etapas: [ETAPA_DOCUMENTO],
        docs: [DOCUMENTO],
        por: ADM_EXEMPLO,
        em: '05/12/2026 11:00'
      },
      d: pessoa(3, 'Otávio Ramalho Dutra', 'São Vicente', 'Residencial', '21/11/1991'),
      hist: [
        ['04/12/2026 16:22', 'Cadastro enviado'],
        ['05/12/2026 11:00', 'Ajuste pedido · ' + ADM_EXEMPLO]
      ]
    },
    {
      id: codigo(4),
      status: ST.ATIVO,
      docsOk: true,
      criado: '28/11/2026 08:30',
      d: pessoa(4, 'Helena Prado Castanho', 'Praia Grande', 'Rural', '09/05/1985'),
      hist: [
        ['28/11/2026 08:30', 'Cadastro enviado'],
        ['29/11/2026 09:00', 'Documentos conferidos · ' + ADM_EXEMPLO],
        ['29/11/2026 09:05', 'Cadastro aprovado · ' + ADM_EXEMPLO]
      ]
    },
    {
      id: codigo(5),
      status: ST.RECUSADO,
      docsOk: false,
      criado: '25/11/2026 13:10',
      recusa: { motivo: 'Atuação fora da região atendida pela rede.', por: ADM_EXEMPLO, em: '26/11/2026 15:45' },
      d: pessoa(5, 'Beatriz Lemos Franco', 'Bertioga', 'Comercial', '30/01/1990'),
      hist: [
        ['25/11/2026 13:10', 'Cadastro enviado'],
        ['26/11/2026 15:45', 'Cadastro recusado · ' + ADM_EXEMPLO]
      ]
    }
  ];

  // inicio: o código definitivo nasce na criação da conta (PREENCHENDO CADASTRO) e continua o mesmo no envio.
  const base = LS.criarApi({
    ns: MOD.ns,
    prefixo: MOD.sigla,
    semente,
    inicio: { dono: 'usuario', etapas: () => D.etapas }
  });

  // ---------- consultas usadas pelas telas, pelo contador e pelo agrupamento da ADM ----------
  const aguardaAdm = r => r.status === ST.ANALISE;
  const grupoCadastro = r => LS.grupoCadastro(r.status, [ST.ATIVO], [ST.RECUSADO]);
  const docUsado = (cpf, exceto) => base.lista().some(r => r.id !== exceto && LS.dig(r.d.cpf) === cpf);

  // Mensagem padrão: texto do catálogo (dados.js) preenchido com os dados do cadastro.
  function avisar(idMensagem, r, extras = {}) {
    const modelo = D.MENSAGENS.find(m => m.id === idMensagem);
    const valores = { ...r.d, codigo: r.id, ...extras };
    base.registrarMensagem({
      cod: modelo.codigo,
      tag: modelo.tag,
      titulo: modelo.titulo,
      texto: base.preencher(modelo.texto, valores),
      para: modelo.para,
      reg: r.id
    });
  }

  // ---------- motivos de bloqueio e ações já feitas (regras, não desenho) ----------
  // A grade única da ADM mostra os botões sempre; o motivo aparece no clique ("Ação bloqueada").
  const bloqueio = {
    conferir: r => (r.status === ST.ANALISE ? '' : 'Só cadastros aguardando aprovação têm documentos para conferir.'),
    aprovar: r => {
      if (r.status !== ST.ANALISE) return 'Só cadastros aguardando aprovação podem ser aprovados.';
      return r.docsOk ? '' : 'Confira o documento com foto na ficha antes de aprovar.';
    },
    ajuste: r => (r.status === ST.ANALISE ? '' : 'O pedido de ajuste só vale para cadastros aguardando aprovação.'),
    recusar: r => ([ST.ANALISE, ST.AJUSTE].includes(r.status) ? '' : 'Este cadastro já foi aprovado ou recusado.'),
    reabrir: r => (r.status === ST.RECUSADO ? '' : 'Só cadastros recusados podem ser reabertos.')
  };
  const feito = {
    conferir: r => !!r.docsOk,
    aprovar: r => r.status === ST.ATIVO,
    ajuste: r => r.status === ST.AJUSTE
  };

  // ---------- ações: toda mudança de registro passa por aqui ----------
  const resultado = (r, erro) => (erro ? { ok: false, erro } : { ok: true, cadastro: r });
  function mudar(id, regra, fn) {
    const r = base.obter(id);
    if (!r) return resultado(null, 'Cadastro não encontrado.');
    const erro = regra(r);
    if (erro) return resultado(null, erro);
    return resultado(base.atualizar(id, fn));
  }

  const acoes = {
    // Envio pelo usuário: usa o código que a pessoa recebeu ao criar a conta.
    enviarCadastro(d) {
      const contato = base.erroContato(d);
      if (contato) return resultado(null, contato);
      const agora = LS.agora();
      const r = {
        id: base.codigoDoCadastro(d.email),
        status: ST.ANALISE,
        docsOk: false,
        criado: agora,
        d: LS.aceitesResumo.gravar(D.aceitesEnvio, d),
        hist: [[agora, 'Cadastro enviado']]
      };
      base.gravarLista([...base.lista(), r]);
      avisar('cadastro-recebido', r);
      avisar('novo-cadastro', r);
      return resultado(r);
    },
    // Usuário corrige o que a ADM pediu e reenvia.
    reenviar(id, d) {
      const contato = base.erroContato(d, id);
      if (contato) return resultado(null, contato);
      const res = mudar(id, r => (r.status === ST.AJUSTE ? '' : 'Não há ajuste pendente neste cadastro.'), r => {
        r.d = { ...r.d, ...d };
        r.status = ST.ANALISE;
        r.docsOk = false;
        delete r.ajuste;
        base.historico(r, 'Cadastro reenviado com o ajuste');
      });
      if (res.ok) avisar('novo-cadastro', res.cadastro);
      return res;
    },
    conferirDocs(id) {
      return mudar(id, bloqueio.conferir, r => {
        r.docsOk = true;
        base.historico(r, 'Documentos conferidos · ' + LS.quemAdm());
      });
    },
    aprovar(id) {
      const res = mudar(id, bloqueio.aprovar, r => {
        r.status = ST.ATIVO;
        base.historico(r, 'Cadastro aprovado · ' + LS.quemAdm());
      });
      if (res.ok) avisar('cadastro-aprovado', res.cadastro);
      return res;
    },
    // etapas: índices das etapas para corrigir · docs: documentos recusados (a pessoa reenvia só eles).
    pedirAjuste(id, { motivo = '', etapas = [], docs = [] } = {}) {
      const texto = String(motivo).trim();
      const validas = etapas.length && etapas.every(i => D.etapas[i]);
      if (!texto || !validas) return resultado(null, 'Escolha as etapas e escreva o motivo.');
      const por = LS.quemAdm();
      const res = mudar(id, bloqueio.ajuste, r => {
        r.status = ST.AJUSTE;
        r.docsOk = false;
        r.ajuste = { motivo: texto, etapas, docs, por, em: LS.agora() };
        base.historico(r, 'Ajuste pedido · ' + por + ' · ' + texto);
      });
      if (res.ok) avisar('ajuste-solicitado', res.cadastro, { motivo: texto });
      return res;
    },
    recusarDocumento(id, motivo) {
      return acoes.pedirAjuste(id, {
        motivo: motivo || 'Documento com foto recusado.',
        etapas: [ETAPA_DOCUMENTO],
        docs: [DOCUMENTO]
      });
    },
    recusar(id, motivo) {
      const texto = String(motivo || '').trim();
      if (!texto) return resultado(null, 'Informe o motivo da recusa.');
      const por = LS.quemAdm();
      const res = mudar(id, bloqueio.recusar, r => {
        r.status = ST.RECUSADO;
        r.recusa = { motivo: texto, por, em: LS.agora() };
        base.historico(r, 'Cadastro recusado · ' + por + ' · ' + texto);
      });
      if (res.ok) avisar('cadastro-recusado', res.cadastro, { motivo: texto });
      return res;
    },
    reabrir(id, motivo) {
      const texto = String(motivo || '').trim();
      if (!texto) return resultado(null, 'Informe o motivo da reabertura.');
      return mudar(id, bloqueio.reabrir, r => {
        r.status = ST.ANALISE;
        r.docsOk = false;
        delete r.recusa;
        base.historico(r, 'Cadastro reaberto · ' + LS.quemAdm() + ' · ' + texto);
      });
    }
  };

  return Object.freeze({
    ...base,
    cpfTeste: LS.cpfTeste,
    aguardaAdm,
    grupoCadastro,
    docUsado,
    bloqueio,
    feito,
    acoes
  });
})();
