/* Love Sale · Sincronização dos cadastros entre navegadores (protótipo, 11/12/2026).
   O localStorage continua sendo o cache local e as APIs dos módulos seguem síncronas. Em segundo plano,
   este arquivo troca com api/cadastros.mjs só o que mudou, por id e versão, em um JSON privado por módulo.
   Consulta ao abrir, ao voltar para a aba (máximo 1 vez a cada 30 s), depois de gravar e, só na ADM,
   a cada 60 s com a aba visível. Depois de falha, espera de 30 s a 15 min. Sem o cabeçalho da Vercel,
   nada sai do navegador. */
(() => {
  'use strict';

  const LS = window.LS;
  if (!LS || typeof window.fetch !== 'function') return;

  const CONSULTAS = 'ls-consultas-v1';
  const META_CHAVE = 'sync-cadastros-v1';
  const INTERVALO_ADM = 60000;
  const MINIMO_ENTRE_CONSULTAS = 30000;
  const ESPERA_INICIAL = 30000;
  const ESPERA_MAXIMA = 15 * 60000;
  const ATRASO_ENVIO = 800;
  const script = new URL('prototipo/sincronia-cadastros.js', LS.raiz);
  const endpoint = new URL('api/cadastros', LS.raiz);
  const pagina = document.body?.dataset?.testes || '';

  const API_DA_ROLE = {
    advogados: 'ApiAdvogados',
    correspondentes: 'ApiCorrespondentes',
    corretores: 'ApiCorretores',
    fotografos: 'ApiFotografos',
    investidores: 'ApiInvestidores',
    lideres: 'ApiLideres',
    locatarios: 'ApiLocatarios'
  };

  // Sincroniza o módulo da página e também os módulos integrados que ela carregou (ex.: Líderes usa Corretores).
  function detectarAlvos() {
    const modulos = LS.modulos?.lista || [];
    if (pagina === 'adm') {
      return [
        ...modulos.filter(modulo => modulo.ns).map(modulo => ({ ns: modulo.ns, chaves: ['cadastros', 'preenchendo', 'mensagens'] })),
        { ns: CONSULTAS, chaves: ['itens'] }
      ];
    }
    const modulo = modulos.find(item => item.codigo === pagina);
    if (!modulo?.ns) return [];
    const alvos = [{ ns: modulo.ns, chaves: ['cadastros', 'preenchendo', 'mensagens'] }];
    const vistos = new Set([modulo.ns]);
    for (const item of modulos) {
      if (vistos.has(item.ns) || !window[API_DA_ROLE[item.codigo]]) continue;
      alvos.push({ ns: item.ns, chaves: ['cadastros', 'preenchendo', 'mensagens'] });
      vistos.add(item.ns);
    }
    if (window.ApiCorrespondentes?.consultas) alvos.push({ ns: CONSULTAS, chaves: ['itens'] });
    return alvos;
  }

  const alvos = detectarAlvos();
  if (!alvos.length) return;
  const confirmados = new Map();
  const agendados = new Map();
  let aplicando = false;
  let disponivel = false;
  let ultimaConsulta = 0;
  let espera = 0;
  let bloqueadoAte = 0;
  let emCurso = null;
  let estado = 'local';
  let ultimaVersao = 0;

  function definirEstado(valor) {
    if (estado === valor) return;
    estado = valor;
    window.dispatchEvent(new Event('ls:cadastros-sincronia'));
  }

  function versaoNova() {
    ultimaVersao = Math.max(Date.now(), ultimaVersao + 1);
    return String(ultimaVersao).padStart(13, '0') + '-' + Math.random().toString(36).slice(2, 10);
  }

  // Assinatura do conteúdo: detecta alteração local sem guardar o registro inteiro na metassincronização.
  function assinatura(dados) {
    const texto = JSON.stringify(dados);
    let hash = 5381;
    for (let i = 0; i < texto.length; i++) hash = ((hash * 33) ^ texto.charCodeAt(i)) >>> 0;
    return texto.length.toString(36) + '-' + hash.toString(36);
  }

  const idLimpo = id => String(id).toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 74);

  function lerMeta(ns) {
    const bruto = LS.store(ns).ler(META_CHAVE, null);
    const listas = bruto?.listas && typeof bruto.listas === 'object' ? bruto.listas : {};
    for (const chave of Object.keys(listas)) {
      if (!Array.isArray(listas[chave])) listas[chave] = [];
      else listas[chave] = listas[chave].filter(item => item && typeof item.id === 'string' && item.id);
    }
    return { bruto, listas };
  }

  function salvarMeta(ns, chave, mapa) {
    const { bruto, listas } = lerMeta(ns);
    // O id precisa ficar dentro do item: o JSON não guarda a chave do Map.
    listas[chave] = [...mapa.entries()].map(([id, item]) => ({ id, ...item }));
    LS.store(ns).gravar(META_CHAVE, { versao: bruto?.versao || 1, listas });
  }

  // Envelopes do que está no localStorage agora. Registro novo, alterado ou apagado ganha versão nova.
  function prepararLocal(ns, chave) {
    const st = LS.store(ns);
    const lista = st.ler(chave, chave === 'cadastros' ? null : []);
    if (!Array.isArray(lista)) return null;
    const { listas } = lerMeta(ns);
    const mapa = new Map((listas[chave] || []).map(item => [item.id, item]));
    let mudouMeta = false;
    let mudouLista = false;
    const vistos = new Set();
    for (let indice = 0; indice < lista.length; indice++) {
      const registro = lista[indice];
      if (!registro) continue;
      if (chave === 'mensagens' && (typeof registro.id !== 'string' || !registro.id)) {
        const identidade = 'm-' + String(Date.now()).padStart(13, '0') + '-' + Math.random().toString(36).slice(2, 10);
        registro.id = identidade;
        LS.marcarNovo(ns, chave, identidade);
        mudouLista = true;
      }
      if (chave === 'mensagens' && !Number.isSafeInteger(registro.ts)) {
        registro.ts = Date.now() - indice;
        mudouLista = true;
      }
      if (typeof registro.id !== 'string' || !registro.id) continue;
      vistos.add(registro.id);
      const sig = assinatura(registro);
      const atual = mapa.get(registro.id);
      if (!atual) {
        const marcada = LS.origemNova(ns, chave, registro.id);
        mapa.set(registro.id, {
          v: marcada ? versaoNova() : '0000000000000-base',
          origem: marcada || 'base-' + idLimpo(registro.id),
          assinatura: sig,
          apagado: false
        });
        mudouMeta = true;
      } else if (atual.apagado || atual.assinatura !== sig) {
        mapa.set(registro.id, { ...atual, v: versaoNova(), assinatura: sig, apagado: false });
        mudouMeta = true;
      }
    }
    for (const [id, item] of mapa) {
      if (vistos.has(id) || item.apagado) continue;
      mapa.set(id, { ...item, v: versaoNova(), assinatura: '', apagado: true });
      mudouMeta = true;
    }
    if (mudouMeta) salvarMeta(ns, chave, mapa);
    if (mudouLista) {
      aplicando = true;
      try {
        st.gravar(chave, lista);
      } finally {
        aplicando = false;
      }
    }
    const envelopes = [];
    for (const registro of lista) {
      const item = mapa.get(registro.id);
      if (item) envelopes.push({ id: registro.id, v: item.v, origem: item.origem, apagado: false, dados: registro });
    }
    for (const [id, item] of mapa) {
      if (!vistos.has(id) && item.apagado) envelopes.push({ id, v: item.v, origem: item.origem, apagado: true, dados: {} });
    }
    return envelopes;
  }

  function confirmarLista(ns, chave, itens) {
    if (!Array.isArray(itens)) return;
    for (const item of itens) {
      if (!item || typeof item.id !== 'string') continue;
      const chaveConfirmada = chave + '|' + item.id;
      const atual = confirmados.get(chaveConfirmada);
      if (!atual || item.v > atual) confirmados.set(chaveConfirmada, item.v);
    }
  }

  // Aplica no localStorage o que veio do servidor, sem sobrescrever uma versão local mais nova.
  function aplicarRemoto(ns, chave, remotos) {
    if (!Array.isArray(remotos)) return false;
    const st = LS.store(ns);
    const { listas } = lerMeta(ns);
    const mapa = new Map((listas[chave] || []).map(item => [item.id, item]));
    const atual = st.ler(chave, chave === 'cadastros' ? null : []);
    const porId = new Map((Array.isArray(atual) ? atual : []).filter(item => item?.id).map(item => [item.id, item]));
    let mudouLista = false;
    let mudouMeta = false;
    for (const remoto of remotos) {
      if (!remoto || typeof remoto.id !== 'string' || !remoto.id) continue;
      const local = mapa.get(remoto.id);
      if (!local) {
        if (remoto.apagado) {
          if (porId.delete(remoto.id)) mudouLista = true;
          mapa.set(remoto.id, { v: remoto.v, origem: remoto.origem, assinatura: '', apagado: true });
          mudouMeta = true;
        } else if (!porId.has(remoto.id)) {
          porId.set(remoto.id, remoto.dados);
          mapa.set(remoto.id, { v: remoto.v, origem: remoto.origem, assinatura: assinatura(remoto.dados), apagado: false });
          mudouLista = mudouMeta = true;
        }
        continue;
      }
      // Mesmo código com origem diferente = dois registros que nasceram ao mesmo tempo.
      // Mantém o local e deixa o POST seguinte pedir a renumeração ao servidor.
      if (remoto.origem !== local.origem) continue;
      if (remoto.v <= local.v) continue;
      if (remoto.apagado) {
        if (porId.delete(remoto.id)) mudouLista = true;
        mapa.set(remoto.id, { v: remoto.v, origem: remoto.origem, assinatura: '', apagado: true });
      } else {
        const antes = porId.get(remoto.id);
        if (!antes || assinatura(antes) !== assinatura(remoto.dados)) {
          porId.set(remoto.id, remoto.dados);
          mudouLista = true;
        }
        mapa.set(remoto.id, { v: remoto.v, origem: remoto.origem, assinatura: assinatura(remoto.dados), apagado: false });
      }
      mudouMeta = true;
    }
    if (mudouMeta) salvarMeta(ns, chave, mapa);
    if (mudouLista) {
      const lista = [...porId.values()];
      if (chave === 'mensagens') lista.sort((a, b) => (b?.ts || 0) - (a?.ts || 0));
      if (chave === 'itens') lista.sort((a, b) => (b?.solicitadoEm || 0) - (a?.solicitadoEm || 0));
      aplicando = true;
      try {
        st.gravar(chave, lista);
      } finally {
        aplicando = false;
      }
    }
    return mudouLista;
  }

  // Código em colisão: o servidor renomeia e devolve de → para. Aqui a sessão, os rascunhos e as mensagens
  // que apontavam para o código antigo passam a apontar para o novo.
  function aplicarRenomeados(ns, renomeados) {
    if (!Array.isArray(renomeados) || !renomeados.length) return false;
    const st = LS.store(ns);
    const { bruto, listas } = lerMeta(ns);
    let mudou = false;
    for (const troca of renomeados) {
      if (!troca || !['cadastros', 'preenchendo', 'itens'].includes(troca.chave) || !troca.de || !troca.para) continue;
      const mapa = new Map((listas[troca.chave] || []).map(item => [item.id, item]));
      const meta = mapa.get(troca.de);
      if (!meta || meta.origem !== troca.origem) continue;
      const lista = st.ler(troca.chave, []);
      let renomeado = null;
      if (Array.isArray(lista) && lista.some(item => item?.id === troca.de)) {
        for (const item of lista) {
          if (item?.id !== troca.de) continue;
          item.id = troca.para;
          renomeado = item;
        }
        if (troca.chave !== 'itens') {
          const maior = Math.max(0, ...lista.map(item => +String(item.id).split('-')[1] || 0));
          if (maior > st.ler('seq', 0)) st.gravar('seq', maior);
        }
        aplicando = true;
        try {
          st.gravar(troca.chave, lista);
        } finally {
          aplicando = false;
        }
      }
      mapa.delete(troca.de);
      mapa.set(troca.para, { ...meta, id: troca.para, apagado: false, assinatura: renomeado ? assinatura(renomeado) : meta.assinatura });
      listas[troca.chave] = [...mapa.values()];
      if (troca.chave === 'itens') {
        // O cadastro de origem guarda o id da consulta (spc.pedido, fin.consultaId ou consultaId).
        for (const modulo of LS.modulos?.lista || []) {
          if (!modulo.ns) continue;
          const listaModulo = LS.store(modulo.ns).ler('cadastros', []);
          let mudouRefs = false;
          for (const registro of listaModulo) {
            if (registro?.spc?.pedido === troca.de) {
              registro.spc.pedido = troca.para;
              mudouRefs = true;
            }
            if (registro?.fin?.consultaId === troca.de) {
              registro.fin.consultaId = troca.para;
              mudouRefs = true;
            }
            if (registro?.consultaId === troca.de) {
              registro.consultaId = troca.para;
              mudouRefs = true;
            }
          }
          if (!mudouRefs) continue;
          aplicando = true;
          try {
            LS.store(modulo.ns).gravar('cadastros', listaModulo);
          } finally {
            aplicando = false;
          }
          agendar(modulo.ns, 'cadastros');
        }
        mudou = true;
        continue;
      }
      const sessao = st.ler('sessao', {});
      if (sessao?.reg === troca.de) {
        aplicando = true;
        try {
          st.gravar('sessao', { ...sessao, reg: troca.para });
        } finally {
          aplicando = false;
        }
      }
      const rascunhos = st.ler('rascunhos', {});
      let mudouRascunhos = false;
      for (const rascunho of Object.values(rascunhos || {})) {
        if (rascunho && rascunho.reg === troca.de) {
          rascunho.reg = troca.para;
          mudouRascunhos = true;
        }
      }
      if (mudouRascunhos) {
        aplicando = true;
        try {
          st.gravar('rascunhos', rascunhos);
        } finally {
          aplicando = false;
        }
      }
      const mensagens = st.ler('mensagens', []);
      if (Array.isArray(mensagens) && mensagens.some(item => item?.reg === troca.de)) {
        for (const item of mensagens) {
          if (item?.reg !== troca.de) continue;
          item.reg = troca.para;
          // A mensagem que informa o código também passa a mostrar o novo.
          if (typeof item.texto === 'string') item.texto = item.texto.replaceAll(troca.de, troca.para);
        }
        aplicando = true;
        try {
          st.gravar('mensagens', mensagens);
        } finally {
          aplicando = false;
        }
      }
      const consultas = LS.store(CONSULTAS).ler('itens', []);
      if (Array.isArray(consultas) && consultas.some(item => item?.ref_id === troca.de)) {
        for (const item of consultas) if (item?.ref_id === troca.de) item.ref_id = troca.para;
        aplicando = true;
        try {
          LS.store(CONSULTAS).gravar('itens', consultas);
        } finally {
          aplicando = false;
        }
        agendar(CONSULTAS, 'itens');
      }
      mudou = true;
    }
    if (mudou) {
      LS.store(ns).gravar(META_CHAVE, { versao: bruto?.versao || 1, listas });
      // As mensagens que citavam o código antigo também precisam chegar ao servidor com o novo "reg".
      agendar(ns, 'mensagens');
    }
    return mudou;
  }

  function coletarPendentes(ns) {
    const alvo = alvos.find(item => item.ns === ns);
    const pendentes = {};
    let total = 0;
    for (const chave of alvo.chaves) {
      const envelopes = prepararLocal(ns, chave);
      if (!envelopes) continue;
      const itens = envelopes.filter(item => confirmados.get(chave + '|' + item.id) !== item.v);
      if (itens.length) {
        pendentes[chave] = itens;
        total += itens.length;
      }
    }
    return total ? pendentes : null;
  }

  function pedir(corpo, ns) {
    const url = new URL(endpoint);
    if (ns) url.searchParams.set('ns', ns);
    const opcoes = { cache: 'no-store' };
    if (corpo) {
      opcoes.method = 'POST';
      opcoes.headers = { 'Content-Type': 'application/json' };
      opcoes.body = JSON.stringify(corpo);
    }
    return fetch(url, opcoes);
  }

  async function lerRemoto() {
    const mapa = new Map();
    if (pagina === 'adm' && alvos.length > 1) {
      const resposta = await pedir();
      if (resposta.status === 204) {
        disponivel = false;
        definirEstado('local');
        return null;
      }
      if (!resposta.ok) throw new Error('Falha ao ler cadastros');
      const { dados } = await resposta.json();
      for (const alvo of alvos) mapa.set(alvo.ns, dados?.[alvo.ns]?.listas || {});
      return mapa;
    }
    const respostas = await Promise.all(alvos.map(alvo => pedir(null, alvo.ns)));
    for (let i = 0; i < respostas.length; i++) {
      const resposta = respostas[i];
      if (resposta.status === 204) {
        disponivel = false;
        definirEstado('local');
        return null;
      }
      if (!resposta.ok) throw new Error('Falha ao ler cadastros');
      const dados = await resposta.json();
      mapa.set(alvos[i].ns, dados.listas || {});
    }
    return mapa;
  }

  async function enviarLote(ns, pendentes) {
    const resposta = await pedir({ ns, listas: pendentes });
    if (resposta.status === 204) {
      disponivel = false;
      definirEstado('local');
      return false;
    }
    const corpo = await resposta.json().catch(() => ({}));
    if (!resposta.ok && !(resposta.status === 400 && Array.isArray(corpo.recusados))) {
      throw new Error('Falha ao enviar cadastros');
    }
    let mudou = false;
    if (Array.isArray(corpo.renomeados)) mudou = aplicarRenomeados(ns, corpo.renomeados) || mudou;
    const alvo = alvos.find(item => item.ns === ns);
    for (const chave of alvo.chaves) {
      const mudouLista = aplicarRemoto(ns, chave, corpo.listas?.[chave]);
      if (mudouLista) mudou = true;
      if (mudouLista && ns === CONSULTAS) entregarConsultas();
      confirmarLista(ns, chave, corpo.listas?.[chave]);
    }
    for (const [chave, itens] of Object.entries(pendentes)) {
      for (const item of itens) {
        const chaveConfirmada = chave + '|' + item.id;
        if (!confirmados.has(chaveConfirmada)) confirmados.set(chaveConfirmada, item.v);
      }
    }
    for (const recusado of corpo.recusados || []) {
      const envelope = (pendentes[recusado.chave] || []).find(item => item.id === recusado.id);
      if (envelope) confirmados.set(recusado.chave + '|' + envelope.id, envelope.v);
    }
    return mudou;
  }

  // Um lote de até 40 registros por chave (80 no total) fica abaixo do limite do servidor e cabe na resposta.
  function proximoLote(pendentes) {
    const lote = {};
    let total = 0;
    for (const [chave, itens] of Object.entries(pendentes)) {
      if (!itens.length || total >= 80) continue;
      const parte = itens.slice(0, Math.min(40, 80 - total));
      if (!parte.length) continue;
      lote[chave] = parte;
      total += parte.length;
    }
    return total ? lote : null;
  }

  async function enviar(ns, pendentes) {
    let mudou = false;
    for (let lote = proximoLote(pendentes); lote; lote = proximoLote(pendentes)) {
      if (await enviarLote(ns, lote)) mudou = true;
      for (const [chave, itens] of Object.entries(lote)) pendentes[chave] = pendentes[chave].slice(itens.length);
    }
    return mudou;
  }

  function entregarConsultas() {
    try {
      window.ApiCorrespondentes?.consultas?.entregarPendentes?.();
    } catch (e) {
      /* sem o módulo de origem nesta página, a resposta é entregue na próxima abertura */
    }
  }

  function podeRedesenhar() {
    if (!LS.app || typeof LS.render !== 'function') return false;
    const modal = document.getElementById('modal');
    if (modal && !modal.hidden) return false;
    const ativo = document.activeElement;
    if (ativo && ativo.matches?.('input, textarea, select, [contenteditable="true"]')) return false;
    if (pagina === 'adm') return true;
    const rota = LS.rota();
    return rota === 'area' || rota === 'acompanhar' || ['mensagens', 'todas-mensagens'].includes(rota) || rota.startsWith('mensagens/');
  }

  function redesenhar() {
    if (podeRedesenhar()) LS.render();
  }

  async function executar({ direto = false } = {}) {
    let mudou = false;
    if (!direto) {
      ultimaConsulta = Date.now();
      const remotos = await lerRemoto();
      if (!remotos) return;
      for (const alvo of alvos) {
        for (const chave of alvo.chaves) prepararLocal(alvo.ns, chave);
        const listas = remotos.get(alvo.ns) || {};
        for (const chave of alvo.chaves) {
          const mudouLista = aplicarRemoto(alvo.ns, chave, listas[chave]);
          if (mudouLista) mudou = true;
          if (mudouLista && alvo.ns === CONSULTAS) entregarConsultas();
          confirmarLista(alvo.ns, chave, listas[chave]);
        }
      }
    }
    for (const alvo of alvos) {
      const pendentes = coletarPendentes(alvo.ns);
      if (!pendentes) continue;
      if (await enviar(alvo.ns, pendentes)) mudou = true;
    }
    espera = 0;
    bloqueadoAte = 0;
    definirEstado('conectado');
    if (mudou) redesenhar();
  }

  function falhou() {
    espera = espera ? Math.min(espera * 2, ESPERA_MAXIMA) : ESPERA_INICIAL;
    bloqueadoAte = Date.now() + espera;
    definirEstado('pendente');
  }

  function sincronizar({ forcar = false, direto = false } = {}) {
    if (!disponivel) return Promise.resolve();
    if (!forcar && Date.now() < bloqueadoAte) return Promise.resolve();
    if (emCurso) return emCurso.then(() => sincronizar({ forcar, direto }));
    emCurso = executar({ direto })
      .catch(falhou)
      .finally(() => {
        emCurso = null;
      });
    return emCurso;
  }

  function agendar(ns, chave) {
    const alvo = alvos.find(item => item.ns === ns && item.chaves.includes(chave));
    if (!alvo) return;
    clearTimeout(agendados.get(ns));
    agendados.set(
      ns,
      setTimeout(() => {
        inicializacao.then(() => sincronizar({ forcar: true, direto: true }));
      }, ATRASO_ENVIO)
    );
  }

  LS.aoGravar((ns, chave) => {
    if (aplicando) return;
    agendar(ns, chave);
  });

  window.addEventListener('online', () => sincronizar({ forcar: true }));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - ultimaConsulta >= MINIMO_ENTRE_CONSULTAS) sincronizar();
  });

  const mensagem = () =>
    ({
      local: 'Salvo neste navegador.',
      conectado: 'Sincronização ativa.',
      pendente: 'Salvo neste navegador. Sincronização pendente.'
    })[estado];
  LS.sincroniaCadastros = { sincronizar, mensagem, estado: () => estado, disponivel: () => disponivel, pronto: () => inicializacao };

  // O servidor estático comum responde ao HEAD sem o cabeçalho da Vercel.
  const iniciar = () =>
    fetch(script, { method: 'HEAD' })
      .then(resposta => {
        if (resposta.headers.get('X-LoveSale-Cadastros') !== '1') return;
        disponivel = true;
        if (pagina === 'adm') {
          setInterval(() => {
            if (!document.hidden) sincronizar();
          }, INTERVALO_ADM);
        }
        return sincronizar({ forcar: true });
      })
      .catch(() => {});

  const inicializacao = document.readyState === 'loading' ? new Promise(resolve => {
    document.addEventListener('DOMContentLoaded', () => iniciar().then(resolve), { once: true });
  }) : iniciar();
})();
