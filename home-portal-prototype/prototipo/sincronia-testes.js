/* Love Sale · Sincronização dos testes do gestor com o Blob, econômica em operações (11/12/2026).
   Quando consulta o servidor: ao abrir a página, ao voltar para a aba (no máximo uma vez a cada 30 s), logo depois de salvar,
   quando a internet volta e a cada 60 s só na página de Testes. As outras páginas não consultam em intervalo.
   O que o servidor já confirmou não é reenviado, e depois de uma falha a próxima tentativa espera cada vez mais (30 s a 15 min).
   Motivo: cada leitura e cada gravação contam no limite do Blob da Vercel (o plano Hobby bloqueou em 10/12/2026). */
(() => {
  'use strict';

  const LS = window.LS;
  const dados = LS.testes;
  const versoes = LS.versoesTestes;
  const endpoint = new URL('api/testes', LS.raiz);
  const naPaginaDeTestes = Boolean(document.getElementById('ts-lista'));
  const INTERVALO_TESTES = 60000;
  const MINIMO_ENTRE_CONSULTAS = 30000;
  const ESPERA_INICIAL = 30000;
  const ESPERA_MAXIMA = 15 * 60000;
  let estado = 'verificando';
  let emCurso;
  let agendamento;
  let repeticao;
  let ultimaConsulta = 0;
  let espera = 0;
  let bloqueadoAte = 0;
  let remotos;
  let etag;
  // Versões que o servidor já recebeu (gravou, já tinha ou recusou), por teste. Só uma versão nova é enviada de novo.
  const confirmados = new Map();
  const assinatura = item => versoes.campos.map(campo => versoes.versao(item, campo)).join('|');

  function definirEstado(valor) {
    if (estado === valor) return;
    estado = valor;
    window.dispatchEvent(new Event('ls:testes-sincronia'));
  }

  async function pedir(corpo) {
    const opcoes = { cache: 'no-store' };
    if (corpo) {
      opcoes.method = 'POST';
      opcoes.headers = { 'Content-Type': 'application/json' };
      opcoes.body = JSON.stringify(corpo);
    } else if (etag) {
      opcoes.headers = { 'If-None-Match': etag };
    }
    return fetch(endpoint, opcoes);
  }

  function receber(itens) {
    remotos = new Map(itens.map(item => [item.id, item]));
    dados.receber(itens);
  }

  function listarPendentes() {
    return dados.listarTodos().filter(item =>
      versoes.maisRecente(item, remotos?.get(item.id)) && confirmados.get(item.id) !== assinatura(item)
    );
  }

  // Envia um lote. Teste recusado pelo servidor (ex.: página desconhecida) fica marcado e não volta a cada consulta.
  async function enviarLote(lote) {
    const envio = await pedir({ itens: lote });
    const corpo = await envio.json().catch(() => ({}));
    if (!envio.ok && !(envio.status === 400 && Array.isArray(corpo.recusados))) throw new Error('Falha ao enviar testes');
    if (!Array.isArray(corpo.itens) && !Array.isArray(corpo.recusados)) throw new Error('Envio sem confirmação');
    if (Array.isArray(corpo.itens)) receber(corpo.itens);
    for (const item of lote) confirmados.set(item.id, assinatura(item));
  }

  async function trocar() {
    ultimaConsulta = Date.now();
    clearTimeout(repeticao);
    let pendentes = [];
    try {
      pendentes = listarPendentes();
      if (!remotos || !pendentes.length) {
        const resposta = await pedir();
        if (resposta.status === 204 || resposta.status === 404) {
          remotos = undefined;
          etag = undefined;
          espera = 0;
          bloqueadoAte = 0;
          definirEstado('local');
          return;
        }
        if (resposta.status !== 304) {
          if (!resposta.ok) throw new Error('Falha ao ler testes');
          receber((await resposta.json()).itens);
          etag = resposta.headers.get('ETag');
        }
        pendentes = listarPendentes();
      }
      for (let i = 0; i < pendentes.length; i += 30) await enviarLote(pendentes.slice(i, i + 30));
      espera = 0;
      bloqueadoAte = 0;
      definirEstado('conectado');
    } catch {
      espera = espera ? Math.min(espera * 2, ESPERA_MAXIMA) : ESPERA_INICIAL;
      bloqueadoAte = Date.now() + espera;
      definirEstado('pendente');
      if (pendentes.length) repeticao = setTimeout(() => sincronizar(), espera);
    }
  }

  // forcar: ignora a espera depois de falha (ação da pessoa, como salvar um teste ou a internet voltar).
  function sincronizar({ forcar = false } = {}) {
    if (estado === 'local' && !forcar) return Promise.resolve();
    if (!forcar && Date.now() < bloqueadoAte) return Promise.resolve();
    if (!emCurso) emCurso = trocar().finally(() => { emCurso = null; });
    return emCurso;
  }

  async function editar(edicao) {
    await inicializacao;
    if (estado === 'local') return dados.editarLocal(edicao);
    // Um teste recém-criado precisa chegar ao servidor antes da sua primeira edição.
    if (!remotos || listarPendentes().length) await sincronizar({ forcar: true });
    if (estado === 'local') return dados.editarLocal(edicao);
    try {
      const resposta = await pedir({ edicao });
      if (!resposta.ok) throw new Error('Falha ao salvar edição');
      if (resposta.status === 204) return dados.editarLocal(edicao);
      const resultado = await resposta.json();
      if (resultado.item) {
        dados.receber([resultado.item]);
        remotos?.set(resultado.item.id, resultado.item);
        confirmados.set(resultado.item.id, assinatura(resultado.item));
      }
      return resultado;
    } catch {
      definirEstado('pendente');
      return { estado: 'pendente' };
    }
  }

  window.addEventListener('ls:testes-editados', () => {
    if (estado === 'local') return;
    if (estado === 'conectado') definirEstado('enviando');
    clearTimeout(agendamento);
    // Várias edições seguidas viram um envio só.
    agendamento = setTimeout(() => {
      const enviar = () => sincronizar({ forcar: true });
      if (emCurso) emCurso.then(enviar);
      else enviar();
    }, 500);
  });
  window.addEventListener('online', () => sincronizar({ forcar: true }));
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && Date.now() - ultimaConsulta >= MINIMO_ENTRE_CONSULTAS) sincronizar();
  });

  const mensagem = () => ({
    verificando: 'Verificando sincronização…',
    local: 'Sincronização indisponível. Alterações salvas neste navegador.',
    conectado: 'Sincronização ativa.',
    enviando: 'Salvo neste navegador. Enviando…',
    pendente: 'Salvo neste navegador. Sincronização pendente.'
  })[estado];
  LS.sincroniaTestes = { sincronizar, mensagem, editar };

  if (naPaginaDeTestes) {
    setInterval(() => {
      if (!document.hidden) sincronizar();
    }, INTERVALO_TESTES);
  }
  const inicializacao = sincronizar();
})();
