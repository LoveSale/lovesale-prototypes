/* Fotógrafos · portfólio de fotografias (tipo portfolio, registrado no kit em LS.campos.tipos).
   Regra aprovada: até 30 fotos numa única galeria, no mesmo pop-up.
   - Arrastar várias fotos ou escolher uma ou várias; adicionar e remover; as mudanças só valem ao clicar em "Enviar fotos".
   - Miniaturas quadradas de tamanho fixo (não mudam com a quantidade).
   - Foto ampliada com setas anterior/próxima e rolo de miniaturas clicáveis, com a foto atual em destaque.
   Abre no pop-up único do kit (LS.modal). Valor guardado: d.portfolio = [nome do arquivo, …].
   O conteúdo de cada foto fica no navegador: d.anexos.portfolio = { nome: referência } (ou 'exemplo' na demonstração). */
(() => {
  'use strict';
  const esc = LS.esc,
    C = LS.campos,
    MAX = 30;
  const chave = nome => 'portfolio/' + nome;
  const urlDe = it => it.url || (C.arquivo(chave(it.nome)) || {}).url || (C.exemplos.portfolio ? C.exemplos.portfolio() : '');
  const fotos = d => (Array.isArray(d.portfolio) ? d.portfolio : []);

  C.tipos.portfolio = {
    html(f, d, erros) {
      const n = fotos(d).length,
        err = erros[f.id],
        pode = !f.somenteVer;
      return (
        '<div class="campo' +
        (err ? ' tem-erro' : '') +
        ' campo-cheio"><div class="rot">' +
        esc(f.l) +
        ' <span class="ast">*</span></div><div class="fot-portfolio-box"><b>📷 ' +
        n +
        ' de ' +
        MAX +
        ' fotos</b>' +
        (pode
          ? '<button type="button" class="btn azul" data-act="portfolio-editar" data-f="' +
            f.id +
            '">' +
            (n ? 'Gerenciar fotos' : '+ Anexar fotos') +
            '</button>'
          : '') +
        (n ? '<button type="button" class="btn contorno" data-act="portfolio-ver" data-f="' + f.id + '">Ver galeria</button>' : '') +
        '</div>' +
        (err ? '<div class="erro">' + esc(err) + '</div>' : '') +
        '</div>'
      );
    },
    valor: (f, v) => {
      const n = (v || []).length;
      return n ? n + (n === 1 ? ' foto' : ' fotos') + ' no portfólio' : '<span class="fc-vazio">Nenhuma foto</span>';
    },
    validar: (f, d) => (fotos(d).length ? '' : 'Anexe pelo menos 1 foto do seu trabalho.')
  };

  // Endereço de cada foto já enviada. Sem conteúdo (fora da demonstração) devolve '' para ninguém aprovar uma imagem de exemplo.
  const IMAGENS = { tipos: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], maxMB: 15, erro: 'Cada foto deve ter até 15 MB.' };
  const carregar = (nomes, refs) =>
    Promise.all(
      nomes.map(async nome => {
        const ref = refs === 'exemplo' ? refs : refs?.[nome];
        if (ref === 'exemplo') return C.exemplos.portfolio();
        return ref && (await C.carregarArquivo(ref, ref)) ? C.arquivo(ref).url : '';
      })
    );

  // abrir({ nomes, urls (opcional, na ordem dos nomes), refs, somenteVer, aoEnviar(nomes, refs) })
  function abrir({ nomes = [], urls = [], refs = {}, somenteVer = false, aoEnviar, aoVer }) {
    let itens = nomes.map((nome, i) => ({ nome, url: urls[i] || '' })),
      atual = -1,
      aviso = '';
    const corpo = () => {
      const n = itens.length;
      if (atual >= 0) {
        const it = itens[atual];
        return (
          '<div class="pf-box"><div class="pf-ampliada"><div class="pf-visor-topo"><button class="btn contorno" type="button" data-act="pf-voltar">← Voltar à galeria</button><span aria-live="polite">Foto ' +
          (atual + 1) +
          ' de ' +
          n +
          '</span></div>' +
          '<div class="pf-visor"><button class="pf-seta" type="button" data-act="pf-ir" data-v="' +
          (atual - 1) +
          '" aria-label="Foto anterior"' +
          (atual ? '' : ' disabled') +
          '>‹</button><div class="pf-visor-imagem"><img src="' +
          urlDe(it) +
          '" alt="' +
          esc(it.nome) +
          '"></div><button class="pf-seta" type="button" data-act="pf-ir" data-v="' +
          (atual + 1) +
          '" aria-label="Próxima foto"' +
          (atual < n - 1 ? '' : ' disabled') +
          '>›</button></div>' +
          '<div class="pf-legenda">' +
          esc(it.nome) +
          (it.url || C.arquivo(chave(it.nome)) ? '' : ' · imagem fictícia de exemplo') +
          '</div>' +
          '<div class="pf-rolo">' +
          itens
            .map(
              (x, i) =>
                '<button type="button" class="pf-rolo-item" data-act="pf-ir" data-v="' +
                i +
                '" aria-label="Foto ' +
                (i + 1) +
                '"' +
                (i === atual ? ' aria-current="true"' : '') +
                '><img src="' +
                urlDe(x) +
                '" alt=""></button>'
            )
            .join('') +
          '</div></div></div>'
        );
      }
      return (
        '<div class="pf-box">' +
        (somenteVer
          ? '<p class="mp">Confira as fotos já anexadas. Clique numa foto para ampliar.</p>'
          : '<div class="pf-drop"><strong>Arraste e solte suas fotos aqui</strong><span>ou selecione arquivos do computador · JPG, PNG, WEBP ou GIF</span><button type="button" class="btn azul" data-act="pf-escolher"' +
            (n >= MAX ? ' disabled' : '') +
            '>+ Escolher fotos</button><input type="file" class="pf-input" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden></div>') +
        (aviso ? '<div class="pf-erro" role="alert">' + esc(aviso) + '</div>' : '') +
        '<span class="pf-contagem">' +
        n +
        ' de ' +
        MAX +
        ' fotos' +
        (n >= MAX ? ' · limite atingido. Remova uma foto para incluir outra.' : '') +
        '</span>' +
        '<div class="pf-galeria">' +
        itens
          .map(
            (it, i) =>
              '<div class="pf-galeria-item"><button type="button" class="pf-thumb" data-act="pf-ir" data-v="' +
              i +
              '" aria-label="Ampliar ' +
              esc(it.nome) +
              '"><img src="' +
              urlDe(it) +
              '" alt="' +
              esc(it.nome) +
              '"></button><small title="' +
              esc(it.nome) +
              '">' +
              esc(it.nome) +
              '</small>' +
              (somenteVer
                ? ''
                : '<button type="button" class="pf-remove" data-act="pf-remover" data-v="' + i + '" aria-label="Remover ' + esc(it.nome) + '">×</button>') +
              '</div>'
          )
          .join('') +
        '</div></div>'
      );
    };
    const redesenhar = () => {
      const c = document.querySelector('#modal .mcorpo');
      if (c) c.innerHTML = corpo();
      ligarDrop();
    };
    const incluir = lista => {
      let invalidos = 0,
        excedeu = false;
      for (const arq of lista) {
        if (!arq.size || (!/^image\/(jpeg|png|webp|gif)$/i.test(arq.type || '') && !/\.(jpe?g|png|webp|gif)$/i.test(arq.name))) {
          invalidos++;
          continue;
        }
        if (itens.length >= MAX) {
          excedeu = true;
          continue;
        }
        let nome = arq.name,
          k = 2;
        while (itens.some(x => x.nome === nome)) nome = arq.name.replace(/(\.\w+)?$/, ' (' + k++ + ')$1');
        itens.push({ nome, url: URL.createObjectURL(arq), arq });
      }
      aviso = [invalidos && 'Selecione somente imagens JPG, PNG, WEBP ou GIF.', excedeu && 'O limite é de 30 fotos; as fotos a mais não foram adicionadas.']
        .filter(Boolean)
        .join(' ');
      atual = -1;
      redesenhar();
    };
    function ligarDrop() {
      const drop = document.querySelector('#modal .pf-drop'),
        input = document.querySelector('#modal .pf-input');
      if (!drop) return;
      input.onchange = () => {
        incluir(Array.from(input.files || []));
      };
      ['dragenter', 'dragover'].forEach(t =>
        drop.addEventListener(t, e => {
          e.preventDefault();
          drop.classList.add('arrastando');
        })
      );
      drop.addEventListener('dragleave', () => drop.classList.remove('arrastando'));
      drop.addEventListener('drop', e => {
        e.preventDefault();
        drop.classList.remove('arrastando');
        incluir(Array.from(e.dataTransfer?.files || []));
      });
    }
    LS.acao('pf-escolher', () => document.querySelector('#modal .pf-input')?.click());
    LS.acao('pf-remover', el => {
      itens.splice(+el.dataset.v, 1);
      aviso = '';
      redesenhar();
    });
    LS.acao('pf-ir', el => {
      const i = +el.dataset.v;
      if (itens[i]) {
        atual = i;
        aoVer?.(i);
        redesenhar();
        document.querySelector('#modal [aria-current="true"]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
      }
    });
    LS.acao('pf-voltar', () => {
      atual = -1;
      redesenhar();
    });
    LS.modal({
      titulo: 'Portfólio de fotografias',
      largo: true,
      corpo: corpo(),
      botoes: somenteVer
        ? [{ txt: 'Fechar', cls: 'contorno' }]
        : [
            { txt: 'Cancelar', cls: 'contorno' },
            {
              txt: 'Enviar fotos',
              cls: 'verde',
              fn: caixa => {
                const botao = caixa.querySelector('.mpe .verde');
                botao.disabled = true;
                const guardar = async it => [it.nome, it.arq ? await C.persistirArquivo(it.arq, IMAGENS) : refs === 'exemplo' ? refs : refs[it.nome]];
                Promise.all(itens.map(guardar))
                  .then(pares => {
                    if (!caixa.isConnected) return;
                    itens.filter(it => it.arq).forEach(it => C.guardarArquivo(chave(it.nome), it.nome, it.arq));
                    LS.fecharModal();
                    aoEnviar(
                      itens.map(it => it.nome),
                      Object.fromEntries(pares.filter(([, ref]) => ref))
                    );
                  })
                  .catch(e => {
                    aviso = e.message || 'Não foi possível guardar as fotos neste navegador.';
                    botao.disabled = false;
                    redesenhar();
                  });
                return false;
              }
            }
          ]
    });
    ligarDrop();
  }
  // setas do teclado na foto ampliada
  document.addEventListener('keydown', ev => {
    if (!['ArrowLeft', 'ArrowRight'].includes(ev.key) || !document.querySelector('#modal:not([hidden]) .pf-ampliada')) return;
    const b = document.querySelectorAll('#modal .pf-seta')[ev.key === 'ArrowLeft' ? 0 : 1];
    if (b && !b.disabled) {
      ev.preventDefault();
      b.click();
    }
  });

  window.FotografosPortfolio = Object.freeze({ abrir, carregar, fotos, urlDe, chave });
})();
