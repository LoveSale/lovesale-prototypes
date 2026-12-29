/* Love Sale · Suporte na área de trabalho (lib/api/suporte-area.js).
   Pedido de 19/12/2026: o botão SUPORTE de Minhas Mensagens abre uma página dentro da área de trabalho
   do usuário. Fluxo todo na tela: escolhe o atendimento, marca as opções (em cima), escreve assunto e mensagem (embaixo),
   envia, vê Meus pedidos, abre o detalhe com RESPOSTAS e HISTÓRICO e responde "Resolveu? SIM / NÃO".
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
  const ATENDIMENTOS = {
    lider: {
      nome: 'Líder de vendas',
      ico: '👥',
      sub: 'sem líder vinculado: vai à ADM',
      longo: 'Suporte do líder de vendas',
      pergunta: 'Quero a resposta por',
      opcoes: ['E-mail', 'Área de trabalho'],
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
  // Sem espaço ou sem suporte no navegador: devolve '' e o pedido segue só com o nome do arquivo.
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
  // Valida e grava. Devolve { erro, campo } quando falta algo ou a gravação falha, ou { pedido }.
  function enviar(papel, reg, { tipo, opcao, outro = '', assunto, texto, nome = '', anexos = [] }) {
    const a = ATENDIMENTOS[tipo];
    if (!a) return { erro: 'Escolha o atendimento.', campo: 'tipo' };
    if (!a.opcoes.includes(opcao)) return { erro: 'Escolha uma opção.', campo: 'opcao' };
    const abreCampo = a.outro?.opcao === opcao;
    if (abreCampo && !String(outro).trim()) return { erro: a.outro.dica + '.', campo: 'outro' };
    const t = String(assunto || '').trim();
    const m = String(texto || '').trim();
    if (!t) return { erro: 'Escreva o assunto.', campo: 'assunto' };
    if (!m) return { erro: 'Escreva a descrição do pedido.', campo: 'texto' };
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
    if (!gravar(S)) return { erro: ERRO_GRAVAR, campo: 'gravar' };
    return { pedido: p };
  }

  // ---------- consulta ----------
  const listar = (papel, reg) => ler().pedidos.filter(p => dono(p, papel, reg)).sort((a, b) => b.criado_ts - a.criado_ts);
  const obter = (papel, reg, id) => listar(papel, reg).find(p => p.id === id) || null;
  const naoLidos = (S, papel, reg) => S.avisos.filter(a => a.codigo === 'SU-10' && a.para_id === uid(papel, reg) && !a.lido);
  const idsComRespostaNova = (papel, reg) => new Set(naoLidos(ler(), papel, reg).map(a => a.pedido_id));
  const naoLidas = (papel, reg) => naoLidos(ler(), papel, reg).length;
  const podeResolver = p => (p.status === 'RESPONDIDO' || p.status === 'RESPONDIDA') && p.respostas.length > 0;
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
  // Resolveu? SIM fecha; NÃO reabre (o prazo de 48 h do técnico recomeça).
  function resolveu(papel, reg, id, sim) {
    const S = ler();
    const p = S.pedidos.find(x => x.id === id && dono(x, papel, reg));
    if (!p) return { erro: 'Pedido não encontrado.' };
    if (!podeResolver(p)) return { erro: 'Este pedido ainda não tem resposta.' };
    const quem = p.tipo === 'ouvidoria' ? '(sigiloso)' : (S.usuarios[p.corretor_id] || {}).nome || reg;
    const ts = agora(S);
    S.avisos.forEach(a => {
      if (a.pedido_id === p.id && a.codigo === 'SU-10' && a.para_id === p.corretor_id) a.lido = true;
    });
    const dePedido = p.tipo === 'sugestao' || p.tipo === 'ouvidoria';
    if (sim) {
      p.status = dePedido ? 'FECHADA' : 'FECHADO';
      p.resolvido = 'sim';
      p.historico.push({ ts, quem, acao: 'Resolveu? SIM · pedido fechado pelo usuário' });
    } else {
      p.resolvido = 'nao';
      p.status = dePedido ? 'NOVA' : 'ABERTO';
      if (p.tipo === 'tecnico') p.prazo_desde = ts;
      p.reaberto = (p.reaberto || 0) + 1;
      p.historico.push({ ts, quem, acao: 'Resolveu? NÃO · pedido reaberto pelo usuário' + (p.tipo === 'tecnico' ? ' (prazo de 48 h recomeça)' : '') });
    }
    if (!gravar(S)) return { erro: ERRO_GRAVAR };
    return { pedido: p };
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
  const rascunho = (papel, reg, tipo) => (reg && lerRascunhos(papel, reg).tipos[tipo]) || null;
  const apagarRascunho = (papel, reg, tipo) => guardarRascunho(papel, reg, tipo, {});
  // Onde a pessoa parou de escrever; sem rascunho, o primeiro atendimento.
  function tipoDoRascunho(papel, reg) {
    const g = lerRascunhos(papel, reg);
    return reg && g.tipos[g.ultimo] ? g.ultimo : 'lider';
  }

  // ---------- peças de tela usadas aqui e em app/suporte/ ----------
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
    rascunho,
    guardarRascunho,
    apagarRascunho,
    tipoDoRascunho,
    levarAoCampo,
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
    podeResolver,
    marcarLidos,
    resolveu,
    validarAnexos,
    guardarAnexo,
    apagarAnexo,
    abrirAnexo,
    dataHora,
    atendimento: tipo => ATENDIMENTOS[tipo] || null
  });
})();
