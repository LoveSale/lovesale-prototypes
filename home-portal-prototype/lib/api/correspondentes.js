/* Correspondentes Bancários · camada de dados do PROTÓTIPO (equivale a lib/api/correspondentes.ts).
   Aqui tudo fica no navegador (localStorage), separado dos outros módulos.
   No sistema real, cada função vira uma chamada à API (FastAPI) e nada sensível fica no navegador:
   senha só no servidor, dados bancários completos só para o financeiro, acesso registrado em log. */
window.ApiCorrespondentes = (() => {
  'use strict';
  const D = () => window.CorrespondentesDados;

  // ---------- dados fictícios iniciais (nenhum dado real) ----------
  const cpfTeste = LS.cpfTeste;
  const POR_ADM = 'Armando (ADM)';
  const dataEnvio = '03/12/2026';
  const dataCert = '04/12/2026 09:15';
  const enviado = 'Cadastro enviado (7 cadastros) · AGUARDANDO ANÁLISE';
  const HORA_MS = 3600000;
  const dataHora = ts => new Date(ts).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(',', '');
  // 'dd/mm/aaaa hh:mm' gravado no histórico → momento em milissegundos (0 quando não dá para ler).
  const momento = txt => {
    const [, dia, mes, ano, h = '12', min = '00'] = /^(\d{2})\/(\d{2})\/(\d{4})(?: (\d{2}):(\d{2}))?/.exec(String(txt || '')) || [];
    return ano ? Date.parse(ano + '-' + mes + '-' + dia + 'T' + h + ':' + min + ':00-03:00') : 0;
  };
  const enderecos = {
    Santos: ['11060-001', 'Avenida Ana Costa', 'Gonzaga'],
    'São Vicente': ['11310-080', 'Rua Frei Gaspar', 'Centro'],
    Guarujá: ['11410-160', 'Avenida Puglisi', 'Pitangueiras'],
    'Praia Grande': ['11701-000', 'Avenida Presidente Costa e Silva', 'Boqueirão'],
    'São Paulo': ['04023-002', 'Rua Borges Lagoa', 'Vila Clementino']
  };
  const base = (n, nome, cidade, extra = {}) => {
    const capital = cidade === 'São Paulo';
    const email = LS.primeiroNome(nome).toLowerCase() + '.teste@example.invalid';
    const cpf = cpfTeste(318452000 + n);
    const [cep, logradouro, bairro] = enderecos[cidade];
    return {
      nome_completo: nome,
      tipo_pessoa: 'Pessoa física (CPF)',
      cpf_cnpj: cpf,
      rg: '42.375.698-' + (n % 10),
      rg_orgao: 'SSP/SP',
      data_nascimento: 10 + n + '/05/1984',
      estado_civil: 'Casado(a)',
      nacionalidade: 'Brasileira',
      cep,
      logradouro,
      numero: String(100 + n),
      bairro,
      cidade,
      uf: 'SP',
      email,
      telefone: '(' + (capital ? '11' : '13') + ') 99812-44' + (10 + n),
      origem: 'Instagram',
      aceite_lgpd: true,
      aceite_whatsapp: true,
      forma_atuacao: D().FORMAS[1],
      anos_profissao: 4 + n + ' anos',
      certificado: D().CERTIFICADO_EXEMPLO,
      cidade_moradia: cidade,
      cidades_atuacao: capital ? 'São Paulo, Osasco' : [cidade, cidade === 'São Vicente' ? 'Santos' : 'São Vicente'].join(', '),
      emite_itbi: 'Sim',
      escritura_presencial: 'Sim',
      escritura_gov: 'Não',
      verifica_restricoes: 'Sim',
      bancos_correspondencia: ['Caixa Econômica Federal', 'Itaú'],
      equipe: D().EQUIPES[0],
      cadastrar_conta: 'Sim',
      banco: '104 · Caixa Econômica Federal',
      agencia: '0451',
      numero_conta: '000123' + (40 + n) + '-' + (n % 10),
      tipo_conta: 'Corrente',
      favorecido_nome: nome,
      favorecido_cpf_cnpj: cpf,
      chave_pix: email,
      modalidades: ['SBPE', 'MCMV'],
      faixa_valor: ['Até R$ 350 mil'],
      produtos: ['Consórcio'],
      aceite_consulta: true,
      declaracao_veracidade: true,
      ...extra
    };
  };
  const parecer = (motivo, em = dataCert) => ({ motivo, por: POR_ADM, em });
  // horas: há quanto tempo o cadastro foi enviado (prazo de 48 h). antigo: enviado antes do aceite do termo no cadastro 7.
  const semente = (n, nome, cidade, status, { cert = '', fin = 'conferir', d, correcao, desativacao, recusa, horas = 0, antigo = false, ...resto } = {}) => {
    const dados = base(n, nome, cidade, d);
    if (dados.certificado) dados.anexos = { certificado: 'exemplo' };
    const envio = horas ? dataHora(Date.now() - horas * HORA_MS) : dataEnvio + ' 08:50';
    if (!antigo) dados.assina_termo_servicos = { em: envio, versao: 'v2-prototipo', nome, documento: D().documento(dados) };
    const r = {
      id: 'COR-' + String(n).padStart(4, '0'),
      demonstracao: n,
      d: dados,
      status,
      cert,
      fin,
      criado: envio.slice(0, 10),
      enviadoEm: momento(envio),
      hist: [[envio, enviado]],
      ...resto
    };
    if (!antigo) r.contrato = { em: dados.assina_termo_servicos.em, versao: dados.assina_termo_servicos.versao };
    if (dados.comprovante_bancario) {
      dados.anexos = { ...dados.anexos, comprovante_bancario: 'exemplo' };
      if (cert === 'ok') Object.assign(r, { comprov: 'ok', comprovPor: POR_ADM, comprovEm: dataCert });
    }
    if (cert === 'ok') {
      r.certPor = POR_ADM;
      r.certEm = dataCert;
      r.hist.push([dataCert, 'Certificado conferido · ADM']);
    }
    if (['verificado', 'ativo', 'inativo'].includes(status)) {
      Object.assign(r, { aprovadoEm: '04/12/2026 15:10', aprovadoPor: POR_ADM });
      r.hist.push([r.aprovadoEm, 'Cadastro aprovado · ADM']);
    }
    if (correcao) {
      r.correcao = { etapas: [D().ETAPA.certificado], ...parecer(correcao) };
      r.hist.push([r.correcao.em, 'Correção pedida · ' + correcao]);
    }
    if (desativacao) {
      r.antes = 'ativo';
      r.desativacao = parecer(desativacao, '05/12/2026 17:30');
      r.hist.push([r.desativacao.em, 'Cadastro inativado · ' + desativacao]);
    }
    if (recusa) {
      r.recusa = parecer(recusa, '05/12/2026 11:20');
      r.hist.push([r.recusa.em, 'Cadastro recusado · ' + recusa]);
    }
    return r;
  };
  // Quem responde Não na mensagem da conta bancária fica sem estes dados.
  const SEM_CONTA = Object.freeze({
    cadastrar_conta: 'Não', banco: '', agencia: '', numero_conta: '', tipo_conta: '', favorecido_nome: '', favorecido_cpf_cnpj: '', chave_pix: ''
  });
  const SEMENTE = () => [
    semente(1, 'Paulo Henrique Duarte', 'Santos', 'ativo', {
      cert: 'ok',
      fin: 'conferido',
      d: {
        equipe: D().EQUIPES[1],
        assessores: [
          { nome: 'Lívia Barros Teixeira', cpf: cpfTeste(318453001), zap: '(13) 90000-2001', email: 'livia.teste@example.invalid' },
          { nome: 'Caio Fontes Araújo', cpf: cpfTeste(318453002), zap: '(13) 90000-2002', email: 'caio.teste@example.invalid' }
        ]
      },
      corretores: ['CRT-0001', 'CRT-0002', 'CRT-0003', 'CRT-0005'],
      sistemas: { caixa1: 'https://caixa1.example.invalid/', itau: 'https://itau.example.invalid/' },
      financiamentos: [
        { id: 'FIN-0002', corretor: 'CRT-0002', imovel: 'IM-2105', observacoes: 'Comprador vai usar FGTS na entrada.', em: '10/12/2026 14:05' },
        { id: 'FIN-0001', corretor: 'CRT-0001', imovel: 'IM-2101', observacoes: 'Aguardando a certidão atualizada do imóvel.', em: '08/12/2026 09:40' }
      ]
    }),
    semente(2, 'Renata Campos Vieira', 'São Vicente', 'verificado', { cert: 'ok', antigo: true }),
    semente(3, 'Marcos Antônio Lopes', 'Guarujá', 'corrigir', {
      fin: 'divergente',
      d: { certificado: '' },
      correcao: 'Anexe o certificado de correspondente para seguirmos com a verificação.'
    }),
    semente(4, 'Juliana Freitas Moraes', 'Praia Grande', 'concluido', { horas: 6 }),
    semente(5, 'Sérgio Batista Nunes', 'Santos', 'inativo', {
      cert: 'ok',
      fin: 'conferido',
      desativacao: 'O titular solicitou a retirada do cadastro após encerrar o atendimento como correspondente.'
    }),
    semente(6, 'Camila Mendes Ribeiro', 'São Paulo', 'concluido', { horas: 30, d: { certificado: '', comprovante_bancario: D().COMPROVANTE_EXEMPLO } }),
    semente(7, 'Eduardo Martins Azevedo', 'Santos', 'concluido', { horas: 55, cert: 'ok', d: { comprovante_bancario: D().COMPROVANTE_EXEMPLO } }),
    semente(8, 'Mirela Torres Nascimento', 'São Paulo', 'concluido', { horas: 20, cert: 'ok' }),
    semente(9, 'Rafael Gomes Peixoto', 'Praia Grande', 'verificado', { cert: 'ok', antigo: true }),
    semente(10, 'Patrícia Leite Machado', 'São Paulo', 'ativo', { cert: 'ok', fin: 'conferido', corretores: ['CRT-0001', 'CRT-0008'] }),
    semente(11, 'André Silveira Campos', 'Guarujá', 'ativo', { cert: 'ok', fin: 'conferido', corretores: ['CRT-0003', 'CRT-0008'] }),
    semente(12, 'Beatriz Costa Carvalho', 'São Paulo', 'inativo', {
      cert: 'ok',
      desativacao: 'A titular pediu o encerramento do cadastro porque deixou de prestar serviços de crédito.'
    }),
    semente(14, 'Lucas Prado Siqueira', 'São Vicente', 'recusado', { recusa: 'O certificado enviado pertence a outra pessoa e não foi substituído no prazo.' }),
    semente(15, 'Daniela Rios Amaral', 'Santos', 'ativo', { cert: 'ok', fin: 'sem_conta', d: { ...SEM_CONTA }, corretores: ['CRT-0001'] })
  ];

  // ---------- base comum do kit (lista, código sequencial, conta só com hash, mensagens) ----------
  const B = LS.criarApi({ ns: 'ls-correspondentes-v2', prefixo: LS.modulos.obter('correspondentes').sigla, semente: SEMENTE ,
    inicio: { dono: 'Correspondente', etapas: () => D().etapas } });
  const { gravarLista, atualizar, criarConta, entrar, mensagens, marcarLidas } = B;
  const versaoSemente = 5;
  const chaveSemente = 'semente-linha-producao';
  const ultimoCodigo = registros => Math.max(B.st.ler('seq', 0), ...registros.map(r => +r.id.split('-')[1] || 0), 15);

  // Mantém os códigos das cinco fichas antigas e qualquer ficha criada ou trabalhada manualmente.
  const migrarSementesAntigas = registros => {
    const jaUsados = new Set(registros.map(r => r.id));
    let maior = ultimoCodigo(registros);
    for (const exemplo of SEMENTE()) {
      const antigo = registros.find(r => r.id === exemplo.id && r.d.email === exemplo.d.email && r.d.cpf_cnpj === exemplo.d.cpf_cnpj);
      if (registros.some(r => r.demonstracao === exemplo.demonstracao)) continue;
      if (exemplo.demonstracao <= 5 && antigo) {
        antigo.demonstracao = exemplo.demonstracao;
        const reenviado = antigo.hist.some(([, evento]) => evento.startsWith('Correção enviada pelo correspondente'));
        if (!reenviado && antigo.d.certificado === D().CERTIFICADO_EXEMPLO && !antigo.d.anexos?.certificado) {
          (antigo.d.anexos ||= {}).certificado = 'exemplo';
        }
        const ultimo = antigo.hist.at(-1);
        if (antigo.cert === 'ok' && !antigo.certEm) {
          const conferido = antigo.hist.findLast(([, evento]) => evento === 'Certificado conferido · ADM');
          if (conferido) {
            antigo.certPor = 'ADM interna';
            antigo.certEm = conferido[0];
          } else if (antigo.hist.length <= 3 && [2, 5].includes(exemplo.demonstracao)) {
            // A semente anterior não registrava a conferência separadamente nestas duas fichas.
            antigo.certPor = exemplo.certPor;
            antigo.certEm = antigo.hist[1][0];
          }
        }
        if (exemplo.correcao && ultimo?.[1] === 'Falta informações: certificado · ADM' && antigo.correcao) {
          Object.assign(antigo.correcao, parecer(antigo.correcao.motivo, ultimo[0]));
        }
        if (exemplo.desativacao && ultimo?.[0] === '10/11/2026 17:30' && antigo.status === 'inativo') {
          antigo.desativacao = parecer(exemplo.desativacao.motivo, ultimo[0]);
        }
        continue;
      }
      if (jaUsados.has(exemplo.id) || +exemplo.id.split('-')[1] <= B.st.ler('seq', 0)) {
        exemplo.id = 'COR-' + String(++maior).padStart(4, '0');
      }
      jaUsados.add(exemplo.id);
      registros.push(exemplo);
    }
  };
  // ---------- PDF v13 (23/12/2026): de 4 etapas para 7 cadastros ----------
  // Respostas antigas passam para as opções novas. Vale para cadastros enviados e para rascunhos; pode rodar mais de uma vez.
  const TROCAS = {
    forma_atuacao: { 'Empresa correspondente': 0, 'Autônomo com CNPJ': 1, 'Autônomo com CPF': 1 },
    equipe: { 'Sozinho(a)': 0, 'Com assistentes': 1 }
  };
  // 24/12/2026: a faixa de valor virou lista, porque a pessoa pode atender mais de uma.
  const FAIXAS_ANTIGAS = { 'R$ 350 mil a R$ 1,5 mi': 1, 'Acima de R$ 1,5 mi': 2 };
  const faixasDe = valor => {
    if (Array.isArray(valor) || !valor) return valor || [];
    if (valor === 'Qualquer valor') return D().FAIXAS.slice();
    return [D().FAIXAS[FAIXAS_ANTIGAS[valor]] || valor];
  };
  const normalizar = d => {
    if (d.forma_atuacao === 'Autônomo com CNPJ' && d.cnpj_empresa && !d.cnpj) Object.assign(d, { tipo_pessoa: 'Pessoa jurídica (CNPJ)', cnpj: d.cnpj_empresa });
    const opcoes = { forma_atuacao: D().FORMAS, equipe: D().EQUIPES };
    for (const [campo, de] of Object.entries(TROCAS)) {
      if (Object.hasOwn(de, d[campo])) d[campo] = opcoes[campo][de[d[campo]]] || '';
    }
    if (d.faixa_valor !== undefined) d.faixa_valor = faixasDe(d.faixa_valor);
    // 24/12/2026: Home equity saiu das opções de produtos.
    if (Array.isArray(d.produtos)) d.produtos = d.produtos.filter(p => p !== 'Home equity');
    if (!d.cadastrar_conta && d.banco) d.cadastrar_conta = 'Sim';
    return d;
  };
  const ETAPAS_ANTIGAS = { 0: [0], 1: [1, 2, 3, 4], 2: [6], 3: [5, 6] };
  const migrarParaV13 = registros => {
    const exemplos = new Map(SEMENTE().map(r => [r.demonstracao, r]));
    for (const r of registros) {
      normalizar(r.d);
      const antigo = !r.enviadoEm;
      r.enviadoEm ||= momento(r.hist?.[0]?.[0] || r.criado);
      if (antigo && r.correcao?.etapas) {
        const soCertificado = r.cert === 'erro' || !r.d.certificado;
        r.correcao.etapas = [...new Set(r.correcao.etapas.flatMap(i => (i === 1 && soCertificado ? [D().ETAPA.certificado] : ETAPAS_ANTIGAS[i] || [])))].sort();
      }
      const exemplo = exemplos.get(r.demonstracao);
      if (!exemplo) continue;
      // Demonstrações: ganham o que a versão nova mostra (assinatura, prazo, corretores, financiamentos), sem mudar o andamento.
      if (exemplo.d.assina_termo_servicos && r.status !== 'verificado' && !r.d.assina_termo_servicos) {
        r.d.assina_termo_servicos = { ...exemplo.d.assina_termo_servicos, nome: r.d.nome_completo, documento: D().documento(r.d) };
        r.contrato ||= exemplo.contrato;
      }
      if (r.status === 'concluido') r.enviadoEm = exemplo.enviadoEm;
      for (const campo of ['corretores', 'sistemas', 'financiamentos', 'aprovadoEm', 'aprovadoPor']) if (exemplo[campo] && !r[campo] && r.status === exemplo.status) r[campo] = exemplo[campo];
    }
    for (const exemplo of exemplos.values()) {
      if (exemplo.demonstracao < 14 || registros.some(r => r.demonstracao === exemplo.demonstracao)) continue;
      if (registros.some(r => r.id === exemplo.id)) exemplo.id = 'COR-' + String(ultimoCodigo(registros) + 1).padStart(4, '0');
      registros.push(exemplo);
    }
  };
  const lista = () => {
    const registros = B.lista();
    const versao = B.st.ler(chaveSemente, 0);
    if (versao >= versaoSemente) return registros;
    if (versao === 4) {
      registros.forEach(r => normalizar(r.d));
      if (gravarLista(registros)) B.st.gravar(chaveSemente, versaoSemente);
      return registros;
    }
    if (!versao) migrarSementesAntigas(registros);
    migrarParaV13(registros);

    // Quem já conferiu a ficha inicial recebe uma nova demonstração uma única vez.
    const temExemplo = registros.some(
      r => r.demonstracao && r.status === 'concluido' && !docsOk(r) && r.d.certificado && r.d.anexos?.certificado === 'exemplo'
    );
    if (!temExemplo && !registros.some(r => r.demonstracao === 13)) {
      const exemplo = semente(13, 'Helena Ribeiro Prado', 'Santos', 'concluido', { horas: 2 });
      exemplo.id = 'COR-' + String(ultimoCodigo(registros) + 1).padStart(4, '0');
      registros.unshift(exemplo);
    }
    // Demonstração do comprovante bancário (versão 3): só completa exemplos ainda sem o arquivo.
    for (const n of [6, 7]) {
      const r = registros.find(x => x.demonstracao === n && x.status === 'concluido' && !x.d.comprovante_bancario);
      if (!r) continue;
      r.d.comprovante_bancario = D().COMPROVANTE_EXEMPLO;
      (r.d.anexos ||= {}).comprovante_bancario = 'exemplo';
      if (r.cert === 'ok') Object.assign(r, { comprov: 'ok', comprovPor: r.certPor, comprovEm: r.certEm });
    }
    if (gravarLista(registros)) B.st.gravar(chaveSemente, versaoSemente);
    return registros;
  };
  const obter = id => lista().find(r => r.id === id);
  const proximoCodigo = () => {
    lista();
    return B.proximoCodigo();
  };
  // CNPJ fictício com dígitos válidos, para o botão Preencher.
  const cnpjTeste = base => {
    let s = String(base).padStart(8, '0').slice(-8) + '0001';
    const pesos = [[5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2], [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]];
    for (const p of pesos) {
      const resto = p.reduce((soma, peso, i) => soma + peso * +s[i], 0) % 11;
      s += resto < 2 ? 0 : 11 - resto;
    }
    return LS.mascara('cnpj', s);
  };
  const docUsado = (doc, menosId) => lista().some(r => r.id !== menosId && [r.d.cpf_cnpj, r.d.cnpj].some(v => v && LS.dig(v) === doc));

  // ---------- mensagens (registro do que foi enviado) ----------
  function enviarMensagem(cod, r, para) {
    const m = D().MENSAGENS.find(x => x.id === cod);
    if (!m) return;
    const v = {
      nome_completo: r ? r.d.nome_completo : '',
      cod_correspondente: r ? r.id : '',
      cidade_moradia: r ? r.d.cidade_moradia : '',
      bancos_correspondencia: r ? (r.d.bancos_correspondencia || []).join(', ') : '',
      modalidades: r ? (r.d.modalidades || []).join(', ') : '',
      cidades_atuacao: r ? r.d.cidades_atuacao : '',
      link_acesso: '(link de acesso)',
      link_contrato: '(link do contrato)',
      link_grid_correspondentes: '(link do grid)',
      link_recuperar_senha: '(link de recuperação)',
      whatsapp_adm: '(13) 0000-0000'
    };
    v.motivo = (r?.recusa || r?.correcao)?.motivo;
    const texto = B.preencher(m.texto, v) + (m.destaque ? '\n\n' + m.destaque : '');
    B.registrarMensagem({ cod, tag: m.tag, titulo: m.titulo, texto, para: para || m.para, reg: r ? r.id : '' });
  }

  // ================= REGRAS: ações que mudam o cadastro =================
  // Usadas pela visão do usuário, pela visão de administrador (dashboard-adm) e pelas simulações do protótipo.
  // O certificado é obrigatório para aprovar. O comprovante bancário só existe em cadastros antigos e, quando enviado, precisa ser conferido.
  const docsOk = r => r.cert === 'ok' && (!r.d.comprovante_bancario || r.comprov === 'ok');
  const DOCUMENTOS = {
    certificado: { campo: 'cert', nome: 'Certificado', get etapa() { return D().ETAPA.certificado; } },
    comprovante_bancario: { campo: 'comprov', nome: 'Comprovante bancário', get etapa() { return D().ETAPA.conta; } }
  };
  const docsAConferir = r => Object.keys(DOCUMENTOS).filter(k => r.d[k] && r[DOCUMENTOS[k].campo] !== 'ok');
  // Documentos recusados que esperam o reenvio do correspondente: [{ id, etapa, motivo }].
  const docsComErro = r =>
    r.status !== 'corrigir'
      ? []
      : Object.entries(DOCUMENTOS)
          .filter(([, doc]) => r[doc.campo] === 'erro')
          .map(([id, doc]) => ({ id, etapa: doc.etapa, motivo: r.correcao?.docs?.[id] || r.correcao?.motivo || '' }));
  const podeEnviarComprovante = r => !!r.d.comprovante_bancario && r.comprov === 'ok' && !r.comprovEnvio && r.status !== 'inativo';
  // Estação da linha de produção. Convidado e Em cadastro vêm de quem ainda não enviou (emPreenchimento).
  const ESTACAO = { concluido: 'analise', corrigir: 'correcao', verificado: 'aprovado', ativo: 'aprovado' };
  const estacao = r => ESTACAO[r.status] || '';
  const emPreenchimento = () => LS.preenchimento.lista('correspondentes').map(e => ({ ...e, estacao: e.nome || e.etapa ? 'em_cadastro' : 'convidado' }));
  // Grid em que o cadastro aparece na ADM. Recusados e Inativos são grids separados (PDF v13, p. 30).
  const VISAO = { ativo: 'cadastrados', recusado: 'recusados', inativo: 'inativos' };
  const visao = r => (r.status === 'ativo' && !r.contrato ? 'pendentes' : VISAO[r.status] || 'pendentes');
  // Prazo de 48 h da ADM: conta do envio (ou do reenvio) e só corre enquanto o cadastro aguarda análise.
  const prazo = (r, agora = Date.now()) => {
    const horas = (agora - (r.enviadoEm || momento(r.criado))) / HORA_MS;
    const resta = D().PRAZO_ANALISE_H - horas;
    return { corre: r.status === 'concluido', horas, resta, vencido: r.status === 'concluido' && resta <= 0 };
  };
  const CORRETOR = id => D().CORRETORES.find(c => c.id === id);
  const corretoresDe = r => (r.corretores || []).map(CORRETOR).filter(Boolean);
  // Demonstração: quem é aprovado agora já recebe os corretores fictícios das cidades em que atua, para testar a área.
  const relacionarCorretores = r => {
    if (r.corretores?.length) return;
    const cidades = String(r.d.cidades_atuacao || '').split(/,\s*/);
    r.corretores = D().CORRETORES.filter(c => cidades.includes(c.cidade)).map(c => c.id);
  };
  const financiamentosDe = r =>
    (r.financiamentos || []).map(x => ({ ...x, corretor: CORRETOR(x.corretor) || { id: x.corretor, nome: x.corretor }, imovel: D().IMOVEIS.find(i => i.id === x.imovel) || { id: x.imovel } }));
  const erroCadastro = erro => ({ ok: false, erro });
  const mudar = (id, fn, txt) => {
    const registros = lista();
    const r = registros.find(x => x.id === id);
    if (!r) return erroCadastro('Cadastro não encontrado.');
    const em = LS.agora();
    const erro = fn(r, em);
    if (erro) return erroCadastro(erro);
    r.hist.push([em, txt]);
    return gravarLista(registros) ? { ok: true, cadastro: r } : erroCadastro('Não foi possível salvar o cadastro.');
  };
  // Guarda só o que vale para as respostas dadas: sem conta não há dados bancários; sozinho(a) não há assessores.
  const limpar = original => {
    const d = JSON.parse(JSON.stringify(original));
    if (d.cadastrar_conta === 'Não') Object.assign(d, SEM_CONTA);
    if (d.equipe !== D().EQUIPES[1]) delete d.assessores;
    return d;
  };
  const finInicial = d => {
    if (d.cadastrar_conta === 'Não') return 'sem_conta';
    return D().contaCompleta(d) ? 'conferir' : 'incompleta';
  };
  // Conta deixada para depois: a pessoa completa sem abrir correção, enquanto o financeiro ainda não tem o que conferir.
  const podeCompletarConta = r => ['concluido', 'verificado', 'ativo'].includes(r.status) && ['sem_conta', 'incompleta'].includes(r.fin);
  const contratoDe = d => ({ em: d.assina_termo_servicos.em, versao: d.assina_termo_servicos.versao });
  const comMotivo = (motivo, erro, fazer) => {
    const texto = String(motivo || '').trim();
    return texto ? fazer(texto) : erroCadastro(erro);
  };
  const gravarCorrecao = (r, etapas, motivo, em) => {
    r.status = 'corrigir';
    r.correcao = { etapas, ...parecer(motivo, em) };
  };
  const acoes = {
    // --- correspondente ---
    enviarCadastro(d) {
      const contato = B.erroContato(d);
      if (contato) return erroCadastro(contato);
      if (Object.keys(window.ValidacaoCorrespondentes?.aceites(d) || {}).length) return erroCadastro('Marque os termos obrigatórios do resumo.');
      if (!d.assina_termo_servicos?.em) return erroCadastro('Aceite os termos de prestação de serviços no cadastro 7.');
      d = limpar(LS.aceitesResumo.gravar(window.CorrespondentesDados.aceitesEnvio, d));
      lista();
      const id = B.codigoDoCadastro(d.email),
        l = lista();
      l.unshift({
        id,
        d,
        status: 'concluido',
        cert: '',
        fin: finInicial(d),
        criado: LS.hoje(),
        enviadoEm: Date.now(),
        contrato: contratoDe(d),
        hist: [[LS.agora(), enviado], [d.assina_termo_servicos.em, 'Termo de prestação de serviços aceito (' + d.assina_termo_servicos.versao + ')']]
      });
      gravarLista(l);
      enviarMensagem('Cód. 5', obter(id));
      enviarMensagem('Cód. 6', obter(id), 'ADM interna');
      return id;
    },
    completarConta(id, d) {
      return mudar(
        id,
        r => {
          if (!podeCompletarConta(r)) return 'A conta bancária já foi enviada para conferência.';
          r.d.cadastrar_conta = 'Sim';
          for (const campo of [...D().CAMPOS_CONTA, 'favorecido_cpf_cnpj']) r.d[campo] = d[campo] || '';
          r.fin = finInicial(r.d);
        },
        'Dados bancários atualizados pelo correspondente'
      );
    },
    reenviarCorrecao(id, d) {
      const contato = B.erroContato(d, id);
      if (contato) return erroCadastro(contato);
      const resultado = mudar(
        id,
        r => {
          if (r.status !== 'corrigir') return 'Este cadastro não está aguardando correção.';
          for (const [k, { campo }] of Object.entries(DOCUMENTOS)) {
            const igual = (r.d[k] || '') === (d[k] || '') && r.d.anexos?.[k] === d.anexos?.[k];
            if (r[campo] !== 'erro' && igual) continue;
            r[campo] = '';
            delete r[campo + 'Por'];
            delete r[campo + 'Em'];
            // Comprovante novo precisa ser conferido e enviado de novo ao financeiro.
            if (campo === 'comprov') delete r.comprovEnvio;
          }
          const conta = x => JSON.stringify(['cadastrar_conta', 'banco', 'agencia', 'numero_conta', 'tipo_conta', 'favorecido_nome', 'chave_pix'].map(k => x[k] || ''));
          const novo = limpar(d);
          if (conta(novo) !== conta(r.d)) r.fin = finInicial(novo);
          r.d = novo;
          if (novo.assina_termo_servicos?.em) r.contrato = contratoDe(novo);
          r.status = 'concluido';
          r.enviadoEm = Date.now();
          r.correcao = null;
        },
        'Correção enviada pelo correspondente · AGUARDANDO ANÁLISE'
      );
      if (resultado.ok) enviarMensagem('Cód. 9', resultado.cadastro, 'ADM interna');
      return resultado;
    },
    aceitarContrato(id, versao) {
      return mudar(
        id,
        (r, em) => {
          if (r.status !== 'verificado') return 'O cadastro precisa ser aprovado para aceitar o termo.';
          r.status = 'ativo';
          r.contrato = { em, versao };
          relacionarCorretores(r);
        },
        'Termo de prestação de serviços aceito (' + versao + ')'
      );
    },
    // Link do sistema de cada banco (Caixa 1, Caixa 2, Itaú, Bradesco, Santander). Vazio apaga o link.
    salvarSistema(id, sistema, link) {
      const alvo = D().SISTEMAS.find(s => s.v === sistema);
      const texto = String(link || '').trim();
      if (!alvo) return erroCadastro('Sistema não encontrado.');
      if (texto && !/^https:\/\/[^\s/@]+\.[^\s@]+$/i.test(texto)) return erroCadastro('Cole o endereço completo do sistema, começando com https://');
      return mudar(
        id,
        r => {
          if (r.status !== 'ativo') return 'Só o correspondente ativo pode cadastrar os sistemas.';
          r.sistemas = { ...r.sistemas, [sistema]: texto };
        },
        (texto ? 'Link do ' + alvo.nome + ' salvo' : 'Link do ' + alvo.nome + ' apagado') + ' pelo correspondente'
      );
    },
    salvarFinanciamento(id, { corretor, imovel, observacoes = '' }) {
      const texto = String(observacoes).trim();
      if (!corretor) return erroCadastro('Selecione o corretor.');
      if (!D().IMOVEIS.some(i => i.id === imovel)) return erroCadastro('Selecione o imóvel.');
      if (texto.length > 1500) return erroCadastro('Escreva até 1.500 letras nas observações.');
      const numeros = lista().flatMap(r => r.financiamentos || []).map(x => +x.id.split('-')[1] || 0);
      const codigo = 'FIN-' + String(Math.max(0, ...numeros) + 1).padStart(4, '0');
      const ret = mudar(
        id,
        (r, em) => {
          if (r.status !== 'ativo') return 'Só o correspondente ativo pode cadastrar financiamentos.';
          if (!(r.corretores || []).includes(corretor)) return 'Este corretor não está relacionado a você.';
          r.financiamentos = [{ id: codigo, corretor, imovel, observacoes: texto, em }, ...(r.financiamentos || [])];
        },
        'Financiamento ' + codigo + ' salvo pelo correspondente (' + corretor + ' · ' + imovel + ')'
      );
      return ret.ok ? { ...ret, codigo } : ret;
    },
    // --- ADM interna ---
    // resultado: { certificado | comprovante_bancario: { st, motivo, versao: { arquivo, ref }, disponivel } }
    conferirDocumentos(id, resultado = {}) {
      const itens = Object.entries(resultado)
        .filter(([k]) => Object.hasOwn(DOCUMENTOS, k))
        .map(([k, v]) => ({
          k,
          ...DOCUMENTOS[k],
          ...v,
          motivo: String(v.motivo || '').trim()
        }));
      if (!itens.length || itens.some(x => !['ok', 'erro'].includes(x.st))) return erroCadastro('Escolha Correto ou Erro.');
      if (itens.some(x => x.st === 'erro' && !x.motivo)) return erroCadastro('Escreva o motivo do erro.');
      if (itens.some(x => x.st === 'ok' && x.disponivel === false)) {
        return erroCadastro('Há arquivo sem conteúdo disponível. Aponte o erro para pedir o reenvio.');
      }
      const erros = itens.filter(x => x.st === 'erro');
      const historico = itens.map(x => x.nome + (x.st === 'ok' ? ' conferido' : ' com erro: ' + x.motivo)).join(' · ') + ' · ADM';
      const ret = mudar(
        id,
        (r, em) => {
          if (r.status !== 'concluido' || itens.some(x => !docsAConferir(r).includes(x.k))) {
            return 'O cadastro precisa ter documentos aguardando conferência.';
          }
          if (itens.some(x => x.versao && (r.d[x.k] !== x.versao.arquivo || r.d.anexos?.[x.k] !== x.versao.ref))) {
            return 'O documento mudou. Reabra a conferência para ver a versão atual.';
          }
          for (const x of itens) {
            r[x.campo] = x.st;
            if (x.st === 'ok') Object.assign(r, { [x.campo + 'Por']: LS.quemAdm(), [x.campo + 'Em']: em });
          }
          if (!erros.length) return;
          const motivo = erros.length === 1 ? erros[0].motivo : erros.map(x => x.nome + ': ' + x.motivo).join(' · ');
          gravarCorrecao(
            r,
            erros.map(x => x.etapa),
            motivo,
            em
          );
          // Motivo de cada documento, para a tela de correção do correspondente.
          r.correcao.docs = Object.fromEntries(erros.map(x => [x.k, x.motivo]));
        },
        historico
      );
      if (ret.ok && erros.length) enviarMensagem('Cód. 11', ret.cadastro);
      return ret;
    },
    conferirCertificado: (id, certificado) => acoes.conferirDocumentos(id, { certificado }),
    // Ação única da ADM: encaminha o comprovante já conferido à conferência do financeiro (Dependências › Dados bancários).
    enviarComprovante(id) {
      return mudar(
        id,
        (r, em) => {
          if (!podeEnviarComprovante(r)) return 'O comprovante precisa estar conferido e ainda não enviado.';
          r.comprovEnvio = { por: LS.quemAdm(), em, ts: Date.now() };
          if (r.fin === 'divergente') r.fin = 'conferir';
        },
        LS.quemAdm() + ' · enviou o comprovante bancário para a conferência do financeiro'
      );
    },
    pedirCorrecao(id, etapas, motivo) {
      const texto = String(motivo || '').trim();
      if (!Array.isArray(etapas) || !etapas.length || etapas.some(i => !Number.isInteger(i) || !D().etapas[i]) || !texto) {
        return erroCadastro('Escolha as etapas e escreva o motivo.');
      }
      const nomes = etapas.map(i => D().etapas[i].nome).join(', ');
      const ret = mudar(
        id,
        (r, em) => {
          if (bloqueio.falta(r)) return bloqueio.falta(r);
          gravarCorrecao(r, etapas, texto, em);
        },
        'Correção pedida (' + nomes + '): ' + texto + ' · ADM'
      );
      if (ret.ok) enviarMensagem('Cód. 11', ret.cadastro);
      return ret;
    },
    // Consulta SPC/Serasa do próprio correspondente, autorizada no cadastro 7. A ADM consulta e registra o resultado.
    registrarSpc(id, { resultado, pendencias = '' }) {
      const texto = String(pendencias).trim();
      if (!RESULTADO_SPC[resultado]) return erroCadastro('Escolha o resultado da consulta.');
      if (resultado === 'COM_RESTRICOES' && !texto) return erroCadastro('Com restrições, descreva as pendências.');
      return mudar(
        id,
        (r, em) => {
          if (bloqueio.spc(r)) return bloqueio.spc(r);
          r.spc = { resultado, pendencias: resultado === 'COM_RESTRICOES' ? texto : '', por: LS.quemAdm(), em };
        },
        'Consulta SPC/Serasa: ' + RESULTADO_SPC[resultado] + ' · ' + LS.quemAdm()
      );
    },
    aprovar(id) {
      const resultado = mudar(
        id,
        (r, em) => {
          const motivo = bloqueio.aprovar(r);
          if (motivo) return motivo;
          Object.assign(r, { status: r.contrato ? 'ativo' : 'verificado', aprovadoEm: em, aprovadoPor: LS.quemAdm() });
          if (r.contrato) relacionarCorretores(r);
        },
        'Cadastro aprovado · ' + LS.quemAdm()
      );
      if (!resultado.ok) return resultado;
      // Cadastro antigo, enviado sem aceitar o termo: recebe o termo e fica ativo depois do aceite.
      enviarMensagem(resultado.cadastro.status === 'ativo' ? 'Cód. 7' : 'Cód. 8', resultado.cadastro);
      return resultado;
    },
    recusar: (id, motivo) =>
      comMotivo(motivo, 'Escreva o motivo da recusa.', texto => {
        const resultado = mudar(
          id,
          (r, em) => {
            if (bloqueio.recusar(r)) return bloqueio.recusar(r);
            r.status = 'recusado';
            r.correcao = null;
            r.recusa = { motivo: texto, por: LS.quemAdm(), em };
          },
          'Cadastro recusado: ' + texto + ' · ' + LS.quemAdm()
        );
        if (resultado.ok) enviarMensagem('Cód. 12', resultado.cadastro);
        return resultado;
      }),
    // Volta para Pendentes com novo prazo de 48 h. O motivo da recusa continua no histórico.
    reabrir: id =>
      mudar(
        id,
        r => {
          if (r.status !== 'recusado') return 'Só cadastros recusados podem ser reabertos.';
          r.status = 'concluido';
          r.enviadoEm = Date.now();
          delete r.recusa;
        },
        'Cadastro reaberto · AGUARDANDO ANÁLISE · ' + LS.quemAdm()
      ),
    desativar: (id, motivo) =>
      comMotivo(motivo, 'Escreva o motivo da inativação.', texto => {
        const resultado = mudar(
          id,
          (r, em) => {
            if (bloqueio.inativar(r)) return bloqueio.inativar(r);
            r.antes = r.status;
            r.status = 'inativo';
            r.desativacao = { motivo: texto, por: LS.quemAdm(), em };
          },
          'Cadastro inativado: ' + texto + ' · ' + LS.quemAdm()
        );
        if (resultado.ok) enviarMensagem('Cód. 10', resultado.cadastro);
        return resultado;
      }),
    reativar: (id, motivo) =>
      comMotivo(motivo, 'Escreva o motivo da reativação.', texto =>
        mudar(
          id,
          r => {
            if (r.status !== 'inativo') return 'O cadastro precisa estar inativo.';
            r.status = r.antes || (r.contrato ? 'ativo' : 'verificado');
            delete r.desativacao;
          },
          'Cadastro reativado · Motivo: ' + texto + ' · ' + LS.quemAdm()
        )
      ),
    // --- ADM financeiro (independente da verificação) ---
    registrarAcessoBancario(id) {
      mudar(id, () => {}, 'Acesso aos dados bancários completos · financeiro');
    },
    conferirBancarios(id) {
      mudar(
        id,
        x => {
          x.fin = 'conferido';
        },
        'Dados bancários conferidos · financeiro'
      );
    },
    divergenciaBancaria(id, motivo) {
      mudar(
        id,
        x => {
          x.fin = 'divergente';
        },
        'Dados bancários divergentes: ' + motivo + ' · financeiro'
      );
    }
  };

  // Vitrine para os corretores (módulo Corretores): só correspondentes ATIVOS (verificados e com contrato aceito),
  // sem CPF/CNPJ, dados bancários ou documentos.
  const vitrine = () =>
    lista()
      .filter(r => r.status === 'ativo' && r.contrato)
      .map(r => ({
        id: r.id,
        nome: r.d.nome_completo,
        cidade: r.d.cidade_moradia + '/' + r.d.uf,
        cidades: r.d.cidades_atuacao,
        bancos: (r.d.bancos_correspondencia || []).join(', '),
        modalidades: (r.d.modalidades || []).join(', '),
        faixa: faixasDe(r.d.faixa_valor).join(' · '),
        servicos: [
          r.d.emite_itbi === 'Sim' ? 'ITBI' : '',
          r.d.escritura_presencial === 'Sim' ? 'Escritura presencial' : '',
          r.d.escritura_gov === 'Sim' ? 'Escritura via gov.br' : ''
        ].filter(Boolean)
      }));

  // ================= FILA COMPARTILHADA DE CONSULTAS (ROLES-E-INTEGRACOES §1, §5.1 a §5.3) =================
  // Um só lugar para os pedidos que chegam ao Correspondente Bancário:
  //   SPC-0000 · consulta SPC/Serasa de CPF  → Corretores (Passo 3A), Locatários, Compradores, Escreventes e Despachantes (aceite SPC do cadastro)
  //   CRD-0000 · pré-análise de crédito      → Investidores (credito_aprovado = Não + consentimento de consulta)
  // Sem consentimento do titular nenhum pedido entra na fila (LGPD). A grade mostra o CPF mascarado;
  // o CPF completo só aparece ao abrir o pedido para consultar, e esse acesso fica no histórico.
  // Prazo de 24 h por pedido (22/12/2026; antes 4 h); depois disso, um lembrete a cada 2 h (o job real é do backend; aqui roda ao abrir as telas).
  // Fica num armazenamento próprio (ls-consultas-v1) para ser o mesmo para todos os módulos.
  const FQ = LS.store('ls-consultas-v1'),
    HORA = 3600000,
    SLA_H = 24,
    LEMBRETE_H = 2;
  const TIPOS = Object.freeze({
    SPC: { prefixo: 'SPC', nome: 'Consulta SPC/Serasa', modulos: ['corretores', 'locatarios', 'compradores', 'escreventes', 'despachantes'] },
    CREDITO: { prefixo: 'CRD', nome: 'Pré-análise de crédito', modulos: ['investidores'] }
  });
  // status: aguardando (SPC e crédito) › analise (só crédito: EM ANÁLISE NO BANCO) › respondida | aprovado | negado | cancelada
  const ST_CONSULTA = Object.freeze({
    aguardando: { txt: 'AGUARDANDO CORRESPONDENTE', cor: 'amarelo' },
    analise: { txt: 'EM ANÁLISE NO BANCO', cor: 'azul' },
    respondida: { txt: 'RESPONDIDA', cor: 'verde' },
    aprovado: { txt: 'CRÉDITO APROVADO', cor: 'verde' },
    negado: { txt: 'CRÉDITO NEGADO', cor: 'vermelho' },
    cancelada: { txt: 'CANCELADA', cor: 'cinza' }
  });
  const RESULTADO_SPC = Object.freeze({ SEM_RESTRICOES: 'Sem restrições', COM_RESTRICOES: 'Possui restrições' });
  const qLista = () => FQ.ler('itens', []);
  const qGravar = l => FQ.gravar('itens', l);
  const qObter = id => qLista().find(x => x.id === id);
  const finalizada = x => ['respondida', 'aprovado', 'negado', 'cancelada'].includes(x.status);
  const aberta = (x, modulo, refId) => x.modulo === modulo && x.ref_id === refId && !finalizada(x);
  const qMudar = (id, fn) => {
    const l = qLista(),
      x = l.find(y => y.id === id);
    if (!x) return null;
    fn(x);
    return qGravar(l) ? x : null;
  };
  const qHist = (x, txt) => {
    x.hist = x.hist || [];
    x.hist.push([LS.agora(), txt]);
  };
  const qErro = erro => ({ ok: false, erro });
  // código sequencial por tipo (SPC-0001, CRD-0001), nunca reutilizado
  const qProximo = tipo => {
    const p = TIPOS[tipo].prefixo,
      seq = FQ.ler('seq', {});
    const usados = qLista()
      .filter(x => x.id.startsWith(p + '-'))
      .map(x => +x.id.split('-')[1] || 0);
    const n = Math.max(seq[p] || 0, ...usados) + 1;
    seq[p] = n;
    FQ.gravar('seq', seq);
    const id = p + '-' + String(n).padStart(4, '0');
    LS.marcarNovo('ls-consultas-v1', 'itens', id);
    return id;
  };
  const SUPERADMIN = { id: 'SUPERADMIN', nome: 'Superadmin (Armando · ADM)' };
  const correspondenteAtivo = id => {
    if (id === SUPERADMIN.id) return SUPERADMIN;
    const r = obter(id);
    return r && r.status === 'ativo' && r.contrato ? r : null;
  };
  const nomeCor = id => (id === SUPERADMIN.id ? SUPERADMIN.nome : obter(id).d.nome_completo);

  // O módulo de origem recebe a resposta por aqui (ex.: Locatários grava "Nada consta"/"Restrição").
  // Respostas dadas numa página onde o módulo de origem não está carregado são entregues quando ele se registrar.
  const ouvintes = {};
  const entregar = x => {
    const fn = ouvintes[x.modulo];
    if (!fn || x.entregue || !finalizada(x) || x.status === 'cancelada') return;
    try {
      if (fn(x)?.ok)
        qMudar(x.id, y => {
          y.entregue = true;
        });
    } catch (e) {
      // Mantém a resposta pendente para a próxima abertura da origem.
    }
  };
  // Avisos da fila: texto do catálogo de mensagens (D().AVISOS).
  const avisarFila = (tipo, x, para, reg = '', extras = {}) => {
    const m = LS.mensagensPadrao.usar(D().AVISOS[tipo].codigo,
      { pedido: x.id, tipo: TIPOS[x.tipo].nome, nome: x.nome, codigo: x.ref_id, prazo: SLA_H, correspondente: x.correspondente_nome, ...extras });
    B.registrarMensagem({ cod: m.codigo, tag: 'AVISOS', titulo: m.titulo, texto: m.texto, para, reg });
  };
  // Área do correspondente: só as consultas de SPC que a ADM escolheu para ele.
  const minha = (id, reg) => {
    const x = qObter(id);
    return x && reg && x.tipo === 'SPC' && x.correspondente_id === reg ? x : null;
  };

  const consultas = Object.freeze({
    TIPOS,
    STATUS: ST_CONSULTA,
    RESULTADO_SPC,
    SLA_H,
    LEMBRETE_H,
    lista: (filtro = () => true) => qLista().filter(filtro),
    obter: qObter,
    // Pedido aberto (ou o último) de um cadastro de origem.
    daOrigem: (modulo, refId) => qLista().find(x => x.modulo === modulo && x.ref_id === refId) || null,
    aoResponder(modulo, fn) {
      ouvintes[modulo] = fn;
      qLista().forEach(entregar);
    },
    // Depois de sincronizar a fila de outro navegador, entrega as respostas novas ao módulo de origem.
    entregarPendentes() {
      qLista().forEach(entregar);
    },

    // Novo pedido. Exige consentimento do titular e não abre dois pedidos do mesmo tipo para o mesmo cadastro.
    solicitar(p) {
      const { tipo, modulo, ref_id, nome, cpf, cidade = '', consentimento, solicitante = 'ADM interna', banco = '' } = p;
      const correspondente_id = p.correspondente_id || '';
      if (!TIPOS[tipo] || !TIPOS[tipo].modulos.includes(modulo)) return qErro('Tipo de consulta não atendido para este módulo.');
      if (!consentimento) return qErro('Sem o consentimento do titular, o CPF não pode ir para o correspondente.');
      if (!ref_id || !nome || !LS.valido.cpf(cpf)) return qErro('Informe o cadastro de origem, o nome e um CPF válido.');
      if (qLista().some(x => x.tipo === tipo && aberta(x, modulo, ref_id))) return qErro('Já existe um pedido aberto para este cadastro.');
      if (correspondente_id && !correspondenteAtivo(correspondente_id)) return qErro('Escolha um correspondente verificado e com contrato aceito.');
      const id = qProximo(tipo);
      const x = {
        id,
        tipo,
        modulo,
        ref_id,
        nome,
        cpf: LS.mascara('cpf', cpf),
        cidade,
        solicitante,
        banco,
        correspondente_id,
        correspondente_nome: correspondente_id ? nomeCor(correspondente_id) : p.correspondente_nome || '',
        consentimento: { em: LS.agora() },
        status: 'aguardando',
        solicitadoEm: Date.now(),
        lembretes: 0,
        entregue: false,
        hist: []
      };
      qHist(x, TIPOS[tipo].nome + ' pedida por ' + solicitante + ' (' + modulo + ' · ' + ref_id + ') · consentimento do titular registrado');
      if (!qGravar([x, ...qLista()])) return qErro('Não foi possível salvar o pedido neste navegador.');
      avisarFila('novoPedido', x, 'ADM interna');
      return { ok: true, id };
    },

    // Todo acesso a dado sensível do pedido (CPF completo, comprovante ou pendências) fica no histórico.
    registrarAcesso(id, quem = 'Correspondente', recurso = 'CPF completo exibido para consulta') {
      return qMudar(id, x => qHist(x, recurso + ' · ' + quem));
    },
    // Definir ou trocar o responsável é uma ação separada da resposta.
    definirResponsavel(id, correspondente_id) {
      const x = qObter(id);
      if (!x || finalizada(x)) return qErro('Este pedido já foi finalizado.');
      if (!correspondenteAtivo(correspondente_id)) return qErro('Escolha um correspondente verificado e com contrato aceito.');
      const salvo = qMudar(id, y => {
        Object.assign(y, { correspondente_id, correspondente_nome: nomeCor(correspondente_id) });
        qHist(y, 'Responsável definido: ' + y.correspondente_nome + ' · ' + LS.quemAdm());
      });
      if (!salvo) return qErro('Não foi possível salvar o responsável neste navegador.');
      if (salvo.tipo === 'SPC' && x.correspondente_id !== correspondente_id && correspondente_id !== SUPERADMIN.id) avisarFila('paraVoce', salvo, 'Correspondente', correspondente_id);
      return { ok: true };
    },
    // ---- área do correspondente (22/12/2026) ----
    // A lista sai sem o CPF completo e sem as pendências; o CPF aparece só ao abrir para consultar, e o acesso fica no histórico.
    minhas: reg => (reg ? qLista().filter(x => minha(x.id, reg) && x.status !== 'cancelada') : [])
      .map(({ cpf, hist, pendencias_texto, ...x }) => ({ ...x, cpfMascarado: LS.mascarar('cpf', cpf) })),
    abrirMinha(id, reg) {
      const x = minha(id, reg);
      if (!x) return qErro('Esta consulta não está com você.');
      if (x.status !== 'aguardando') return qErro('Esta consulta já foi respondida.');
      if (!correspondenteAtivo(reg)) return qErro('Só o correspondente verificado e com contrato aceito pode consultar.');
      const salvo = qMudar(id, y => qHist(y, 'CPF completo exibido para consulta · ' + nomeCor(reg)));
      return salvo ? { ok: true, consulta: salvo } : qErro('Não foi possível registrar o acesso neste navegador.');
    },
    responderMinha(id, reg, { resultado, pendencias_texto = '' }) {
      if (!minha(id, reg)) return qErro('Esta consulta não está com você.');
      const ret = consultas.responderSPC(id, { resultado, pendencias_texto, correspondente_id: reg });
      if (ret.ok) avisarFila('respondida', qObter(id), 'ADM interna', '', { resultado: RESULTADO_SPC[resultado] });
      return ret;
    },

    // Resposta SPC: "Sem restrições" ou "Possui restrições" + pendencias_texto.
    // Sem comprovante desde 11/12/2026: o registro guarda quem respondeu e quando (anexo é ignorado).
    responderSPC(id, { resultado, pendencias_texto = '', correspondente_id }) {
      const x = qObter(id),
        com = resultado === 'COM_RESTRICOES';
      if (!x || x.tipo !== 'SPC' || x.status !== 'aguardando') return qErro('Este pedido não está aguardando resposta.');
      if (!correspondenteAtivo(correspondente_id)) return qErro('Escolha o correspondente verificado que fez a consulta.');
      if (!RESULTADO_SPC[resultado]) return qErro('Escolha o resultado da consulta.');
      if (com && !pendencias_texto.trim()) return qErro('Com restrições, descreva as pendências.');
      const salvo = qMudar(id, y => {
        Object.assign(y, {
          status: 'respondida',
          resultado,
          pendencias_texto: com ? pendencias_texto.trim() : '',
          anexo: '',
          anexoRef: '',
          correspondente_id,
          correspondente_nome: nomeCor(correspondente_id),
          respostaEm: LS.agora()
        });
        qHist(y, 'Resposta: ' + RESULTADO_SPC[resultado] + ' · ' + y.correspondente_nome);
      });
      if (!salvo) return qErro('Não foi possível salvar a resposta neste navegador.');
      entregar(salvo);
      return { ok: true };
    },

    // Pré-análise de crédito: aguardando › EM ANÁLISE NO BANCO › CRÉDITO APROVADO (valor) ou NEGADO (motivo).
    enviarAoBanco(id, { banco, correspondente_id }) {
      const x = qObter(id);
      if (!x || x.tipo !== 'CREDITO' || x.status !== 'aguardando') return qErro('Este pedido não está aguardando a pré-análise.');
      if (!correspondenteAtivo(correspondente_id)) return qErro('Escolha o correspondente verificado responsável.');
      if (!String(banco || '').trim()) return qErro('Informe o banco da análise.');
      const salvo = qMudar(id, y => {
        Object.assign(y, { status: 'analise', banco: banco.trim(), correspondente_id, correspondente_nome: nomeCor(correspondente_id) });
        qHist(y, 'Pré-análise feita · enviado ao banco ' + y.banco + ' · ' + y.correspondente_nome);
      });
      return salvo ? { ok: true } : qErro('Não foi possível salvar o envio ao banco neste navegador.');
    },
    resultadoCredito(id, { aprovado, valor = '', motivo = '' }) {
      const x = qObter(id),
        v = String(valor).trim(),
        m = String(motivo).trim();
      if (!x || x.tipo !== 'CREDITO' || x.status !== 'analise') return qErro('Este pedido não está em análise no banco.');
      if (aprovado && !v) return qErro('Informe o valor aprovado.');
      if (!aprovado && !m) return qErro('Informe o motivo informado pelo banco.');
      const salvo = qMudar(id, y => {
        Object.assign(y, { status: aprovado ? 'aprovado' : 'negado', valor_aprovado: aprovado ? v : '', motivo: aprovado ? '' : m, respostaEm: LS.agora() });
        qHist(y, aprovado ? 'CRÉDITO APROVADO · ' + v : 'CRÉDITO NEGADO · ' + m);
      });
      if (!salvo) return qErro('Não foi possível salvar o resultado neste navegador.');
      entregar(salvo);
      return { ok: true };
    },

    // A ADM do módulo de origem registrou o resultado direto (caminho antigo): fecha o pedido aberto sem devolver de novo.
    fecharPelaOrigem(modulo, refId, texto) {
      const x = qLista().find(y => aberta(y, modulo, refId));
      if (!x) return null;
      return qMudar(x.id, y => {
        y.status = y.tipo === 'SPC' ? 'respondida' : /negad/i.test(texto) ? 'negado' : 'aprovado';
        y.entregue = true;
        y.respostaEm = LS.agora();
        qHist(y, 'Resultado registrado pela ADM do módulo de origem: ' + texto);
      });
    },
    cancelarPelaOrigem(modulo, refId, motivo) {
      const x = qLista().find(y => aberta(y, modulo, refId));
      return x
        ? qMudar(x.id, y => {
            y.status = 'cancelada';
            qHist(y, 'Pedido cancelado: ' + motivo);
          })
        : null;
    },

    // SLA: horas desde o pedido e situação do prazo.
    prazo(x, agora = Date.now()) {
      const h = (agora - x.solicitadoEm) / HORA;
      return { horas: h, atrasada: x.status === 'aguardando' && h >= SLA_H, resta: SLA_H - h };
    },
    // Lembretes: no fim das 24 h e depois a cada 2 h, para a ADM interna e para o correspondente escolhido.
    verificarPrazos(agora = Date.now()) {
      qLista().forEach(x => {
        if (x.status !== 'aguardando') return;
        const h = (agora - x.solicitadoEm) / HORA;
        if (h < SLA_H) return;
        const devidos = 1 + Math.floor((h - SLA_H) / LEMBRETE_H);
        if ((x.lembretes || 0) >= devidos) return;
        // Portal fechado por dias: sai só o lembrete mais recente, não um para cada 2 h que passaram (24/12/2026).
        const y = qMudar(x.id, z => {
          z.lembretes = devidos;
          qHist(z, 'Lembrete ' + devidos + ' · prazo de ' + SLA_H + ' h vencido');
        });
        if (!y) return;
        avisarFila('atrasada', x, 'ADM interna', '', { lembrete: devidos });
        if (x.correspondente_id && x.correspondente_id !== SUPERADMIN.id) avisarFila('atrasada', x, 'Correspondente', x.correspondente_id, { lembrete: devidos });
      });
    },
    reiniciar() {
      FQ.apagar('itens');
      FQ.apagar('seq');
    }
  });

  // ---------- motivos de bloqueio e ações já feitas (regras, não desenho) ----------
  // A grade única da ADM mostra os botões sempre; o motivo aparece no clique ("Ação bloqueada"). Texto vazio = ação liberada.
  const aprovado = r => ['verificado', 'ativo'].includes(r.status);
  const bloqueio = {
    zap: r => (r.d.telefone ? '' : 'WhatsApp não cadastrado.'),
    enviar: r => {
      if (!r.d.comprovante_bancario) return 'O correspondente não enviou comprovante bancário (opcional).';
      if (r.comprov !== 'ok') return 'Confira o comprovante antes de enviar ao financeiro.';
      if (r.comprovEnvio) return 'O comprovante já foi enviado ao financeiro.';
      return r.status === 'inativo' ? 'Cadastro inativo.' : '';
    },
    aprovar: r => {
      if (r.status === 'corrigir') return 'Aguarde o correspondente reenviar a correção.';
      if (aprovado(r)) return 'O cadastro já foi aprovado.';
      if (r.status !== 'concluido') return 'Só cadastros aguardando análise podem ser aprovados.';
      if (docsOk(r)) return '';
      if (!r.d.certificado) return 'O correspondente ainda não enviou o certificado. Use Pedir correção.';
      return 'Abra e confirme ' + (r.cert === 'ok' ? 'o comprovante bancário' : 'o certificado') + ' antes de aprovar.';
    },
    falta: r => {
      if (r.status === 'concluido') return '';
      return r.status === 'corrigir' ? 'Já existe um pedido de correção aguardando o reenvio.' : 'Só cadastros aguardando análise recebem pedido de correção.';
    },
    recusar: r => (['concluido', 'corrigir'].includes(r.status) ? '' : 'Só cadastros aguardando análise ou correção podem ser recusados.'),
    inativar: r => (aprovado(r) ? '' : 'Só cadastros aprovados podem ser inativados.'),
    certificado: r => (r.d.certificado ? '' : 'O correspondente ainda não enviou o certificado.'),
    spc: r => (r.d.aceite_consulta ? '' : 'O correspondente não autorizou a consulta SPC/Serasa.'),
    termo: r => (r.contrato ? '' : 'O termo ainda não foi aceito.'),
    conta: r => ({ sem_conta: 'O correspondente não cadastrou conta bancária.', incompleta: 'O correspondente ainda não completou a conta bancária.' })[r.fin] || '',
    // Financeiro
    comprovante: r => (r.d.comprovante_bancario ? '' : 'O correspondente não enviou comprovante bancário (é opcional).'),
    conferirBancarios: r => bloqueio.conta(r) || (r.fin === 'conferido' ? 'Dados já conferidos.' : ''),
    divergencia: r => bloqueio.conta(r) || (r.fin === 'divergente' ? 'Já marcado como divergente. Aguarde a correção.' : ''),
    // Fila de consultas: recebe o pedido, não o cadastro.
    definirQuem: x => (finalizada(x) ? 'Pedido já finalizado.' : ''),
    consultar: x => {
      if (finalizada(x)) return 'Pedido já finalizado. Abra o histórico para ver a resposta.';
      return x.correspondente_id ? '' : 'Defina quem vai responder antes de consultar.';
    },
    anexo: x => (x.anexo ? '' : 'Só quando há restrições (anexo obrigatório).')
  };
  const feito = {
    conferir: docsOk,
    enviar: r => !!r.comprovEnvio,
    aprovar: aprovado,
    falta: r => r.status === 'corrigir',
    reativar: r => (r.hist || []).some(h => /reativado/i.test(h[1] || ''))
  };
  return Object.freeze({
    aguardaAdm: r => r.status === 'concluido',
    grupoCadastro: r => LS.grupoCadastro(r.status, r.contrato ? ['ativo'] : []),
    estacao,
    visao,
    prazo,
    enviadoEm: r => dataHora(r.enviadoEm || momento(r.criado)),
    emPreenchimento,
    corretoresDe,
    financiamentosDe,
    normalizar,
    podeCompletarConta,
    docsOk,
    docsAConferir,
    docsComErro,
    podeEnviarComprovante,
    acoes,
    bloqueio,
    feito,
    vitrine,
    consultas,
    lembrarAdm: B.lembrarAdm,
    st: B.st,
    lista,
    gravarLista,
    obter,
    atualizar,
    proximoCodigo,
    docUsado,
    cnpjTeste,
    emailCadastroUsado: B.emailCadastroUsado,
    errosContato: B.errosContato,
    verificarContato: B.verificarContato,
    verificarEmailCadastro: B.verificarEmailCadastro,
    whatsappTeste: B.whatsappTeste,
    registrarConsultaFicha: B.registrarConsultaFicha,
    criarConta,
    entrar,
    mensagens,
    enviarMensagem,
    marcarLidas,
    cpfTeste,
    reiniciarTudo() {
      B.reiniciarTudo();
      B.st.apagar(chaveSemente);
      consultas.reiniciar();
    }
  });
})();
