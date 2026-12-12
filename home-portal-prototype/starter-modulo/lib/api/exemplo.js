/* Starter · camada de dados e REGRAS do módulo (vira o backend na Fase 2).
   Toda ação que muda um cadastro fica em API.acoes, com status, histórico e mensagem padrão.
   As telas (usuário e ADM) só chamam estas funções: nunca mudam um registro por conta própria.
   Dados 100% fictícios, guardados no navegador (localStorage), na chave própria ls-<modulo>-v1. */
window.ApiExemplo = (() => {
  'use strict';

  const D = window.ExemploDados;
  const ST = D.ST;
  const MOD = LS.modulos.obter('exemplo');
  const ADM = 'Armando (ADM)';
  const codigo = n => MOD.sigla + '-' + String(n).padStart(4, '0');

  // ---------- cadastros fictícios iniciais (nomes variados, e-mails @example.invalid) ----------
  const pessoa = (n, nome, cidade, area, nascimento) => ({
    nome_completo: nome,
    data_nascimento: nascimento,
    cpf: LS.cpfTeste(431200000 + n),
    telefone: '(13) 99' + String(7100000 + n * 137).slice(0, 3) + '-' + String(4000 + n * 211).slice(0, 4),
    email: nome.split(' ')[0].toLowerCase() + '.' + n + '@example.invalid',
    cidade,
    uf: 'SP',
    area_atuacao: area,
    documento: 'documento-com-foto.pdf',
    declaracao: true,
    aceite_lgpd: true
  });
  const semente = () => [
    {
      id: codigo(1), status: ST.ANALISE, docsOk: false, criado: '02/12/2026 09:40',
      d: pessoa(1, 'Renata Albuquerque Siqueira', 'Santos', 'Residencial', '14/03/1988'),
      hist: [['02/12/2026 09:40', 'Cadastro enviado']]
    },
    {
      id: codigo(2), status: ST.ANALISE, docsOk: true, criado: '03/12/2026 14:05',
      d: pessoa(2, 'Marcos Vinícius Toledo', 'Guarujá', 'Comercial', '02/07/1979'),
      hist: [['03/12/2026 14:05', 'Cadastro enviado'], ['04/12/2026 10:12', 'Documentos conferidos · ' + ADM]]
    },
    {
      id: codigo(3), status: ST.AJUSTE, docsOk: false, criado: '04/12/2026 16:22',
      ajuste: { motivo: 'Documento com foto ilegível. Envie uma nova imagem.', por: ADM, em: '05/12/2026 11:00' },
      d: pessoa(3, 'Otávio Ramalho Dutra', 'São Vicente', 'Residencial', '21/11/1991'),
      hist: [['04/12/2026 16:22', 'Cadastro enviado'], ['05/12/2026 11:00', 'Ajuste pedido · ' + ADM]]
    },
    {
      id: codigo(4), status: ST.ATIVO, docsOk: true, criado: '28/11/2026 08:30',
      d: pessoa(4, 'Helena Prado Castanho', 'Praia Grande', 'Rural', '09/05/1985'),
      hist: [['28/11/2026 08:30', 'Cadastro enviado'], ['29/11/2026 09:00', 'Documentos conferidos · ' + ADM],
        ['29/11/2026 09:05', 'Cadastro aprovado · ' + ADM]]
    },
    {
      id: codigo(5), status: ST.RECUSADO, docsOk: false, criado: '25/11/2026 13:10',
      recusa: { motivo: 'Atuação fora da região atendida pela rede.', por: ADM, em: '26/11/2026 15:45' },
      d: pessoa(5, 'Beatriz Lemos Franco', 'Bertioga', 'Comercial', '30/01/1990'),
      hist: [['25/11/2026 13:10', 'Cadastro enviado'], ['26/11/2026 15:45', 'Cadastro recusado · ' + ADM]]
    }
  ];

  const base = LS.criarApi({ ns: 'ls-exemplo-v1', prefixo: MOD.sigla, semente });

  // ---------- consultas usadas pelas telas, pelo contador e pelo agrupamento da ADM ----------
  const aguardaAdm = r => r.status === ST.ANALISE;
  const grupoCadastro = r => LS.grupoCadastro(r.status, [ST.ATIVO], [ST.RECUSADO]);
  const docUsado = (cpf, exceto) => base.lista().some(r => r.id !== exceto && LS.dig(r.d.cpf) === cpf);

  // Mensagem padrão: texto do catálogo (dados.js) preenchido com os dados do cadastro.
  function avisar(idMensagem, r, extras = {}) {
    const modelo = D.MENSAGENS.find(m => m.id === idMensagem);
    const valores = { ...r.d, codigo: r.id, ...extras };
    base.registrarMensagem({
      cod: modelo.id,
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
      return r.docsOk ? '' : 'Confira o documento com foto antes de aprovar.';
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
    const atual = base.obter(id);
    if (!atual) return resultado(null, 'Cadastro não encontrado.');
    const erro = regra ? regra(atual) : '';
    if (erro) return resultado(null, erro);
    const r = base.atualizar(id, fn);
    return resultado(r);
  }

  const acoes = {
    // Usuário envia o cadastro completo: gera o código sequencial (nunca reutilizado).
    enviarCadastro(d) {
      const lista = base.lista();
      const r = { id: base.proximoCodigo(), status: ST.ANALISE, docsOk: false, criado: LS.agora(), d: { ...d }, hist: [] };
      base.historico(r, 'Cadastro enviado');
      lista.unshift(r);
      base.gravarLista(lista);
      avisar('Cód. 1', r);
      avisar('Cód. 2', r);
      return r.id;
    },
    // Usuário corrige o que a ADM pediu e reenvia.
    reenviar(id, d) {
      return mudar(id, r => (r.status === ST.AJUSTE ? '' : 'Não há ajuste pendente neste cadastro.'), r => {
        r.d = { ...r.d, ...d };
        r.status = ST.ANALISE;
        r.docsOk = false;
        delete r.ajuste;
        base.historico(r, 'Cadastro reenviado com o ajuste');
      });
    },
    conferirDocs(id) {
      return mudar(id, bloqueio.conferir, r => {
        r.docsOk = true;
        base.historico(r, 'Documentos conferidos · ' + ADM);
      });
    },
    aprovar(id) {
      const res = mudar(id, bloqueio.aprovar, r => {
        r.status = ST.ATIVO;
        base.historico(r, 'Cadastro aprovado · ' + ADM);
      });
      if (res.ok) avisar('Cód. 3', res.cadastro);
      return res;
    },
    pedirAjuste(id, motivo) {
      if (!String(motivo || '').trim()) return resultado(null, 'Informe o motivo do ajuste.');
      const res = mudar(id, bloqueio.ajuste, r => {
        r.status = ST.AJUSTE;
        r.docsOk = false;
        r.ajuste = { motivo, por: ADM, em: LS.agora() };
        base.historico(r, 'Ajuste pedido · ' + ADM + ' · ' + motivo);
      });
      if (res.ok) avisar('Cód. 4', res.cadastro, { motivo });
      return res;
    },
    recusar(id, motivo) {
      if (!String(motivo || '').trim()) return resultado(null, 'Informe o motivo da recusa.');
      const res = mudar(id, bloqueio.recusar, r => {
        r.status = ST.RECUSADO;
        r.recusa = { motivo, por: ADM, em: LS.agora() };
        base.historico(r, 'Cadastro recusado · ' + ADM + ' · ' + motivo);
      });
      if (res.ok) avisar('Cód. 5', res.cadastro, { motivo });
      return res;
    },
    reabrir(id, motivo) {
      if (!String(motivo || '').trim()) return resultado(null, 'Informe o motivo da reabertura.');
      return mudar(id, bloqueio.reabrir, r => {
        r.status = ST.ANALISE;
        r.docsOk = false;
        delete r.recusa;
        base.historico(r, 'Cadastro reaberto · ' + ADM + ' · ' + motivo);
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
