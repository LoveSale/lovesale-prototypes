/* Love Sale · Suporte na área de trabalho (lib/api/suporte-area.js).
   Pedido de 19/12/2026: o botão SUPORTE de Minhas Mensagens abre uma página dentro da área de trabalho
   do usuário. Fluxo todo na tela: escolhe o atendimento, marca as opções (em cima), escreve assunto e mensagem (embaixo),
   envia, vê Meus pedidos e abre o pedido, com a CONVERSA (fórum, 29/12/2026) e o HISTÓRICO. Os dois lados respondem até a ADM concluir.
   Integração com a ADM: grava no MESMO estado do módulo app/suporte/ (chave lovesale_previa_suporte_v1, mesmo formato).
   Assim os pedidos aparecem nos grids da ADM (líder, T.I., gestor, ouvidoria), a ADM responde e a resposta volta para Meus pedidos.
   O usuário é registrado em S.usuarios (ex.: advogados:ADV-0105). Regras do módulo: protocolo SUP sequencial no suporte técnico,
   prazo de 48 h, denúncia sigilosa (o pedido guarda só o relato e o retorno; o nome fica fora do histórico), nada se apaga.
   SIMULAÇÃO: tudo fica só neste navegador (localStorage). Nenhum Zap, e-mail ou envio real. Dados fictícios.
   Se a gravação falhar, o envio é recusado com erro e nada é registrado (window.ApiSuporteArea). */
