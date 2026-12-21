/* Love Sale · Todas as Mensagens (v3) · base e regras do protótipo (lib/api/todas-mensagens.js).
   Job de 17/12/2026 (analista Armando Ferrari Neto, programador Roberto): cada usuário consulta num grid as mensagens,
   os termos de aceitação e os contratos que recebeu. A ADM consulta as de todos pelo botão MENSAGENS DE TODOS.
   Fase 1: liberado só para Advogados. As outras roles entram depois do OK do gestor (PAPEIS[x].liberado).
   Regras (PDF, itens 3, 7, 10 e 11):
   - cada usuário só enxerga as próprias mensagens (LGPD): as do papel dele para todos e as enviadas só para ele;
   - "Já li" é separado de "Aceitar termo"; o aceite grava dia, hora e usuário e nunca pode ser desfeito;
   - termo ou contrato sem aceite fica em cima, mesmo marcado como lido;
   - mensagem enviada não é editada nem apagada: a correção é uma nova mensagem com o mesmo código + "correção";
   - a ADM só lê (não marca "Já li" nem aceita por ninguém) e cada abertura fica registrada (quem, de quem, dia e hora);
   - a ADM pode reenviar uma mensagem ou mandar lembrete de termo pendente.
   Tudo fica no navegador, na chave própria ls-todas-mensagens-v1 (sem tocar em app/adm/mensagens, contratos ou suporte).
   Dados fictícios. No sistema real, cada função vira uma chamada à API. */
