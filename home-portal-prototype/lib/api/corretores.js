/* Corretores · dados do PROTÓTIPO e regras do módulo v5 (docs/modulos/corretores.md + docs/ROLES-E-INTEGRACOES.md).
   Fluxo: CONVIDADO (conta) → Básico → NOVO CORRETOR – PENDENTE → EM VERIFICAÇÃO (SPC pela fila de Correspondentes + CRECI, em paralelo)
   → VERIFICADO → ADM confere os documentos e só então aprova o cadastro completo (31/12/2026) → ADM escolhe 1 das 3 opções de liderança, em outra estação (SUBALTERNO_LIDER: entra direto na equipe, se houver vaga e o cadastro estiver completo; SUBALTERNO_REDE
   ou SEM_LIDER) → PERFIL COMPLETO – AGUARDANDO LIBERAÇÃO → ADM libera o início dos trabalhos → ATIVO.
   APROVADO – PERFIL INCOMPLETO só existe em registros gravados antes desta regra. Também: FALTA INFORMAÇÕES, RECUSADO (reabrível) e INATIVO (preservado da v2).
   Toda mudança de status passa por `acoes` e fica no histórico. Nenhum cadastro é apagado.
   Integração: Líderes (window.ApiLideres · vagas RN-19 e ATIVO COM EQUIPE RN-20), Correspondentes (fila SPC-0000),
   Locatários/Investidores/vitrine consomem `ativos()`. Código oficial CRT-0000 (registros legados CR-0000 são migrados). */