(() => {
  'use strict';
  const CHAVE = 'lovesale_previa_suporte_v1';
  const VERSAO_DADOS = 1;
  const MAX_ASSUNTO = 120;
  const MAX_TEXTO = 600;
  const H = 3600000;
  const VERSAO_APP = 'LoveSale app 0.9.0 (prévia)';
  const LIM = { prints: 3, provas: 3, printMB: 5, provaMB: 10 };

  // Módulos da Home (24/12/2026): os itens do menu lateral e das ferramentas rápidas de index.html, na mesma ordem e com os
  // mesmos nomes. Mudou lá, muda aqui (tests/suporte-area.test.cjs compara as duas listas).
  const MODULOS_HOME = Object.freeze([
    'Início', 'Área de trabalho', 'Comprar', 'Alugar', 'Cadastre-se', 'Captar Imóvel', 'Imóveis disponíveis', 'Propostas', 'Corretores',
    'Profissionais parceiros', 'Vistoriador site', 'Análise de clientes', 'Sobre Nós', 'Documentação', 'Fale Conosco', 'Suporte',
    'Enviar email', 'Simulador Caixa', 'Avaliação de imóveis', 'Regras de comissões', 'Lei do inquilinato', 'Redes sociais',
    'Calculadora imobiliária', 'ITBI', 'Mapas', 'Pontuação'
  ]);
  const MAX_OUTRO = 60;

  // Atendimentos: cada um pergunta uma coisa curta (opções em cima) antes do campo da mensagem.
  // outro: a opção que abre um campo de uma linha logo abaixo, para a pessoa escrever o nome.
  // falta: a frase do erro quando nenhuma opção foi escolhida, igual na área do usuário e na página pública.
  const ATENDIMENTOS = {
    lider: {
      nome: 'Líder de vendas',
      ico: '👥',
      sub: 'sem líder vinculado: vai à ADM',
      longo: 'Suporte do líder de vendas',
      pergunta: 'Quero a resposta por',
      opcoes: ['E-mail', 'Área de trabalho'],
      falta: 'Escolha como quer receber a resposta.',
      campo: 'resposta_por',
      textoCampo: 'pedido',
      status: 'ABERTO',
      anexo: 'documento'
    },
    tecnico: {
      nome: 'Suporte técnico do app',
      ico: '🛠️',
      sub: 'T.I. em até 48 horas',
      longo: 'Suporte técnico do aplicativo',
      pergunta: 'Nome do módulo com problemas técnicos',
      opcoes: [...MODULOS_HOME, 'Outro'],
      falta: 'Escolha o módulo com problema.',
      outro: { opcao: 'Outro', rotulo: 'Qual módulo?', dica: 'Escreva o nome do módulo' },
      emColunas: true,
      campo: 'modulo',
      textoCampo: 'descricao',
      status: 'ABERTO',
      anexo: 'print'
    },
    sugestao: {
      nome: 'Sugestões de melhorias',
      ico: '💡',
      sub: 'vai ao gestor',
      longo: 'Sugestão de melhoria',
      pergunta: 'Sobre qual parte da rede?',
      opcoes: ['App', 'Atendimento', 'Regras', 'Outra'],
      outro: { opcao: 'Outra', rotulo: 'Qual parte da rede?', dica: 'Escreva qual parte da rede' },
      campo: 'parte',
      textoCampo: 'sugestao',
      status: 'NOVA',
      anexo: ''
    },
    ouvidoria: {
      nome: 'Denúncia de condutas',
      ico: '🔒',
      sub: 'sigilosa',
      longo: 'Denúncia de condutas · sigilosa',
      pergunta: 'Prefiro o retorno por',
      opcoes: ['Zap', 'E-mail'],
      falta: 'Escolha como prefere o retorno: Zap ou E-mail.',
      campo: 'retorno',
      textoCampo: 'relato',
      status: 'NOVA',
      sigilo: true,
      anexo: 'prova'
    }
  };
  // Avisos que o módulo Mensagens ADM enviaria à ADM (simulados): mesmos códigos SU do módulo Suporte.
  const titulo = (codigo, original) => window.MensagensCodigos?.ler('suporte:' + codigo, { titulo: original }).titulo || original;
  const AVISO = {
    lider: { codigo: 'SU-02', get titulo() { return titulo('SU-02', 'NOVO PEDIDO DE SUPORTE'); }, para: 'ADM (usuário sem líder)', para_id: 'adm' },
    tecnico: { codigo: 'SU-05', get titulo() { return titulo('SU-05', 'NOVO PROTOCOLO TÉCNICO'); }, para: 'T.I.', para_id: 'ti' },
    sugestao: { codigo: 'SU-07', get titulo() { return titulo('SU-07', 'NOVA SUGESTÃO DE MELHORIA'); }, para: 'Gestor', para_id: 'gestor' },
    ouvidoria: { codigo: 'SU-09', get titulo() { return titulo('SU-09', 'NOVA OUVIDORIA · SIGILOSA'); }, para: 'Principal gestor', para_id: 'principal' }
  };

  const dois = n => String(n).padStart(2, '0');
  const dataHora = ts => {
    const d = new Date(ts);
    return dois(d.getDate()) + '/' + dois(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + dois(d.getHours()) + ':' + dois(d.getMinutes());
  };
  // Modelo do celular: no protótipo, o que o navegador informa. A versão do app vai em campos.versao.
  function aparelho() {
    const ua = navigator.userAgent;
    const so = /Android [\d.]+/.exec(ua)?.[0] || (/iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'Sistema não identificado');
    const nav = [['Edge', /Edg\/(\d+)/], ['Chrome', /Chrome\/(\d+)/], ['Firefox', /Firefox\/(\d+)/]].find(([, rx]) => rx.test(ua));
    return so + ' · ' + (nav ? nav[0] + ' ' + nav[1].exec(ua)[1] : /Safari/.test(ua) ? 'Safari' : 'navegador');
  }
  // "Outro" e "Outra" vão para o pedido junto com o que a pessoa escreveu.
  const comOutro = (opcao, outro) => opcao + ' · ' + String(outro).trim().slice(0, MAX_OUTRO);
  const uid = (papel, reg) => papel + ':' + reg;
  const ERRO_GRAVAR = 'Não foi possível gravar o pedido neste navegador (sem espaço ou bloqueado). Nada foi enviado. O seu texto continua na tela: tente de novo.';
  const ERRO_ANEXO = 'não foi possível guardar neste navegador (sem espaço ou bloqueado)';

  // ---------- estado compartilhado com app/suporte/ ----------
  function vazio() {
    return { v: VERSAO_DADOS, corretor_id: 'c1', perfil_adm: 'principal', seq_sup: 3, seq_id: 6, horas_extra: 0, pedidos: [], avisos: [], rascunhos: {}, notas: {}, usuarios: {} };
  }
  function lerBruto() {
    try {
      const st = JSON.parse(localStorage.getItem(CHAVE) || 'null');
      if (st && st.v === VERSAO_DADOS && Array.isArray(st.pedidos)) {
        st.avisos = st.avisos || [];
        st.usuarios = st.usuarios || {};
        return st;
      }
    } catch (e) {
      /* estado ilegível: começa limpo */
    }
    return vazio();
  }
  // Migração não destrutiva (19/12/2026): pedidos da primeira versão desta tela (chave ls-suporte-area-v1) passam para o estado
  // compartilhado com a ADM, uma única vez. A chave antiga fica intacta; só se marca que já foi migrada.
  const CHAVE_ANTIGA = 'ls-suporte-area-v1';
  const MARCA_MIGRADO = CHAVE_ANTIGA + ':migrado-v2';
  function migrarAntigos(original) {
    try {
      if (original.migrado_v2 || localStorage.getItem(MARCA_MIGRADO)) return original;
      const S = JSON.parse(JSON.stringify(original)); // trabalha numa cópia: se não gravar, o estado lido não muda
      const prefixo = CHAVE_ANTIGA + ':pedidos:';
      const chaves = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith(prefixo)) chaves.push(k);
      }
      if (!chaves.length) return original;
      chaves.forEach(k => {
        const [papel, reg] = k.slice(prefixo.length).split(':');
        let lista = [];
        try {
          lista = JSON.parse(localStorage.getItem(k) || '[]');
        } catch (e) {
          lista = [];
        }
        lista.slice().reverse().forEach(antigo => converterAntigo(S, papel, reg, antigo));
      });
      // O marcador vai dentro do próprio estado, na mesma gravação dos pedidos: se a gravação falhar, nada é importado pela metade.
      S.migrado_v2 = true;
      if (!gravar(S)) return original;
      try {
        localStorage.setItem(MARCA_MIGRADO, '1');
      } catch (e) {
        /* o marcador principal já está no estado gravado */
      }
      return S;
    } catch (e) {
      /* sem migrar agora: tenta de novo na próxima leitura */
    }
    return original;
  }
  function converterAntigo(S, papel, reg, a) {
    const def = ATENDIMENTOS[a.tipo];
    if (!def || !a.opcao) return; // opção que saiu da tela depois (ex.: Zap) continua no pedido antigo
    const id = uid(papel, reg);
    const nome = a.de || (S.usuarios[id] || {}).nome || reg;
    S.usuarios[id] = S.usuarios[id] || { id, nome, cidade: 'Rede Love Sale · ' + papel, lider: '' };
    S.seq_id += 1;
    const ts = a.em || Date.now();
    const campos = { assunto: a.assunto, [def.campo]: a.opcao, [def.textoCampo]: a.texto };
    if (a.tipo === 'tecnico') Object.assign(campos, { aparelho: 'Navegador · área de trabalho', versao: VERSAO_APP });
    const p = { id: 'P-' + String(S.seq_id).padStart(4, '0'), tipo: a.tipo, corretor_id: id, criado_ts: ts, campos, anexos: [], termos: {}, respostas: [], historico: [], resolvido: '', status: def.status };
    if (a.tipo === 'tecnico') {
      S.seq_sup += 1;
      p.protocolo = 'SUP-' + String(S.seq_sup).padStart(4, '0');
      p.prazo_desde = ts;
    }
    if (a.tipo === 'lider') p.lider_id = '';
    p.historico.push({ ts, quem: def.sigilo ? '(sigiloso)' : nome, acao: 'Pedido trazido da versão anterior desta tela (antigo protocolo ' + a.id + ')' });
    S.pedidos.push(p);
    aviso(S, a.tipo, p, nome);
  }
  // Regulariza pedidos já importados antes da correção: sugestão e denúncia pendentes nascem como NOVA (a ADM só responde NOVA ou EM ANÁLISE).
  function regularizarStatus(S) {
    let mudou = false;
    S.pedidos.forEach(p => {
      if ((p.tipo === 'sugestao' || p.tipo === 'ouvidoria') && p.status === 'ABERTO' && !p.respostas.length && String(p.corretor_id).includes(':')) {
        p.status = 'NOVA';
        mudou = true;
      }
    });
    if (mudou) gravar(S);
    return S;
  }
  const ler = () => regularizarStatus(migrarAntigos(lerBruto()));
  function gravar(S) {
    try {
      localStorage.setItem(CHAVE, JSON.stringify(S));
      return true;
    } catch (e) {
      return false;
    }
  }
  const agora = S => Date.now() + (S.horas_extra || 0) * H;
  const dono = (p, papel, reg) => p.corretor_id === uid(papel, reg);

  // ---------- anexos: o pedido leva nome, tamanho e ref; o arquivo fica no guardador do Kit (ls-anexos, só neste navegador) ----------
  const arquivoLocal = (modo, operacao) =>
    new Promise((resolve, reject) => {
      const abrir = indexedDB.open('ls-anexos', 1); // o mesmo de lib/kit/ls-campos.js
      abrir.onupgradeneeded = () => abrir.result.createObjectStore('arquivos');
      abrir.onerror = () => reject(abrir.error);
      abrir.onsuccess = () => {
        const db = abrir.result;
        const tx = db.transaction('arquivos', modo);
        const pedido = operacao(tx.objectStore('arquivos'));
        tx.oncomplete = () => {
          db.close();
          resolve(pedido.result);
        };
        tx.onabort = () => {
          db.close();
          reject(tx.error);
        };
      };
    });
  // Sem espaço ou bloqueado: devolve '' e a tela recusa o arquivo (ERRO_ANEXO).
  async function guardarAnexo(file) {
    try {
      const ref = crypto.randomUUID();
      await arquivoLocal('readwrite', store => store.add(file, ref));
      return ref;
    } catch (e) {
      return '';
    }
  }
  const apagarAnexo = ref => (ref ? arquivoLocal('readwrite', store => store.delete(ref)).catch(() => {}) : Promise.resolve());
  // PDF, foto e texto abrem em outra aba; os demais (Word, SVG) são baixados. Devolve false se o arquivo não está neste navegador.
  const ABRE = /^(application\/pdf|image\/(png|jpe?g|gif|webp|bmp)|text\/plain)$/;
  async function abrirAnexo(ref, tipo = '') {
    const aba = ABRE.test(tipo) ? window.open('', '_blank') : null; // já no clique: depois da espera o navegador bloquearia
    let file = null;
    try {
      file = ref ? await arquivoLocal('readonly', store => store.get(ref)) : null;
    } catch (e) {
      /* tratado abaixo */
    }
    if (!file) {
      aba?.close();
      return false;
    }
    const url = URL.createObjectURL(file);
    if (aba) aba.location.href = url;
    else {
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      a.click();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
    return true;
  }
  function validarAnexos(tipo, arquivos, atuais = []) {
    const regra = ATENDIMENTOS[tipo]?.anexo;
    const aceitos = [];
    const recusados = [];
    if (!regra) return { aceitos, recusados: arquivos.map(a => a.name + ': este atendimento não leva anexo') };
    const print = regra === 'print';
    const max = print ? LIM.prints : LIM.provas;
    const maxMB = print ? LIM.printMB : LIM.provaMB;
    arquivos.forEach(f => {
      if (atuais.length + aceitos.length >= max) return recusados.push(f.name + ': limite de ' + max + ' arquivos');
      const imagem = /^image\//.test(f.type || '');
      if (!(print ? imagem : imagem || /\.(pdf|docx?|txt)$/i.test(f.name))) return recusados.push(f.name + ': ' + (print ? 'só imagem (print da tela)' : 'use imagem, PDF, Word ou texto'));
      if (!f.size) return recusados.push(f.name + ': arquivo vazio');
      if (f.size > maxMB * 1024 * 1024) return recusados.push(f.name + ': maior que ' + maxMB + ' MB');
      aceitos.push({ nome: f.name, tam: f.size, tipo: f.type || 'arquivo', mini: '' });
    });
    return { aceitos, recusados };
  }

  // ---------- envio ----------
  function aviso(S, tipo, p, nomeCompleto) {
    const a = AVISO[tipo];
    const sigilo = tipo === 'ouvidoria';
    const texto = (sigilo ? 'Novo pedido de ouvidoria. ' : 'Pedido de ' + nomeCompleto + ': ') + '"' + p.campos[ATENDIMENTOS[tipo].textoCampo] + '"' + (p.protocolo ? ' · ' + p.protocolo : '');
    S.avisos.push({
      id: 'A-' + (S.avisos.length + 1),
      codigo: a.codigo,
      ts: p.criado_ts,
      pedido_id: p.id,
      canal: 'Área de trabalho',
      lido: false,
      titulo: a.titulo,
      texto,
      sigilo,
      para: a.para,
      para_id: a.para_id
    });
  }
  // Tudo o que falta no pedido, na ordem da tela: { campo: frase }.
  function errosDoPedido({ tipo, opcao, outro = '', assunto, texto }) {
    const a = ATENDIMENTOS[tipo];
    if (!a) return { tipo: 'Escolha o atendimento.' };
    const erros = {};
    if (!a.opcoes.includes(opcao)) erros.opcao = a.falta || 'Escolha uma opção.';
    else if (a.outro?.opcao === opcao && !String(outro).trim()) erros.outro = a.outro.dica + '.';
    if (!String(assunto || '').trim()) erros.assunto = 'Escreva o assunto.';
    if (!String(texto || '').trim()) erros.texto = 'Descreva o seu pedido.';
    return erros;
  }
  // Valida e grava. Devolve { erro, campo, erros } quando falta algo ou a gravação falha (erro e campo são o primeiro), ou { pedido }.
  function enviar(papel, reg, { tipo, opcao, outro = '', assunto, texto, nome = '', anexos = [] }) {
    const erros = errosDoPedido({ tipo, opcao, outro, assunto, texto });
    const [campo] = Object.keys(erros);
    if (campo) return { erro: erros[campo], campo, erros };
    const a = ATENDIMENTOS[tipo];
    const abreCampo = a.outro?.opcao === opcao;
    const t = assunto.trim();
    const m = texto.trim();
    const S = ler();
    const id = uid(papel, reg);
    const nomeUsuario = nome || reg;
    S.usuarios[id] = { id, nome: nomeUsuario, cidade: 'Rede Love Sale · ' + papel, lider: '' };
    S.seq_id += 1;
    const ts = agora(S);
    const sigilo = !!a.sigilo;
    const campos = { assunto: t.slice(0, MAX_ASSUNTO), [a.campo]: abreCampo ? comOutro(opcao, outro) : opcao, [a.textoCampo]: m.slice(0, MAX_TEXTO) };
    if (tipo === 'tecnico') Object.assign(campos, { aparelho: aparelho(), versao: VERSAO_APP });
    const p = {
      id: 'P-' + String(S.seq_id).padStart(4, '0'),
      tipo,
      corretor_id: id,
      criado_ts: ts,
      campos,
      anexos: (a.anexo ? anexos : []).slice(0, LIM.prints),
      termos: {},
      respostas: [],
      historico: [],
      resolvido: '',
      status: a.status
    };
    const quem = sigilo ? '(sigiloso)' : nomeUsuario;
    if (tipo === 'lider') {
      p.lider_id = '';
      p.historico.push({ ts, quem, acao: 'Pedido enviado (SU-02)' });
    }
    if (tipo === 'tecnico') {
      S.seq_sup += 1;
      p.protocolo = 'SUP-' + String(S.seq_sup).padStart(4, '0');
      p.prazo_desde = ts;
      p.historico.push({ ts, quem, acao: 'Protocolo ' + p.protocolo + ' aberto (SU-05 à T.I.)' });
    }
    if (tipo === 'sugestao') p.historico.push({ ts, quem, acao: 'Sugestão enviada ao gestor (SU-07)' });
    if (tipo === 'ouvidoria') p.historico.push({ ts, quem, acao: 'Ouvidoria enviada ao principal gestor (SU-09)' });
    S.pedidos.push(p);
    aviso(S, tipo, p, nomeUsuario);
    if (!gravar(S)) return { erro: ERRO_GRAVAR, campo: 'gravar', erros: { gravar: ERRO_GRAVAR } };
    return { pedido: p };
  }

  // ---------- consulta ----------
  // Histórico já gravado com "(grid 6)" ou com a pergunta antiga "Resolveu?": muda só o que aparece, sem mexer no dado (29/12/2026).
  const acaoVisivel = acao => String(acao || '')
    .replace(/(SU-11 à T\.I\. e ADM) \(grid 6\)$/, '$1')
    .replace(/^Resolveu\? (?:SIM|NÃO) · pedido/, 'Pedido');
  // O que é só da equipe fica no pedido, mas nunca sai daqui para quem pediu: as mensagens do ADMIN ao líder e as observações
  // do líder ou do gestor para a T.I. (campos.obs).
  const semOQueEDaEquipe = ({ mensagens_lider, ...p }) => {
    const { obs, ...campos } = p.campos;
    return { ...p, campos };
  };
  const listar = (papel, reg) => ler().pedidos.filter(p => dono(p, papel, reg)).map(semOQueEDaEquipe).sort((a, b) => b.criado_ts - a.criado_ts);
  const obter = (papel, reg, id) => listar(papel, reg).find(p => p.id === id) || null;
  const naoLidos = (S, papel, reg) => S.avisos.filter(a => a.codigo === 'SU-10' && a.para_id === uid(papel, reg) && !a.lido);
  const idsComRespostaNova = (papel, reg) => new Set(naoLidos(ler(), papel, reg).map(a => a.pedido_id));
  const naoLidas = (papel, reg) => naoLidos(ler(), papel, reg).length;
  function marcarLidos(papel, reg, id) {
    const S = ler();
    let mudou = false;
    S.avisos.forEach(a => {
      if (a.pedido_id === id && a.codigo === 'SU-10' && a.para_id === uid(papel, reg) && !a.lido) {
        a.lido = true;
        mudou = true;
      }
    });
    if (mudou) gravar(S);
  }

  // ---------- conversa do chamado (29/12/2026): a mesma regra vale aqui e em app/suporte/ ----------
  const CONCLUIDO = 'CONCLUÍDO';
  const ERRO_CONCLUIDO = 'Este chamado foi concluído e não recebe mais respostas.';
  // Os pedidos fechados antes (FECHADO e FECHADA) valem como concluídos, sem mudar o que está gravado.
  const concluido = p => /^(FECHAD[OA]|CONCLUÍDO)$/.test(p.status);
  const statusVisivel = p => (concluido(p) ? CONCLUIDO : p.status);
  // Cor do selo: uma regra só para a ADM, a página pública e a área do usuário.
  const corStatus = st => (/RESPOND/.test(st) ? 's-verde' : st === CONCLUIDO ? 's-cinza' : /ATENDIMENTO|ANÁLISE|ENCAMINHADO|ENVIADA/.test(st) ? 's-amarelo' : 's-azul');
  const daEquipe = r => r.de !== 'pedinte';
  const temResposta = p => p.respostas.some(daEquipe);
  // Relógio da prévia adiantado e depois zerado: a mensagem nova continua no fim da conversa.
  const horaNaConversa = (p, ts) => Math.max(ts, p.criado_ts, ...p.respostas.map(r => r.ts), ...(p.mensagens_lider || []).map(r => r.ts));
  const NOMES_PAPEL = {
    advogados: 'Advogado',
    correspondentes: 'Correspondente',
    fotografos: 'Fotógrafo',
    investidores: 'Investidor',
    locatarios: 'Locatário',
    compradores: 'Comprador',
    lideres: 'Líder de vendas',
    administradoras: 'Administradora',
    escreventes: 'Escrevente',
    despachantes: 'Despachante'
  };
  const papelDoPedinte = p => NOMES_PAPEL[String(p.corretor_id).split(':')[0]] || 'Corretor';
  // Mensagens na ordem: o pedido e depois as respostas. nome: de quem pediu; origem: o pedido que gerou este protocolo.
  // paraEquipe: só as telas da ADM pedem; mostra também as observações do líder para a T.I., que quem pediu não vê.
  function conversa(p, nome, origem = null, paraEquipe = false) {
    const c = p.campos;
    const pedinte = { quem: nome, papel: papelDoPedinte(p), equipe: false };
    const lista = [];
    if (p.origem_id) {
      const quem = p.historico[0]?.quem || 'Líder';
      if (c.pedido_original) lista.push({ ...pedinte, ts: origem?.criado_ts || p.criado_ts, texto: c.pedido_original });
      const texto = (c.problema || c.descricao || '') + (paraEquipe && c.obs ? '\nMais observações: ' + c.obs : '');
      lista.push({ quem, papel: /^Líder/.test(quem) ? 'Líder' : 'Gestor', equipe: true, ts: p.criado_ts, texto });
    } else lista.push({ ...pedinte, ts: p.criado_ts, texto: c.pedido || c.descricao || c.problema || c.sugestao || c.relato || '' });
    lista[0].inicio = true;
    const respostas = p.respostas.map(r => (daEquipe(r) ? { ...r, equipe: true } : { ...r, ...pedinte }));
    return lista.concat(respostas.sort((a, b) => a.ts - b.ts));
  }
  // Resposta de quem pediu, no estado S: o pedido volta para a equipe. No suporte técnico, as 48 h só recomeçam
  // se a última mensagem era da equipe: cobrar de novo, sem ninguém ter respondido, não tira o protocolo do atraso.
  function receberResposta(S, p, texto, nome, agoraTs) {
    if (concluido(p)) return { erro: ERRO_CONCLUIDO };
    const t = String(texto || '').trim();
    if (!t) return { erro: 'Escreva a sua resposta.', campo: 'resposta' };
    const ts = horaNaConversa(p, agoraTs);
    const quem = p.tipo === 'ouvidoria' ? '(sigiloso)' : nome;
    const ultima = p.respostas.at(-1);
    const recomeca = p.tipo === 'tecnico' && !!ultima && daEquipe(ultima);
    p.respostas.push({ ts, quem, papel: papelDoPedinte(p), de: 'pedinte', texto: t.slice(0, MAX_TEXTO) });
    p.status = ATENDIMENTOS[p.tipo].status;
    p.resolvido = '';
    if (recomeca) p.prazo_desde = agoraTs;
    p.historico.push({ ts, quem, acao: 'Resposta de quem pediu · status ' + p.status + (recomeca ? ' (prazo de 48 h recomeça)' : '') });
    S.avisos.forEach(a => {
      if (a.pedido_id === p.id && a.codigo === 'SU-10' && a.para_id === p.corretor_id) a.lido = true;
    });
    return { pedido: p };
  }
  function responder(papel, reg, id, texto) {
    const S = ler();
    const p = S.pedidos.find(x => x.id === id && dono(x, papel, reg));
    if (!p) return { erro: 'Pedido não encontrado.' };
    const r = receberResposta(S, p, texto, (S.usuarios[p.corretor_id] || {}).nome || reg, agora(S));
    if (r.erro) return r;
    if (!gravar(S)) return { erro: ERRO_GRAVAR, campo: 'resposta' };
    return { pedido: semOQueEDaEquipe(p) };
  }
  // Resposta da ADM a um pedido, dada por outra tela da ADM (ex.: Todas equipes). Mesmo formato da resposta em app/suporte/.
  function atender(papel, reg, id, texto, quem) {
    const S = ler();
    const p = S.pedidos.find(x => x.id === id && dono(x, papel, reg));
    if (!p) return { erro: 'Pedido não encontrado.' };
    if (concluido(p)) return { erro: ERRO_CONCLUIDO };
    const ts = horaNaConversa(p, agora(S));
    p.respostas.push({ ts, quem, papel: 'Gestor', texto });
    p.status = /^(sugestao|ouvidoria)$/.test(p.tipo) ? 'RESPONDIDA' : 'RESPONDIDO';
    p.resolvido = '';
    p.historico.push({ ts, quem, acao: 'Resposta enviada · status ' + p.status + ' (SU-10)' });
    S.avisos.push({ id: 'A-' + (S.avisos.length + 1), codigo: 'SU-10', ts, pedido_id: p.id, canal: 'Área de trabalho', lido: false,
      titulo: titulo('SU-10', 'SUA RESPOSTA CHEGOU'), texto, sigilo: false, para: (S.usuarios[p.corretor_id] || {}).nome || reg, para_id: p.corretor_id });
    return gravar(S) ? { pedido: p } : { erro: ERRO_GRAVAR };
  }
  // Conversa desta conta, pronta para a tela.
  function conversaDe(papel, reg, p) {
    const S = ler();
    return conversa(p, (S.usuarios[p.corretor_id] || {}).nome || reg, S.pedidos.find(x => x.id === p.origem_id));
  }

  // Protocolo aberto pelo líder ou pelo gestor antes de 29/12/2026 ficou sem assunto: vale o do pedido de origem.
  function assunto(p) {
    if (p.campos.assunto) return p.campos.assunto;
    const origem = ler().pedidos.find(x => x.id === (p.origem_id || p.sugestao_id));
    return origem?.campos.assunto || p.campos.pedido_original || p.campos.descricao || '';
  }

  // ---------- rascunho (29/12/2026): só enquanto a aba está aberta, separado por conta e por tipo de pedido ----------
  // sessionStorage de propósito: a denúncia é sigilosa e o computador pode ser dividido. O arquivo do anexo não é guardado.
  const CHAVE_RASCUNHO = 'ls-suporte-rascunho:';
  const CAMPOS_RASCUNHO = ['opcao', 'outro', 'assunto', 'texto'];
  function lerRascunhos(papel, reg) {
    try {
      const g = JSON.parse(sessionStorage.getItem(CHAVE_RASCUNHO + uid(papel, reg)) || 'null');
      if (g && g.tipos) return g;
    } catch (e) {
      /* rascunho ilegível: começa limpo */
    }
    return { ultimo: '', tipos: {} };
  }
  function guardarRascunho(papel, reg, tipo, campos) {
    if (!reg || !ATENDIMENTOS[tipo]) return; // sem conta identificada não há de quem guardar
    const g = lerRascunhos(papel, reg);
    const r = Object.fromEntries(CAMPOS_RASCUNHO.map(c => [c, String(campos[c] || '')]));
    r.tinhaAnexo = !!campos.tinhaAnexo;
    if (Object.values(r).some(Boolean)) g.tipos[tipo] = r;
    else delete g.tipos[tipo];
    g.ultimo = tipo;
    try {
      if (Object.keys(g.tipos).length) sessionStorage.setItem(CHAVE_RASCUNHO + uid(papel, reg), JSON.stringify(g));
      else sessionStorage.removeItem(CHAVE_RASCUNHO + uid(papel, reg));
    } catch (e) {
      /* sem espaço ou bloqueado: o texto continua na tela */
    }
  }
  // Resposta que a pessoa está escrevendo num pedido: por conta e por pedido, com o mesmo cuidado.
  const chaveResposta = (papel, reg, id) => 'ls-suporte-resposta:' + uid(papel, reg) + ':' + id;
  function rascunhoResposta(papel, reg, id) {
    try {
      return sessionStorage.getItem(chaveResposta(papel, reg, id)) || '';
    } catch (e) {
      return '';
    }
  }
  function guardarRascunhoResposta(papel, reg, id, texto) {
    try {
      if (texto) sessionStorage.setItem(chaveResposta(papel, reg, id), texto);
      else sessionStorage.removeItem(chaveResposta(papel, reg, id));
    } catch (e) {
      /* sem espaço ou bloqueado: o texto continua na tela */
    }
  }
  const rascunho = (papel, reg, tipo) => (reg && lerRascunhos(papel, reg).tipos[tipo]) || null;
  const apagarRascunho = (papel, reg, tipo) => guardarRascunho(papel, reg, tipo, {});
  // Onde a pessoa parou de escrever; sem rascunho, o primeiro atendimento.
  function tipoDoRascunho(papel, reg) {
    const g = lerRascunhos(papel, reg);
    return reg && g.tipos[g.ultimo] ? g.ultimo : 'lider';
  }

  // ---------- peças de tela usadas aqui e em app/suporte/ ----------
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // Conversa de cima para baixo: quem pediu em branco, à esquerda; a equipe em azul, à direita.
  const mensagemHTML = m =>
    '<li class="sa-resposta ' + (m.equipe ? 'sa-equipe' : 'sa-pedinte') + '"><div><span class="sa-autor"><b>' + esc(String(m.quem).replace(/^Líder (?=\S)/, '')) + '</b>' +
    '<span class="selo ' + (m.equipe ? 's-azul' : 's-cinza') + '">' + esc(m.papel) + '</span>' + (m.inicio ? '<span class="sa-inicio">Pedido original</span>' : '') + '</span>' +
    '<small>' + esc(dataHora(m.ts)) + '</small></div><p>' + esc(m.texto) + '</p></li>';
  const conversaHTML = (mensagens, rotulo = 'Conversa do chamado') => '<ol class="sa-conversa" aria-label="' + esc(rotulo) + '">' + mensagens.map(mensagemHTML).join('') + '</ol>';
  // Leva ao campo com erro: o foco vai para ele e o campo inteiro aparece abaixo do cabeçalho fixo.
  function levarAoCampo(alvo) {
    if (!alvo) return;
    alvo.focus({ preventScroll: true });
    const topo = document.querySelector('.topo-fixo');
    const preso = topo && /fixed|sticky/.test(getComputedStyle(topo).position) ? topo.getBoundingClientRect().height : 0;
    const campo = (alvo.closest('.campo') || alvo).getBoundingClientRect();
    if (campo.top >= preso + 16 && campo.bottom <= window.innerHeight - 16) return;
    window.scrollTo({ top: Math.max(0, window.scrollY + campo.top - preso - 16) });
  }
  // Depois de responder ou concluir: a última mensagem da conversa fica à vista, no meio da tela.
  function mostrarMensagemNova() {
    setTimeout(() => {
      const ultima = document.querySelector('.sa-conversa')?.lastElementChild;
      if (!ultima) return;
      const { top, height } = ultima.getBoundingClientRect();
      window.scrollTo({ top: Math.max(0, window.scrollY + top - Math.max(140, (window.innerHeight - height) / 2)) });
    }, 0);
  }
  // No celular o menu fica em cima do conteúdo: ao tocar num item dele, a tela desce até o que abriu (29/12/2026).
  function mostrarConteudo() {
    const alvo = window.innerWidth <= 860 && document.querySelector('.sa-main');
    if (alvo) window.scrollTo({ top: Math.max(0, window.scrollY + alvo.getBoundingClientRect().top - 12) });
  }
  // Clique duplo no enviar: o segundo clique cairia no que apareceu no lugar do botão (fechava a mensagem de enviado).
  const TEMPO_CLIQUE_DUPLO = 700;
  let enviadoEm = 0;
  let ponto = { x: 0, y: 0 }; // onde foi o último clique: só o mesmo ponto conta como clique duplo
  window.addEventListener('click', ev => {
    if (!ev.detail) return; // teclado
    const perto = Math.abs(ev.clientX - ponto.x) < 12 && Math.abs(ev.clientY - ponto.y) < 12;
    ponto = { x: ev.clientX, y: ev.clientY };
    if (!perto || Date.now() - enviadoEm > TEMPO_CLIQUE_DUPLO) return;
    ev.preventDefault();
    ev.stopImmediatePropagation();
  }, true);
  const ignorarSegundoClique = () => { enviadoEm = Date.now(); };

  window.ApiSuporteArea = Object.freeze({
    assunto,
    acaoVisivel,
    CONCLUIDO,
    ERRO_CONCLUIDO,
    concluido,
    statusVisivel,
    corStatus,
    temResposta,
    horaNaConversa,
    conversa,
    conversaDe,
    conversaHTML,
    receberResposta,
    responder,
    atender,
    rascunhoResposta,
    ERRO_GRAVAR,
    ERRO_ANEXO,
    guardarRascunhoResposta,
    rascunho,
    guardarRascunho,
    apagarRascunho,
    tipoDoRascunho,
    levarAoCampo,
    mostrarMensagemNova,
    mostrarConteudo,
    ignorarSegundoClique,
    ATENDIMENTOS,
    MODULOS_HOME,
    MAX_ASSUNTO,
    MAX_TEXTO,
    MAX_OUTRO,
    VERSAO_APP,
    aparelho,
    comOutro,
    LIM,
    enviar,
    listar,
    obter,
    naoLidas,
    idsComRespostaNova,
    marcarLidos,
    validarAnexos,
    guardarAnexo,
    apagarAnexo,
    abrirAnexo,
    dataHora,
    atendimento: tipo => ATENDIMENTOS[tipo] || null
  });
})();
