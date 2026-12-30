/* Love Sale · Módulo Proposta Rápida · roteador, eventos, ações e utilitários do kit.
   Integra Preencher, Reiniciar, Quem sou eu, Testes e Editar balões. */
(() => {
  'use strict';

  const LS = window.LS;
  const UI = LS.ui;
  const esc = LS.esc;
  const API = window.ApiPropostaRapida;
  const D = window.DadosPropostaRapida;
  const T = window.TelasPropostaRapida;

  const estado = {
    filtroMinhas: '',
    filtroAdm: 'todas',
    busca: '',
    ultimaProposta: '',
    origemLista: ''
  };

  function atualizarTotaisTela() {
    const d = API.lerRascunho();
    const tot = API.calcularTotais(d);
    const topo = document.querySelector('[data-pr-valor-topo]');
    if (topo) topo.textContent = API.formatarMoeda(tot.valorVenda);
    const tc = document.querySelector('[data-pr-total-compra]');
    if (tc) tc.textContent = '🔒 ' + API.formatarMoeda(tot.totalCompra);
    const tcr = document.querySelector('[data-pr-total-creditos]');
    if (tcr) tcr.textContent = '🔒 ' + API.formatarMoeda(tot.totalCreditos);
    const scriptEl = document.getElementById('pr-script-ia');
    if (scriptEl) scriptEl.textContent = API.gerarScriptIA(d);
  }

  function atualizarErroCampoMoeda(el) {
    const campo = el.dataset.prCampo;
    if (!campo) return;
    const res = API.validarMoeda(el.value);
    el.classList.toggle('pr-input-erro', !res.ok);
    const msgEl = document.querySelector('[data-pr-erro="' + campo + '"]');
    if (msgEl) {
      msgEl.textContent = res.ok ? '' : res.erro;
      msgEl.hidden = res.ok;
    }
  }

  function renderRota(rota) {
    const partes = String(rota || '').split('/').filter(Boolean);
    const p0 = partes[0] || 'mensagem-inicial';
    const p1 = partes[1] || '';
    const p2 = partes[2] || '';

    if (p0 === 'mensagem-inicial') {
      return ['mensagem-inicial', 'Proposta rápida · Mensagem inicial', T.telaCartaPadrao('P8', LS.raiz + 'dashboard-adm/index.html#/setor/propostas', 'pr-ir-etapa-1')];
    }
    if (p0 === 'mensagem-escritura') {
      return ['mensagem-escritura', 'Custos de escritura', T.telaCartaPadrao('P9', '#/cadastro/2', 'pr-ir-etapa-2')];
    }
    if (p0 === 'aguardar-aprovacao') {
      return ['aguardar-aprovacao', 'Aprovação da proposta', T.telaCartaPadrao('P13', '#/planilha/' + (p1 || 'rascunho'), 'pr-voltar-proposta-enviada')];
    }
    if (p0 === 'comissao-mensagem') {
      return ['comissao-mensagem', 'Aumentar/diminuir comissão', T.telaCartaPadrao('P14', '#/cadastro/1', 'pr-ir-cadastro-atual')];
    }

    if (p0 === 'cadastro') {
      if (p1 === '2') return ['cadastro-2', 'Cadastro · Partes 2 e 3', T.telaCadastro2()];
      if (p1 === '3') return ['cadastro-3', 'Cadastro · Partes 4 e 5', T.telaCadastro3()];
      return ['cadastro-1', 'Cadastro · Parte 1', T.telaCadastro1()];
    }
    if (p0 === 'planilha') {
      // "Voltar" leva ao cadastro do rascunho que está na planilha, mesmo depois de recarregar.
      if (p1 === 'edicao' && p2) {
        API.definirContexto(p2);
        return ['planilha', 'Planilha pronta · ' + p2, T.telaPlanilha(p2, true, '#/cadastro/3')];
      }
      if (!p1 || p1 === 'rascunho') API.definirContexto('novo');
      return ['planilha', 'Planilha pronta', T.telaPlanilha(p1, false, estado.origemLista)];
    }
    if (p0 === 'correspondente') return ['correspondente', 'Correspondente bancário', T.telaCorrespondente()];
    if (p0 === 'minhas-propostas') return ['minhas-propostas', 'Minhas propostas', T.telaMinhasPropostas(estado.filtroMinhas, estado.busca)];
    if (p0 === 'todas-propostas') return ['todas-propostas', 'Todas as propostas da rede', T.telaTodasPropostas(estado.busca)];
    if (p0 === 'enviar-link') return ['enviar-link', 'Enviar link da proposta', T.telaEnviarLink(p1, estado.ultimaProposta)];
    if (p0 === 'calcular-juros') return ['calcular-juros', 'Calcular juros', T.telaCalcularJuros()];
    if (p0 === 'comissoes') return ['comissoes', 'Comissões', T.telaComissoes()];
    if (p0 === 'aprovacao') return ['aprovacao', 'Propostas para aprovação', T.telaGridAprovacao(estado.busca)];
    if (p0 === 'cancelar') return ['cancelar', 'Cancelar proposta', T.telaCancelar(p1, estado.origemLista)];
    if (p0 === 'propostas-adm') return ['propostas-adm', 'Propostas · ADM', T.telaPropostasAdm(estado.filtroAdm, estado.busca)];
    if (p0 === 'aprovar') return ['aprovar', 'Aprovar proposta', T.telaAprovar(p1, estado.origemLista)];
    if (p0 === 'aprovo') return ['aprovo', 'Aprovo a proposta · Área de serviço', T.telaAprovoArea(p1)];

    return ['mensagem-inicial', 'Proposta rápida · Mensagem inicial', T.telaCartaPadrao('P8', LS.raiz + 'dashboard-adm/index.html#/setor/propostas', 'pr-ir-etapa-1')];
  }

  // ---------- Ações ----------
  LS.acao('tutorial', () => {
    LS.modal({
      titulo: 'Tutorial · Proposta Rápida',
      corpo: '<ul class="mp">' + D.TUTORIAL.map(l => '<li>' + esc(l) + '</li>').join('') + '</ul>',
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });

  // Navegação clicando nas bolinhas da barra de progresso (M11)
  LS.acao('etapa', el => {
    const idx = Number(el.dataset.i);
    const tela = idx === 0 ? 1 : idx <= 2 ? 2 : 3;
    LS.ir('cadastro/' + tela, () => mostrarParte(idx + 1));
  });

  // Cada tela junta até duas partes. Se a pedida ficou abaixo do meio da janela, rola até ela, livre do cabeçalho fixo.
  function mostrarParte(numero) {
    const secao = document.getElementById('pr-parte-' + numero);
    if (!secao) return;
    const topoSecao = secao.getBoundingClientRect().top;
    if (topoSecao <= window.innerHeight / 2) return;
    const cabecalho = document.querySelector('.topo-fixo') || document.querySelector('.topo');
    const altura = cabecalho ? cabecalho.getBoundingClientRect().height : 0;
    window.scrollTo(0, window.scrollY + topoSecao - altura - 12);
  }

  LS.acao('pr-ir-p8', () => LS.ir('mensagem-inicial'));

  // "FAZER PROPOSTA RÁPIDA": sempre abre o contexto de nova proposta (nunca reabre proposta enviada)
  LS.acao('pr-ir-etapa-1', () => {
    API.definirContexto('novo');
    const atual = API.lerRascunho('novo');
    if (atual.id) API.iniciarNovaProposta();
    LS.ir('cadastro/1');
  });

  LS.acao('pr-ir-cadastro-atual', () => LS.ir('cadastro/1'));
  LS.acao('pr-ir-etapa-2', () => LS.ir('cadastro/2'));
  LS.acao('pr-ir-etapa', el => LS.ir('cadastro/' + (el.dataset.v || '1')));
  LS.acao('pr-voltar-rascunho-novo', () => {
    API.definirContexto('novo');
    LS.ir('cadastro/1');
  });

  LS.acao('pr-ir-minhas', () => {
    estado.busca = '';
    LS.ir('minhas-propostas');
  });
  LS.acao('pr-ir-todas', () => {
    estado.busca = '';
    LS.ir('todas-propostas');
  });
  LS.acao('pr-ir-correspondente', () => LS.ir('correspondente'));
  LS.acao('pr-ir-juros', () => LS.ir('calcular-juros'));
  LS.acao('pr-ir-link', () => {
    const alvo = API.lerRascunho().id || estado.ultimaProposta || '';
    LS.ir(alvo ? 'enviar-link/' + alvo : 'enviar-link');
  });
  LS.acao('pr-ir-comissoes', () => LS.ir('comissoes'));
  LS.acao('pr-ir-aumentar-comissao', () => LS.ir('comissao-mensagem'));
  LS.acao('pr-ir-aprovacao', () => {
    estado.busca = '';
    LS.ir('aprovacao');
  });
  LS.acao('pr-ir-propostas-adm', () => {
    estado.busca = '';
    LS.ir('propostas-adm');
  });
  LS.acao('pr-ir-aprovo', () => LS.ir('aprovo'));
  LS.acao('pr-abrir-p9', () => LS.ir('mensagem-escritura'));

  LS.acao('pr-voltar-origem', el => {
    const dest = el.dataset.v || estado.origemLista || '#/cadastro/1';
    if (dest.startsWith('#/')) LS.ir(dest.slice(2));
    else location.href = dest;
  });

  LS.acao('pr-voltar-proposta-enviada', () => {
    estado.origemLista = '#/aprovacao';
    const daRota = String(LS.rota()).split('/').filter(Boolean)[1];
    LS.ir('planilha/' + (daRota || estado.ultimaProposta || 'rascunho'));
  });

  LS.acao('pr-em-construcao', el => {
    LS.modal({
      titulo: el.dataset.v || 'Em construção',
      corpo: '<p class="mp"><b>EM CONSTRUÇÃO</b> — Item previsto no PDF de Proposta Rápida e ainda sem especificação detalhada.</p>',
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });

  LS.acao('pr-radio', el => {
    const campo = el.dataset.campo;
    const valor = el.dataset.v;
    if (!campo) return;
    API.acoes.salvarRascunho({ [campo]: valor });
    LS.render();
  });

  LS.acao('pr-toggle-na', el => {
    const campo = el.dataset.campo;
    if (!campo) return;
    const d = API.lerRascunho();
    const prox = !d[campo];
    const patch = { [campo]: prox };
    if (campo === 'fgtsNaoAplica' && prox) patch.fgtsEntrada = '';
    if (campo === 'sinalNaoAplica' && prox) patch.sinalCompra = '';
    if (campo === 'confissaoNaoAplica' && prox) patch.valorConfissao = '';
    if (campo === 'veiculosNaoAplica' && prox) patch.valorVeiculos = '';
    if (campo === 'parcelasConfissaoNaoAplica' && prox) patch.qtdParcelasConfissao = '';
    API.acoes.salvarRascunho(patch);
    LS.render();
  });

  LS.acao('pr-ver-imovel', () => {
    const imv = API.obterImovel(API.lerRascunho().imovelId);
    if (!imv) return;
    LS.modal({
      titulo: 'Cadastro do imóvel · ' + imv.id,
      corpo:
        '<p class="mp"><b>Imóvel:</b> ' + esc(imv.titulo) + '<br>' +
        '<b>Endereço:</b> ' + esc(imv.endereco) + '<br>' +
        '<b>Valor anunciado:</b> ' + esc(API.formatarMoeda(imv.valorAnunciado)) + '<br>' +
        '<b>Captador:</b> ' + esc(imv.captador) + '<br>' +
        '<b>Líder de vendas:</b> ' + esc(imv.lider) + '<br>' +
        '<b>Matrícula (fictícia):</b> ' + esc(imv.matricula) + '</p>',
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });

  LS.acao('pr-ver-comprador', () => {
    const cmp = API.obterComprador(API.lerRascunho().compradorId);
    if (!cmp) return;
    LS.modal({
      titulo: 'Cadastro do comprador · ' + cmp.id,
      corpo:
        '<p class="mp"><b>Nome:</b> ' + esc(cmp.nome) + '<br>' +
        '<b>Usuário da Rede Love Sale:</b> ' + (cmp.usuarioRede ? 'Sim' : 'Não (bloqueia proposta)') + '<br>' +
        '<b>E-mail:</b> ' + esc(cmp.email) + '<br>' +
        '<b>Zap:</b> ' + esc(cmp.zap) + '<br>' +
        '<b>CPF (fictício):</b> ' + esc(cmp.cpf) + '</p>',
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });

  LS.acao('pr-add-item', el => {
    const listaNome = el.dataset.v;
    const titulo = listaNome === 'mobiliasLista' ? 'Adicionar mobília' : 'Adicionar conserto do imóvel';
    LS.modal({
      titulo,
      corpo: '<label class="pr-campo-rotulo">Descrição do item</label><input class="pr-input" id="pr-novo-item-txt" placeholder="Digite o item">',
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        {
          txt: 'Adicionar',
          cls: 'azul',
          fn: caixa => {
            const val = caixa.querySelector('#pr-novo-item-txt')?.value.trim();
            if (!val) {
              LS.toast('Digite o nome do item.');
              return false;
            }
            const d = API.lerRascunho();
            const nova = [...(d[listaNome] || []), { nome: val, marcado: true }];
            API.acoes.salvarRascunho({ [listaNome]: nova });
            LS.render();
            return true;
          }
        }
      ]
    });
  });

  LS.acao('pr-ver-termo', el => {
    const num = Number(el.dataset.v);
    const t = D.TERMOS.find(x => x.num === num);
    if (!t) return;
    LS.modal({
      titulo: 'Termo ' + t.num,
      corpo: '<p class="mp"><b>' + esc(t.titulo) + '</b></p><p class="mp">' + esc(t.texto) + '</p>',
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });

  LS.acao('pr-anexar-print', () => {
    const atual = API.lerRascunho().anexoAprovacaoNome || '';
    LS.modal({
      titulo: 'Anexar print de aprovação bancária',
      corpo:
        '<p class="mp">Escolha uma imagem ou PDF no seu aparelho (simulação local: apenas o nome do arquivo é registrado na prévia):</p>' +
        '<input type="file" id="pr-anexo-file" accept="image/*,.pdf" class="pr-input">' +
        (atual ? '<p class="mp">Arquivo atual: <b>' + esc(atual) + '</b></p>' : ''),
      botoes: [
        { txt: 'Cancelar', cls: 'contorno' },
        {
          txt: 'Usar exemplo fictício',
          cls: 'contorno',
          fn: () => {
            API.acoes.salvarRascunho({ anexoAprovacaoNome: 'print-aprovacao-bancaria-exemplo.png' });
            LS.toast('Print fictício anexado.');
            LS.render();
            return true;
          }
        },
        {
          txt: 'Anexar arquivo escolhido',
          cls: 'azul',
          fn: caixa => {
            const arq = caixa.querySelector('#pr-anexo-file')?.files?.[0];
            if (!arq) {
              LS.toast('Escolha um arquivo ou clique em "Usar exemplo fictício".');
              return false;
            }
            API.acoes.salvarRascunho({ anexoAprovacaoNome: arq.name });
            LS.toast('Print anexado: ' + arq.name);
            LS.render();
            return true;
          }
        }
      ]
    });
  });

  LS.acao('pr-editar-dados', () => {
    const d = API.lerRascunho();
    if (!d.somenteLeitura) {
      LS.toast('Os campos já estão liberados para edição.');
      return;
    }
    API.acoes.salvarRascunho({ somenteLeitura: false });
    LS.toast('Campos liberados para edição. Os totais são recalculados automaticamente.');
    LS.render();
  });

  LS.acao('pr-salvar-parcial', () => {
    const res = API.acoes.salvarRascunho({ somenteLeitura: true });
    LS.render();
    if (res.faltam.length) {
      LS.modal({
        titulo: 'Rascunho salvo (itens pendentes)',
        corpo:
          '<p class="mp">Nenhum dado foi perdido. Para alterar depois, clique em "Editar dados". Ainda faltam itens obrigatórios:</p>' +
          '<ul class="mp">' + res.faltam.map(f => '<li>' + esc(f) + '</li>').join('') + '</ul>',
        botoes: [{ txt: 'Ok, entendi', cls: 'azul' }]
      });
    } else {
      LS.toast('Dados salvos com sucesso! Clique em "Editar dados" para alterar.');
    }
  });

  LS.acao('pr-ver-planilha', () => {
    const d = API.lerRascunho();
    const cmp = API.obterComprador(d.compradorId);
    if (cmp && !cmp.usuarioRede) {
      LS.modal({
        titulo: 'Comprador não é usuário da Rede Love Sale',
        corpo: '<p class="mp">O comprador deverá ser usuário da Rede Love Sale, obrigatoriamente, para fazer a proposta. A proposta não segue.</p>',
        botoes: [{ txt: 'Entendi', cls: 'contorno' }]
      });
      return;
    }
    if (d.id) LS.ir('planilha/edicao/' + d.id);
    else LS.ir('planilha/rascunho');
  });

  LS.acao('pr-abrir-planilha', el => {
    const hashAtual = location.hash || '#/aprovacao';
    if (/^#\/(minhas-propostas|todas-propostas|aprovacao|propostas-adm|aprovo)/.test(hashAtual)) {
      estado.origemLista = hashAtual;
    }
    estado.ultimaProposta = el.dataset.id || estado.ultimaProposta;
    LS.ir('planilha/' + el.dataset.id);
  });

  LS.acao('pr-editar-proposta', el => {
    const id = el.dataset.id;
    if (id) {
      const res = API.iniciarEdicao(id);
      if (!res.ok) {
        LS.toast(res.erro);
        return;
      }
      estado.ultimaProposta = id;
    } else {
      API.acoes.salvarRascunho({ somenteLeitura: false });
    }
    LS.ir('cadastro/1');
  });

  LS.acao('pr-enviar-aprovacao', el => {
    const id = el.dataset.id;
    const rascunho = el.dataset.rascunho;
    const base = rascunho ? API.lerRascunho(rascunho) : API.acoes.obter(id)?.dados;

    const res = API.acoes.enviarParaAprovacao(base);
    if (!res.ok) {
      LS.modal({
        titulo: 'Não foi possível enviar a proposta',
        corpo: '<p class="mp">' + esc(res.erro).replace(/\n/g, '<br>') + '</p>',
        botoes: [{ txt: 'Voltar ao cadastro', cls: 'azul', fn: () => LS.ir('cadastro/3') }]
      });
      return;
    }
    estado.ultimaProposta = res.proposta.id;
    LS.toast('Proposta ' + res.proposta.id + ' gravada e enviada para líder de vendas e ADM.');
    LS.ir('aguardar-aprovacao/' + res.proposta.id);
  });

  LS.acao('pr-ir-aprovar', el => {
    if (/^#\/(aprovacao|propostas-adm)/.test(location.hash)) estado.origemLista = location.hash;
    LS.ir('aprovar/' + el.dataset.id);
  });

  LS.acao('pr-ir-cancelar', el => {
    if (/^#\/(aprovacao|propostas-adm)/.test(location.hash)) estado.origemLista = location.hash;
    LS.ir('cancelar/' + el.dataset.id);
  });

  LS.acao('pr-confirmar-aprovar', el => {
    const id = el.dataset.id;
    const comp = document.querySelector('input[name="env_comp"]:checked')?.value;
    const corr = document.querySelector('input[name="env_corr"]:checked')?.value;
    const capt = document.querySelector('input[name="env_capt"]:checked')?.value;
    const propVal = document.querySelector('input[name="env_prop"]:checked')?.value;

    if (!comp || !corr || !capt) {
      LS.toast('Escolha Sim ou Não para comprador, corretor de vendas e corretor captador antes de enviar.');
      return;
    }

    const res = API.acoes.aprovarEEnviar(id, {
      perfil: API.perfilAtual(),
      comprador: comp === 'sim',
      corretorVenda: corr === 'sim',
      corretorCaptador: capt === 'sim',
      proprietario: propVal === 'sim'
    });
    if (!res.ok) {
      LS.toast(res.erro);
      return;
    }
    LS.toast('Aprovação registrada e envio processado para ' + id + '.');
    LS.ir((estado.origemLista || '#/aprovacao').replace(/^#\//, ''));
  });

  LS.acao('pr-confirmar-cancelar', el => {
    const id = el.dataset.id;
    const motivo = document.getElementById('pr-motivo-cancelar')?.value || '';
    if (!motivo.trim()) {
      LS.toast('Escreva o motivo do cancelamento.');
      return;
    }
    LS.confirmar({
      titulo: 'Confirmar cancelamento',
      texto: 'Deseja cancelar a proposta ' + esc(id) + '? Uma proposta cancelada fica apenas para consulta.',
      sim: 'Cancelar proposta',
      cls: 'verm',
      fn: () => {
        const res = API.acoes.cancelar(id, motivo);
        if (!res.ok) {
          LS.toast(res.erro);
          return false;
        }
        LS.toast('Proposta ' + id + ' cancelada.');
        LS.ir((estado.origemLista || '#/aprovacao').replace(/^#\//, ''));
        return true;
      }
    });
  });

  LS.acao('pr-abrir-msg', el => {
    const prop = API.acoes.obter(el.dataset.id);
    if (!prop) return;
    const hist = (prop.mensagens || [])
      .map(m => '<li><b>' + esc(m.de) + '</b> (' + esc(m.em) + '): ' + esc(m.texto) + '</li>')
      .join('');
    LS.modal({
      titulo: 'Mensagens · ' + prop.id,
      corpo:
        '<ul class="mp">' + (hist || '<li>Nenhuma mensagem registrada ainda.</li>') + '</ul>' +
        '<label class="pr-campo-rotulo">Nova mensagem</label>' +
        '<textarea class="pr-textarea" id="pr-nova-msg" placeholder="Escreva a mensagem"></textarea>',
      botoes: [
        { txt: 'Fechar', cls: 'contorno' },
        {
          txt: 'Enviar mensagem',
          cls: 'azul',
          fn: caixa => {
            const txt = caixa.querySelector('#pr-nova-msg')?.value || '';
            const perfilObj = API.obterPerfilObj();
            const res = API.acoes.registrarMensagem(prop.id, perfilObj.nome, txt);
            if (!res.ok) {
              LS.toast(res.erro);
              return false;
            }
            LS.toast('Mensagem registrada em ' + prop.id + '.');
            return true;
          }
        }
      ]
    });
  });

  LS.acao('pr-fazer-contratual', el => {
    const prop = API.acoes.obter(el.dataset.id);
    if (!prop) return;
    const vars = API.variaveisContratuais(prop);
    const linhas = vars.map(v =>
      '<tr><td><code>' + esc(v.variavel) + '</code></td><td>' +
      (v.valor ? '<b>' + esc(v.valor) + '</b>' : '<i>Em branco</i>') +
      '</td><td>' + esc(v.origem) + '</td></tr>'
    ).join('');
    LS.modal({
      titulo: 'Fazer proposta contratual · ' + prop.id,
      largo: true,
      corpo:
        '<div class="pr-alerta-amarelo"><span><b>Limite desta prévia local:</b> esta tela mostra as variáveis que serão levadas ao módulo de Contratos na integração final. O botão abaixo abre o módulo Contratos Digitáveis sem preencher o documento automaticamente nesta prévia.</span></div>' +
        '<div class="pr-tabela-wrap"><table class="gadv"><thead><tr><th>Variável</th><th>Valor</th><th>Origem</th></tr></thead><tbody>' + linhas + '</tbody></table></div>',
      botoes: [
        { txt: 'Fechar', cls: 'contorno' },
        {
          txt: 'Abrir módulo de Contratos',
          cls: 'azul',
          fn: () => {
            location.href = LS.raiz + 'app/adm/contratos/index.html';
          }
        }
      ]
    });
  });

  LS.acao('pr-ver-recusa', el => {
    const prop = API.acoes.obter(el.dataset.id);
    const parte = el.dataset.v;
    const motivo = prop?.recusas?.[parte] || 'Sem motivo informado.';
    LS.modal({
      titulo: 'Motivo de não aprovação · ' + (prop?.id || ''),
      corpo: '<p class="mp">' + esc(motivo) + '</p>',
      botoes: [{ txt: 'Fechar', cls: 'contorno' }]
    });
  });

  function parteDoPerfilAtual() {
    return API.PARTE_DO_PERFIL[API.perfilAtual()] || '';
  }

  LS.acao('pr-parte-aprovar', el => {
    const parte = parteDoPerfilAtual();
    const res = API.acoes.responderParte(el.dataset.id, { parte, aprovou: true });
    if (!res.ok) {
      LS.toast(res.erro);
      return;
    }
    LS.toast('Aprovação registrada com sucesso!');
    LS.ir('aprovo/' + el.dataset.id);
  });

  LS.acao('pr-parte-recusar', el => {
    const parte = parteDoPerfilAtual();
    const motivo = document.getElementById('pr-motivo-recusa')?.value || '';
    const res = API.acoes.responderParte(el.dataset.id, { parte, aprovou: false, motivo });
    if (!res.ok) {
      LS.toast(res.erro);
      return;
    }
    LS.toast('Proposta voltou para o grid do líder de vendas e da ADM com o motivo informado.');
    LS.ir('aprovo/' + el.dataset.id);
  });

  LS.acao('pr-adm-filtro', el => {
    estado.filtroAdm = el.dataset.v || 'todas';
    LS.render();
  });

  LS.acao('pr-confirmar-link', el => {
    const destinos = [...document.querySelectorAll('[data-pr-link-dest]:checked')].map(i => i.dataset.prLinkDest);
    const canais = [...document.querySelectorAll('[data-pr-link-canal]:checked')].map(i => i.dataset.prLinkCanal);
    const res = API.acoes.enviarLink(el.dataset.id, { perfil: API.perfilAtual(), destinos, canais });
    if (!res.ok) {
      LS.toast(res.erro);
      return;
    }
    LS.toast('Link da proposta enviado (simulação) para: ' + destinos.join(', ') + '.');
  });

  LS.acao('pr-copiar-script', () => {
    const txt = API.gerarScriptIA(API.lerRascunho());
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(txt).catch(() => {});
    }
    LS.toast('Script copiado para a área de transferência!');
  });

  // ---------- Busca integrada do Design Kit (UI.grade) ----------
  UI.ligarBusca(valor => {
    estado.busca = valor;
    LS.render();
    const inp = document.querySelector('[data-gbusca="1"]');
    if (inp) {
      inp.focus();
      inp.setSelectionRange(inp.value.length, inp.value.length);
    }
  });

  // ---------- Delegação de inputs, blur e selects (sem perder dados) ----------
  document.addEventListener('change', ev => {
    const t = ev.target;
    if (t.matches('[data-pr-perfil]')) {
      API.definirPerfil(t.value);
      LS.toast('Perfil alterado para ' + t.options[t.selectedIndex].text);
      LS.render();
      return;
    }
    if (t.matches('[data-pr-filtro-minhas]')) {
      estado.filtroMinhas = t.value;
      LS.render();
      return;
    }
    if (t.matches('[data-pr-trocar-aprovo]')) {
      LS.ir('aprovo/' + t.value);
      return;
    }
    if (t.matches('[data-pr-trocar-link]')) {
      LS.ir('enviar-link/' + t.value);
      return;
    }
    if (t.matches('[data-pr-canal-msg]')) {
      const chave = t.dataset.prCanalMsg;
      const marcados = [...document.querySelectorAll('[data-pr-canal-msg="' + chave + '"]:checked')].map(i => i.value);
      API.salvarCanaisMensagem(chave, marcados);
      return;
    }
    if (t.matches('[data-pr-campo]')) {
      const campo = t.dataset.prCampo;
      API.acoes.salvarRascunho({ [campo]: t.value });
      if (['imovelId', 'compradorId', 'correspondenteId'].includes(campo) || t.matches('[data-pr-data]')) {
        LS.render();
      } else {
        atualizarTotaisTela();
      }
      return;
    }
    if (t.matches('[data-pr-check]')) {
      API.acoes.salvarRascunho({ [t.dataset.prCheck]: t.checked });
      return;
    }
    if (t.matches('[data-pr-lista]')) {
      const lista = t.dataset.prLista;
      const idx = Number(t.dataset.idx);
      const d = API.lerRascunho();
      if (d[lista]?.[idx]) {
        d[lista][idx].marcado = t.checked;
        API.acoes.salvarRascunho({ [lista]: d[lista] });
      }
    }
  });

  document.addEventListener('input', ev => {
    const t = ev.target;
    if (!t.matches('[data-pr-campo]')) return;
    API.acoes.salvarRascunho({ [t.dataset.prCampo]: t.value });
    if (t.matches('[data-pr-moeda]')) atualizarErroCampoMoeda(t);
    atualizarTotaisTela();
  });

  document.addEventListener('focusout', ev => {
    const t = ev.target;
    if (!t.matches('[data-pr-moeda]')) return;
    const res = API.validarMoeda(t.value);
    atualizarErroCampoMoeda(t);
    if (res.ok && !res.vazio) {
      const fmt = API.formatarMoeda(res.valor);
      t.value = fmt;
      API.acoes.salvarRascunho({ [t.dataset.prCampo]: fmt });
      atualizarTotaisTela();
    }
  });

  // Regra item 21: ao clicar no campo de escritura pela 1ª vez na proposta, abre primeiro a mensagem dos 6%.
  document.addEventListener('focusin', ev => {
    const t = ev.target;
    if (!t.matches('[data-pr-escritura]')) return;
    const d = API.lerRascunho();
    if (d.escrituraAvisada) return;
    API.acoes.salvarRascunho({ escrituraAvisada: true });
    t.blur();
    LS.ir('mensagem-escritura');
  });

  // ---------- Aplicação no padrão LS.app (utilitários Preencher e Reiniciar) ----------
  LS.app = {
    modulo: { codigo: 'proposta-rapida', nome: 'Proposta Rápida', sigla: 'PROP' },
    _tela: { id: 'mensagem-inicial', nome: 'Proposta rápida · Mensagem inicial' },
    render(rota) {
      const [id, nome, html] = renderRota(rota);
      this._tela = { id, nome };
      return '<div class="principal">' + html + '</div>';
    },
    tela() {
      return this._tela;
    },
    podeReiniciar: () => true,
    podePreencher() {
      return ['cadastro-1', 'cadastro-2', 'cadastro-3'].includes(this.tela().id);
    },
    preencher() {
      const atual = API.lerRascunho();
      const completo = API.exemploCompleto({ id: atual.id || '' });
      API.salvarRascunho(completo);
      LS.toast('Cadastro preenchido com dados fictícios de exemplo.');
      LS.render();
    },
    reiniciar() {
      API.acoes.resetar();
      estado.busca = '';
      estado.ultimaProposta = '';
      LS.toast('Prévia reiniciada para os dados fictícios iniciais.');
      LS.ir('mensagem-inicial');
    }
  };

  LS.gradeCliques?.ligar?.();
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => LS.render());
  } else {
    LS.render();
  }
})();
