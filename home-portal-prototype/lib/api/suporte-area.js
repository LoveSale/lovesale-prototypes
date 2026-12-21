/* Love Sale · Suporte na área de trabalho (lib/api/suporte-area.js).
   Pedido do Roberto (19/12/2026): o botão SUPORTE de Todas as Mensagens abre uma página dentro da área de trabalho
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

  // Atendimentos: cada um pergunta uma coisa curta (opções em cima) antes do campo da mensagem.
  const ATENDIMENTOS = {
    lider: {
      nome: 'Líder de vendas',
      ico: '👥',
      sub: 'sem líder vinculado: vai à ADM',
      longo: 'Suporte do líder de vendas',
      pergunta: 'Quero a resposta por',
      opcoes: ['Zap', 'E-mail', 'Área de trabalho'],
      campo: 'resposta_por',
      textoCampo: 'pedido',
      status: 'ABERTO',
      anexo: ''
    },
    tecnico: {
      nome: 'Suporte técnico do app',
      ico: '🛠️',
      sub: 'T.I. em até 48 horas',
      longo: 'Suporte técnico do aplicativo',
      pergunta: 'Módulo com problema',
      opcoes: ['Captação', 'Cadastros', 'Locação', 'Mensagens', 'Outro'],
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
  const AVISO = {
    lider: { codigo: 'SU-02', titulo: 'NOVO PEDIDO DE SUPORTE', para: 'ADM (usuário sem líder)', para_id: 'adm' },
    tecnico: { codigo: 'SU-05', titulo: 'NOVO PROTOCOLO TÉCNICO', para: 'T.I.', para_id: 'ti' },
    sugestao: { codigo: 'SU-07', titulo: 'NOVA SUGESTÃO DE MELHORIA', para: 'Gestor', para_id: 'gestor' },
    ouvidoria: { codigo: 'SU-09', titulo: 'NOVA OUVIDORIA · SIGILOSA', para: 'Principal gestor', para_id: 'principal' }
  };

  const dois = n => String(n).padStart(2, '0');
  const dataHora = ts => {
    const d = new Date(ts);
    return dois(d.getDate()) + '/' + dois(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + dois(d.getHours()) + ':' + dois(d.getMinutes());
  };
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
    if (!def || !def.opcoes.includes(a.opcao)) return;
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

  // ---------- anexos: só nome e tamanho (sem guardar o arquivo) ----------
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
  function enviar(papel, reg, { tipo, opcao, assunto, texto, nome = '', anexos = [] }) {
    const a = ATENDIMENTOS[tipo];
    if (!a) return { erro: 'Escolha o atendimento.', campo: 'tipo' };
    if (!a.opcoes.includes(opcao)) return { erro: 'Escolha uma opção.', campo: 'opcao' };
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
    const campos = { assunto: t.slice(0, MAX_ASSUNTO), [a.campo]: opcao, [a.textoCampo]: m.slice(0, MAX_TEXTO) };
    if (tipo === 'tecnico') Object.assign(campos, { aparelho: 'Navegador · área de trabalho', versao: VERSAO_APP });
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

  window.ApiSuporteArea = Object.freeze({
    ATENDIMENTOS,
    MAX_ASSUNTO,
    MAX_TEXTO,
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
    dataHora,
    atendimento: tipo => ATENDIMENTOS[tipo] || null
  });
})();
