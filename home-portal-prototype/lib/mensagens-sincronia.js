/* Edições das mensagens feitas pela ADM, iguais em todos os computadores (28/12/2026).
   Toda página recebe de api/mensagens.mjs e guarda no banco de Mensagens ADM Interno deste navegador; LS.mensagensPadrao lê dali.
   Só app/adm/mensagens envia. Sem a API (arquivo local ou sem Blob), a edição fica só neste navegador. */
(() => {
  'use strict';

  const CODIGOS = window.MensagensCodigos;
  const PORTAL = 'Portal Love Sale';
  const CHAVE_SINCRONIA = 'ls-mensagens-sincronia-v1'; // id → { versao, marca } do que veio da API ou foi para ela
  const CHAVE_CONSULTA = 'ls-mensagens-consulta';
  const MINIMO_ENTRE_CONSULTAS = 30000;
  const endpoint = new URL('api/mensagens', document.currentScript?.src ? new URL('../', document.currentScript.src) : window.LS?.raiz || location.origin + '/');
  const semApi = resposta => resposta.status === 204 || resposta.status === 404;

  const lerJson = chave => {
    try {
      return JSON.parse(localStorage.getItem(chave));
    } catch {
      return null;
    }
  };
  const gravarJson = (chave, valor) => {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
      return true;
    } catch {
      return false; // sem espaço ou sem permissão: vale o que já estava guardado
    }
  };
  const lerBanco = () => {
    const db = lerJson(CODIGOS.CHAVE_BANCO);
    return db?.msgs ? db : { msgs: {}, varsNovas: {}, semExemplos: true };
  };
  const lerSincronia = () => lerJson(CHAVE_SINCRONIA) || {};

  // Mensagem do portal é achada pela chave do código; a criada pela ADM, pelo número.
  const idDe = m => m.chave || 'adm:' + m.cod;
  const achar = (db, id) => Object.values(db.msgs).find(m => idDe(m) === id);
  // Muda quando a ADM mexe na mensagem. Texto novo no código não conta.
  const marca = m => JSON.stringify([m.status, m.versoes.filter(v => v.por !== PORTAL), m.eventos || []]);
  const daAdm = m => m.origem !== 'PORTAL' || m.versoes.some(v => v.por !== PORTAL) || !!m.eventos?.length;

  function guardarRecebida(db, sincronia, id, { registro, versao }) {
    const local = achar(db, id);
    if (local) delete db.msgs[local.cod];
    const cod = CODIGOS.numero(id) || registro.cod;
    db.msgs[cod] = { ...registro, cod };
    sincronia[id] = { versao, marca: marca(db.msgs[cod]) };
  }
  const mudouAqui = (local, sincronia, id, exemplos) =>
    !!local && daAdm(local) && marca(local) !== (sincronia[id]?.marca ?? (exemplos[local.cod] ? marca(exemplos[local.cod]) : ''));

  let ligada = null; // null: ainda não consultou · false: sem API
  let remotas = {};
  // Devolve true quando alguma mensagem deste navegador mudou. A edição feita aqui e ainda não enviada não é trocada.
  async function receber({ exemplos = {} } = {}) {
    let resposta;
    try {
      resposta = await fetch(endpoint, { cache: 'no-store' });
    } catch {
      return false; // sem conexão: continuam as últimas edições recebidas
    }
    if (semApi(resposta)) ligada = false;
    if (semApi(resposta) || !resposta.ok) return false;
    const { itens } = await resposta.json();
    ligada = true;
    remotas = itens || {};
    const db = lerBanco();
    CODIGOS.arrumar(db);
    const sincronia = lerSincronia();
    let mudou = false;
    for (const [id, item] of Object.entries(remotas)) {
      const local = achar(db, id);
      if (mudouAqui(local, sincronia, id, exemplos) || (local && sincronia[id]?.versao === item.versao)) continue;
      guardarRecebida(db, sincronia, id, item);
      mudou = true;
    }
    if (mudou && gravarJson(CODIGOS.CHAVE_BANCO, db)) gravarJson(CHAVE_SINCRONIA, sincronia);
    return mudou;
  }
  async function enviar(id, base, registro) {
    const resposta = await fetch(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ edicao: { id, base, registro } })
    });
    if (semApi(resposta)) return { estado: 'local' };
    if (!resposta.ok) throw new Error('Falha ao salvar a mensagem');
    return resposta.json();
  }

  window.MensagensSincronia = {
    CHAVE_SINCRONIA, receber, enviar, idDe, achar, marca, lerSincronia, guardarRecebida,
    ligada: () => ligada, remota: id => remotas[id] || null,
    guardarSincronia: s => gravarJson(CHAVE_SINCRONIA, s),
    mudadas: (db, exemplos = {}) => {
      const sincronia = lerSincronia();
      return Object.values(db.msgs).filter(m => mudouAqui(m, sincronia, idDe(m), exemplos));
    }
  };

  // Nas páginas do portal, uma consulta a cada 30 segundos no máximo. O módulo de mensagens consulta por conta própria (data-sob-demanda).
  if (document.currentScript?.dataset?.sobDemanda !== undefined) return;
  try {
    if (Date.now() - Number(sessionStorage.getItem(CHAVE_CONSULTA) || 0) < MINIMO_ENTRE_CONSULTAS) return;
    sessionStorage.setItem(CHAVE_CONSULTA, String(Date.now()));
  } catch {
    // Sem armazenamento de sessão, consulta a cada página.
  }
  if (typeof fetch === 'function' && location.protocol.startsWith('http')) window.MensagensSincronia.pronto = receber();
})();
