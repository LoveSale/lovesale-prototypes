/* Love Sale · Lista, cadastro e edição dos testes por módulo. */
(() => {
  'use strict';

  const LS = window.LS;
  const dados = LS.testes;
  const esc = LS.esc;
  const el = id => document.getElementById(id);
  const seletor = el('ts-modulo');
  const status = el('ts-status');
  const lista = el('ts-lista');
  const parametros = new URLSearchParams(location.search);
  const origem = parametros.get('de') || '';
  const pedido = parametros.get('m');
  const modulo = Object.hasOwn(dados.telas, pedido) ? pedido : '';
  const dataHora = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  const rotulo = item => dados.telas[item.area].nome + (item.tela === dados.telas[item.area].nome ? '' : ' · ' + item.tela);
  const todos = 'Todos os módulos';

  for (const [codigo, tela] of Object.entries(dados.telas)) {
    const grupo = LS.modulos.obter(codigo) ? 'ts-modulos-cadastros' : 'ts-modulos-portal';
    el(grupo).append(new Option(tela.nome, codigo));
  }
  seletor.value = modulo;
  seletor.addEventListener('change', () => {
    const url = new URL(location.href);
    const codigo = seletor.value;
    if (codigo) url.searchParams.set('m', codigo);
    else url.searchParams.delete('m');
    location.assign(url.href);
  });
  window.addEventListener('pageshow', () => { seletor.value = modulo; });

  el('ts-titulo').textContent = modulo ? dados.telas[modulo].nome : todos;
  el('ts-novo').hidden = !modulo;

  const volta = dados.linkTela(origem);
  if (volta) {
    el('ts-voltar').href = volta;
    el('ts-voltar').textContent = 'Voltar para a página';
  }

  function doModulo() {
    return dados.listarTodos().filter(item => !modulo || dados.grupo(item) === modulo);
  }

  function visiveis(itens = doModulo()) {
    return itens.filter(item => {
      if (status.value === 'arquivados') return item.apagado && (item.texto || item.resposta);
      if (item.apagado) return false;
      return status.value === 'todos' || Boolean(item.concluido) === (status.value === 'concluidos');
    }).sort((a, b) => b.atualizado - a.atualizado);
  }

  function cartao(item) {
    const id = esc(item.id);
    const link = dados.linkTela(item.pagina);
    return `<article class="card ts-cartao">
      <h3>${esc(rotulo(item))}</h3>
      <p class="ts-relato">${esc(item.texto)}</p>
      ${item.resposta ? `<div class="ts-resp"><b>Resposta do desenvolvedor</b>${esc(item.resposta)}</div>` : ''}
      <div class="linha ts-metadados">
        <small>Criado em ${dataHora.format(item.criado)}</small>
        ${link ? `<a class="lk" href="${esc(link)}">Ir para a página</a>` : ''}
        ${item.apagado ? '' : `<label class="ts-conclusao"><input type="checkbox" data-id="${id}"${item.concluido ? ' checked' : ''}> Concluído</label>`}
      </div>
      <div class="linha">
        ${item.apagado
          ? `<button type="button" class="btn contorno" data-act="ts-restaurar" data-id="${id}">Restaurar teste</button>`
          : `${item.concluido ? '' : `<button type="button" class="btn contorno" data-act="ts-editar" data-id="${id}">Editar teste</button>`}
            <button type="button" class="btn contorno" data-act="ts-responder" data-id="${id}">${item.resposta ? 'Editar resposta' : 'Responder'}</button>
            <button type="button" class="btn contorno" data-act="ts-arquivar" data-id="${id}">Arquivar teste</button>`}
      </div>
    </article>`;
  }

  function desenhar() {
    const itens = doModulo();
    const abertos = itens.filter(item => !item.apagado && !item.concluido).length;
    const concluidos = itens.filter(item => !item.apagado && item.concluido).length;
    const arquivados = itens.filter(item => item.apagado && (item.texto || item.resposta)).length;
    const resumo = `Abertos: ${abertos} · Concluídos: ${concluidos} · Arquivados: ${arquivados} · ${LS.sincroniaTestes.mensagem()}`;
    if (el('ts-resumo').textContent !== resumo) el('ts-resumo').textContent = resumo;
    const vistos = visiveis(itens);
    el('ts-copiar').disabled = !vistos.length;
    const html = vistos.map(cartao).join('') || '<p class="card vazio-g">Nenhum teste neste filtro.</p>';
    if (html === ultimoHtml) return;
    ultimoHtml = html;
    lista.innerHTML = html;
  }

  let ultimoHtml;
  function abrirEditor(id, campo) {
    const item = doModulo().find(teste => teste.id === id && !teste.apagado);
    if (item) LS.edicaoTestes.abrir({ item, campo });
  }

  LS.acao('ts-editar', botao => abrirEditor(botao.dataset.id, 'texto'));
  LS.acao('ts-responder', botao => abrirEditor(botao.dataset.id, 'resposta'));
  LS.acao('ts-arquivar', botao => LS.edicaoTestes.arquivar(botao.dataset.id));
  LS.acao('ts-restaurar', botao => {
    if (dados.arquivar(botao.dataset.id, false)) LS.toast('Teste restaurado.');
    else LS.toast('Limite de 20 testes abertos nesta página.');
  });

  lista.addEventListener('change', ev => {
    const id = ev.target.dataset.id;
    if (!id) return;
    if (!dados.definirConclusao(id, ev.target.checked)) {
      ev.target.checked = !ev.target.checked;
      LS.toast('Não foi possível alterar a situação. Confira o limite de testes abertos.');
      return;
    }
    lista.querySelector(`input[data-id="${CSS.escape(id)}"]`)?.focus();
    LS.toast('Situação salva.');
  });

  status.addEventListener('change', desenhar);
  el('ts-novo').addEventListener('click', () => {
    if (!modulo) return;
    const tela = dados.telaDoGrupo(modulo, origem);
    LS.edicaoTestes.abrir({
      tela,
      depois() {
        status.value = 'abertos';
        desenhar();
      }
    });
  });
  el('ts-atualizar').addEventListener('click', async () => {
    await LS.sincroniaTestes.sincronizar({ forcar: true });
    desenhar();
  });
  el('ts-copiar').addEventListener('click', async () => {
    const texto = visiveis().map(item => '[' + rotulo(item) + '] ' + item.texto).join('\n');
    try {
      await navigator.clipboard.writeText(texto);
      LS.toast('Lista copiada.');
    } catch {
      LS.modal({ titulo: 'Copiar lista', corpo: `<textarea class="inp ok" rows="8" aria-label="Lista de testes" readonly>${esc(texto)}</textarea>` });
      document.querySelector('#modal textarea').select();
    }
  });
  dados.aoAlterar(desenhar);
  window.addEventListener('ls:testes-sincronia', desenhar);
  desenhar();
})();