window.ApiCorretores = (() => {
  'use strict';
  const D = window.CorretoresDados,
    V = window.ValidacaoCorretores;
  const HORA = 3600000,
    DIA = 24 * HORA,
    PRAZO_SPC = DIA, // "1 dia útil" (protótipo: 24 h corridas)
    DIAS_LEMBRETE = 5;
  const lideres = () => window.ApiLideres || null;
  const fila = () => (window.ApiCorrespondentes ? window.ApiCorrespondentes.consultas : null);
  const ORIGEM = LS.convite.ORIGEM;

  // ---------- dados de exemplo (fictícios, com aparência real) ----------
  // Os 17 primeiros ficam ATIVOS, um por cidade atendida pelo módulo Locatários (compatível com tests/locatarios.test.cjs).
  // Três têm "Leilões de imóveis" (atendem Investidores de Leilão · tests/investidores.test.cjs).
  const PESSOAS = [
    ['Mariana Alves Ribeiro', 'Santos', ['Residencial', 'Locação', 'Apartamento em condomínio']],
    ['Rafael Martins Vieira', 'São Vicente', ['Leilões de imóveis', 'Investimento', 'Residencial']],
    ['Camila Duarte Nunes', 'Guarujá', ['Locação', 'Temporada', 'Alto padrão']],
    ['Rafael Dias Moreira', 'Santos', ['Leilões de imóveis', 'Comercial', 'Investimento']],
    ['Larissa Campos Almeida', 'Praia Grande', ['Residencial', 'Locação', 'Lançamentos']],
    ['Fernanda Rocha Martins', 'Mongaguá', ['Locação', 'Residencial', 'Terrenos']],
    ['Thiago Martins Costa', 'Itanhaém', ['Locação', 'Temporada', 'Residencial']],
    ['Beatriz Antunes Ribeiro', 'Bertioga', ['Alto padrão', 'Locação', 'Temporada']],
    ['Eduardo Ramos Nogueira', 'Cubatão', ['Leilões de imóveis', 'Industrial', 'Comercial']],
    ['André Barbosa Ferreira', 'Caraguatatuba', ['Locação', 'Residencial', 'Temporada']],
    ['Gustavo Pires Monteiro', 'Ubatuba', ['Temporada', 'Locação', 'Rural']],
    ['Júlia Melo Santos', 'Peruíbe', ['Residencial', 'Locação', 'Terrenos']],
    ['Patrícia Moura Reis', 'Ilhabela', ['Alto padrão', 'Temporada', 'Locação']],
    ['Juliana Freitas Moraes', 'São Sebastião', ['Locação', 'Residencial', 'Comercial']],
    ['Bruno Nascimento Lima', 'Cananéia', ['Rural', 'Locação', 'Terrenos']],
    ['Isabela Prado Silva', 'Iguape', ['Locação', 'Rural', 'Residencial']],
    ['Henrique Castro Lopes', 'Ilha Comprida', ['Temporada', 'Locação', 'Terrenos']],
    ['Thiago Nogueira Prado', 'Santos', ['Residencial', 'Lançamentos', 'Locação']],
    ['Larissa Mendes Couto', 'Praia Grande', ['Residencial', 'Locação', 'Temporada']],
    ['Diego Ramos Teixeira', 'Santos', ['Comercial', 'Residencial', 'Locação']],
    ['Vanessa Lima Correia', 'São Vicente', ['Residencial', 'Locação', 'Lançamentos']],
    ['Eduardo Santana Pires', 'Guarujá', ['Alto padrão', 'Temporada', 'Residencial']],
    ['Paulo Cezar Andrade', 'Bertioga', ['Temporada', 'Alto padrão', 'Locação']],
    ['Renato Farias Gomes', 'Santos', ['Residencial', 'Investimento', 'Locação']],
    ['Aline Bezerra Torres', 'Praia Grande', ['Residencial', 'Locação', 'Apartamento em condomínio']],
    ['Marcos Vinícius Leal', 'Santos', ['Comercial', 'Alto padrão', 'Investimento']],
    ['Sabrina Costa Rocha', 'São Vicente', ['Locação', 'Residencial', 'Temporada']],
    ['Leandro Teixeira Paiva', 'Guarujá', ['Residencial', 'Lançamentos', 'Locação']],
    ['Débora Siqueira Matos', 'Santos', ['Residencial', 'Locação', 'Comercial']]
  ];
  const RUAS = ['Av. Ana Costa', 'Rua Frei Gaspar', 'Av. Presidente Kennedy', 'Rua Tolentino Filgueiras', 'Av. Conselheiro Nébias'];
  const BAIRROS_END = ['Gonzaga', 'Centro', 'Boqueirão', 'Embaré', 'Aparecida'];
  const exemplo = n => {
    const [nome, cidade, especialidades] = PESSOAS[(n - 1) % PESSOAS.length],
      cpf = LS.cpfTeste(731250000 + n * 53),
      i = n % 5,
      pj = n % 3 === 0,
      imob = n % 3 === 0,
      leilao = especialidades.includes('Leilões de imóveis');
    return {
      // Cadastro 1 · Básico
      nome_completo: nome,
      cpf,
      data_nascimento: String(10 + (n % 18)).padStart(2, '0') + '/0' + (1 + (n % 9)) + '/' + (1978 + (n % 17)),
      whatsapp: '(13) 9' + (8200 + ((n * 223) % 1700)) + '-' + (1000 + ((n * 167) % 8900)),
      email: 'corretor' + n + '@example.invalid',
      estado_civil: D.ESTADO_CIVIL[n % 5],
      nacionalidade: 'Brasileira',
      cep: '1106' + (n % 10) + '-0' + (10 + (n % 80)),
      endereco: RUAS[i],
      numero: String(110 + n * 29),
      complemento: n % 2 ? 'Apto ' + (21 + n) : '',
      bairro: BAIRROS_END[i],
      cidade: 'Santos',
      estado: 'SP',
      creci_pf_numero: LS.mascara('creci', String(158230 + n * 1171)),
      creci_pf_uf: 'SP',
      creci_pj_numero: pj ? LS.mascara('creci', String(41200 + n)) : '',
      creci_pj_uf: pj ? 'SP' : '',
      estado_desejado: 'SP',
      cidade_desejada: cidade,
      bairros_desejados: n % 4 ? D.bairrosDaCidade(cidade).slice(0, 2 + (n % 3)) : [],
      todos_bairros: !(n % 4),
      origem: n % 2 ? 'Instagram' : ORIGEM,
      indicador_codigo: n % 2 ? '' : 'LID-0001',
      aceite_lgpd: true,
      autoriza_consulta_cpf_creci: true,
      aceite_whatsapp: true,
      // Etapa 2 · Dados profissionais
      tipo_trabalho: imob ? D.IMOBILIARIA : D.TIPOS_TRABALHO[0],
      imobiliaria_nome: imob ? 'Litoral Prime Imóveis' : '',
      imobiliaria_cnpj: imob ? '11.222.333/0001-81' : '',
      imobiliaria_endereco: imob ? 'Av. Ana Costa, 482 · Gonzaga · Santos/SP' : '',
      tempo_profissao: String(2 + (n % 9)),
      tempo_unidade: 'Anos',
      funcao: n % 4 ? 'Faço captações e vendas' : 'Somente captador de imóveis',
      tem_lider_atual: 'Não',
      veiculo: n % 5 ? 'Automóvel' : 'Moto',
      // Etapa 3 · Bancários
      banco: D.BANCOS[n % D.BANCOS.length],
      agencia: String(1200 + ((n * 43) % 8000)),
      conta: 41000 + ((n * 977) % 50000) + '-' + (n % 9),
      tipo_conta: 'Corrente',
      favorecido: nome,
      titular_tipo: 'CPF',
      cpf_cnpj_titular: cpf,
      pix: 'corretor' + n + '@example.invalid',
      // Etapa 4 · Documentos
      doc_cpf_cnh: 'cnh_corretor_' + n + '.pdf',
      doc_creci_pf: 'creci_pf_corretor_' + n + '.jpg',
      doc_creci_pj: pj ? 'creci_pj_corretor_' + n + '.pdf' : '',
      doc_comprovante_residencia: 'comprovante_residencia_' + n + '.pdf',
      // Etapa 5 · Formação
      segundo_grau: 'Sim',
      escola_nome: 'E.E. Canadá',
      faculdade_situacao: n % 2 ? 'Completa' : 'Não cursou',
      faculdade_curso: n % 2 ? 'Gestão Imobiliária' : '',
      faculdade_nome: n % 2 ? 'Unisantos' : '',
      pos_graduacao: 'Não',
      pos_tipo: '',
      cursos_imobiliarios: n % 4 ? ['TTI'] : ['TTI', 'CNAI'],
      outros_cursos: '',
      idiomas: n % 4 ? ['Português'] : ['Português', 'Inglês'],
      // Etapa 6 · Conhecimentos e especialidades
      conhecimentos: ['Compra e venda residencial', 'Locações residenciais', 'Repasse de financiamento', ...(leilao ? ['Leilões extrajudiciais de bancos'] : [])],
      especialidades,
      especialidade_filtro: [],
      // Etapa 7 · Competências
      competencias: ['Captação de novos imóveis', 'Negociação e fechamento', 'Atendimento/Pós-venda'],
      // Etapa 8 · Carteira
      carteira_resid_venda: String(4 + (n % 9)),
      carteira_resid_locacao: String(2 + (n % 7)),
      carteira_comerciais: String(n % 4),
      carteira_galpoes: '0',
      carteira_terrenos: String(n % 3),
      carteira_observacoes: '',
      // Etapa 9 · Disponibilidade e aceite final
      dias_semana: '6',
      trabalha_sabado: 'Sim',
      trabalha_domingo_feriado: n % 2 ? 'Não' : 'Sim',
      comunicacao_clientes: ['Zap', 'Telefone'],
      aceite_termos_rede: true
    };
  };
  // Só os campos dos cadastros 0..n-1.
  const ateEtapa = (d, n) => Object.fromEntries(D.etapas.slice(0, n).flatMap((_, i) => V.campos(i).map(f => [f.id, d[f.id] ?? ''])));
  // Fase do básico: Básico unificado + Profissional (CPF, CRECI e autorização de consulta; 18/12/2026).
  const basico = d => ({ ...ateEtapa(d, 2), todos_bairros: !!d.todos_bairros, origem_ref: !!d.origem_ref });
  const docsOk = (d, st = 'ok') => Object.fromEntries(D.DOCS.filter(k => d[k]).map(k => [k, { st, motivo: '', arquivo: d[k] }]));
  const registro = (n, status, extra = {}) => ({
    id: 'CRT-' + String(n).padStart(4, '0'),
    exemplo: true,
    d: exemplo(n),
    status,
    criado: LS.hoje(),
    enviadoEm: Date.now() - (30 - n) * DIA,
    lider_id: '',
    vinculo: '',
    nota_adm: '',
    docs: {},
    salvos: [],
    observacoes: [],
    acessos: [],
    aceite: { versao: D.TERMO.versao, em: LS.agora() },
    hist: [[LS.agora(), 'Corretor: cadastro básico enviado (aceite LGPD + autorização SPC/CRECI) · NOVO CORRETOR – PENDENTE']],
    ...extra
  });
  const verificacoesOk = () => ({
    spc: { pedido: '', status: 'respondida', resultado: 'SEM_RESTRICOES', correspondente_nome: 'Correspondente da rede', em: LS.agora() },
    creciVer: { status: 'respondida', resultado: 'ATIVO', em: LS.agora() }
  });
  // Ações reais: quem está logado na ADM. Exemplos de demonstração: autor fixo da demonstração.
  const parecerAdm = () => ({ por: LS.quemAdm(), em: LS.agora() });
  const parecerExemplo = () => ({ por: 'Armando (ADM)', em: LS.agora() });
  // Consultas de exemplo sem comprovante (decisão de 11/12/2026): só quem consultou e quando.
  const consultasExemplo = () => {
    const { spc, creciVer } = verificacoesOk();
    return { spc, creciVer: { ...creciVer, ...parecerExemplo() } };
  };
  // Corretores de exemplo da equipe de LID-0001: 9, para sobrar uma vaga. Os outros ficam com a Rede Love Sale.
  const naEquipeExemplo = n => n <= 8 || n === 17;
  const semente = () => {
    const l = [];
    for (let n = 1; n <= 17; n++) {
      const r = registro(n, 'ativo', {
        ...verificacoesOk(),
        lider_id: naEquipeExemplo(n) ? 'LID-0001' : D.REDE.id,
        vinculo: naEquipeExemplo(n) ? 'SUBALTERNO_LIDER' : 'SUBALTERNO_REDE',
        aprovadoEm: Date.now() - (25 - n) * DIA,
        data_aprovacao: LS.hoje(),
        data_ingresso: LS.hoje(),
        salvos: D.PERFIL.slice()
      });
      r.docs = docsOk(r.d);
      r.hist.push(
        [LS.agora(), 'ADM interna · APROVADO – ESCOLHER LIDERANÇA → PERFIL COMPLETO – AGUARDANDO LIBERAÇÃO · liderança: ' + r.vinculo + ' (' + r.lider_id + ')'],
        [LS.agora(), 'ADM interna · PERFIL COMPLETO – AGUARDANDO LIBERAÇÃO → ATIVO · início dos trabalhos aprovado']
      );
      l.push(r);
    }
    const enviado = { completo: true, aceiteRede: { versao: D.TERMO_REDE.versao, em: LS.agora() }, salvos: D.PERFIL.slice() };
    const r18 = registro(18, 'pendente', { ...enviado, enviadoEm: Date.now() - 60 * HORA });
    r18.docs = docsOk(r18.d, '');
    l.push(r18);
    // CRECI enviado e aguardando; o CPF ainda não foi ao correspondente (a ADM envia pela tela).
    const r19 = registro(19, 'verificacao', { ...enviado, enviadoEm: Date.now() - 20 * HORA });
    r19.docs = docsOk(r19.d, '');
    r19.creciVer = { status: 'aguardando', enviadoEm: Date.now() - 18 * HORA };
    r19.hist.push([LS.agora(), 'ADM interna · NOVO CORRETOR – PENDENTE → EM VERIFICAÇÃO · CRECI enviado para verificação']);
    l.push(r19);
    // CRECI ATIVO e um documento recusado: a aprovação espera o corretor reenviar o arquivo.
    const r20 = registro(20, 'verificado', { ...enviado, ...consultasExemplo(), enviadoEm: Date.now() - 30 * HORA });
    r20.docs = docsOk(r20.d);
    r20.docs.doc_comprovante_residencia = { ...parecerExemplo(), st: 'erro', motivo: 'O comprovante tem mais de 90 dias. Envie um mais recente.', arquivo: r20.d.doc_comprovante_residencia };
    r20.hist.push([LS.agora(), 'Sistema · EM VERIFICAÇÃO → VERIFICADO · SPC sem restrições e CRECI ATIVO (CR-06)'],
      [LS.agora(), 'Armando (ADM) · documentos conferidos · reenvio pedido: doc_comprovante_residencia']);
    l.push(r20);
    const motivo21 = 'O número do CRECI físico não confere com o seu nome na consulta. Confira o número e a UF.';
    const r21 = registro(21, 'falta', { ...enviado, ...parecerExemplo(), motivo: motivo21, faltaDe: 'basico', faltaEm: Date.now() - 30 * HORA });
    r21.docs = docsOk(r21.d, '');
    r21.hist.push([LS.agora(), 'ADM interna · VERIFICADO → FALTA INFORMAÇÕES · Motivo: ' + motivo21]);
    l.push(r21);
    const motivo22 = 'CRECI cancelado na consulta do conselho regional.';
    const r22 = registro(22, 'recusado', { ...enviado, ...parecerExemplo(), motivo: motivo22,
      creciVer: { ...consultasExemplo().creciVer, resultado: 'INATIVO' } });
    r22.docs = docsOk(r22.d, '');
    r22.hist.push([LS.agora(), 'ADM interna · VERIFICADO → RECUSADO · Motivo: ' + motivo22]);
    l.push(r22);
    const r23 = registro(23, 'inativo', {
      ...verificacoesOk(),
      lider_id: 'LID-0001',
      vinculo: 'SUBALTERNO_LIDER',
      antes: 'ativo',
      salvos: D.PERFIL.slice(),
      motivo: 'Pediu afastamento da rede por 6 meses.'
    });
    r23.docs = docsOk(r23.d);
    r23.hist.push([LS.agora(), 'ADM interna · ATIVO → INATIVO · Motivo: Pediu afastamento da rede por 6 meses.']);
    l.push(r23);
    // Grid 3: SPC e CRECI respondidos e documentos conferidos, esperando a aprovação.
    const r24 = registro(24, 'verificado', { ...enviado, ...consultasExemplo(), enviadoEm: Date.now() - 40 * HORA });
    r24.docs = docsOk(r24.d);
    r24.hist.push([LS.agora(), 'Sistema · EM VERIFICAÇÃO → VERIFICADO · SPC sem restrições e CRECI ATIVO (CR-06)']);
    l.push(r24);
    // Equipe de LID-0002: aprovado, entrou direto e espera a liberação do início dos trabalhos.
    const r25 = registro(25, 'completo', {
      ...verificacoesOk(),
      completo: true, aceiteRede: { versao: D.TERMO_REDE.versao, em: LS.agora() },
      lider_id: 'LID-0002',
      vinculo: 'SUBALTERNO_LIDER',
      nota_adm: 'Corretor com boa carteira em Praia Grande. Indicado para reforçar a equipe na Guilhermina.',
      aprovadoEm: Date.now() - 2 * DIA,
      data_aprovacao: LS.hoje(),
      completoEm: Date.now() - 2 * DIA,
      salvos: D.PERFIL.slice()
    });
    r25.docs = docsOk(r25.d);
    r25.hist.push([LS.agora(), 'ADM interna · APROVADO – ESCOLHER LIDERANÇA → PERFIL COMPLETO – AGUARDANDO LIBERAÇÃO · liderança: SUBALTERNO_LIDER (LID-0002)']);
    l.push(r25);
    // Grid 7: aprovado, com a Rede Love Sale, esperando a liberação do início dos trabalhos.
    const r26 = registro(26, 'completo', {
      ...verificacoesOk(),
      ...enviado,
      lider_id: D.REDE.id,
      vinculo: 'SUBALTERNO_REDE',
      aprovadoEm: Date.now() - 4 * DIA,
      data_aprovacao: LS.hoje(),
      completoEm: Date.now() - 3 * HORA,
      salvos: D.PERFIL.slice()
    });
    r26.docs = docsOk(r26.d);
    r26.hist.push([LS.agora(), 'ADM interna · APROVADO – ESCOLHER LIDERANÇA → PERFIL COMPLETO – AGUARDANDO LIBERAÇÃO · liderança: SUBALTERNO_REDE']);
    l.push(r26);
    // CRECI ATIVO, SPC sem consulta (opcional) e documentos ainda para conferir.
    const r27 = registro(27, 'verificacao', { ...enviado, creciVer: consultasExemplo().creciVer, enviadoEm: Date.now() - 26 * HORA });
    r27.docs = docsOk(r27.d, '');
    r27.hist.push([LS.agora(), 'ADM interna · NOVO CORRETOR – PENDENTE → EM VERIFICAÇÃO · CRECI ATIVO']);
    l.push(r27);
    // Conta criada, básico ainda não enviado.
    const r28 = registro(28, 'convidado', { d: { email: exemplo(28).email, origem: '', indicador_codigo: '' }, enviadoEm: 0 });
    r28.hist = [[LS.agora(), 'Sistema · conta criada · CONVIDADO (CR-01)']];
    l.push(r28);
    // Aprovado, esperando a escolha da liderança.
    const r29 = registro(29, 'escolher_lider', { ...enviado, ...consultasExemplo(), enviadoEm: Date.now() - 44 * HORA });
    r29.docs = docsOk(r29.d);
    r29.hist.push([LS.agora(), 'Armando (ADM) · VERIFICADO → APROVADO – ESCOLHER LIDERANÇA · cadastro aprovado']);
    l.push(r29);
    return l.reverse();
  };
  const B = LS.criarApi({ ns: 'ls-corretores-v1', prefixo: LS.modulos.obter('corretores').sigla, semente ,
    inicio: { dono: 'Corretor', etapas: () => D.etapas, emAberto: r => r.status === 'convidado' } });

  // ---------- migração dos registros legados (v2 · CR-00NN) para a v5 (CRT-00NN) ----------
  // Mantém todos os dados antigos (nada é apagado); renomeia os campos que mudaram de nome e o código.
  // A autorização de consulta SPC/CRECI NÃO é inventada: legados ficam sem ela até o corretor corrigir (LGPD).
  const RENOMEAR = {
    nome: 'nome_completo',
    celular: 'whatsapp',
    creci_fisico: 'creci_pf_numero',
    creci_fisico_uf: 'creci_pf_uf',
    creci_juridico: 'creci_pj_numero',
    creci_juridico_uf: 'creci_pj_uf',
    estado_atuacao: 'estado_desejado',
    cidade_atuacao: 'cidade_desejada',
    uf: 'estado',
    titular_documento: 'cpf_cnpj_titular',
    doc_cpf: 'doc_cpf_cnh',
    doc_creci: 'doc_creci_pf'
  };
  const novoCodigo = id => (/^CR-\d{4}$/.test(String(id)) ? 'CRT-' + String(id).slice(3) : id);
  const migrarDados = d => {
    if (!d) return d;
    for (const [velho, novo] of Object.entries(RENOMEAR))
      if (d[velho] !== undefined && d[novo] === undefined) {
        d[novo] = d[velho];
        delete d[velho];
      }
    if (d.tipo_atuacao && !d.tipo_trabalho) d.tipo_trabalho = d.tipo_atuacao === 'Imobiliária' ? D.IMOBILIARIA : D.TIPOS_TRABALHO[0];
    if (d.tipo_conta === 'Conta corrente') d.tipo_conta = 'Corrente';
    if (d.tipo_conta === 'Conta poupança') d.tipo_conta = 'Poupança';
    if (d.origem === 'Indicação de corretor') d.origem = ORIGEM;
    if (d.indicador_codigo) d.indicador_codigo = LS.convite.normalizar(d.indicador_codigo) || d.indicador_codigo;
    if (d.cidade_desejada && !Array.isArray(d.bairros_desejados)) d.todos_bairros = true;
    return d;
  };
  const migrarLegado = () => {
    const l = B.lista();
    if (!l.some(r => /^CR-\d{4}$/.test(r.id))) return;
    l.forEach(r => {
      if (!/^CR-\d{4}$/.test(r.id)) return;
      r.id = novoCodigo(r.id);
      migrarDados(r.d);
      r.docs = Object.fromEntries(Object.entries(r.docs || {}).map(([k, v]) => [RENOMEAR[k] || k, v]));
      r.vinculo = r.lider_id ? 'SUBALTERNO_LIDER' : '';
      if (r.status === 'pendente') r.lider_id = ''; // v5: o líder é escolhido na aprovação
      r.salvos = r.salvos || [];
      r.observacoes = r.observacoes || [];
      B.historico(r, 'Sistema · registro migrado da v2 (código ' + r.id.replace('CRT-', 'CR-') + ' → ' + r.id + ')');
    });
    B.gravarLista(l);
    B.st.gravar('mensagens', B.mensagens().map(m => ({ ...m, reg: novoCodigo(m.reg) })));
    const s = B.st.ler('sessao', {});
    if (s.reg) B.st.gravar('sessao', { ...s, reg: novoCodigo(s.reg) });
    const rs = B.st.ler('rascunhos', {});
    Object.values(rs).forEach(x => migrarDados(x && x.d));
    B.st.gravar('rascunhos', rs);
  };
  migrarLegado();
  // Formação (18/12/2026): o antigo "Curso e faculdade" virou dois campos. "Gestão Imobiliária · Unisantos" (ou com " - ")
  // vai para Nome do curso + Nome da faculdade; sem separador, o texto fica em Nome da faculdade, como estava.
  const separarFaculdade = d => {
    if (!d || d.faculdade_curso !== undefined || typeof d.faculdade_nome !== 'string') return false;
    const partes = d.faculdade_nome.split(/\s+[·-]\s+/);
    if (partes.length < 2) return false;
    d.faculdade_curso = partes[0].trim();
    d.faculdade_nome = partes.slice(1).join(' · ').trim();
    return true;
  };
  const migrarFaculdade = () => {
    const l = B.lista();
    if (l.map(r => separarFaculdade(r.d)).some(Boolean)) B.gravarLista(l);
    const rs = B.st.ler('rascunhos', {});
    if (Object.values(rs).map(x => separarFaculdade(x && x.d)).some(Boolean)) B.st.gravar('rascunhos', rs);
  };
  migrarFaculdade();
  // Etapas que ainda faltam no cadastro do corretor. Sem nenhuma, o cadastro está completo.
  const etapasFaltando = r => D.etapas.filter((_, i) => !V.completa(i, r.d)).map(e => e.nome);
  const cadastroCompleto = r => D.etapas.every((_, i) => V.completa(i, r.d));
  // Completa exemplos v5 ausentes em navegadores migrados da v2 sem tocar em cadastros manuais nem testes legados.
  const sincronizarExemplos = () => {
    const l = B.lista();
    const temDemo = l.some(r => r.exemplo || (r.id === 'CRT-0001' && /@example\.invalid$/i.test(r.d?.email || '')));
    if (!temDemo) return;
    const ids = new Set(l.map(r => r.id));
    let mudou = false;
    for (const r of l) {
      if (['CRT-0018', 'CRT-0019'].includes(r.id) && /@example\.invalid$/i.test(r.d?.email || '') && !r.d.autoriza_consulta_cpf_creci) {
        r.d.autoriza_consulta_cpf_creci = true;
        mudou = true;
      }
    }
    const faltantes = semente().filter(r => !ids.has(r.id));
    if (faltantes.length) {
      l.unshift(...faltantes);
      mudou = true;
    }
    if (mudou) B.gravarLista(l);
  };
  sincronizarExemplos();
  // Exemplos ativos de versões antigas da prévia não têm as respostas das etapas novas e aparecem incompletos.
  // Só neles (CRT-0001 a CRT-0017, com o nome do exemplo), completa o que está vazio. Cadastro feito por alguém não muda.
  const completarExemplos = () => {
    const l = B.lista();
    let mudou = false;
    for (const r of l) {
      const n = Number(/^CRT-(\d{4})$/.exec(r.id)?.[1]);
      if (!(n >= 1 && n <= 17) || r.status !== 'ativo' || cadastroCompleto(r)) continue;
      const ex = exemplo(n);
      if (!r.exemplo && r.d.nome_completo !== ex.nome_completo) continue;
      for (const [k, v] of Object.entries(ex)) if (LS.vazio(r.d[k]) && !LS.vazio(v)) r.d[k] = v;
      r.docs = { ...docsOk(r.d), ...r.docs };
      mudou = true;
    }
    if (mudou) B.gravarLista(l);
  };
  completarExemplos();
  // Regra de 31/12/2026: os documentos são conferidos antes da aprovação. Uma vez por navegador, só nos exemplos da prévia:
  // o que não pode mais acontecer (aprovado incompleto ou sem documentos conferidos) volta para a situação atual do exemplo.
  const atualizarExemplos = () => {
    if (B.st.ler('exemplos-docs-antes', false)) return;
    const l = B.lista();
    for (const novo of semente().filter(x => Number(x.id.slice(4)) >= 18 && x.status !== 'convidado')) {
      const i = l.findIndex(x => x.id === novo.id && (x.exemplo || x.d?.nome_completo === novo.d.nome_completo));
      if (i < 0) continue;
      const r = l[i];
      const conferidos = V.docsObrigatorios(r.d).every(k => r.docs?.[k]?.st === 'ok');
      const aprovado = ['escolher_lider', 'aprovado', 'completo'].includes(r.status);
      if (!cadastroCompleto(r) || (r.status === novo.status && !conferidos)) l[i] = novo;
      else if (aprovado && !conferidos) r.docs = docsOk(r.d);
      else if (!Object.keys(r.docs || {}).length) r.docs = docsOk(r.d, '');
    }
    B.gravarLista(l);
    B.st.gravar('exemplos-docs-antes', true);
  };
  atualizarExemplos();
  // Regra de 31/12/2026: o líder não aceita nem devolve; a ADM coloca o corretor direto na equipe, com até 10 por líder.
  // Vale uma vez por navegador, para o que foi gravado antes:
  // - exemplos da prévia que passavam do limite vão para a Rede Love Sale (ficam os que o líder já cadastrou e os da equipe de exemplo);
  // - quem esperava o aceite entra na equipe, se o cadastro está completo e ainda cabe; senão, a ADM escolhe a liderança de novo.
  const LIMITE_EQUIPE = 10;
  const LIMITE_MOTIVO = { linhas: 3, letras: 300 };
  const PASSOU_REDE = 'Sistema · exemplo da prévia passou para a Rede Love Sale (até 10 corretores por líder)';
  const naEquipeDe = (l, liderId) => l.filter(r => r.lider_id === liderId && RESERVA_ST.includes(r.status)).length;
  const juntarEquipes = () => {
    if (B.st.ler('equipe-unica', false)) return;
    const l = B.lista();
    const fichas = LS.store('ls-minha-equipe-v1').ler('fichas', null) || [];
    const cadastrado = r => naEquipeExemplo(Number(r.id.slice(4))) || fichas.some(f => f.lider === r.lider_id && f.corretor === r.id);
    const ehExemplo = r => {
      const n = Number(r.id.slice(4));
      return !!r.demoLider || (n >= 1 && n <= 26 && r.id !== 'CRT-0025' && (r.exemplo || r.d.nome_completo === exemplo(n).nome_completo));
    };
    for (const r of l) {
      if (r.lider_id !== 'LID-0001' || r.status === 'inativo' || !ehExemplo(r) || cadastrado(r)) continue;
      r.lider_id = D.REDE.id;
      r.vinculo = 'SUBALTERNO_REDE';
      if (r.status === 'aguardando_lider') seguirAposLideranca(r);
      B.historico(r, PASSOU_REDE);
    }
    for (const r of l.filter(x => x.status === 'aguardando_lider')) {
      const naEquipe = l.filter(x => x !== r && x.lider_id === r.lider_id && RESERVA_ST.includes(x.status)).length;
      if (cadastroCompleto(r) && naEquipe < LIMITE_EQUIPE) {
        seguirAposLideranca(r);
        B.historico(r, 'Sistema · entrou na equipe de ' + r.lider_id + ' (o aceite do líder deixou de existir)');
      } else {
        Object.assign(r, { status: 'escolher_lider', lider_id: '', vinculo: '', nota_adm: '' });
        B.historico(r, 'Sistema · a ADM precisa escolher a liderança de novo (cadastro incompleto ou equipe sem vaga)');
      }
      r.encaminhadoEm = 0;
    }
    B.gravarLista(l);
    B.st.gravar('equipe-unica', true);
  };
  // A primeira versão da regra acima tirava a equipe de exemplo inteira quando o líder ainda não tinha cadastrado ninguém.
  // Uma vez por navegador, devolve esses exemplos enquanto houver vaga. Quem a ADM mudou depois não volta.
  const devolverEquipeExemplo = () => {
    if (B.st.ler('equipe-exemplo-devolvida', false)) return;
    const l = B.lista();
    for (const r of l) {
      const hist = r.hist || [];
      const saiu = hist.findIndex(h => h[1] === PASSOU_REDE);
      if (saiu < 0 || !naEquipeExemplo(Number(r.id.slice(4))) || r.lider_id !== D.REDE.id || !RESERVA_ST.includes(r.status)) continue;
      if (hist.slice(saiu + 1).some(h => /lideran|LID-|Rede Love Sale/i.test(h[1])) || naEquipeDe(l, 'LID-0001') >= LIMITE_EQUIPE) continue;
      r.lider_id = 'LID-0001';
      r.vinculo = 'SUBALTERNO_LIDER';
      B.historico(r, 'Sistema · exemplo da prévia voltou para a equipe de LID-0001');
    }
    B.gravarLista(l);
    B.st.gravar('equipe-exemplo-devolvida', true);
  };
  // Só fica na equipe de um líder quem tem o cadastro completo e aprovado. Quem foi ligado antes desta regra passa para a
  // Rede Love Sale, sem perder nenhum dado; quem está corrigindo a pedido da ADM guarda a vaga. Uma vez por navegador.
  const passarParaRede = r => {
    r.lider_id = D.REDE.id;
    r.vinculo = 'SUBALTERNO_REDE';
    B.historico(r, 'Sistema · cadastro incompleto não entra na equipe de um líder: passou para a Rede Love Sale');
  };
  const tirarIncompletos = () => {
    if (B.st.ler('equipe-so-completos', false)) return;
    const l = B.lista();
    const fora = l.filter(r => ehLider(r.lider_id) && r.status !== 'falta' && RESERVA_ST.includes(r.status) && !cadastroCompleto(r));
    const refazer = fora.some(r => r.lider_id === 'LID-0001');
    fora.forEach(passarParaRede);
    B.gravarLista(l);
    B.st.gravar('equipe-so-completos', true);
    refazerEquipeExemplo(refazer);
  };
  // Equipe de exemplo de LID-0001 sem ninguém para mostrar: refaz com os 9 exemplos completos e ativos, enquanto houver vaga.
  // Dados pessoais só são completados nos exemplos fictícios. Usada também pelo botão "Quem sou eu".
  const refazerEquipeExemplo = (sempre = false) => {
    const l = B.lista();
    const daEquipe = () => l.filter(r => r.lider_id === 'LID-0001' && RESERVA_ST.includes(r.status));
    if (!l.some(r => r.exemplo || /@example\.invalid$/i.test(r.d?.email || '')) || (!sempre && daEquipe().some(cadastroCompleto))) return false;
    if (!daEquipe().some(cadastroCompleto)) daEquipe().forEach(passarParaRede);
    for (const modelo of semente().filter(x => x.lider_id === 'LID-0001' && x.status === 'ativo')) {
      const r = l.find(x => x.d?.email === modelo.d.email) || l.find(x => x.id === modelo.id && x.d?.nome_completo === modelo.d.nome_completo);
      if (r && r.lider_id !== D.REDE.id && ehLider(r.lider_id) && cadastroCompleto(r)) continue;
      if (r?.saidas?.length) continue; // removido pelo líder: não volta sozinho
      if (daEquipe().length >= LIMITE_EQUIPE) break;
      if (!r) {
        if (l.some(x => x.id === modelo.id)) modelo.id = B.proximoCodigo();
        l.unshift(modelo);
        continue;
      }
      if (!cadastroCompleto(r)) r.d = { ...r.d, ...modelo.d };
      r.docs = { ...modelo.docs, ...r.docs };
      Object.assign(r, { status: 'ativo', lider_id: 'LID-0001', vinculo: 'SUBALTERNO_LIDER' });
      B.historico(r, 'Sistema · exemplo da prévia voltou para a equipe de LID-0001');
    }
    B.gravarLista(l);
    return true;
  };

  // ---------- consultas ----------
  const RESERVA_ST = ['aprovado', 'completo', 'ativo', 'falta'];
  const EQUIPE_ST = ['aprovado', 'completo', 'ativo'];
  const PERFIL_IDX = D.etapas.map((_, i) => i).slice(1);
  const completa = (i, d) => V.completa(i, d);
  const pct = d => Math.round((PERFIL_IDX.filter(i => completa(i, d)).length / PERFIL_IDX.length) * 100);
  const blocosFaltam = d => PERFIL_IDX.filter(i => !completa(i, d)).map(i => D.etapas[i].nome);
  const nome = r => (r && r.d ? r.d.nome_completo || r.d.email || '' : '');
  const creci = d => (d.creci_pf_numero ? d.creci_pf_numero + '-F/' + d.creci_pf_uf : 'PENDENTE');
  const cidade = d => (d.cidade_desejada ? d.cidade_desejada + '/' + d.estado_desejado : '—');
  const bairros = d => (d.todos_bairros ? 'Todos os bairros' : (d.bairros_desejados || []).join(', ') || '—');
  // CPF, CRECI por tipo/UF e e-mail não se repetem (recusados não contam).
  const chaveCreci = (d, tipo) => {
    const numero = LS.dig(d['creci_' + tipo + '_numero']);
    return numero ? numero + '/' + d['creci_' + tipo + '_uf'] : '';
  };
  const usado = (campo, valor, meuId = '') =>
    B.lista().some(r => {
      if (r.id === meuId || r.status === 'recusado' || !valor) return false;
      if (campo === 'cpf') return LS.dig(r.d.cpf) === valor;
      if (campo === 'creci' || campo === 'creci_pj') return chaveCreci(r.d, campo === 'creci' ? 'pf' : 'pj') === valor;
      return String(r.d.email).toLowerCase() === String(valor).toLowerCase();
    });
  const emailUsado = email => !!B.st.ler('contas', {})[email.toLowerCase()];
  const duplicado = ({ d, id }) =>
    usado('cpf', LS.dig(d.cpf), id) || usado('creci', chaveCreci(d, 'pf'), id) || usado('creci_pj', chaveCreci(d, 'pj'), id);
  const ativos = () => B.lista().filter(r => r.status === 'ativo');
  const ehLider = id => /^LID-\d{4}$/.test(String(id || ''));
  const lider = r => (r && ehLider(r.lider_id) && lideres() ? lideres().obter(r.lider_id) : null);
  const nomeLider = r =>
    !r ? '' : r.vinculo === 'SUBALTERNO_REDE' ? D.REDE.nome : r.vinculo === 'SEM_LIDER' ? 'Sem líder' : lider(r)?.d.nome_completo || '';
  // Vagas usadas no líder (RN-19): a equipe e quem está corrigindo ou completando o cadastro, que continua com a vaga guardada.
  const ocupadas = (liderId, menosId = '') => B.lista().filter(c => c.id !== menosId && c.lider_id === liderId && RESERVA_ST.includes(c.status)).length;
  const ativosDaEquipe = liderId => B.lista().filter(c => c.lider_id === liderId && c.status === 'ativo').length;
  const resumoCorretor = c => ({
    id: c.id,
    nome: nome(c),
    cidade: c.d.cidade_desejada,
    status: c.status,
    pct: pct(c.d),
    entrou: c.aprovadoEm ? new Date(c.aprovadoEm).toLocaleDateString('pt-BR') : ''
  });
  // Corretores ligados a um líder · usado pelo módulo Líderes de Vendas.
  const equipe = liderId => B.lista().filter(c => c.lider_id === liderId && EQUIPE_ST.includes(c.status)).map(resumoCorretor);
  // Líderes VERIFICADO / ATIVO COM EQUIPE para a aprovação: sugestão no topo = líder do convite (indicador LID) ou da cidade com menor equipe.
  const lideresDisponiveis = r => {
    const L = lideres();
    if (!L) return [];
    const indicador = ehLider(r.d.indicador_codigo) ? r.d.indicador_codigo : '';
    const ops = L.lista()
      .filter(x => ['verificado', 'ativo'].includes(x.status))
      .map(x => {
        const cap = L.capacidade(x),
          usadas = ocupadas(x.id, r.id);
        return {
          id: x.id,
          nome: x.d.nome_completo,
          cidade: x.d.cidade_atuacao + '/' + x.d.uf_atuacao,
          status: x.status,
          capacidade: cap,
          ocupadas: usadas,
          livre: cap - usadas,
          indicador: x.id === indicador,
          mesmaCidade: x.d.cidade_atuacao === r.d.cidade_desejada,
          atual: x.id === r.lider_id
        };
      })
      .sort(
        (a, b) =>
          (b.livre > 0) - (a.livre > 0) ||
          b.indicador - a.indicador ||
          b.mesmaCidade - a.mesmaCidade ||
          a.ocupadas - b.ocupadas ||
          a.nome.localeCompare(b.nome, 'pt-BR')
      );
    if (ops[0] && ops[0].livre > 0) ops[0].sugerido = true;
    return ops;
  };
  // Ficha comercial para o líder (LGPD): sem CPF completo, dados bancários, SPC ou documentos.
  const fichaComercial = r => ({
    id: r.id,
    nome: nome(r),
    cpf: LS.mascarar('cpf', r.d.cpf),
    celular: LS.mascarar('tel', r.d.whatsapp),
    creci: creci(r.d),
    cidade: cidade(r.d),
    bairros: bairros(r.d),
    especialidades: (r.d.especialidades || []).join(', ') || 'Ainda não informadas',
    tempo: r.d.tempo_profissao ? r.d.tempo_profissao + ' ' + String(r.d.tempo_unidade || 'anos').toLowerCase() : 'Ainda não informado',
    nota_adm: r.nota_adm || '',
    status: D.ST[r.status].txt,
    pct: pct(r.d)
  });
  // Documentos: a ADM confere os obrigatórios antes de aprovar. Depois da aprovação, só registros antigos ainda têm o que conferir.
  const podeConferir = r => ['pendente', 'verificacao', 'verificado', 'escolher_lider', 'completo'].includes(r.status);
  const docsAConferir = r => V.docsObrigatorios(r.d).filter(k => r.d[k] && !r.docs?.[k]?.st);
  const refDocumento = (r, k) => r.d.anexos?.[k] || (r.exemplo && r.d[k] === exemplo(Number(r.id.slice(4)))[k] ? 'exemplo' : '');
  const docsAprovados = r => V.docsObrigatorios(r.d).every(k => r.d[k] && r.docs?.[k]?.st === 'ok');
  const docsComErro = r => D.DOCS.filter(k => r.docs?.[k]?.st === 'erro');
  // Documentos recusados que o corretor precisa reenviar agora.
  const docsParaReenviar = r => (podeConferir(r) ? docsComErro(r) : []);
  const docsPendentes = r => ['completo', 'ativo'].includes(r.status) && V.docsObrigatorios(r.d).some(k => r.docs?.[k]?.st !== 'ok');
  // Pendências atrasadas (Grid 8): SPC > 1 dia útil e perfil incompleto > 5 dias.
  const atrasos = (r, agora = Date.now()) => {
    const l = [];
    if (r.spc && r.spc.status === 'aguardando' && agora - r.spc.enviadoEm >= PRAZO_SPC) l.push('SPC sem resposta há mais de 1 dia útil');
    if (r.status === 'aprovado' && r.aprovadoEm && agora - r.aprovadoEm >= DIAS_LEMBRETE * DIA && pct(r.d) < 100)
      l.push('Perfil incompleto há mais de 5 dias');
    return l;
  };
  const estacao = r => {
    if (r.status === 'falta') return r.faltaDe === 'perfil' ? 'liberacao' : 'basico';
    if (['convidado', 'pendente', 'verificacao'].includes(r.status)) return 'basico';
    return { verificado: 'verificados', escolher_lider: 'lideranca', aprovado: 'perfil', completo: 'liberacao' }[r.status];
  };
  // O que a ADM ainda pode fazer na verificação (Grid 1).
  const podeEnviarCpf = r =>
    ['pendente', 'verificacao'].includes(r.status) && !!r.d.autoriza_consulta_cpf_creci && !(r.spc && ['aguardando', 'respondida'].includes(r.spc.status));
  const podeEnviarCreci = r => ['pendente', 'verificacao'].includes(r.status) && !(r.creciVer && ['aguardando', 'respondida'].includes(r.creciVer.status));
  // Esperando uma ação da ADM: todo cadastro em análise (a ADM aprova direto desde 11/12/2026), Grid 7 e atrasados.
  const esperaAdm = r =>
    ['pendente', 'verificacao', 'verificado'].includes(r.status) ||
    r.status === 'escolher_lider' ||
    r.status === 'completo' ||
    atrasos(r).length > 0;
  // Roles do usuário: Líder promovido acumula ['CORRETOR', 'LIDER'] (ROLES-E-INTEGRACOES §2).
  const promocao = r => (lideres() && lideres().daPromocao ? lideres().daPromocao(r.id) : null);
  const roles = r => {
    const p = promocao(r);
    return p && ['verificado', 'ativo'].includes(p.status) ? ['CORRETOR', 'LIDER'] : ['CORRETOR'];
  };

  // ---------- mensagens (CR-01 a CR-26) ----------
  const RESULTADO_SPC = { SEM_RESTRICOES: 'Sem restrições', COM_RESTRICOES: 'Possui restrições' };
  const vars = (r, extra = {}) => ({
    nome_corretor: nome(r),
    cod_corretor: r.id,
    creci: creci(r.d),
    cidade_atuacao: cidade(r.d),
    bairros: bairros(r.d),
    lider: nomeLider(r) || 'a definir',
    percentual: String(pct(r.d)),
    blocos: blocosFaltam(r.d).join(', '),
    motivo: r.motivo || '',
    o_que_falta: r.motivo || '',
    nota_adm: r.nota_adm || 'sem observação',
    vinculo: D.VINCULOS[r.vinculo] || '—',
    resultado_spc: r.spc ? RESULTADO_SPC[r.spc.resultado] || 'aguardando' : 'não enviado',
    resultado_creci: r.creciVer ? r.creciVer.resultado || 'aguardando' : 'não enviado',
    pedido: r.spc?.pedido || '',
    link_grid: 'Dashboard ADM › Corretores › ' + r.id,
    ...extra
  });
  // Uma mensagem por evento e destinatário (a mesma chave não se repete). Ao líder vai o código dele (lider) para a Área do Líder.
  function mensagem(cod, r, extra = {}, evento = '', so = null) {
    const m = D.MENSAGENS.find(x => x.id === cod);
    if (!m || m.tela) return;
    for (const para of [].concat(so || m.para)) {
      if (para === 'Líder' && !ehLider(r.lider_id)) continue;
      const chave = [r.id, m.id, para, evento].join('|');
      if (B.mensagens().some(x => x.evento === chave)) continue;
      const v = vars(r, extra);
      if (para === 'Líder') v.lider = LS.primeiroNome(nomeLider(r));
      B.registrarMensagem({
        cod: m.id,
        titulo: m.titulo,
        tag: m.tag,
        texto: B.preencher(m.texto, v),
        para,
        reg: r.id,
        lider: para === 'Líder' ? r.lider_id : '',
        correspondente: para === 'Correspondente' ? extra.correspondente_id || '' : '',
        evento: chave
      });
    }
  }
  const avisoAdm = (r, tipo, valores, evento) => {
    const chave = [r.id, 'aviso', evento].join('|');
    if (B.mensagens().some(x => x.evento === chave)) return;
    const m = LS.mensagensPadrao.usar(D.AVISOS[tipo].codigo, { nome: nome(r), codigo: r.id, ...valores });
    B.registrarMensagem({ cod: m.codigo, titulo: m.titulo, tag: 'AVISOS', texto: m.texto, para: 'ADM interna', reg: r.id, evento: chave });
  };

  // ---------- mudança de status com histórico ----------
  const erro = msg => ({ ok: false, erro: msg });
  const mudar = (id, permitir, fn, quem, motivo = '') => {
    const r = B.obter(id);
    if (!r) return erro('Cadastro não encontrado.');
    if (!permitir(r)) return erro('Ação indisponível neste status.');
    let falhou = '';
    const novo = B.atualizar(id, x => {
      const antes = x.status;
      const texto = fn(x);
      if (texto && texto.erro) {
        falhou = texto.erro;
        return;
      }
      const troca = antes !== x.status ? D.ST[antes].txt + ' → ' + D.ST[x.status].txt : '';
      B.historico(x, [quem, troca, texto || '', motivo ? 'Motivo: ' + motivo : ''].filter(Boolean).join(' · '));
    });
    return falhou ? erro(falhou) : { ok: true, r: novo };
  };
  const copia = d => JSON.parse(JSON.stringify(d));
  const limparAux = d => {
    delete d.bairro_add;
    return d;
  };
  // Líderes: registra a entrada/saída na equipe e recalcula VERIFICADO ⇄ ATIVO COM EQUIPE (RN-20).
  // Só entra na equipe de um líder quem tem o cadastro completo (31/12/2026) e se houver vaga (conferida em vincularCorretor).
  const motivoEquipe = r => (cadastroCompleto(r) ? '' : 'O cadastro deste corretor está incompleto. Ele só pode entrar na equipe de um líder depois de completar: ' + etapasFaltando(r).join(', ') + '.');
  const entrouNaEquipe = (liderId, r, texto) => {
    if (!ehLider(liderId)) return { ok: true };
    const motivo = motivoEquipe(r);
    if (motivo) return erro(motivo);
    return lideres() ? lideres().acoes.vincularCorretor(liderId, resumoCorretor(r), texto) : { ok: true };
  };
  const saiuDaEquipe = (liderId, r, texto) =>
    ehLider(liderId) && lideres() ? lideres().acoes.desvincularCorretor(liderId, resumoCorretor(r), texto) : { ok: true };
  const sincronizarLider = liderId => {
    if (ehLider(liderId) && lideres() && lideres().acoes.sincronizarEquipe) lideres().acoes.sincronizarEquipe(liderId);
  };
  // Verificações paralelas: com SPC e CRECI respondidos, vai sozinho para VERIFICADO (CR-06).
  const fecharVerificacao = r => {
    if (r.status === 'verificacao' && r.spc?.status === 'respondida' && r.creciVer?.status === 'respondida') {
      r.status = 'verificado';
      r.verificadoEm = Date.now();
      return true;
    }
    return false;
  };
  const cancelarSpcAberto = (r, motivo) => {
    if (r.spc && r.spc.status === 'aguardando') {
      if (fila()) fila().cancelarPelaOrigem('corretores', r.id, motivo);
      r.spc = { ...r.spc, status: 'cancelada' };
    }
  };
  const VINCULOS_OK = Object.keys(D.VINCULOS);
  const notaOk = t => String(t || '').length <= 500 && String(t || '').split('\n').length <= 5;
  // Cadastro que ainda precisa de correção não é aprovado (31/12/2026): a ADM usa Pedir ajuste e a pessoa completa.
  const motivoAprovacao = r => {
    if (!cadastroCompleto(r)) return 'O cadastro está incompleto e não pode ser aprovado. Falta: ' + etapasFaltando(r).join(', ') + '. Use Pedir ajuste para o corretor completar.';
    if (r.creciVer?.resultado !== 'ATIVO')
      return 'A aprovação exige CRECI ATIVO. Resultado: ' + (r.creciVer?.resultado || 'sem consulta') + '. Refaça a consulta.';
    const recusados = docsComErro(r).map(nomeDoc);
    if (recusados.length) return 'Aguarde o corretor reenviar: ' + recusados.join(', ') + '.';
    return docsAprovados(r) ? '' : 'Confira todos os documentos antes de aprovar. Use Conferir docs na ficha.';
  };
  const podeRegistrarCreci = r => r.status === 'verificado' ||
    (['pendente', 'verificacao'].includes(r.status) && r.creciVer?.status !== 'respondida');
  const fasePerfil = r => r.status === 'aprovado' || (r.status === 'falta' && r.faltaDe === 'perfil');
  // Status em que a ADM pode aprovar o cadastro (completo, com CRECI ATIVO e documentos conferidos).
  const PODE_APROVAR = ['pendente', 'verificacao', 'verificado'];
  // Padrão de 17/12/2026: o corretor envia o cadastro completo (9 etapas) de uma vez.
  // Com a liderança definida, quem tem o cadastro completo segue direto para a liberação do início dos trabalhos (Grid 7).
  const docsParaConferir = r => Object.fromEntries(
    D.DOCS.filter(k => r.d[k]).map(k => [k, r.docs?.[k]?.st === 'ok' && r.docs[k].arquivo === r.d[k] ? r.docs[k] : { st: '', motivo: '', arquivo: r.d[k] }])
  );
  const seguirAposLideranca = r => {
    r.aprovadoEm = Date.now();
    r.data_aprovacao = LS.hoje();
    if (!cadastroCompleto(r)) {
      r.status = 'aprovado';
      return;
    }
    r.status = 'completo';
    r.completoEm = Date.now();
    r.docs = docsParaConferir(r);
  };
  juntarEquipes();
  devolverEquipeExemplo();
  tirarIncompletos();
  const PROXIMO_COMPLETO = 'Os seus documentos já foram conferidos. Falta a ADM liberar o início dos trabalhos.';
  const PROXIMO_PERFIL = 'Abra Meu cadastro para completar as etapas restantes.';
  const avisarAprovado = r => {
    if (r.status === 'completo') {
      mensagem('CR-09', r, { proximo_passo: PROXIMO_COMPLETO }, String(r.aprovadoEm));
      mensagem('CR-11', r, {}, String(r.aprovadoEm));
      mensagem('CR-14', r, {}, String(r.completoEm));
      return;
    }
    mensagem('CR-09', r, { proximo_passo: PROXIMO_PERFIL }, String(r.aprovadoEm));
    ['CR-12', 'CR-11'].forEach(c => mensagem(c, r, {}, String(r.aprovadoEm)));
  };

  const acoes = {
    // Conta criada (entrada aberta ou ?ref=): registro CONVIDADO + CR-01. O convite guarda só o código de quem indicou.
    criarConvidado(email, convite = {}) {
      email = String(email || '')
        .trim()
        .toLowerCase();
      if (!LS.valido.email(email)) return erro('E-mail inválido.');
      const existe = B.lista().find(r => String(r.d.email).toLowerCase() === email);
      if (existe) return { ok: true, id: existe.id };
      // O mesmo código que a conta recebeu ao ser criada.
      const id = B.abrirCadastro(email);
      LS.marcarNovo('ls-corretores-v1', 'cadastros', id);
      const r = {
        id,
        d: { email, origem: convite.origem || '', indicador_codigo: convite.indicador_codigo || '', origem_ref: !!convite.origem_ref },
        status: 'convidado',
        criado: LS.hoje(),
        criadoEm: Date.now(),
        enviadoEm: 0,
        lider_id: '',
        vinculo: '',
        nota_adm: '',
        docs: {},
        salvos: [],
        observacoes: [],
        acessos: [],
        hist: [[LS.agora(), 'Sistema · conta criada' + (convite.indicador_codigo ? ' por convite ' + convite.indicador_codigo : '') + ' · CONVIDADO']]
      };
      B.gravarLista([r, ...B.lista()]);
      mensagem('CR-01', r);
      return { ok: true, id };
    },
    // Cadastro 1 · Básico (com aceite LGPD e autorização SPC/CRECI): CONVIDADO → NOVO CORRETOR – PENDENTE (CR-02). Nunca aprova sozinho.
    // Cadastro completo de uma vez (padrão de 17/12/2026): as 9 etapas, os documentos e os termos da rede no mesmo envio.
    enviarCadastro(d, id = '') {
      return acoes.enviarBasico(d, id, { completo: true });
    },
    enviarBasico(d, id = '', { completo = false } = {}) {
      const contato = B.erroContato(d, id);
      if (contato) return erro(contato);
      if (!completa(0, d) || !completa(1, d)) return erro('Confira o cadastro básico e os dados profissionais.');
      if (!d.aceite_lgpd || !d.autoriza_consulta_cpf_creci) return erro('Marque o aceite LGPD e a autorização de consulta de CPF e CRECI.');
      if (completo && pct(d) < 100) return erro('Complete todas as etapas e anexe os documentos antes de enviar.');
      if (completo && !d.aceite_termos_rede) return erro('Aceite os termos da rede na etapa de Disponibilidade.');
      const atual = id ? B.obter(id) : null;
      if (atual && atual.status === 'falta') return acoes.reenviar(id, d);
      if (atual && atual.status !== 'convidado') return erro('O cadastro já foi enviado.');
      const meu = atual ? atual.id : '';
      if (duplicado({ d, id: meu }) || (!atual && usado('email', d.email)))
        return erro('Já existe um corretor com este CPF, CRECI ou e-mail.');
      const dados = limparAux(copia(completo ? LS.aceitesResumo.gravar(D.aceites, d) : basico(d)));
      const termos = { aceite: { versao: D.TERMO.versao, em: LS.agora() }, autorizacao_spc_creci: { em: LS.agora() } };
      if (completo) Object.assign(termos, {
        completo: true,
        aceiteRede: { versao: D.TERMO_REDE.versao, em: LS.agora() },
        salvos: PERFIL_IDX.map(i => D.etapas[i].slug)
      });
      const texto = completo
        ? 'cadastro completo enviado (9 etapas e documentos) · termos aceitos (' + D.TERMO.versao + ' e ' + D.TERMO_REDE.versao + ') · autorização SPC/CRECI registrada'
        : 'cadastro básico enviado · termo aceito (' + D.TERMO.versao + ') · autorização SPC/CRECI registrada';
      let ret;
      if (atual)
        ret = mudar(
          meu,
          r => r.status === 'convidado',
          r => {
            Object.assign(r, termos, { d: { ...r.d, ...dados }, status: 'pendente', enviadoEm: Date.now() });
            return texto;
          },
          'Corretor'
        );
      else {
        const novoId = B.codigoDoCadastro(d.email);
        const r = {
          id: novoId,
          d: dados,
          status: 'pendente',
          criado: LS.hoje(),
          criadoEm: Date.now(),
          enviadoEm: Date.now(),
          lider_id: '',
          vinculo: '',
          nota_adm: '',
          docs: {},
          salvos: [],
          observacoes: [],
          acessos: [],
          ...termos,
          hist: [[LS.agora(), 'Corretor: ' + texto + ' · NOVO CORRETOR – PENDENTE']]
        };
        B.gravarLista([r, ...B.lista()]);
        ret = { ok: true, r };
      }
      if (!ret.ok) return ret;
      if (completo) ret.r = B.atualizar(ret.r.id, r => { r.docs = docsParaConferir(r); });
      B.fecharCadastro(ret.r.d.email);
      mensagem('CR-02', ret.r, {}, String(ret.r.enviadoEm));
      return { ok: true, id: ret.r.id, r: ret.r };
    },
    // Correção do Básico (FALTA INFORMAÇÕES vindo dos Grids 1 ou 3): volta para NOVO CORRETOR – PENDENTE e refaz as verificações.
    reenviar(id, d) {
      const contato = B.erroContato(d, id);
      if (contato) return erro(contato);
      if (!completa(0, d) || !completa(1, d)) return erro('Confira o cadastro básico e os dados profissionais.');
      if (!d.aceite_lgpd || !d.autoriza_consulta_cpf_creci) return erro('Marque o aceite LGPD e a autorização de consulta de CPF e CRECI.');
      if (duplicado({ d, id })) return erro('CPF ou CRECI já cadastrado.');
      if (B.obter(id)?.completo && !cadastroCompleto({ d })) return erro('Complete antes de enviar: ' + etapasFaltando({ d }).join(', ') + '.');
      const ret = mudar(
        id,
        r => r.status === 'falta' && r.faltaDe !== 'perfil',
        r => {
          if (r.completo && !r.aceiteRede) r.aceiteRede = { versao: D.TERMO_REDE.versao, em: LS.agora() };
          r.d = limparAux({ ...r.d, ...copia(r.completo ? d : basico(d)) });
          if (r.completo) r.docs = docsParaConferir(r);
          r.status = 'pendente';
          r.enviadoEm = Date.now();
          r.motivo = '';
          r.faltaDe = '';
          r.autorizacao_spc_creci = { em: LS.agora() };
          // CPF ou CRECI podem ter mudado: as verificações anteriores ficam no histórico e são refeitas.
          r.spc = null;
          r.creciVer = null;
          return (r.completo ? 'cadastro corrigido e reenviado' : 'cadastro básico corrigido e reenviado') + ' · verificações serão refeitas';
        },
        'Corretor'
      );
      if (ret.ok) mensagem('CR-02', ret.r, {}, String(ret.r.enviadoEm));
      return ret;
    },
    // Passo 3A · "Enviar CPF ao correspondente": pedido SPC-0000 na fila real de Correspondentes (CR-03, SLA 24 h · CR-04).
    enviarCpf(id, correspondenteId = '') {
      const r0 = B.obter(id);
      if (!r0) return erro('Cadastro não encontrado.');
      if (!r0.d.autoriza_consulta_cpf_creci) return erro('Sem a autorização de consulta do corretor, o CPF não pode ir ao correspondente (LGPD).');
      if (!podeEnviarCpf(r0)) return erro('O CPF já foi enviado ou o cadastro não está em verificação.');
      if (!fila()) return erro('A fila de consultas (módulo Correspondentes) não está disponível nesta página.');
      const q = fila().solicitar({
        tipo: 'SPC',
        modulo: 'corretores',
        ref_id: id,
        nome: nome(r0),
        cpf: r0.d.cpf,
        cidade: cidade(r0.d),
        consentimento: true,
        correspondente_id: correspondenteId
      });
      if (!q.ok) return q;
      const ret = mudar(
        id,
        r => ['pendente', 'verificacao'].includes(r.status),
        r => {
          r.spc = { pedido: q.id, status: 'aguardando', enviadoEm: Date.now(), correspondente_id: correspondenteId, lembretes: 0 };
          r.status = 'verificacao';
          return 'CPF enviado ao correspondente · pedido ' + q.id + ' (SLA 24 h)';
        },
        LS.quemAdm()
      );
      if (ret.ok) mensagem('CR-03', ret.r, { correspondente_id: correspondenteId }, q.id);
      return ret;
    },
    // "Enviar CRECI p/ verificação" (em paralelo ao SPC).
    enviarCreci(id) {
      const r0 = B.obter(id);
      if (!r0) return erro('Cadastro não encontrado.');
      if (!podeEnviarCreci(r0)) return erro('O CRECI já foi enviado ou o cadastro não está em verificação.');
      return mudar(
        id,
        r => ['pendente', 'verificacao'].includes(r.status),
        r => {
          r.creciVer = { status: 'aguardando', enviadoEm: Date.now() };
          r.status = 'verificacao';
          return 'CRECI ' + creci(r.d) + ' enviado para verificação';
        },
        LS.quemAdm()
      );
    },
    // Resultado do CRECI (CR-05): ATIVO, INATIVO ou NÃO ENCONTRADO. Pode ser registrado direto (1 passo) ou após enviarCreci.
    // Sem comprovante (decisão de 11/12/2026): fica só o registro de quem consultou e quando.
    resultadoCreci(id, resultado) {
      if (!D.RESULTADOS_CRECI.includes(resultado)) return erro('Escolha o resultado do CRECI.');
      let fechou = false;
      const ret = mudar(
        id,
        podeRegistrarCreci,
        r => {
          if (r.status !== 'verificado') r.status = 'verificacao';
          // Uma consulta nova não herda o anexo de uma consulta antiga.
          r.creciVer = { ...(r.creciVer || {}), status: 'respondida', resultado, ...parecerAdm(), anexo: '', anexoRef: '' };
          fechou = fecharVerificacao(r);
          return 'consulta do CRECI: ' + resultado;
        },
        LS.quemAdm()
      );
      if (ret.ok) {
        mensagem('CR-05', ret.r, {}, String(ret.r.hist.length));
        if (fechou) mensagem('CR-06', ret.r, {}, String(ret.r.verificadoEm));
      }
      return ret;
    },
    // Resposta da fila de consultas (o correspondente respondeu "Sem restrições" ou "Possui restrições + texto + anexo").
    receberSPC(q) {
      let fechou = false;
      const ret = mudar(
        q.ref_id,
        r => r.spc && r.spc.status === 'aguardando' && (!r.spc.pedido || r.spc.pedido === q.id),
        r => {
          r.spc = {
            ...r.spc,
            status: 'respondida',
            resultado: q.resultado,
            pendencias_texto: q.pendencias_texto || '',
            anexo: q.anexo || '',
            anexoRef: q.anexoRef || '',
            correspondente_id: q.correspondente_id || r.spc.correspondente_id,
            correspondente_nome: q.correspondente_nome || '',
            em: q.respostaEm || LS.agora()
          };
          fechou = fecharVerificacao(r);
          return 'SPC respondido pelo correspondente (' + q.id + '): ' + RESULTADO_SPC[q.resultado];
        },
        'Fila de consultas'
      );
      if (ret.ok && fechou) mensagem('CR-06', ret.r, {}, String(ret.r.verificadoEm));
      return ret;
    },
    // SPC registrado pela própria ADM (decisão de 11/12/2026): não depende do Correspondente.
    // Se havia pedido aberto na fila, ele é cancelado. Com o CRECI já respondido, vai para VERIFICADO (CR-06).
    registrarSpcAdm(id, resultado, pendencias_texto = '') {
      const r0 = B.obter(id);
      if (!r0) return erro('Cadastro não encontrado.');
      if (!RESULTADO_SPC[resultado]) return erro('Escolha o resultado do SPC.');
      if (!r0.d.autoriza_consulta_cpf_creci) return erro('Sem a autorização de consulta do corretor, o CPF não pode ser consultado (LGPD).');
      const com = resultado === 'COM_RESTRICOES';
      if (com && !String(pendencias_texto).trim()) return erro('Com restrições, descreva as pendências.');
      let fechou = false;
      const ret = mudar(
        id,
        r => ['pendente', 'verificacao'].includes(r.status) && r.spc?.status !== 'respondida',
        r => {
          cancelarSpcAberto(r, 'ADM registrou o SPC diretamente');
          r.status = 'verificacao';
          r.spc = { pedido: '', status: 'respondida', resultado, pendencias_texto: com ? String(pendencias_texto).trim() : '',
            correspondente_nome: 'ADM (consulta direta)', origem: 'ADM', ...parecerAdm() };
          fechou = fecharVerificacao(r);
          return 'SPC registrado pela ADM: ' + RESULTADO_SPC[resultado];
        },
        LS.quemAdm()
      );
      if (ret.ok && fechou) mensagem('CR-06', ret.r, {}, String(ret.r.verificadoEm));
      return ret;
    },
    // Passo 5A · aprova o cadastro (verificações de CPF e CRECI). A liderança é escolhida depois, em outra estação.
    // Decisão de 11/12/2026: a ADM aprova direto com o CRECI ATIVO; o SPC pelo Correspondente é opcional.
    aprovar(id) {
      const r0 = B.obter(id);
      if (!r0) return erro('Cadastro não encontrado.');
      if (!PODE_APROVAR.includes(r0.status)) return erro('Este cadastro não está em análise para aprovação.');
      if (motivoAprovacao(r0)) return erro(motivoAprovacao(r0));
      if (duplicado(r0)) return erro('Já existe outro corretor com este CPF ou CRECI. Confira antes de aprovar.');
      return mudar(
        id,
        r => PODE_APROVAR.includes(r.status),
        r => {
          const semSpc = r.spc?.status !== 'respondida';
          if (semSpc) cancelarSpcAberto(r, 'ADM aprovou o cadastro sem aguardar o SPC');
          r.status = 'escolher_lider';
          r.basicoAprovado = { ...parecerAdm(), semSpc };
          const oque = r.completo ? 'cadastro aprovado' : 'cadastro básico aprovado';
          return semSpc ? oque + ' pela ADM sem consulta SPC' : oque;
        },
        LS.quemAdm()
      );
    },
    // Passo 5B · escolha de 1 das 3 opções oficiais de liderança (CR-15).
    //   SUBALTERNO_LIDER: líder VERIFICADO/ATIVO com vaga (RN-19) e corretor com o cadastro completo. Entra direto na equipe; o líder só é avisado (CR-10).
    //   SUBALTERNO_REDE (Armando) ou SEM_LIDER: qualquer cadastro aprovado. Os três seguem para a etapa seguinte (CR-09, CR-12 e mural CR-11).
    escolherLideranca(id, { vinculo, lider_id = '', nota_adm = '' } = {}) {
      const r0 = B.obter(id);
      if (!r0) return erro('Cadastro não encontrado.');
      if (r0.status !== 'escolher_lider') return erro('Aprove o cadastro antes de escolher a liderança.');
      if (!VINCULOS_OK.includes(vinculo)) return erro('Escolha uma das 3 opções de liderança.');
      nota_adm = String(nota_adm || '').trim();
      if (!notaOk(nota_adm)) return erro('A nota para o líder tem no máximo 5 linhas (500 caracteres).');
      let op = null;
      if (vinculo === 'SUBALTERNO_LIDER') {
        op = lideresDisponiveis(r0).find(x => x.id === lider_id);
        if (!op) return erro('Escolha um líder verificado ou ativo.');
        if (op.livre <= 0) return erro('A equipe de ' + op.nome + ' já está no limite de ' + op.capacidade + ' corretores (RN-19).');
      }
      const ret = mudar(
        id,
        r => r.status === 'escolher_lider',
        r => {
          r.vinculo = vinculo;
          r.nota_adm = vinculo === 'SUBALTERNO_LIDER' ? nota_adm : '';
          if (vinculo === 'SUBALTERNO_LIDER') {
            const v = entrouNaEquipe(lider_id, r, 'entrou na equipe pela ADM');
            if (!v.ok) return { erro: v.erro };
            r.lider_id = lider_id;
            seguirAposLideranca(r);
            return 'liderança: SUBALTERNO_LIDER (' + lider_id + ' · ' + op.nome + ') · entrou na equipe';
          }
          r.lider_id = vinculo === 'SUBALTERNO_REDE' ? D.REDE.id : '';
          seguirAposLideranca(r);
          return 'liderança: ' + vinculo + (vinculo === 'SUBALTERNO_REDE' ? ' (' + D.REDE.nome + ')' : '') +
            (r.status === 'completo' ? ' · aguardando a liberação do início dos trabalhos' : '');
        },
        LS.quemAdm()
      );
      if (!ret.ok) return ret;
      mensagem('CR-15', ret.r, {}, String(ret.r.hist.length));
      mensagem('CR-10', ret.r, {}, String(ret.r.aprovadoEm));
      avisarAprovado(ret.r);
      return ret;
    },
    // Falta informações (CR-07): texto obrigatório. Do Grid 1/3 corrige o Básico; do Grid 7 corrige o perfil (a vaga continua reservada).
    faltaInfo(id, texto) {
      texto = String(texto || '').trim();
      if (!texto) return erro('Escreva o que falta.');
      if (texto.length > 400) return erro('Use no máximo 400 caracteres.');
      const ret = mudar(
        id,
        r => PODE_APROVAR.includes(r.status),
        r => {
          r.faltaDe = 'basico';
          cancelarSpcAberto(r, 'ADM pediu correção do cadastro básico');
          // Cadastro antigo, só com o básico: a correção abre todas as etapas, porque a aprovação exige o cadastro completo.
          if (!cadastroCompleto(r)) r.completo = true;
          r.status = 'falta';
          r.faltaEm = Date.now();
          r.motivo = texto;
          Object.assign(r, parecerAdm());
          return r.completo ? 'correção pedida no cadastro' : 'correção pedida no cadastro básico';
        },
        LS.quemAdm(),
        texto
      );
      if (ret.ok) mensagem('CR-07', ret.r, {}, String(ret.r.faltaEm));
      return ret;
    },
    // Recusar (CR-08): confirmação + motivo. Nada é apagado; a ADM pode reabrir na ficha.
    recusar(id, motivo) {
      motivo = String(motivo || '').trim();
      if (!motivo) return erro('Escreva o motivo da recusa.');
      const r0 = B.obter(id),
        liderAntes = r0?.lider_id;
      const ret = mudar(
        id,
        // CONVIDADO também pode ser encerrado: a conta foi criada e o básico nunca chegou.
        r => ['convidado', 'pendente', 'verificacao', 'verificado', 'escolher_lider', 'falta'].includes(r.status),
        r => {
          if (RESERVA_ST.includes(r.status)) saiuDaEquipe(r.lider_id, r, 'cadastro recusado · vaga liberada');
          cancelarSpcAberto(r, 'cadastro recusado');
          r.status = 'recusado';
          r.recusadoEm = Date.now();
          r.motivo = motivo;
          Object.assign(r, parecerAdm());
          r.lider_id = '';
          r.vinculo = '';
          return '';
        },
        LS.quemAdm(),
        motivo
      );
      if (ret.ok) {
        sincronizarLider(liderAntes);
        mensagem('CR-08', ret.r, {}, String(ret.r.recusadoEm));
      }
      return ret;
    },
    // RECUSADO pode ser reaberto pela ADM, com motivo: volta para NOVO CORRETOR – PENDENTE e refaz as verificações.
    // Quem ainda não enviou o básico volta para CONVIDADO.
    reabrir(id, motivo) {
      motivo = String(motivo || '').trim();
      if (!motivo) return erro('Escreva o motivo da reabertura.');
      const r0 = B.obter(id);
      if (r0 && duplicado(r0)) return erro('Já existe outro corretor com este CPF ou CRECI: não é possível reabrir.');
      return mudar(
        id,
        r => r.status === 'recusado',
        r => {
          r.status = r.d.cpf ? 'pendente' : 'convidado';
          if (r.d.cpf) r.enviadoEm = Date.now();
          r.motivo = '';
          r.spc = null;
          r.creciVer = null;
          return 'cadastro reaberto para nova análise';
        },
        LS.quemAdm(),
        motivo
      );
    },
    // Salvar as etapas do perfil. Documentos pode ser salva parcialmente. Bancários dispara a CR-17.
    salvarEtapa(id, i, d) {
      if (!(i >= 1 && i < D.etapas.length)) return erro('Etapa inválida.');
      if (Object.keys(V.etapa(i, d)).length) return erro('Confira os campos desta etapa.');
      const slug = D.etapas[i].slug;
      const ret = mudar(
        id,
        fasePerfil,
        r => {
          const anteriores = slug === 'documentos' ? D.DOCS.map(k => [k, r.d[k], refDocumento(r, k)]) : [];
          V.campos(i).forEach(f => (r.d[f.id] = copia(d[f.id] ?? '')));
          limparAux(r.d);
          r.salvos = [...new Set([...(r.salvos || []), slug])];
          // documento trocado volta para a conferência da ADM
          for (const [k, arquivo, ref] of anteriores) {
            if (r.d[k] && d.anexos?.[k]) (r.d.anexos ||= {})[k] = d.anexos[k];
            else if (r.d.anexos) delete r.d.anexos[k];
            if (r.docs?.[k] && (arquivo !== r.d[k] || ref !== refDocumento(r, k))) delete r.docs[k];
          }
          const faltam = slug === 'documentos' ? V.docsFaltando(r.d).length : 0;
          return D.etapas[i].nome + ' salvo (' + pct(r.d) + '%)' + (faltam ? ' · ' + faltam + ' documento(s) ainda faltando' : '');
        },
        'Corretor'
      );
      if (ret.ok && slug === 'bancarios') mensagem('CR-17', ret.r, {}, String(ret.r.hist.length));
      return ret;
    },
    // FINALIZAR PERFIL: 100% (etapas 2 a 9 + todos os documentos) + aceite_termos_rede → PERFIL COMPLETO (CR-26 e CR-14 · Grid 7).
    concluirPerfil(id, d = null) {
      const r0 = B.obter(id);
      if (!r0) return erro('Cadastro não encontrado.');
      if (pct(r0.d) < 100) return erro('Complete todas as etapas e anexe os documentos antes de finalizar.');
      if (!r0.d.aceite_termos_rede) return erro('Aceite os termos da rede na etapa de Disponibilidade.');
      if (d && Object.keys(V.aceites(d)).length) return erro('Marque os termos obrigatórios do resumo.');
      const ret = mudar(
        id,
        fasePerfil,
        r => {
          // Termos marcados no resumo (LGPD, consulta e oportunidades).
          if (d) for (const f of D.aceites) if (Object.hasOwn(d, f.id)) r.d[f.id] = !!d[f.id];
          r.status = 'completo';
          r.completoEm = Date.now();
          r.motivo = '';
          r.faltaDe = '';
          r.aceiteRede = { versao: D.TERMO_REDE.versao, em: LS.agora() };
          // documentos já aprovados continuam aprovados; os novos ou trocados vão para a conferência
          r.docs = Object.fromEntries(
            D.DOCS.filter(k => r.d[k]).map(k => [k, r.docs?.[k]?.st === 'ok' && r.docs[k].arquivo === r.d[k] ? r.docs[k] : { st: '', motivo: '', arquivo: r.d[k] }])
          );
          return 'perfil 100% · termos da rede aceitos (' + D.TERMO_REDE.versao + ') · documentos para a ADM conferir';
        },
        'Corretor'
      );
      if (ret.ok) ['CR-26', 'CR-14'].forEach(c => mensagem(c, ret.r, {}, String(ret.r.completoEm)));
      return ret;
    },
    // Grid 7 · conferência dos documentos. Documento com erro pede reenvio individual (aviso CR-07 sem trocar o status).
    conferirDocs(id, resultado) {
      const atual = B.obter(id);
      if (!atual || !podeConferir(atual)) return erro('Ação indisponível neste status.');
      const entradas = Object.entries(resultado || {}).filter(([k, v]) => D.DOCS.includes(k) && ['ok', 'erro'].includes(v.st) && atual.d[k] &&
        !atual.docs?.[k]?.st);
      if (!entradas.length) return erro('Nenhum documento aguarda conferência.');
      if (entradas.some(([, v]) => v.st === 'erro' && !String(v.motivo || '').trim())) return erro('Informe o motivo do reenvio.');
      const desatualizado = entradas.some(([k, v]) => {
        const ref = refDocumento(atual, k);
        return ref !== (v.ref || '') || (v.st === 'ok' && !ref) || (v.arquivo !== undefined && atual.d[k] !== v.arquivo);
      });
      if (desatualizado) return erro('Abra a conferência novamente ou peça o reenvio do documento indisponível.');
      const erros = [];
      const ret = mudar(
        id,
        podeConferir,
        r => {
          const registro = parecerAdm();
          r.docs = r.docs || {};
          r.docsPor = registro.por;
          r.docsEm = registro.em;
          entradas.forEach(([k, v]) => {
            r.docs[k] = { ...registro, st: v.st, motivo: v.st === 'erro' ? String(v.motivo || '').trim() : '', arquivo: r.d[k] };
            if (v.st === 'erro') erros.push(k);
          });
          return 'documentos conferidos' + (erros.length ? ' · reenvio pedido: ' + erros.join(', ') : ' · todos corretos');
        },
        LS.quemAdm()
      );
      if (ret.ok)
        erros.forEach(k =>
          mensagem('CR-07', ret.r, { o_que_falta: 'Reenvie o documento ' + nomeDoc(k) + ': ' + ret.r.docs[k].motivo }, k + '|' + ret.r.hist.length)
        );
      return ret;
    },
    // Reenvio individual do documento apontado pela ADM (único dado que o corretor muda em PERFIL COMPLETO).
    reenviarDoc(id, chave, arquivo, ref = '') {
      if (!arquivo || !D.DOCS.includes(chave)) return erro('Anexe o arquivo.');
      return mudar(
        id,
        r => docsParaReenviar(r).includes(chave),
        r => {
          r.d[chave] = arquivo;
          if (ref) (r.d.anexos ||= {})[chave] = ref;
          else if (r.d.anexos) delete r.d.anexos[chave];
          r.docs[chave] = { st: '', motivo: '', arquivo };
          return 'documento reenviado: ' + chave;
        },
        'Corretor'
      );
    },
    // Grid 7 · "Aprovar início de trabalhos": documentos conferidos → ATIVO (CR-18), data_ingresso e RN-20 no líder.
    aprovarInicio(id) {
      const r0 = B.obter(id);
      if (!r0) return erro('Cadastro não encontrado.');
      if (r0.status !== 'completo') return erro('Só para PERFIL COMPLETO – AGUARDANDO LIBERAÇÃO.');
      if (!docsAprovados(r0)) return erro('Confira e aprove todos os documentos antes de liberar o início dos trabalhos.');
      const ret = mudar(
        id,
        r => r.status === 'completo',
        r => {
          r.status = 'ativo';
          r.ativoEm = Date.now();
          r.data_ingresso = LS.hoje();
          return 'documentos aceitos · início dos trabalhos aprovado · data de ingresso ' + r.data_ingresso;
        },
        LS.quemAdm()
      );
      if (ret.ok) {
        sincronizarLider(ret.r.lider_id);
        mensagem('CR-18', ret.r, {}, String(ret.r.ativoEm));
      }
      return ret;
    },
    // Cadastrados · troca/alocação de liderança (ex.: subalterno da Rede realocado para um Líder). Respeita RN-19.
    realocar(id, { vinculo, lider_id = '', nota_adm = '' } = {}) {
      const r0 = B.obter(id);
      if (!r0) return erro('Cadastro não encontrado.');
      if (!['aprovado', 'completo', 'ativo', 'inativo'].includes(r0.status))
        return erro('Realocação só para corretores aprovados, ativos ou inativos.');
      if (!VINCULOS_OK.includes(vinculo)) return erro('Escolha uma das 3 opções de liderança.');
      if (!notaOk(nota_adm)) return erro('A nota para o líder tem no máximo 5 linhas (500 caracteres).');
      const novoId = vinculo === 'SUBALTERNO_LIDER' ? lider_id : vinculo === 'SUBALTERNO_REDE' ? D.REDE.id : '';
      if (novoId === r0.lider_id && vinculo === r0.vinculo) return erro('Esta já é a liderança do corretor.');
      let op = null;
      if (vinculo === 'SUBALTERNO_LIDER') {
        op = lideresDisponiveis(r0).find(x => x.id === lider_id);
        if (!op) return erro('Escolha um líder verificado ou ativo.');
        const incompleto = motivoEquipe(r0);
        if (incompleto) return erro(incompleto);
        if (op.livre <= 0 && r0.status !== 'inativo') return erro('A equipe de ' + op.nome + ' já está no limite de ' + op.capacidade + ' corretores (RN-19).');
      }
      const anterior = r0.lider_id;
      const ret = mudar(
        id,
        r => r.id === id,
        r => {
          const naEquipe = RESERVA_ST.includes(r.status);
          if (naEquipe && ehLider(novoId)) {
            const v = entrouNaEquipe(novoId, r, 'realocado pela ADM');
            if (!v.ok) return { erro: v.erro };
          }
          if (naEquipe && ehLider(anterior)) saiuDaEquipe(anterior, r, 'realocado pela ADM para ' + (novoId || 'sem líder'));
          r.lider_id = novoId;
          r.vinculo = vinculo;
          r.nota_adm = String(nota_adm || '').trim();
          return 'liderança trocada: ' + (anterior || 'sem líder') + ' → ' + (novoId || 'sem líder') + ' (' + vinculo + ')';
        },
        LS.quemAdm()
      );
      if (ret.ok) {
        sincronizarLider(anterior);
        sincronizarLider(novoId);
        const aviso = LS.mensagensPadrao.usar(D.AVISOS.realocado.codigo, { nome: nome(ret.r), codigo: id, nota: ret.r.nota_adm ? 'Nota da ADM: ' + ret.r.nota_adm : '' });
        if (ehLider(novoId))
          B.registrarMensagem({
            cod: aviso.codigo,
            titulo: aviso.titulo,
            tag: 'EQUIPE',
            texto: aviso.texto,
            para: 'Líder',
            reg: id,
            lider: novoId,
            evento: [id, 'realocacao', novoId, ret.r.hist.length].join('|')
          });
      }
      return ret;
    },
    // O líder remove o corretor da própria equipe (31/12/2026). O status não muda: ele fica sem líder até a ADM escolher outra liderança.
    // O motivo fica em `saidas` e no aviso da ADM. Não vai para o histórico, que o corretor também lê.
    removerDaEquipe(id, liderId, motivo) {
      motivo = String(motivo || '').trim();
      const r0 = B.obter(id);
      if (!r0 || !ehLider(liderId) || r0.lider_id !== liderId || !EQUIPE_ST.includes(r0.status)) return erro('Este corretor não está na sua equipe.');
      if (!motivo) return erro('Escreva o motivo da remoção.');
      if (motivo.length > LIMITE_MOTIVO.letras || motivo.split('\n').length > LIMITE_MOTIVO.linhas) return erro('O motivo tem no máximo ' + LIMITE_MOTIVO.linhas + ' linhas (' + LIMITE_MOTIVO.letras + ' letras).');
      const quem = nomeLider(r0);
      const ret = mudar(
        id,
        r => r.lider_id === liderId,
        r => {
          saiuDaEquipe(liderId, r, 'removido da equipe pelo líder · vaga liberada');
          Object.assign(r, { lider_id: '', vinculo: 'SEM_LIDER', nota_adm: '' });
          r.saidas = [...(r.saidas || []), { em: Date.now(), lider: liderId, nome: quem, motivo }];
          return 'saiu da equipe de ' + quem + ' (' + liderId + ')';
        },
        'Líder de vendas'
      );
      if (!ret.ok) return ret;
      sincronizarLider(liderId);
      const evento = 'saida' + ret.r.saidas.length;
      avisoAdm(ret.r, 'removidoAdm', { lider: quem, lider_codigo: liderId, motivo }, evento);
      const aviso = LS.mensagensPadrao.usar(D.AVISOS.removido.codigo, { nome: LS.primeiroNome(nome(ret.r)), lider: quem });
      B.registrarMensagem({ cod: aviso.codigo, titulo: aviso.titulo, tag: 'EQUIPE', texto: aviso.texto, para: 'Corretor', reg: id, evento: [id, evento].join('|') });
      return ret;
    },
    // Só dentro da ficha, com motivo. Sai da equipe (libera a vaga); reativar volta ao status anterior (respeita RN-19).
    inativar(id, motivo) {
      motivo = String(motivo || '').trim();
      if (!motivo) return erro('Escreva o motivo da inativação.');
      const ret = mudar(
        id,
        r => EQUIPE_ST.includes(r.status),
        r => {
          saiuDaEquipe(r.lider_id, r, 'corretor inativado · vaga liberada');
          r.antes = r.status;
          r.status = 'inativo';
          r.motivo = motivo;
          Object.assign(r, parecerAdm());
          return '';
        },
        LS.quemAdm(),
        motivo
      );
      if (ret.ok) sincronizarLider(ret.r.lider_id);
      return ret;
    },
    reativar(id, motivo) {
      motivo = String(motivo || '').trim();
      if (!motivo) return erro('Escreva o motivo da reativação.');
      const r0 = B.obter(id),
        L = lideres();
      if (r0 && L && ehLider(r0.lider_id)) {
        const lid = L.obter(r0.lider_id);
        const troque = ' Troque a liderança no botão "Liderança".';
        if (!lid || !['verificado', 'ativo'].includes(lid.status)) return erro('O líder deste corretor não está ativo.' + troque);
        if (ocupadas(r0.lider_id, r0.id) >= L.capacidade(lid)) return erro('A equipe do líder está completa (RN-19).' + troque);
      }
      const ret = mudar(
        id,
        r => r.status === 'inativo',
        r => {
          r.status = r.antes || 'aprovado';
          r.antes = '';
          r.motivo = '';
          const v = entrouNaEquipe(r.lider_id, r, 'corretor reativado');
          if (!v.ok) return { erro: v.erro + ' Troque a liderança no botão "Liderança".' };
          return 'cadastro reativado';
        },
        LS.quemAdm(),
        motivo
      );
      if (ret.ok) sincronizarLider(ret.r.lider_id);
      return ret;
    },
    // Mural (CR-11) · observação sigilosa à ADM (CR-16). Só a ADM vê; o corretor citado nunca vê.
    observacaoSigilosa(id, texto, autor) {
      texto = String(texto || '').trim();
      autor = String(autor || '').trim();
      if (!texto) return erro('Escreva a observação.');
      if (texto.length > 500) return erro('Use no máximo 500 caracteres.');
      if (!autor) return erro('Informe quem envia a observação.');
      const ret = mudar(
        id,
        r => r.status !== 'convidado',
        r => {
          r.observacoes = [...(r.observacoes || []), { autor, texto, em: LS.agora() }];
          return 'observação sigilosa recebida de ' + autor;
        },
        'Mural da rede'
      );
      if (ret.ok) mensagem('CR-16', ret.r, { autor, observacao: texto }, String(ret.r.observacoes.length));
      return ret;
    },
    // Aberturas de SPC e da conferência de documentos têm registro próprio.
    registrarAcesso(id, recurso) {
      const nomes = { SPC: 'abriu o resultado do SPC', DOCS: 'abriu os documentos anexos' };
      if (!nomes[recurso]) return erro('Recurso inválido.');
      return mudar(
        id,
        () => true,
        r => {
          r.acessos = r.acessos || [];
          r.acessos.push({ recurso, quem: LS.quemAdm(), em: LS.agora() });
          return nomes[recurso];
        },
        LS.quemAdm()
      );
    },
    // Lembretes por prazo (o job real é do backend; aqui roda ao abrir as telas). Cada lembrete sai uma vez por evento.
    //   CR-13: todo dia (12 h) por 5 dias enquanto o perfil não chega a 100%; no 5º dia avisa também a ADM e o líder.
    //   CR-04: espelha os lembretes da fila SPC (24 h e depois a cada 2 h).
    verificarPrazos(agora = Date.now()) {
      if (fila()) fila().verificarPrazos(agora);
      for (const r of B.lista()) {
        if (r.status === 'aprovado' && r.aprovadoEm && pct(r.d) < 100) {
          const dias = Math.min(DIAS_LEMBRETE, Math.floor((agora - r.aprovadoEm) / DIA));
          for (let n = 1; n <= dias; n++) mensagem('CR-13', r, {}, 'dia' + n, 'Corretor');
          if (dias >= DIAS_LEMBRETE) mensagem('CR-13', r, {}, 'aviso5', ['ADM interna', 'Líder']);
        }
        if (r.spc && r.spc.status === 'aguardando' && r.spc.pedido && fila()) {
          const q = fila().obter(r.spc.pedido);
          const n = q?.lembretes || 0;
          // O último avisado fica no cadastro: a lista de mensagens guarda só as 300 mais novas e não serve para saber o que já saiu.
          if (n > (r.spc.lembreteAvisado || 0)) {
            B.atualizar(r.id, x => (x.spc.lembreteAvisado = n));
            mensagem('CR-04', r, { lembrete: String(n), correspondente_id: q.correspondente_id }, q.id + ' l' + n);
          }
        }
      }
    },
    // Só no protótipo: adianta o relógio do cadastro (lembretes e 5 dias do perfil).
    simularTempo(id, horas) {
      if (!window.LS_PROTOTIPO) return erro('Disponível só no protótipo.');
      const ms = horas * HORA;
      const r = B.atualizar(id, x => {
        ['enviadoEm', 'aprovadoEm'].forEach(k => x[k] && (x[k] -= ms));
        if (x.spc && x.spc.enviadoEm) x.spc.enviadoEm -= ms;
      });
      if (!r) return erro('Cadastro não encontrado.');
      acoes.verificarPrazos();
      return { ok: true };
    }
  };
  const nomeDoc = k => (V.campos(D.etapas.findIndex(e => e.slug === 'documentos')).find(f => f.id === k) || { l: k }).l;
  // Resposta da fila de consultas (Correspondentes) → SPC do corretor.
  if (fila()) fila().aoResponder('corretores', q => acoes.receberSPC(q));
  // Resolve CRT-0000 (e o legado CR-0000) → nome e status (somente telas internas · ROLES-E-INTEGRACOES §3.4).
  LS.roles.fonte('CRT', cod => {
    const r = B.obter(LS.convite.normalizar(cod));
    return r ? { nome: nome(r), status: r.status, ativo: r.status === 'ativo' } : null;
  });
  // ---------- motivos de bloqueio e ações já feitas (regras, não desenho) ----------
  // A grade única da ADM mostra os botões sempre; o motivo aparece no clique ("Ação bloqueada"). Texto vazio = ação liberada.
  const em = (r, ...lista) => lista.includes(r.status);
  const ANALISE = ['pendente', 'verificacao', 'verificado'];
  const APOS_APROVAR = ['escolher_lider', 'aprovado', 'completo', 'ativo', 'inativo'];
  const bloqueio = {
    zap: r => (r.d.whatsapp ? '' : 'WhatsApp ainda não informado.'),
    // SPC: a ADM registra o resultado direto ou, se quiser, encaminha ao correspondente (decisão de 11/12/2026).
    spc: r => {
      if (!r.d.autoriza_consulta_cpf_creci) return 'A consulta de CPF precisa da autorização do corretor. Use Pedir ajuste para solicitar a autorização.';
      if (r.status === 'convidado') return 'O corretor ainda precisa enviar o cadastro.';
      if (r.status === 'falta') return 'Aguarde o corretor enviar a correção do cadastro.';
      return em(r, 'pendente', 'verificacao') && !feito.spc(r) ? '' : 'O SPC já foi registrado ou o cadastro não está em análise.';
    },
    creci: r => {
      if (em(r, ...ANALISE)) return '';
      if (r.status === 'convidado') return 'O corretor ainda precisa enviar o cadastro.';
      if (r.status === 'falta') return 'Aguarde o corretor enviar a correção do cadastro.';
      return 'O CRECI já foi consultado e o cadastro avançou.';
    },
    // A ADM aprova direto com o CRECI ATIVO; o SPC é opcional (decisão de 11/12/2026).
    aprovar: r => {
      if (em(r, ...ANALISE)) return motivoAprovacao(r);
      if (feito.aprovar(r)) return 'O cadastro já foi aprovado.';
      return em(r, 'convidado', 'falta') ? 'Aguarde o cadastro do corretor.' : 'Esta ação não se aplica ao status atual.';
    },
    lideranca: r => {
      if (em(r, ...APOS_APROVAR)) return '';
      return r.status === 'recusado'
        ? 'Reabra o cadastro antes de definir a liderança.'
        : 'A liderança é escolhida depois da aprovação do cadastro.';
    },
    liberar: r => {
      if (r.status === 'completo')
        return feito.conferir(r) ? '' : 'Confira e aprove todos os documentos antes de liberar o início dos trabalhos.';
      return feito.liberar(r)
        ? 'O corretor já foi liberado para iniciar os trabalhos.'
        : 'A liberação só fica disponível com o perfil completo e os documentos conferidos.';
    },
    falta: r => {
      if (r.status === 'falta') return 'Já existe um pedido de ajuste aguardando o corretor.';
      return em(r, ...ANALISE) ? '' : 'O pedido de ajuste é feito antes da aprovação do cadastro.';
    },
    // Encerrar, Recusar ou Inativar, conforme o status.
    encerrar: r => {
      if (r.status === 'recusado') return 'O cadastro já está recusado: use Reabrir.';
      return r.status === 'inativo' ? 'O corretor está inativo: use Reativar.' : '';
    },
    // Reabrir ou Reativar, conforme o status.
    recuperar: r => (em(r, 'recusado', 'inativo')
      ? ''
      : 'Só cadastros recusados podem ser reabertos e corretores inativos podem ser reativados.'),
    promover: r => {
      const p = promocao(r);
      if (p) return 'Já tem processo de líder: ' + p.id + '.';
      if (!lideres()) return 'Módulo Líderes não carregado.';
      return r.status === 'ativo' ? '' : 'Só um Corretor ATIVO pode ser promovido a Líder.';
    }
  };
  const feito = {
    spc: r => r.spc?.status === 'respondida',
    creci: r => !!r.creciVer?.resultado,
    aprovar: r => em(r, ...APOS_APROVAR),
    lideranca: r => !!r.vinculo,
    conferir: r => D.DOCS.some(k => r.d[k]) && docsAprovados(r),
    liberar: r => !!r.ativoEm || em(r, 'ativo', 'inativo'),
    falta: r => r.status === 'falta',
    encerrar: r => r.status === 'recusado',
    promover: r => !!promocao(r)
  };
  return {
    aguardaAdm: r => {
      // Documento recusado: a ADM só espera o corretor quando não resta mais nada para ela conferir.
      if (docsParaReenviar(r).length) return docsAConferir(r).length > 0 || (em(r, ...ANALISE) && r.creciVer?.resultado !== 'ATIVO');
      return esperaAdm(r);
    },
    // CONVIDADO: criou a conta e ainda está preenchendo; não conta como pendente da ADM (22/12/2026).
    grupoCadastro: r => (r.status === 'convidado' ? 'preenchendo' : LS.grupoCadastro(r.status, ['ativo'])),
    ...B,
    acoes,
    bloqueio,
    feito,
    usado,
    emailUsado,
    exemplo,
    pct,
    blocosFaltam,
    etapasFaltando,
    cadastroCompleto,
    nome,
    creci,
    cidade,
    bairros,
    ativos,
    lider,
    nomeLider,
    ocupadas,
    refazerEquipeExemplo,
    LIMITE_MOTIVO,
    ativosDaEquipe,
    equipe,
    motivoEquipe,
    lideresDisponiveis,
    fichaComercial,
    docsPendentes,
    docsAConferir,
    docsParaReenviar,
    podeConferir,
    refDocumento,
    docsAprovados,
    docsComErro,
    nomeDoc,
    atrasos,
    estacao,
    podeEnviarCpf,
    podeEnviarCreci,
    motivoAprovacao,
    esperaAdm,
    roles,
    promocao,
    novoCodigo,
    RESULTADO_SPC,
    DIA,
    HORA
  };
})();