(() => {
  'use strict';
  const LS = window.LS;
  const NS = 'ls-todas-mensagens-v1';
  const st = LS.store(NS);
  const VERSAO_SEMENTE = 3;

  // Sessão do PIN da prévia: a mesma senha master dos módulos da ADM (Mensagens ADM Interno, Termos e Contratos).
  const CHAVE_PIN = 'lovesale_previa_adm_entrada_v1';
  const PIN_DEMO = '121212';
  const PIN_TENTATIVAS = 3;
  const PIN_BLOQUEIO_MIN = 15;
  const PIN_SESSAO_MIN = 15;

  // Setores que enviam mensagens: cada um com a sua cor (selo do kit, conforme v4).
  const SETORES = [
    { nome: 'Jurídico', cor: 'azul' },
    { nome: 'Contratos', cor: 'verde' },
    { nome: 'ADM Rede', cor: 'amarelo' },
    { nome: 'Financeiro', cor: 'vermelho' },
    { nome: 'Tecnologia', cor: 'roxo' },
    { nome: 'Suporte', cor: 'cinza' }
  ];
  // Roles do sistema. liberado: true só depois do OK do gestor (fase 1: Advogados).
  const PAPEIS = {
    advogados: { nome: 'Advogado(a)', plural: 'Advogados', todos: 'todos os advogados da rede', liberado: true },
    corretores: { nome: 'Corretor(a)', plural: 'Corretores', todos: 'todos os corretores da rede', liberado: false },
    correspondentes: { nome: 'Correspondente bancário', plural: 'Correspondentes', todos: 'todos os correspondentes da rede', liberado: false }
  };
  const POR_PAGINA = 50;
  // Fase 1 (v4, 19/12/2026): liberado em Advogados (e MENSAGENS DE TODOS na ADM). Outras roles entram após OK do gestor.
  const OCULTO = false;

  // ---------- datas ----------
  const dois = n => String(n).padStart(2, '0');
  const dataHora = ts => {
    const d = new Date(ts);
    return dois(d.getDate()) + '/' + dois(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + dois(d.getHours()) + ':' + dois(d.getMinutes());
  };
  // "2026-12-17" (campo de data) → início ou fim daquele dia, no horário local.
  const diaTs = (iso, fim) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3], fim ? 23 : 0, fim ? 59 : 0, fim ? 59 : 0).getTime();
  };
  const em = (dia, hora) => {
    const [d, m, a] = dia.split('/').map(Number);
    const [h, min] = hora.split(':').map(Number);
    return new Date(a, m - 1, d, h, min).getTime();
  };

  // ---------- dados fictícios ----------
  const TEXTO_LGPD = 'Olá, [nome].\n\nAtualizamos a *Política de Privacidade* da Rede Love Sale. Leia o termo em anexo e confirme o aceite até *20/12/2026*.\n\nEquipe Jurídica · Rede Love Sale';
  function semente() {
    const todos = { papel: 'advogados' };
    const so = reg => ({ papel: 'advogados', reg });
    const msgs = [
      { cod: 'MSG-000231', ts: em('17/12/2026', '14:52'), setor: 'Jurídico', ref: 'Termos de aceite', titulo: 'Termo de aceite · Política de privacidade (LGPD)',
        texto: TEXTO_LGPD, para: todos, termo: { tipo: 'termo', origem: 'cadastro:advogados:lgpd', arquivo: 'Termo de aceite – LGPD.pdf', prazo: '20/12/2026',
          conteudo: 'TERMO DE ACEITE · POLÍTICA DE PRIVACIDADE (LGPD)\n\n1. A Rede Love Sale trata os seus dados só para o cadastro e o atendimento dos clientes da rede.\n2. Os dados não são vendidos nem cedidos a terceiros fora da rede.\n3. Você pode pedir a correção ou a exclusão dos seus dados pelo suporte.\n4. Este aceite fica registrado com dia, hora e usuário.\n\nTexto fictício do protótipo. O texto oficial vem do Jurídico.' } },
      { cod: 'MSG-000230', ts: em('17/12/2026', '11:08'), setor: 'Contratos', ref: 'Contrato de parceria', titulo: 'Contrato de parceria · assinatura digital',
        texto: 'Olá, [nome].\n\nSeu contrato de parceria com a Rede Love Sale está pronto. Leia o contrato em anexo e registre o aceite.\n\nSetor de Contratos · Rede Love Sale',
        para: so('ADV-0105'), termo: { tipo: 'contrato', origem: 'cadastro:advogados:parceria', arquivo: 'Contrato de parceria – ADV-0105.pdf' } },
      { cod: 'MSG-000229', ts: em('17/12/2026', '10:40'), setor: 'Contratos', ref: 'Contrato de parceria', titulo: 'Contrato de parceria · assinatura digital',
        texto: 'Olá, [nome].\n\nSeu contrato de parceria com a Rede Love Sale está pronto. Leia o contrato em anexo e registre o aceite.\n\nSetor de Contratos · Rede Love Sale',
        para: so('ADV-0104'), termo: { tipo: 'contrato', origem: 'cadastro:advogados:parceria', arquivo: 'Contrato de parceria – ADV-0104.pdf' } },
      { cod: 'MSG-000228', ts: em('16/12/2026', '18:30'), setor: 'Financeiro', ref: 'Comissões', titulo: 'Nova regra de comissões a partir de 17/12',
        texto: 'Olá, [nome].\n\nA partir de 17/12/2026 os honorários indicados pela rede seguem a nova tabela de comissões. A tabela completa está no portal.\n\nSetor Financeiro · Rede Love Sale', para: todos },
      { cod: 'MSG-000226', ts: em('16/12/2026', '09:15'), setor: 'Tecnologia', ref: 'Sistema', titulo: 'Atualização do sistema · novo botão de vídeo',
        texto: 'Olá, [nome].\n\nO portal ganhou o botão de vídeo nas fichas dos imóveis. Nada muda no seu cadastro.\n\nEquipe de Tecnologia · Rede Love Sale', para: todos },
      { cod: 'MSG-000221', ts: em('15/12/2026', '16:40'), setor: 'ADM Rede', ref: 'Plantão', titulo: 'Escala de plantão de fim de ano',
        texto: 'Olá, [nome].\n\nA escala de plantão de 24/12 a 02/01 já está disponível. Confira os seus dias com o seu líder.\n\nADM Rede · Love Sale', para: todos },
      { cod: 'MSG-000215', ts: em('14/12/2026', '10:02'), setor: 'Jurídico', ref: 'Termos de aceite', titulo: 'Termo de confidencialidade',
        texto: 'Olá, [nome].\n\nPara atender os clientes da rede, leia e aceite o termo de confidencialidade em anexo.\n\nEquipe Jurídica · Rede Love Sale',
        para: todos, termo: { tipo: 'termo', arquivo: 'Termo de confidencialidade.pdf',
          conteudo: 'TERMO DE CONFIDENCIALIDADE\n\n1. As informações dos clientes da rede são sigilosas.\n2. Você usa essas informações só para o atendimento indicado pela rede.\n3. O dever de sigilo continua depois do fim da parceria.\n\nTexto fictício do protótipo. O texto oficial vem do Jurídico.' } },
      { cod: 'MSG-000201', ts: em('12/12/2026', '08:47'), setor: 'ADM Rede', ref: 'Boas-vindas', titulo: 'Boas-vindas à Rede Love Sale',
        texto: 'Olá, [nome].\n\nSeja bem-vindo(a) à Rede Love Sale. Nesta tela ficam todas as mensagens, termos e contratos que você receber.\n\nADM Rede · Love Sale', para: todos },
      { cod: 'MSG-000198', ts: em('11/12/2026', '09:30'), setor: 'Suporte', ref: 'Atendimento', titulo: 'Novo horário do suporte',
        texto: 'Olá, [nome].\n\nO suporte da rede atende de segunda a sábado, das 8h às 20h.\n\nSuporte · Rede Love Sale', para: todos }
    ];
    // Histórico longo da advogada ADV-0105: mostra o "Ver mais" (50 por vez).
    for (let k = 0; k < 52; k++) {
      const ts = em('10/12/2026', '07:30') - k * 86400000;
      msgs.push({ cod: 'MSG-' + String(100 + 52 - k).padStart(6, '0'), ts, setor: 'ADM Rede', ref: 'Oportunidades do dia', titulo: 'Resumo diário de oportunidades · ' + dataHora(ts).slice(0, 10),
        texto: 'Olá, [nome].\n\nConfira as oportunidades jurídicas abertas na rede hoje.\n\nADM Rede · Love Sale', para: so('ADV-0105') });
    }
    const mensagens = msgs.map((m, i) => ({ id: 'tm-semente-' + String(i + 1).padStart(3, '0'), ...m, quando: dataHora(m.ts) }));
    const porCod = cod => mensagens.find(m => m.cod === cod).id;
    const lida = (dia, hora) => ({ lida: true, lidaEm: dia + ' ' + hora, abertaEm: dia + ' ' + hora });
    const estado = {
      'advogados|ADV-0105': {
        [porCod('MSG-000221')]: lida('15/12/2026', '18:02'),
        [porCod('MSG-000201')]: lida('12/12/2026', '09:10'),
        [porCod('MSG-000198')]: lida('11/12/2026', '10:00'),
        [porCod('MSG-000215')]: { ...lida('14/12/2026', '10:20'), aceite: { em: '14/12/2026 10:31', por: 'Helena Castro Machado (ADV-0105)' } }
      },
      'advogados|ADV-0104': {
        [porCod('MSG-000231')]: lida('17/12/2026', '15:05'),
        [porCod('MSG-000201')]: lida('12/12/2026', '11:40'),
        [porCod('MSG-000215')]: { ...lida('14/12/2026', '12:00'), aceite: { em: '14/12/2026 12:04', por: 'Eduardo Brito Leal (ADV-0104)' } }
      }
    };
    mensagens.filter(m => m.para.reg === 'ADV-0105' && m.ref === 'Oportunidades do dia').forEach(m => {
      estado['advogados|ADV-0105'][m.id] = { lida: true, lidaEm: m.quando, abertaEm: m.quando };
    });
    const usuarios = {
      'advogados|ADV-0105': { ultimoAcesso: '17/12/2026 14:52' },
      'advogados|ADV-0104': { ultimoAcesso: '17/12/2026 15:20' }
    };
    return { mensagens, estado, usuarios, seq: 231 };
  }

  // Referência e conteúdo oficiais do Controle de Termos (ou catálogo-base) para um anexo m.termo.
  function termoOficial(termo) {
    const origem = String(termo?.origem || '');
    if (!origem.startsWith('cadastro:')) {
      return { origem: '', codigo: String(termo?.codigo || '').trim(), versao: termo?.versao ?? '', rotulo: '', conteudo: '' };
    }
    const [, mod, chave] = origem.split(':');
    const ref = typeof window.LS?.termos?.referencia === 'function' ? window.LS.termos.referencia(mod, chave) : null;
    const conteudo = typeof window.LS?.termos?.conteudo === 'function' ? String(window.LS.termos.conteudo(mod, chave) || '').trim() : '';
    return {
      origem,
      codigo: String(ref?.codigo || termo?.codigo || '').trim(),
      versao: ref?.versao ?? termo?.versao ?? '',
      rotulo: String(ref?.rotulo || '').trim(),
      conteudo
    };
  }
  // Texto do termo ou contrato para ler antes do aceite. Com origem oficial, lê sempre da mesma fonte do Controle de Termos.
  function conteudoTermo(m, nome) {
    if (!m?.termo) return '';
    const oficial = termoOficial(m.termo);
    if (oficial.conteudo) return oficial.conteudo;
    if (m.termo.conteudo) return m.termo.conteudo;
    const tipo = m.termo.tipo === 'contrato' ? 'CONTRATO DE PARCERIA' : 'TERMO DE ACEITE';
    return tipo + '\n\nParte: ' + (nome || 'usuário da rede') + '.\n1. Objeto: ' + m.titulo + '.\n2. O aceite fica registrado com dia, hora e usuário e não pode ser desfeito.\n\nTexto fictício do protótipo. O documento oficial fica guardado junto desta mensagem.';
  }

  // ---------- armazenamento ----------
  function base() {
    let b = st.ler('base', null);
    if (!b) {
      b = { versao: VERSAO_SEMENTE, ...semente() };
      st.gravar('base', b);
    } else if ((b.versao || 0) < VERSAO_SEMENTE) {
      b = migrar(b);
      st.gravar('base', b);
    }
    return b;
  }
  // Migração não destrutiva da base gravada: leituras, aceites, acessos, últimos acessos e mensagens enviadas ficam como estão.
  // Só completa o que a semente nova trouxe: o texto do termo nos exemplos e as mensagens de exemplo que faltarem.
  function migrar(antiga) {
    const nova = semente();
    const b = { ...antiga, versao: VERSAO_SEMENTE };
    b.mensagens = Array.isArray(antiga.mensagens) ? antiga.mensagens.slice() : [];
    b.estado = antiga.estado || {};
    b.usuarios = antiga.usuarios || {};
    b.acessos = antiga.acessos || [];
    b.seq = Math.max(+antiga.seq || 0, nova.seq);
    for (const m of nova.mensagens) {
      const salva = b.mensagens.find(x => x.id === m.id);
      if (!salva) {
        b.mensagens.push(m);
        continue;
      }
      if (salva.termo && m.termo) {
        const extra = {};
        if (m.termo.conteudo && !salva.termo.conteudo) extra.conteudo = m.termo.conteudo;
        if (m.termo.origem && !salva.termo.origem) extra.origem = m.termo.origem;
        if (Object.keys(extra).length) salva.termo = { ...salva.termo, ...extra };
      }
    }
    return b;
  }
  const gravar = b => st.gravar('base', b);
  const chaveUsuario = (papel, reg) => papel + '|' + reg;
  const papelValido = papel => Object.hasOwn(PAPEIS, papel);
  const setor = nome => SETORES.find(s => s.nome === nome) || { nome, cor: 'cinza' };

  // Mensagens que o usuário pode ver (LGPD): as do papel dele para todos e as enviadas só para ele.
  const doUsuario = (b, papel, reg) => b.mensagens.filter(m => m.para.papel === papel && (!m.para.reg || m.para.reg === reg));
  const juntar = (b, papel, reg, m) => {
    const e = (b.estado[chaveUsuario(papel, reg)] || {})[m.id] || {};
    const termoPendente = !!m.termo && !e.aceite;
    return { ...m, lida: !!e.lida, lidaEm: e.lidaEm || '', abertaEm: e.abertaEm || '', aceite: e.aceite || null, reenvios: e.reenvios || [], termoPendente, leituraPendente: e.leituraPendente || '' };
  };
  const estadoDe = (b, papel, reg, id) => {
    const k = chaveUsuario(papel, reg);
    b.estado[k] = b.estado[k] || {};
    b.estado[k][id] = b.estado[k][id] || {};
    return b.estado[k][id];
  };
  // Confere se a mensagem existe e é mesmo deste usuário.
  function minha(b, papel, reg, id) {
    if (!papelValido(papel) || !reg) return { erro: 'Usuário não identificado.' };
    const m = doUsuario(b, papel, reg).find(x => x.id === id);
    return m ? { m } : { erro: 'Mensagem não encontrada.' };
  }

  // Busca sem acento e sem diferença de maiúsculas.
  const normal = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

  // Ordem padrão: em cima as não lidas e os termos sem aceite; embaixo as lidas. Dentro de cada grupo, a mais nova primeiro.
  const emCima = m => !m.lida || m.termoPendente;
  const maisNova = (a, b) => b.ts - a.ts || String(b.cod).localeCompare(String(a.cod));
  function ordenar(itens, ultimas10 = false) {
    const padrao = [...itens.filter(emCima).sort(maisNova), ...itens.filter(m => !emCima(m)).sort(maisNova)];
    if (!ultimas10) return padrao;
    const topo = [...itens].sort(maisNova).slice(0, 10);
    return [...topo, ...padrao.filter(m => !topo.includes(m))];
  }

  // Lista do grid com os filtros. f: { aba: todas|naolidas|termos, busca, de, ate, setor, ref, ultimas10, limite }
  function listar(papel, reg, f = {}) {
    if (!papelValido(papel) || !reg) return { itens: [], total: 0, naoLidas: 0, termosPendentes: 0, mais: false, todas: [] };
    const b = base();
    const todas = doUsuario(b, papel, reg).map(m => juntar(b, papel, reg, m));
    const setores = Array.isArray(f.setor) ? f.setor : f.setor ? [f.setor] : [];
    const refs = Array.isArray(f.ref) ? f.ref : f.ref ? [f.ref] : [];
    const busca = normal(f.busca || '').trim();
    const de = diaTs(f.de, false);
    const ate = diaTs(f.ate, true);
    const filtradas = todas.filter(m => {
      if (f.aba === 'naolidas' && m.lida) return false;
      if (f.aba === 'termos' && !m.termo) return false;
      if (setores.length && !setores.includes(m.setor)) return false;
      if (refs.length && !refs.includes(m.ref)) return false;
      if (de !== null && m.ts < de) return false;
      if (ate !== null && m.ts > ate) return false;
      if (busca && !normal([m.cod, m.titulo, m.ref, m.setor, m.texto].join(' ')).includes(busca)) return false;
      return true;
    });
    const ordenadas = ordenar(filtradas, !!f.ultimas10);
    const limite = Math.max(POR_PAGINA, +f.limite || POR_PAGINA);
    return {
      itens: ordenadas.slice(0, limite),
      total: ordenadas.length,
      mais: ordenadas.length > limite,
      naoLidas: todas.filter(m => !m.lida).length,
      termos: todas.filter(m => m.termo).length,
      termosPendentes: todas.filter(m => m.termoPendente).length,
      todas
    };
  }
  const naoLidas = (papel, reg) => listar(papel, reg).naoLidas;

  // ---------- ações do usuário (a ADM nunca chama estas: ela só lê) ----------
  function abrir(papel, reg, id) {
    const b = base();
    const { erro } = minha(b, papel, reg, id);
    if (erro) return { erro };
    const e = estadoDe(b, papel, reg, id);
    if (!e.abertaEm) e.abertaEm = LS.agora();
    gravar(b);
    return { ok: true };
  }
  // Marca ou desmarca o "Já lido". Não mexe no aceite.
  function marcarLida(papel, reg, id, lida = true) {
    const b = base();
    const { erro } = minha(b, papel, reg, id);
    if (erro) return { erro };
    const e = estadoDe(b, papel, reg, id);
    e.lida = !!lida;
    e.lidaEm = lida ? LS.agora() : '';
    if (lida && !e.abertaEm) e.abertaEm = e.lidaEm;
    gravar(b);
    return { ok: true };
  }
  // Aceite do termo ou contrato: grava dia, hora, usuário e referência oficial.
  // Se o catálogo mudou desde a leitura (esperado), bloqueia o aceite e exige nova leitura.
  function aceitarTermo(papel, reg, id, usuario, esperado = null) {
    const b = base();
    const { m, erro } = minha(b, papel, reg, id);
    if (erro) return { erro };
    if (!m.termo) return { erro: 'Esta mensagem não tem termo nem contrato para aceitar.' };
    const e = estadoDe(b, papel, reg, id);
    if (e.aceite) return { erro: 'O aceite já foi registrado em ' + e.aceite.em + ' e não pode ser desfeito.' };
    const oficial = termoOficial(m.termo);
    if (esperado && typeof esperado === 'object') {
      const mudouCodigo = esperado.codigo !== undefined && String(esperado.codigo || '') !== String(oficial.codigo || '');
      const mudouVersao = esperado.versao !== undefined && String(esperado.versao ?? '') !== String(oficial.versao ?? '');
      const mudouRef = esperado.referencia !== undefined && String(esperado.referencia || '') !== String(oficial.rotulo || '');
      if (mudouCodigo || mudouVersao || mudouRef) {
        e.leituraPendente = oficial.rotulo || 'nova';
        gravar(b);
        return {
          erro: 'Este termo foi atualizado para ' + (oficial.rotulo || 'uma nova versão') + '. Leia a nova versão antes de confirmar o aceite.',
          atualizado: true,
          referencia: e.leituraPendente
        };
      }
    }
    const agora = LS.agora();
    const registroAceite = { em: agora, por: String(usuario || reg) + ' (' + reg + ')' };
    if (oficial.codigo) registroAceite.codigo = oficial.codigo;
    if (oficial.versao !== '' && oficial.versao != null) registroAceite.versao = oficial.versao;
    if (oficial.rotulo) registroAceite.referencia = oficial.rotulo;
    e.aceite = Object.freeze(registroAceite);
    delete e.leituraPendente;
    e.abertaEm = e.abertaEm || agora;
    gravar(b);
    return { ok: true, aceite: e.aceite };
  }
  // Limpa a pendência de leitura da nova versão somente quando o usuário exibir o cartão atualizado.
  function registrarLeituraTermo(papel, reg, id, referencia = '') {
    const b = base();
    const { m, erro } = minha(b, papel, reg, id);
    if (erro || !m.termo) return { ok: false };
    const e = estadoDe(b, papel, reg, id);
    if (!e.leituraPendente) return { ok: true };
    // Vale só a leitura da versão vigente. Ex.: V1 → V2 → V3 antes de ler a V2: a pendência passa a ser a V3
    // e só some quando o cartão da V3 for exibido (correção do item 50, 21/12/2026).
    const vigente = termoOficial(m.termo).rotulo || '';
    if (!vigente || !referencia || referencia === vigente) delete e.leituraPendente;
    else e.leituraPendente = vigente;
    gravar(b);
    return { ok: true, pendente: e.leituraPendente || '' };
  }
  // Último acesso do usuário ao grid (coluna da ADM).
  function registrarAcessoUsuario(papel, reg) {
    if (!papelValido(papel) || !reg) return;
    const b = base();
    b.usuarios[chaveUsuario(papel, reg)] = { ...(b.usuarios[chaveUsuario(papel, reg)] || {}), ultimoAcesso: LS.agora() };
    gravar(b);
  }

  // ---------- envio (ADM e módulos) ----------
  const proximoCodigo = b => 'MSG-' + String(++b.seq).padStart(6, '0');
  const novoId = () => 'tm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  function enviar({ papel, reg = '', setor: s, ref, titulo, texto, termo = null, cod = '', correcao = false, corrige = '', acao = null, rodape = null, origemControle = '' }) {
    if (!papelValido(papel)) return { erro: 'Tipo de usuário desconhecido.' };
    if (!SETORES.some(x => x.nome === s)) return { erro: 'Escolha o setor que envia.' };
    if (!String(titulo || '').trim() || !String(texto || '').trim()) return { erro: 'Preencha a referência e o texto da mensagem.' };
    const b = base();
    const ts = Date.now();
    const m = { id: novoId(), cod: cod || proximoCodigo(b), correcao: !!correcao, corrige, ts, quando: dataHora(ts), setor: s, ref: ref || titulo, titulo, texto,
      para: reg ? { papel, reg } : { papel }, termo };
    if (acao) m.acao = acao;
    if (rodape) m.rodape = rodape;
    if (origemControle) m.origemControle = origemControle;
    b.mensagens.unshift(m);
    gravar(b);
    return { ok: true, id: m.id, cod: m.cod };
  }
  // Mensagem enviada não muda: a correção vai como nova mensagem, com o mesmo código + "correção".
  function corrigir(id, { texto, titulo } = {}) {
    const original = base().mensagens.find(m => m.id === id);
    if (!original) return { erro: 'Mensagem não encontrada.' };
    return enviar({ ...original, reg: original.para.reg || '', papel: original.para.papel, titulo: titulo || original.titulo, texto: texto || original.texto,
      cod: original.cod, correcao: true, corrige: original.id });
  }
  // As mensagens do cadastro (ex.: LS-0102) também entram no grid do usuário. Não duplica: usa a origem.
  function importar(papel, reg, lista = []) {
    if (!papelValido(papel) || !reg) return 0;
    const b = base();
    let n = 0;
    for (const x of lista) {
      const origem = String(x.id || x.cod || '');
      if (!origem || b.mensagens.some(m => m.origem === origem && m.para.reg === reg)) continue;
      const ts = +x.ts || Date.now();
      b.mensagens.push({ id: novoId() + '-' + n, origem, cod: x.cod || 'Cadastro', ts, quando: x.quando || dataHora(ts), setor: 'ADM Rede', ref: 'Cadastro',
        titulo: x.titulo || 'Mensagem do cadastro', texto: x.texto || '', para: { papel, reg } });
      if (x.lida) estadoDe(b, papel, reg, b.mensagens.at(-1).id).lida = true;
      n++;
    }
    if (n) gravar(b);
    return n;
  }

  // ---------- ADM ----------
  // Cada abertura das mensagens de um usuário pela ADM fica registrada (LGPD).
  function registrarAcessoAdm(adm, papel, reg) {
    if (!papelValido(papel) || !reg) return { erro: 'Usuário não identificado.' };
    const b = base();
    b.acessos = b.acessos || [];
    b.acessos.unshift({ adm: String(adm || 'ADM Love Sale'), papel, reg, em: LS.agora() });
    b.acessos = b.acessos.slice(0, 500);
    gravar(b);
    return { ok: true };
  }
  const acessos = () => base().acessos || [];
  // Reenviar: a mensagem volta para "não lida" do usuário. O conteúdo não muda.
  function reenviar(papel, reg, id, adm) {
    const b = base();
    const { erro } = minha(b, papel, reg, id);
    if (erro) return { erro };
    const e = estadoDe(b, papel, reg, id);
    e.lida = false;
    e.lidaEm = '';
    e.reenvios = [...(e.reenvios || []), { em: LS.agora(), por: String(adm || 'ADM Love Sale') }];
    gravar(b);
    return { ok: true };
  }
  // Lê o template canônico ATIVO do lembrete no Controle de Mensagens (app/adm/mensagens).
  // Se existir registro canônico (lembrete-termo) não ativo, nunca captura outro template por nome.
  function templateLembreteControle() {
    try {
      const db = JSON.parse(localStorage.getItem('lovesale_previa_msgadm_dados_v1') || 'null');
      const todos = Object.values(db?.msgs || {}).filter(Boolean);
      const dadosDe = x => x.versoes?.[x.versoes.length - 1]?.dados || x.dados || {};
      const canonicos = todos.filter(x => {
        const d = dadosDe(x);
        return x.origem === 'lembrete-termo' || d.chave === 'lembrete-termo';
      });
      if (canonicos.length) {
        const ativo = canonicos.find(x => x.status === 'ATIVA');
        if (!ativo) return null;
        const d = dadosDe(ativo);
        return { cod: String(ativo.cod || '').trim(), titulo: String(d.nome || d.titulo || '').trim(), conteudo: String(d.conteudo || '') };
      }
      const porNome = todos.find(x => {
        if (x.status !== 'ATIVA') return false;
        const d = dadosDe(x);
        const nome = String(d.nome || d.titulo || '');
        return /lembrete/i.test(nome) && (/termo/i.test(nome) || /aceite/i.test(nome));
      });
      if (!porNome) return null;
      const d = dadosDe(porNome);
      return { cod: String(porNome.cod || '').trim(), titulo: String(d.nome || d.titulo || '').trim(), conteudo: String(d.conteudo || '') };
    } catch (e) {
      return null;
    }
  }
  // Lembrete de termo pendente: usa o Template Canônico do Controle de Mensagens (com fallback fiel v4).
  function lembrarTermo(papel, reg, adm) {
    const pendentes = listar(papel, reg).todas.filter(m => m.termoPendente);
    if (!pendentes.length) return { erro: 'Este usuário não tem termo pendente.' };
    const tpl = templateLembreteControle();
    const lista = pendentes.map(m => '• ' + m.cod + ' · ' + m.titulo).join('\n');
    const codControle = tpl?.cod || '____';
    const textoBase = tpl?.conteudo
      ? tpl.conteudo + '\n\n' + lista
      : 'Olá, [nome].\n\nAinda falta o seu aceite em:\n' + lista + '\n\nAbra cada mensagem e use "Aceitar termo".\n\n' + String(adm || 'ADM Love Sale');
    return enviar({
      papel,
      reg,
      setor: 'ADM Rede',
      ref: 'Lembrete de termo',
      titulo: tpl?.titulo || 'LEMBRETE · TERMO AGUARDANDO SEU ACEITE',
      texto: textoBase,
      origemControle: 'lovesale_previa_msgadm_dados_v1',
      acao: { rotulo: 'ABRIR TODAS AS MENSAGENS', rota: 'todas-mensagens' },
      rodape: { esquerda: 'M — TODAS AS MENSAGENS', direita: 'P1 · COD ' + codControle }
    });
  }
  // Uma linha por usuário para o grid MENSAGENS DE TODOS. usuarios: [{ papel, reg, nome, cpf }]
  function resumoUsuarios(usuarios) {
    const b = base();
    return usuarios.filter(u => papelValido(u.papel)).map(u => {
      const l = listar(u.papel, u.reg);
      const setores = [...new Set(l.todas.map(m => m.setor))];
      return { ...u, tipo: PAPEIS[u.papel].nome, mensagens: l.todas.length, naoLidas: l.naoLidas, termosPendentes: l.termosPendentes, setores,
        ultimoAcesso: (b.usuarios[chaveUsuario(u.papel, u.reg)] || {}).ultimoAcesso || '' };
    });
  }
  // Relatório: por mensagem, quantos leram, aceitaram e ainda não abriram.
  function relatorio(usuarios) {
    const b = base();
    const porCod = new Map();
    for (const u of usuarios.filter(x => papelValido(x.papel))) {
      for (const m of listar(u.papel, u.reg).todas) {
        const k = m.cod + (m.correcao ? ' · correção' : '') + '|' + m.titulo;
        const linha = porCod.get(k) || { cod: m.cod, correcao: !!m.correcao, titulo: m.titulo, setor: m.setor, ts: m.ts, termo: !!m.termo, destinatarios: 0, lidas: 0, aceitas: 0, naoAbertas: 0 };
        linha.destinatarios++;
        if (m.lida) linha.lidas++;
        if (m.aceite) linha.aceitas++;
        if (!m.abertaEm && !m.lida) linha.naoAbertas++;
        porCod.set(k, linha);
      }
    }
    return [...porCod.values()].sort((a, c) => c.ts - a.ts);
  }

  // ---------- senha master (PIN da prévia) ----------
  const lerPin = () => {
    try {
      return JSON.parse(localStorage.getItem(CHAVE_PIN)) || {};
    } catch (e) {
      return {};
    }
  };
  const gravarPin = o => {
    try {
      localStorage.setItem(CHAVE_PIN, JSON.stringify(o));
    } catch (e) {
      /* sem armazenamento: o PIN é pedido de novo */
    }
  };
  const pin = {
    valorDemonstracao: PIN_DEMO,
    aberto: () => {
      const s = lerPin();
      return !!(s.ate && Date.now() < s.ate);
    },
    bloqueado: () => {
      const s = lerPin();
      return !!(s.bloqueadoAte && Date.now() < s.bloqueadoAte);
    },
    restantes: () => PIN_TENTATIVAS - (lerPin().erros || 0),
    conferir(valor) {
      const s = lerPin();
      if (s.bloqueadoAte && Date.now() < s.bloqueadoAte) return { erro: 'Acesso bloqueado depois de ' + PIN_TENTATIVAS + ' erros. Tente de novo em ' + PIN_BLOQUEIO_MIN + ' minutos.', bloqueado: true };
      if (!/^\d{6}$/.test(String(valor || ''))) return { erro: 'Digite os 6 dígitos da senha master.' };
      if (String(valor) !== PIN_DEMO) {
        s.erros = (s.erros || 0) + 1;
        const bloqueado = s.erros >= PIN_TENTATIVAS;
        if (bloqueado) {
          s.bloqueadoAte = Date.now() + PIN_BLOQUEIO_MIN * 60000;
          s.erros = 0;
        }
        gravarPin(s);
        return { erro: bloqueado ? 'Acesso bloqueado por ' + PIN_BLOQUEIO_MIN + ' minutos. A ADM principal foi avisada (simulação).' : 'Senha master errada. Tentativas restantes: ' + (PIN_TENTATIVAS - s.erros) + '.', bloqueado };
      }
      gravarPin({ ate: Date.now() + PIN_SESSAO_MIN * 60000, erros: 0 });
      return { ok: true };
    },
    encerrar() {
      const s = lerPin();
      delete s.ate;
      gravarPin(s);
    }
  };

  window.ApiTodasMensagens = Object.freeze({
    NS,
    st,
    SETORES,
    PAPEIS,
    POR_PAGINA,
    oculto: OCULTO,
    setor,
    termoOficial,
    conteudoTermo,
    liberado: papel => !!PAPEIS[papel]?.liberado,
    listar,
    ordenar,
    naoLidas,
    abrir,
    marcarLida,
    aceitarTermo,
    registrarLeituraTermo,
    registrarAcessoUsuario,
    enviar,
    corrigir,
    importar,
    registrarAcessoAdm,
    acessos,
    reenviar,
    lembrarTermo,
    resumoUsuarios,
    relatorio,
    pin,
    reiniciar: () => st.apagar('base')
  });
})();
