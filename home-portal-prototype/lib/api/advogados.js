/* Advogados · camada de dados do PROTÓTIPO (equivale a lib/api/advogados.ts).
   Usa a base do kit (LS.criarApi). Dados fictícios. No sistema real: API + backend (senha só no servidor). */
window.ApiAdvogados = (() => {
  'use strict';
  const D = () => window.AdvogadosDados;
  const ST = () => D().ST;
  const V = () => window.ValidacaoAdvogados;
  const ADM = 'Armando (ADM)';
  const SITUACOES_CNA = ['REGULAR', 'SUSPENSO', 'CANCELADO', 'NÃO ENCONTRADO'];
  const PRINT_EXEMPLO = { print: true, printArquivo: 'certidao_oab.pdf', printRef: 'exemplo' };
  const PRINT_VAZIO = { print: false, printArquivo: '', printRef: '' };
  const OAB_INCOMPLETA = 'Número da OAB incompleto — confirme o número e a seccional para consulta.';
  // Ações reais: quem está logado na ADM. Os exemplos de demonstração usam o autor fixo ADM.
  const porEm = () => ({ por: LS.quemAdm(), em: LS.agora() });
  // Sem print da consulta no CNA (decisão de 11/12/2026). exigePrint/printValido ficam só por compatibilidade.
  const exigePrint = () => false;
  const printValido = (tipo, tamanho) => ['application/pdf', 'image/png', 'image/jpeg'].includes(tipo)
    && tamanho > 0 && tamanho <= 5 * 1024 * 1024;
  const ARQUIVOS_EXEMPLO = {
    doc_oab: 'carteira_oab.pdf',
    doc_rg_cpf: 'rg_cpf.pdf',
    doc_comprovante: 'comprovante_residencia.pdf',
    doc_certidao: 'certidao_oab.pdf',
    doc_selfie: 'selfie_documento.jpg',
    doc_contrato_social: 'contrato_social.pdf'
  };
  const progresso = d => {
    const campos = D().etapas.flatMap((_, i) => V().campos(i));
    const req = campos.filter(f => LS.campos.visivel(f, d) && LS.campos.obrig(f) && !f.travado);
    return Math.round(req.filter(f => !LS.vazio(d[f.id])).length / Math.max(1, req.length) * 100);
  };
  const documentos = d => D().DOCS.filter(f => LS.campos.visivel(f, d));
  const SEMENTE = () => {
    const { NOVO, OK, APROV, COMPLETO, RENOV, ATIVO, REC, NAOREN } = ST();
    const aceites = V().campos(0).find(f => f.id === 'aceites').opcoes;
    const declaracoes = V().campos(6).find(f => f.id === 'declaracoes').opcoes;
    const regular = { sit: 'REGULAR', conf: true };
    const profissional = { forma_atuacao: 'Advogado autônomo', tempo_oab: 'Mais de 10 anos', modo_atendimento: 'Online e presencial' };
    const formacao = { graduacao_instituicao: 'Universidade de Exemplo', graduacao_ano: '2013',
      especializacao: 'Pós-graduação', especializacao_area: 'Direito Imobiliário' };
    const perfil = {
      ...profissional, ...formacao, especialidades: ['Usucapião', 'Ação de despejo', 'Distrato imobiliário'],
      forma_cobranca: 'Consulta inicial gratuita para clientes da rede. Honorários conforme a tabela da OAB.',
      prazo_resposta: '24 horas', dias_atendimento: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta'],
      horario_inicio: '09:00', horario_fim: '18:00', canais: ['WhatsApp', 'E-mail'], declaracoes
    };
    const sociedade = { forma_atuacao: 'Sócio de escritório', escritorio_nome: 'Prates e Associados',
      escritorio_endereco: 'Rua de Exemplo, 100, Centro, Santos' };
    const r = (n, nome, cidade, status, { dados = {}, oab: consulta, ...extra } = {}) => {
      const id = 'ADV-' + String(n).padStart(4, '0');
      const enviado = [COMPLETO, RENOV, ATIVO, NAOREN].includes(status);
      const aprovado = enviado || status === APROV;
      const d = {
        nome, cpf: LS.cpfTeste(450120000 + n), data_nascimento: '14/03/1985',
        celular: '(' + (cidade === 'São Paulo' ? '11' : '13') + ') 99000-' + String(n).padStart(4, '0'),
        email: 'adv-' + n + '@example.invalid', estado: 'SP', cidade,
        oab_numero: '90' + String(n).padStart(4, '0'), oab_uf: 'SP', comarcas: [cidade], origem: 'Google', aceites,
        ...(enviado ? perfil : {}), ...dados
      };
      if (enviado) for (const f of documentos(d)) d[f.id] = ARQUIVOS_EXEMPLO[f.id];
      const conferido = [RENOV, ATIVO, NAOREN].includes(status) || Boolean(extra.docs);
      const docs = conferido ? Object.fromEntries(documentos(d).map(f => [f.id, { st: 'ok' }])) : {};
      Object.assign(docs, extra.docs);
      const data = (dias, hora) => {
        const [dia, mes, ano] = (extra.desde || '30/11/2026').split('/').map(Number);
        return new Date(ano, mes - 1, dia + dias).toLocaleDateString('pt-BR') + ' ' + hora;
      };
      const criado = data(-3, '09:00').slice(0, 10);
      const hist = [[data(-3, '09:00'), 'Cadastro básico recebido · ' + NOVO]];
      const cna = consulta || (aprovado || status === OK ? regular : null);
      const oab = cna ? { ...cna, ...PRINT_VAZIO, por: ADM, em: data(-2, '09:00') } : null;
      if (oab) hist.push([oab.em, 'ADM · OAB ' + oab.sit]);
      if (aprovado) hist.push([data(-2, '10:00'), 'ADM · cadastro básico aprovado']);
      if (enviado) hist.push([data(-1, '09:00'), 'Perfil completo enviado (8 etapas)']);
      if ([RENOV, ATIVO, NAOREN].includes(status)) hist.push([data(0, '11:00'), 'ADM · documentos conferidos e perfil liberado']);
      if (status === RENOV) hist.push(['06/12/2026 09:00', 'Parceria aguardando revisão de renovação']);
      const motivo = extra.falta || extra.motivo;
      const decisao = motivo ? { por: ADM, em: '06/12/2026 10:00' } : {};
      if (motivo) hist.push([decisao.em, 'ADM · ' + motivo]);
      return { id, d, status, oab, aprovado, pct: progresso(d), criado, demonstracao: true, hist, ...extra, ...decisao, docs };
    };
    const erroCertidao = 'Emitida há 35 dias.';
    return [
      r(117, 'Juliana Prado Siqueira', 'Santos', NOVO, { dados: { comarcas: ['Santos', 'Guarujá'] } }),
      r(116, 'Carlos Mota Ferraz', 'São Vicente', NOVO, { dados: { origem: 'Instagram', comarcas: ['São Vicente', 'Cubatão'] } }),
      r(115, 'Ana Torres Ribeiro', 'Praia Grande', NOVO, { dados: { oab_numero: '2017' },
        falta: OAB_INCOMPLETA }),
      r(114, 'Paula Reis Moreira', 'Santos', OK),
      r(113, 'Ricardo Lemos Andrade', 'São Paulo', OK, { dados: { comarcas: ['São Paulo', 'Osasco'] } }),
      r(112, 'Bruno Costa Lima', 'Guarujá', OK, { oab: { ...regular, sit: 'SUSPENSO' } }),
      r(111, 'Henrique Pires Gomes', 'Cubatão', APROV, { dados: profissional }),
      r(110, 'Letícia Duarte Nunes', 'Bertioga', APROV, { dados: {
        ...profissional, ...formacao, modo_atendimento: 'Online', especialidades: ['Contratos de compra e venda', 'Regularização de imóveis']
      } }),
      r(109, 'Lúcia Ramos Teles', 'São Paulo', COMPLETO, { dados: { prazo_resposta: '48 horas', canais: ['E-mail', 'Videochamada'] } }),
      r(108, 'Sílvia Rocha Prates', 'Santos', COMPLETO, { dados: sociedade,
        falta: 'Certidão da OAB: ' + erroCertidao,
        docs: { doc_certidao: { st: 'erro', motivo: erroCertidao } } }),
      r(107, 'Marcos Vieira Paiva', 'Praia Grande', RENOV, { venc: '10/12/2026', desde: '10/06/2026', media: '4,8' }),
      r(106, 'Denise Barreto Matos', 'Guarujá', RENOV, { venc: '17/12/2026', desde: '17/06/2026', media: '4,6',
        dados: { especialidades: ['Condomínio (cobranças e conflitos)', 'Cobrança de aluguéis'] } }),
      r(105, 'Helena Castro Machado', 'Santos', ATIVO, { desde: '30/11/2026', venc: '30/05/2027' }),
      r(104, 'Eduardo Brito Leal', 'Itanhaém', ATIVO, { desde: '30/11/2026', venc: '30/05/2027',
        dados: { especialidades: ['Inventário e partilha de imóveis'], modo_atendimento: 'Presencial' } }),
      r(103, 'Nádia Martins Neves', 'Peruíbe', ATIVO, { desde: '30/11/2026', venc: '30/05/2027',
        dados: { especialidades: ['Leilões de imóveis', 'Imissão na posse'], prazo_resposta: '72 horas' } }),
      r(102, 'Tânia Neves Cardoso', 'Santos', REC, { motivo: 'Inscrição da OAB cancelada no cadastro nacional.',
        oab: { ...regular, sit: 'CANCELADO' } }),
      r(101, 'André Freitas Valença', 'São Vicente', NAOREN, { desde: '01/06/2026', venc: '01/12/2026',
        motivo: 'O parceiro informou que deixou de atender casos imobiliários.' })
    ];
  };
  const B = LS.criarApi({ ns: 'ls-advogados-v2', prefixo: LS.modulos.obter('advogados').sigla, semente: SEMENTE });
  // CPF ou OAB de r repetido em outro cadastro da lista, exceto recusados.
  const repetido = (registros, r, tipo) => {
    const valor = LS.dig(tipo === 'cpf' ? r.d.cpf : r.d.oab_numero);
    return !!valor && registros.some(x => x.id !== r.id && x.status !== ST().REC
      && LS.dig(tipo === 'cpf' ? x.d.cpf : x.d.oab_numero) === valor);
  };
  // OAB fictícia aleatória e livre. Aleatória para dois navegadores não gerarem o mesmo número antes da sincronia.
  const oabLivre = (registros, menosId) => {
    let oab;
    do oab = String(100000 + Math.floor(Math.random() * 900000));
    while (repetido(registros, { id: menosId, d: { oab_numero: oab } }, 'oab'));
    return oab;
  };
  const cpfLivre = (registros, menosId) => {
    let cpf;
    do cpf = LS.cpfTeste(100000000 + Math.floor(Math.random() * 800000000));
    while (repetido(registros, { id: menosId, d: { cpf } }, 'cpf'));
    return cpf;
  };
  // Correção pontual (16/12/2026): o ADV-0123 (armando ferrari, teste do gestor) ficou com OAB/CPF de teste
  // repetidos de outro navegador e não podia ser aprovado. Troca só o número repetido por um livre.
  const destravarTesteGestor = registros => {
    const r = registros.find(x => x.id === 'ADV-0123' && /armando ferrari/i.test(x.d?.nome || '') && !x.aprovado);
    if (!r) return false;
    const trocas = [];
    if (repetido(registros, r, 'oab')) {
      trocas.push('OAB ' + r.d.oab_numero + ' → ');
      r.d.oab_numero = oabLivre(registros, r.id);
      trocas[trocas.length - 1] += r.d.oab_numero;
    }
    if (repetido(registros, r, 'cpf')) {
      r.d.cpf = cpfLivre(registros, r.id);
      trocas.push('CPF trocado');
    }
    if (!trocas.length) return false;
    B.historico(r, 'Protótipo · dados de teste repetidos em outro cadastro corrigidos (' + trocas.join(' · ') + ')');
    return true;
  };
  // Atualiza a demonstração anterior e recupera a estação de origem das travas legadas.
  const lista = () => {
    const registros = B.lista();
    let mudou = false;
    const migrados = registros.filter(r => {
      const n = Number(r.id.slice(4));
      const demoAntiga = n >= 5 && n <= 14 && r.d.cpf === LS.cpfTeste(450120000 + n);
      if (demoAntiga) mudou = true;
      return !demoAntiga;
    });
    if (mudou && !migrados.some(r => r.demonstracao)) {
      const ids = new Set(migrados.map(r => r.id));
      migrados.push(...SEMENTE().filter(r => !ids.has(r.id)));
    }
    for (const r of migrados) {
      if (r.id === 'ADV-0115' && /sobrenome/i.test(r.falta || '')) {
        r.d.oab_numero = '2017';
        const evento = r.hist?.findLast(([, texto]) => texto.endsWith('ADM · ' + r.falta));
        if (evento) evento[1] = evento[1].replace(r.falta, OAB_INCOMPLETA);
        r.falta = OAB_INCOMPLETA;
        mudou = true;
      }
      if (r.status === ST().FALTA && r.falta) {
        r.status = r.aprovado ? ST().COMPLETO : r.oab ? ST().OK : ST().NOVO;
        mudou = true;
      }
      if ([ST().REC, ST().NAOREN].includes(r.status) && !r.motivo) {
        const prefixo = r.status + ' · ADM · ';
        const evento = r.hist?.findLast(([, texto]) => texto.startsWith(prefixo));
        if (evento) {
          r.motivo = evento[1].slice(prefixo.length);
          mudou = true;
        }
      }
      const motivo = r.falta || r.motivo;
      if (motivo && !r.por) {
        const evento = r.hist?.findLast(([, texto]) => texto.includes('ADM · ') &&
          (texto.endsWith(motivo) || (r.aprovado && texto.includes('documento recusado'))));
        r.por = r.demonstracao ? ADM : 'ADM (identificação indisponível)';
        r.em = evento?.[0] || (r.demonstracao ? '06/12/2026 10:00' : '');
        mudou = true;
      }
      const o = r.oab;
      if (o && !Object.hasOwn(o, 'printRef')) {
        const evento = r.hist?.findLast(([, texto]) => texto.endsWith('ADM · OAB ' + o.sit));
        const print = r.demonstracao && o.print ? PRINT_EXEMPLO : { ...PRINT_VAZIO, print: Boolean(r.aprovado && o.print) };
        r.oab = { ...o, ...print, por: r.demonstracao ? ADM : 'ADM (identificação indisponível)', em: evento?.[0] || '' };
        mudou = true;
      }
    }
    if (destravarTesteGestor(migrados)) mudou = true;
    if (mudou) B.gravarLista(migrados);
    return migrados;
  };
  const obter = id => lista().find(r => r.id === id);
  // CPF e OAB repetidos em outro cadastro, exceto recusados.
  const usado = (tipo, valor, menosId) => lista().some(r => r.id !== menosId && r.status !== ST().REC
    && LS.dig(tipo === 'cpf' ? r.d.cpf : r.d.oab_numero) === valor && (tipo === 'cpf' || r.d.oab_uf));
  const vars = (r, mais = {}) => {
    const d = r?.d || {};
    return { nome: d.nome || '', primeiro: LS.primeiroNome(d.nome), oab: (d.oab_numero || '') + '/' + (d.oab_uf || ''),
      cod: r?.id || '', comarcas: (d.comarcas || []).join(', '), venc: r?.venc || '', ...mais };
  };
  // Registra a mensagem padrão preenchida.
  function enviar(cod, r, mais = {}) {
    const m = D().MENSAGENS.find(x => x.id === cod);
    if (!m) return null;
    const v = vars(r, mais);
    return B.registrarMensagem({ cod, tag: m.tag, titulo: B.preencher(m.titulo, v), texto: B.preencher(m.texto, v),
      destaque: B.preencher(m.destaque || '', v), para: m.para, reg: r?.id || '' });
  }
  // ================= REGRAS: ações que mudam o cadastro =================
  // Usadas pela visão do usuário (módulo), pela visão de administrador (dashboard-adm) e pelas simulações do protótipo.
  // Cada ação grava status + histórico e dispara a mensagem padrão do documento. Devolve a mensagem do advogado, quando houver.
  // No sistema real, cada uma vira um endpoint do backend.
  const mudar = (id, status, obs, fn) => B.atualizar(id, x => {
    x.status = status;
    x.novo = false;
    fn?.(x);
    B.historico(x, status + ' · ' + obs);
  });
  const daqui6meses = () => {
    const v = new Date();
    v.setMonth(v.getMonth() + 6);
    return v.toLocaleDateString('pt-BR');
  };
  const erro = erro => ({ erro });
  const etapaOk = (i, d, id, basicoEnviado = false) =>
    (i !== 0 || LS.valido.email(d.email)) && V().completa(i, d, (tipo, valor) => usado(tipo, valor, id), basicoEnviado);
  const perfilCompleto = r => !!r && D().etapas.every((_, i) => etapaOk(i, r.d, r.id, true));
  const basico = r => r && [ST().NOVO, ST().VERIF, ST().OK].includes(r.status);
  const oabOk = r => !!(r.oab?.sit === 'REGULAR' && r.oab.conf === true);
  const oabIrregular = r => !!r.oab?.sit && r.oab.sit !== 'REGULAR';
  const docsEnviados = r => documentos(r.d).filter(f => r.d[f.id]);
  const docsComErro = r => documentos(r.d).filter(f => r.docs?.[f.id]?.st === 'erro');
  const documentosOk = r => perfilCompleto(r) && !r.falta && documentos(r.d).every(f => r.docs?.[f.id]?.st === 'ok');
  // Primeiro motivo que impede aprovar o cadastro básico ('' quando pode aprovar).
  // A tela e a ação usam a mesma regra, para o botão nunca aparecer liberado e a ação recusar sem dizer por quê.
  function bloqueioAprovar(r) {
    if (!r || r.status !== ST().OK) return 'A aprovação do básico só fica disponível depois da consulta da OAB.';
    if (r.falta) return 'Aguarde o reenvio do cadastro corrigido.';
    if (!oabOk(r)) return 'A aprovação exige OAB regular e nome e foto conferidos.';
    if (!LS.valido.email(r.d.email)) return 'Cadastro básico com e-mail inválido. Peça ajuste ao advogado.';
    const [campo, msg] = Object.entries(V().etapa(0, r.d, (tipo, valor) => usado(tipo, valor, r.id), true))[0] || [];
    if (!campo) return '';
    const dig = LS.dig(campo === 'cpf' ? r.d.cpf : r.d.oab_numero);
    const outro = ['cpf', 'oab_numero'].includes(campo) && lista().find(x => x.id !== r.id && x.status !== ST().REC
      && LS.dig(campo === 'cpf' ? x.d.cpf : x.d.oab_numero) === dig);
    const rotulo = V().campos(0).find(f => f.id === campo)?.l || campo;
    return 'Cadastro básico · ' + rotulo + ': ' + msg + (outro ? ' (' + outro.id + ' · ' + outro.d.nome + ')' : '')
      + ' Peça ajuste ao advogado ou recuse o cadastro duplicado.';
  }
  function gravarOAB(id, sit, conf, print) {
    const auditoria = porEm();
    mudar(id, ST().OK, 'ADM · OAB ' + sit, x => { x.oab = { sit, conf: conf === true, ...print, ...auditoria }; });
    return enviar('LS-0103', obter(id), { situacao: sit, data: auditoria.em.slice(0, 5) });
  }
  const acoes = {
    enviarBasico(d) {
      const contato = B.erroContato(d);
      if (contato) return erro(contato);
      if (!etapaOk(0, d)) return erro('Revise os campos do cadastro básico.');
      const l = lista();
      const id = B.proximoCodigo();
      l.unshift({ id, d, status: ST().NOVO, criado: LS.hoje(), pct: progresso(d), novo: true,
        hist: [[LS.agora(), 'Cadastro básico recebido · ' + ST().NOVO]] });
      B.gravarLista(l);
      enviar('LS-0116', obter(id));
      enviar('LS-0102', obter(id));
      return id;
    },
    reenviarBasico(id, d) {
      const contato = B.erroContato(d, id);
      if (contato) return erro(contato);
      const r = obter(id);
      if (!basico(r) || !r.falta || !etapaOk(0, d, id)) return erro('Revise os campos do cadastro básico.');
      mudar(id, r.status, 'cadastro básico corrigido e reenviado', x => {
        x.d = d;
        x.pct = progresso(d);
        x.falta = '';
        x.oab = null;
      });
      enviar('LS-0117', obter(id));
      return enviar('LS-0102', obter(id));
    },
    concluirPerfil(id, d) {
      const r = obter(id);
      const reenvio = r?.status === ST().COMPLETO && !!r.falta;
      if (!r?.aprovado || !oabOk(r) || (r.status !== ST().APROV && !reenvio)) return erro('O perfil ainda não pode ser enviado.');
      const corrigidos = reenvio ? docsComErro(r) : [];
      if (reenvio) {
        if (corrigidos.some(f => !d[f.id] || (d[f.id] === r.d[f.id] && d.anexos?.[f.id] === r.d.anexos?.[f.id])))
          return erro('Anexe uma nova versão de cada documento apontado.');
        // No reenvio, só os documentos apontados podem mudar.
        const corrigido = { ...r.d, anexos: { ...r.d.anexos } };
        for (const f of corrigidos) {
          corrigido[f.id] = d[f.id];
          corrigido.anexos[f.id] = d.anexos?.[f.id];
        }
        d = corrigido;
      }
      d = { ...d, aceites: r.d.aceites };
      if (!perfilCompleto({ id, d })) return erro('Conclua as oito etapas do perfil antes de enviar.');
      mudar(id, ST().COMPLETO, reenvio ? 'documentos corrigidos e reenviados' : 'perfil completo enviado (8 etapas)', x => {
        x.d = d;
        x.pct = 100;
        x.falta = '';
        for (const f of corrigidos) delete x.docs[f.id];
      });
      enviar('LS-0109', obter(id));
      return enviar('LS-0115', obter(id));
    },
    // Sem comprovante (decisão de 11/12/2026): grava a situação, a conferência, quem consultou e quando.
    async registrarOAB(id, { sit, conf } = {}) {
      const r = obter(id);
      if (!basico(r) || r.falta) return erro('Aguarde o reenvio do cadastro para consultar a OAB.');
      if (!SITUACOES_CNA.includes(sit)) return erro('Registre uma situação da OAB válida.');
      const print = PRINT_VAZIO;
      const atual = obter(id);
      if (!basico(atual) || atual.falta || ['nome', 'oab_numero', 'oab_uf'].some(k => atual.d[k] !== r.d[k]))
        return erro('O cadastro mudou. Abra a consulta novamente.');
      return gravarOAB(id, sit, conf, print);
    },
    simularOAB(id) {
      const r = obter(id);
      if (!window.LS_PROTOTIPO || !basico(r) || r.falta || oabIrregular(r)) return erro('Consulta de demonstração indisponível.');
      return gravarOAB(id, 'REGULAR', true, PRINT_VAZIO);
    },
    pedirCorrecao(id, motivo) {
      const r = obter(id);
      if (!basico(r) || r.falta || !motivo?.trim()) return erro('Informe o motivo da correção do cadastro básico ou da OAB.');
      mudar(id, r.status, 'ADM · ' + motivo, x => Object.assign(x, { falta: motivo }, porEm()));
      return enviar('LS-0104', obter(id), { motivo });
    },
    recusar(id, motivo) {
      const r = obter(id);
      if ((!basico(r) && ![ST().APROV, ST().COMPLETO].includes(r?.status)) || !motivo?.trim()) return erro('Informe o motivo para recusar o cadastro.');
      mudar(id, ST().REC, 'ADM · ' + motivo, x => Object.assign(x, { motivo, falta: '' }, porEm()));
      return enviar('LS-0105', obter(id), { motivo });
    },
    aprovar(id) {
      const bloqueio = bloqueioAprovar(obter(id));
      if (bloqueio) return erro(bloqueio);
      mudar(id, ST().APROV, 'ADM · OAB REGULAR', x => { x.aprovado = true; });
      return enviar('LS-0106', obter(id));
    },
    conferirDocumentos(id, resultado = {}) {
      const r = obter(id);
      if (r?.status !== ST().COMPLETO || r.falta || !perfilCompleto(r)) return erro('Aguarde o envio do perfil com as oito etapas completas.');
      const ds = documentos(r.d);
      if (!resultado || Object.keys(resultado).length !== ds.length || !ds.every(f => {
        const v = resultado[f.id];
        return v?.st === 'ok' || (v?.st === 'erro' && v.motivo?.trim());
      })) return erro('Registre o resultado de cada documento.');
      const motivo = ds.filter(f => resultado[f.id].st === 'erro').map(f => (f.nomeCurto || f.l) + ': ' + resultado[f.id].motivo).join(' · ');
      mudar(id, ST().COMPLETO, motivo ? 'ADM · ' + motivo : 'ADM · documentos conferidos', x => {
        x.docs = resultado;
        x.falta = motivo;
        if (motivo) Object.assign(x, porEm());
      });
      return motivo ? enviar('LS-0119', obter(id), { motivo }) : null;
    },
    liberar(id) {
      const r = obter(id);
      if (r?.status !== ST().COMPLETO || !r.aprovado || !oabOk(r) || !documentosOk(r))
        return erro('Conclua as oito etapas e confira todos os documentos antes de liberar.');
      mudar(id, ST().ATIVO, 'ADM · documentos conferidos', x => {
        x.venc = daqui6meses();
        x.desde = LS.hoje();
      });
      enviar('LS-0120', obter(id));
      return enviar('LS-0110', obter(id));
    },
    renovar(id) {
      const r = obter(id);
      if (r?.status !== ST().RENOV || !perfilCompleto(r)) return erro('Só é possível renovar uma parceria pendente com perfil completo.');
      mudar(id, ST().ATIVO, 'ADM · parceria renovada', x => { x.venc = daqui6meses(); });
      return enviar('LS-0112', obter(id));
    },
    naoRenovar(id, motivo) {
      if (obter(id)?.status !== ST().RENOV || !motivo?.trim()) return erro('Informe o motivo para encerrar a parceria.');
      mudar(id, ST().NAOREN, 'ADM · ' + motivo, x => Object.assign(x, { motivo }, porEm()));
      return enviar('LS-0118', obter(id), { motivo });
    },
    inativar(id, motivo) {
      if (obter(id)?.status !== ST().ATIVO || !motivo?.trim()) return erro('Informe o motivo para inativar o advogado.');
      mudar(id, ST().NAOREN, 'ADM · parceria inativada: ' + motivo, x => Object.assign(x, { motivo }, porEm()));
      return enviar('LS-0118', obter(id), { motivo });
    },
    reabrir(id, motivo) {
      const r = obter(id);
      if (!r || ![ST().REC, ST().NAOREN].includes(r.status)) return erro('Só é possível reabrir cadastros recusados ou encerrados.');
      motivo = String(motivo || '').trim();
      if (!motivo) return erro('Informe o motivo para reabrir o cadastro.');
      const oab = x => LS.dig(x.d.oab_numero) + '/' + x.d.oab_uf;
      if (lista().some(x => x.id !== id && x.status !== ST().REC && (LS.dig(x.d.cpf) === LS.dig(r.d.cpf) || oab(x) === oab(r))))
        return erro('Já existe outro cadastro com este CPF ou OAB. Não é possível reabrir.');
      const destino = r.aprovado && perfilCompleto(r) ? ST().COMPLETO : ST().NOVO;
      mudar(id, destino, LS.quemAdm() + ' · cadastro reaberto para nova análise · Motivo: ' + motivo, x => {
        x.motivo = '';
        x.falta = '';
        if (destino === ST().NOVO) x.oab = null;
      });
      return obter(id);
    },
    documentosOk, docsEnviados, docsComErro, oabOk, oabIrregular, bloqueioAprovar
  };
  const proximaAcaoAdm = r => {
    if (r.falta) return '';
    if (basico(r) && !oabOk(r) && !oabIrregular(r)) return 'consultar a OAB';
    if (r.status === ST().OK && oabOk(r)) return 'aprovar o cadastro básico';
    if (r.status === ST().COMPLETO && perfilCompleto(r)) return documentosOk(r) ? 'liberar na rede' : 'conferir documentos';
    if (r.status === ST().RENOV && perfilCompleto(r)) return 'decidir a renovação';
    return '';
  };
  return Object.freeze({
    ...B, lista, obter,
    aguardaAdm: r => !!proximaAcaoAdm(r),
    grupoCadastro: r => LS.grupoCadastro(r.status, [ST().ATIVO], [ST().NAOREN]),
    usado, vars, enviar, acoes, progresso, perfilCompleto, proximaAcaoAdm,
    oabTeste: menosId => oabLivre(lista(), menosId),
    situacoesCNA: SITUACOES_CNA, exigePrint, printValido, arquivosExemplo: ARQUIVOS_EXEMPLO
  });
})();
