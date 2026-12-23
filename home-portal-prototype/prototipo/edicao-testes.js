/* Editor de testes com rascunho por aba e revisão de conflitos. */
(() => {
  'use strict';

  const LS = window.LS;
  const dados = LS.testes;
  const versoes = LS.versoesTestes;
  const rascunhos = new Map();

  function lerRascunho(chave) {
    if (rascunhos.has(chave)) return rascunhos.get(chave);
    try {
      return JSON.parse(sessionStorage.getItem(chave));
    } catch {
      return null;
    }
  }

  function guardarRascunho(chave, rascunho) {
    rascunhos.set(chave, rascunho);
    try {
      if (rascunho) sessionStorage.setItem(chave, JSON.stringify(rascunho));
      else sessionStorage.removeItem(chave);
    } catch {
      // Sem armazenamento de sessão, o rascunho fica disponível nesta página.
    }
  }

  function abrir({ tela, item, campo = 'texto', depois }) {
    const chave = 'ls-testes:rascunho:' + (item ? campo + ':' + item.id : 'novo:' + tela.pagina);
    const inicial = lerRascunho(chave);
    const base = inicial?.base ?? (item ? versoes.versao(item, campo) : '');
    const valor = inicial?.valor ?? item?.[campo] ?? '';
    const resposta = campo === 'resposta';
    const titulo = item ? (resposta ? 'Resposta do desenvolvedor' : 'Editar teste') : 'Novo teste · ' + tela.titulo;
    const rotulo = resposta ? 'Resposta' : 'O que precisa ser testado ou corrigido?';
    let versaoEmRevisao;

    const dialogo = LS.modal({
      titulo,
      classe: 'modal-teste', // encostado à direita, para não cobrir a tela que está sendo testada
      corpo: `<label class="campo"><span class="rot">${rotulo}</span>
        <textarea id="ts-descricao" class="inp teste-txt" rows="4" maxlength="2000" aria-describedby="ts-erro"></textarea>
        <span class="erro" id="ts-erro" role="alert"></span>
      </label>
      <div class="ts-conflito" hidden>
        <strong>Versão salva por outra pessoa</strong>
        <p></p>
        <label><input type="checkbox"> Substituir a versão salva pelo meu texto</label>
      </div>`,
      botoes: [
        { txt: resposta ? 'Salvar resposta' : 'Salvar teste', fn: () => {
          salvar();
          return false;
        } },
        { txt: 'Fechar editor', cls: 'contorno' }
      ]
    });
    const entrada = dialogo.querySelector('textarea');
    entrada.value = valor;
    const erro = dialogo.querySelector('#ts-erro');
    const conflito = dialogo.querySelector('.ts-conflito');
    const confirmar = conflito.querySelector('input');
    const submit = dialogo.querySelector('.mpe [data-lado="direita"]');

    entrada.addEventListener('input', () => {
      guardarRascunho(chave, { valor: entrada.value, base });
    });

    async function salvar() {
      if (submit.disabled) return;
      const texto = entrada.value.trim();
      if (!resposta && !texto) {
        erro.textContent = 'Escreva o teste antes de salvar.';
        entrada.focus();
        return;
      }
      if (versaoEmRevisao !== undefined && !confirmar.checked) {
        erro.textContent = 'Compare as versões e confirme se deseja substituir o texto salvo.';
        confirmar.focus();
        return;
      }

      const rascunho = { valor: entrada.value, base };
      guardarRascunho(chave, rascunho);
      submit.disabled = true;
      entrada.readOnly = true;
      erro.textContent = '';
      try {
        const resultado = item
          ? await LS.sincroniaTestes.editar({ id: item.id, campo, base: versaoEmRevisao ?? base, valor: texto })
          : { estado: dados.criar(tela, texto) ? 'salvo' : 'limite' };
        if (resultado.estado === 'salvo') {
          if (lerRascunho(chave) === rascunho) guardarRascunho(chave, null);
          if (dialogo.isConnected) {
            LS.fecharModal();
            depois?.();
          }
          LS.toast(resposta ? 'Resposta salva.' : 'Teste salvo.');
          return;
        }
        if (!dialogo.isConnected) return;
        if (resultado.estado === 'conflito') {
          versaoEmRevisao = versoes.versao(resultado.item, campo);
          conflito.querySelector('p').textContent = resultado.item[campo] || 'Campo vazio.';
          confirmar.checked = false;
          conflito.hidden = false;
          erro.textContent = 'Este campo mudou enquanto você editava. Seu rascunho foi mantido.';
          return;
        }
        erro.textContent = {
          limite: 'Limite de 20 testes abertos nesta página.',
          indisponivel: 'O teste foi arquivado ou está indisponível. Seu rascunho foi mantido.',
          pendente: 'A sincronização falhou. Seu rascunho foi mantido. Tente salvar novamente.'
        }[resultado.estado];
      } catch {
        erro.textContent = 'Não foi possível salvar o teste. Tente novamente.';
      } finally {
        submit.disabled = false;
        entrada.readOnly = false;
      }
    }
  }

  function arquivar(id) {
    LS.confirmar({
      titulo: 'Arquivar teste',
      texto: 'O teste sai da lista de abertos. A pergunta e a resposta ficam disponíveis em Arquivados.',
      sim: 'Arquivar',
      fn: () => {
        if (dados.arquivar(id, true)) LS.toast('Teste arquivado.');
      }
    });
  }

  LS.edicaoTestes = { abrir, arquivar };
})();
