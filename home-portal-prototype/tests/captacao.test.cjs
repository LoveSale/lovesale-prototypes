/* O que os tipos de imóvel com telas em captacao/ têm em comum: telas, balões, exclusividade, permissões, rascunho e botões. */
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { abrirTipo, esperar, TIPOS } = require('./captacao-fixture.cjs');
const baloes = require('../lib/baloes-textos.js');

const TOTAIS = { terrenos: [10, 22, 11], apartamentos: [12, 11, 7], galpoes: [11, 10, 7], casas: [11, 19, 9], salas: [12, 18, 9],
  sitios: [12, 18, 9] };

for (const tipo of TIPOS) {
  test(tipo + ': todas as telas abrem sem erro, com as peças do kit, e todo botão tem balão', t => {
    const p = abrirTipo(t, tipo);
    const { w, api, D } = p;
    const [cadastros, mensagens, grades] = TOTAIS[tipo];
    assert.equal(D.etapas.length, cadastros);
    assert.equal(D.ORDEM_MENSAGENS.length, mensagens);
    assert.equal(D.GRADES.length, grades);
    assert.equal(w.LS.acoesDuplicadas.length, 0, [...w.LS.acoesDuplicadas].join(', '));
    const semTexto = new Set(['um-abrir', 'mbotao-fechar', 'mbotao-cancelar']);
    const faltando = new Set();
    const conferir = (onde, html) => {
      assert.ok(html.length > 200, onde + ': tela vazia');
      assert.doesNotMatch(html, /undefined|NaN|\[object Object\]/, onde);
      for (const el of w.document.querySelectorAll('#app button, #app a, #modal button, #modal a')) {
        const chave = w.LS.baloes.chave(el);
        if (!chave) continue;
        assert.ok(baloes.chaveValida(chave), chave);
        if (!w.LS.baloes.texto(chave) && !semTexto.has(chave)) faltando.add(chave + ' (' + onde + ')');
      }
      w.LS.fecharModal();
    };
    const lista = api.lista();
    const meus = lista.filter(r => r.captadorId === 'CRT-0001').map(r => r.id);
    const nova = api.acoes.criar();
    for (const rota of ['', 'nova', 'mensagens', ...[...meus, nova.id].flatMap(id => [...D.etapas.map(e => 'imovel/' + id + '/' + e.slug), 'imovel/' + id +
      '/final']),
      'ver/' + lista.find(r => api.naRede(r)).id, 'imovel/XX-9999/inicial', 'confirmacao/x', 'proprietario/x']) conferir(rota, p.ir(rota));
    for (const rota of ['adm/mensagens', ...D.GRADES.map((_, i) => 'adm/' + (i + 1)), ...lista.map(r => 'imovel/' + r.id +
      '/final')]) conferir(rota, p.ir(rota, 'ADM'));
    assert.deepEqual([...faltando], []);
    assert.deepEqual(p.erros, []);
    assert.equal((p.ir('adm/mensagens').match(/class="lsmsg lsm-carta"/g) || []).length, mensagens);
    assert.match(p.ir('adm/1'), /class="gadv"/);
  });

  test(tipo + ': a COD 1 cria a captação, os cadastros 1 e 2 validam e salvam, e o rascunho fica guardado', async t => {
    const p = abrirTipo(t, tipo, { rota: 'nova' });
    const antes = p.api.lista().length;
    if (p.D.TERMO_INICIO) {
      p.clicar('.lsm-carta-btn');
      assert.match(p.$('.lj-carta-falta').textContent, /termo/, 'sem o termo, não começa');
      assert.equal(p.api.lista().length, antes);
      p.$('.lj-termo input').checked = true;
    }
    p.clicar('.lsm-carta-btn');
    await esperar();
    assert.equal(p.api.lista().length, antes + 1);
    const [novo] = p.api.lista();
    assert.equal(p.rota(), 'imovel/' + novo.id + '/proprietarios');
    assert.equal(p.carta(), p.D.CODS.equipe - 1, 'a mensagem dos proprietários abre antes do cadastro 1');
    p.clicar('#modal .lsm-carta-btn');
    p.clicar('[data-act="cp-salvar"]');
    assert.ok(p.$('.tem-erro'), 'cadastro 1 é obrigatório');
    assert.ok(!p.api.salva(p.api.obter(novo.id), 'proprietarios'));
    p.w.LS.app.preencher();
    p.clicar('[data-act="cp-salvar"]');
    await esperar();
    assert.equal(p.rota(), 'imovel/' + novo.id + '/inicial');
    p.clicar('[data-act="cp-salvar"]');
    assert.ok(p.$('.tem-erro'), 'cadastro 2 é obrigatório');
    assert.ok(!p.api.salva(p.api.obter(novo.id), 'inicial'));
    p.digitar('rua', 'Rua do Teste');
    assert.match(JSON.stringify(p.api.st.ler('rascunhos', {})), /Rua do Teste/);
    p.ir('');
    p.ir('imovel/' + novo.id + '/inicial');
    assert.equal(p.$('[data-f="rua"]').value, 'Rua do Teste', 'voltou ao rascunho');
    p.w.LS.app.preencher();
    p.clicar('[data-act="cp-salvar"]');
    await esperar();
    assert.ok(p.api.salva(p.api.obter(novo.id), 'inicial'));
    assert.deepEqual(p.erros, []);
  });

  test(tipo + ': percorre os cadastros pela tela até ENVIAR', async t => {
    const p = abrirTipo(t, tipo);
    const { id } = p.api.acoes.criar();
    p.ir('imovel/' + id + '/proprietarios');
    let escolheu = 0;
    for (const e of p.D.etapas) {
      assert.equal(p.rota(), 'imovel/' + id + '/' + e.slug);
      if (p.carta()) p.clicar('#modal .lsm-carta-btn');
      p.w.LS.app.preencher();
      p.clicar('[data-act="cp-salvar"]');
      assert.equal(p.$('.tem-erro'), null, e.slug + ': ' + p.$('.tem-erro')?.textContent);
      await esperar(20);
      // Pode vir mais de uma mensagem seguida (a do cadastro e a da exclusividade).
      for (let n = 0; n < 4 && p.carta() && p.rota().endsWith(e.slug); n++) {
        const bts = [...p.w.document.querySelectorAll('#modal .lsm-carta-btn')];
        if (p.carta() === p.D.CODS.equipe) {
          assert.equal(e.slug, p.D.etapas[2].slug, 'a escolha vem ao terminar o cadastro 3');
          p.clicar(bts[0]);
          assert.match(p.$('.lj-carta-falta').textContent, /escolha uma opção e marque os 2 termos/);
          p.$('#modal input[value="15"]').checked = true;
          p.w.document.querySelectorAll('#modal .lj-termo input').forEach(x => { x.checked = true; });
          escolheu++;
        }
        p.clicar(p.carta() === p.D.CODS.exclusividade && p.D.REGRAS_NOVAS ? bts[0] : bts[bts.length - 1]);
        await esperar(20);
      }
    }
    const r = p.api.obter(id);
    assert.equal(escolheu, 1);
    assert.equal(p.api.situacao(r).tipo, 'SO_EQUIPE');
    assert.deepEqual([...p.api.pendencias(r)].map(x => x.txt), []);
    assert.equal(p.api.percentual(r), 100);
    assert.ok(r.finalizadoEm, 'enviado');
    assert.equal(p.rota(), 'imovel/' + id + '/final');
    assert.equal(p.carta(), p.D.CODS.enviado);
    assert.deepEqual(p.erros, []);
  });

  test(tipo + ': imóvel repetido na rede avisa quem é o captador e não salva', async t => {
    const p = abrirTipo(t, tipo);
    const dono = p.completa();
    const { id } = p.api.acoes.criar();
    p.api.acoes.salvar(id, 'proprietarios', p.api.exemplo('proprietarios', 700));
    p.ir('imovel/' + id + '/inicial');
    Object.entries(p.api.exemplo('inicial', 777)).filter(([k]) => p.$('input[data-f="' + k + '"]')).forEach(([k, v]) => p.digitar(k, v));
    await esperar();
    assert.equal(p.carta(), p.D.CODS.duplicado);
    assert.match(p.$('#app').textContent, new RegExp(dono.id));
    p.clicar('#modal .lsm-carta-btn');
    p.w.LS.app.preencher();
    p.digitar('numero', '777');
    p.clicar('[data-act="cp-salvar"]');
    await esperar();
    assert.ok(!p.api.salva(p.api.obter(id), 'inicial'));
  });

  test(tipo + ': só o captador e a ADM mexem; líder consulta a equipe; outro corretor não abre', t => {
    const p = abrirTipo(t, tipo);
    const { id } = p.completa();
    assert.match(p.ir('imovel/' + id + '/inicial', 'LID-0001'), /Só consulta/);
    assert.equal(p.$('[data-act="cp-salvar"]'), null);
    assert.match(p.ir('imovel/' + id + '/inicial', 'CRT-0002'), /Captação de outro corretor/);
    assert.match(p.ir('adm/1', 'CRT-0002'), /Grades só para a ADM/);
    assert.doesNotMatch(p.ir('', ''), /class="gadv"/, 'visitante não vê a lista');
    assert.match(p.ir('nova', 'CRT-0018'), /Acesso à captação|ativo/i);
    const ficha = p.ir('ver/' + p.api.lista().find(r => p.api.naRede(r)).id, 'CRT-0002');
    assert.doesNotMatch(ficha, /Roberto Faria|proprietario\d+@/, 'a ficha da rede não mostra o proprietário');
  });

  test(tipo + ': texto digitado nunca vira HTML', t => {
    const p = abrirTipo(t, tipo);
    const { id } = p.completa();
    const mau = '<img src=x onerror=alert(1)>';
    const d = p.api.exemplo('proprietarios', 777);
    p.api.acoes.salvar(id, 'proprietarios', { ...d, p1_nome: mau });
    p.api.acoes.salvar(id, 'inicial', { ...p.api.exemplo('inicial', 777), rua: mau, bairro: mau });
    for (const rota of ['', ...p.D.etapas.map(e => 'imovel/' + id + '/' + e.slug), 'imovel/' + id + '/final']) {
      p.ir(rota);
      assert.equal(p.$('#app img[src="x"]'), null, rota);
    }
  });
}

test('as listas de cada tipo têm atalho para os outros tipos, para corretor e ADM', t => {
  const p = abrirTipo(t, 'galpoes');
  p.ir('');
  const links = () => [...p.w.document.querySelectorAll('nav[aria-label="Captações por tipo de imóvel"] a')].map(a => a.getAttribute('href').replace(/^.*app\//, 'app/'));
  assert.deepEqual(links(), ['casas', 'apartamentos', 'lojas', 'galpoes', 'salas', 'terrenos', 'sitios'].map(x => 'app/dashboard/' + x + '/index.html#/'));
  p.ir('adm/2', 'ADM');
  assert.ok(links().every(x => x.endsWith('#/adm/1')) && links().length === 7);
});

for (const tipo of TIPOS) {
  test(tipo + ': Preencher completa só o que falta e Reiniciar volta ao convite, como nos outros módulos', t => {
    const p = abrirTipo(t, tipo);
    const { id } = p.api.acoes.criar();
    p.api.acoes.salvar(id, 'proprietarios', p.api.exemplo('proprietarios', 700));
    p.ir('imovel/' + id + '/inicial');
    const botao = act => p.$('#prototipo [data-act="' + act + '"]');
    assert.equal(botao('pt-reiniciar').textContent, 'Reiniciar');
    assert.equal(botao('pt-preencher').textContent, 'Preencher');
    p.digitar('numero', '77');
    p.clicar(botao('pt-preencher'));
    assert.notEqual(p.$('[data-f="rua"]').value, '');
    assert.equal(p.$('[data-f="numero"]').value, '77', 'o que a pessoa digitou continua');
    p.clicar(botao('pt-reiniciar'));
    assert.match(p.$('#modal').textContent, /Voltar ao convite/);
    p.clicar([...p.w.document.querySelectorAll('#modal button')].find(b => b.textContent.trim() === 'Reiniciar'));
    assert.equal(p.rota(), 'nova');
    assert.ok(p.api.obter(id), 'a captação continua na lista');
    p.ir('imovel/' + id + '/inicial');
    assert.equal(p.$('[data-f="rua"]').value, '', 'o rascunho saiu');
    for (const slug of p.api.SLUGS) {
      p.ir('imovel/' + id + '/' + slug);
      if (!botao('pt-preencher')) continue;
      p.clicar(botao('pt-preencher'));
      p.clicar('[data-act="cp-salvar"]');
      assert.ok(p.api.salva(p.api.obter(id), slug), slug);
    }
    p.ir('');
    assert.ok(botao('pt-reiniciar') && !botao('pt-preencher'), 'na lista, só o Reiniciar');
    assert.deepEqual(p.erros, []);
  });

  test(tipo + ': Preencher completa também o segundo proprietário', t => {
    const p = abrirTipo(t, tipo);
    const { id } = p.api.acoes.criar();
    p.api.acoes.salvar(id, 'inicial', p.api.exemplo('inicial', 777));
    const d = { n: 2, qtd: '2', p1_nome: 'Ana Digitada' };
    assert.ok(p.w.LS.captacao.completar(d, p.api.exemplo('proprietarios', 5), x => p.V.campos('proprietarios', x)));
    assert.equal(d.p1_nome, 'Ana Digitada');
    assert.deepEqual(Object.keys(p.V.etapa('proprietarios', d)), []);
    assert.equal(p.w.LS.captacao.completar(d, p.api.exemplo('proprietarios', 5), x => p.V.campos('proprietarios', x)), false);
  });

  test(tipo + ': a grade é a do kit, cada busca filtra só a própria grade e a ação bloqueada explica o motivo', t => {
    const p = abrirTipo(t, tipo);
    p.ir('');
    const grades = [...p.w.document.querySelectorAll('[data-cp-grade]')];
    assert.ok(grades.length > 1 && grades.every(g => g.querySelector('.gpad .gadv tbody tr')));
    const visiveis = g => [...g.querySelectorAll('.gadv tbody tr')].filter(tr => !tr.hidden).length;
    const outras = grades.slice(1).map(visiveis);
    const campo = grades[0].querySelector('[data-cp-busca]');
    campo.value = 'zzz nada';
    campo.dispatchEvent(new p.w.Event('input', { bubbles: true }));
    assert.equal(visiveis(grades[0]), 0);
    assert.deepEqual(grades.slice(1).map(visiveis), outras);
    const { id } = p.completa();
    p.api.acoes.finalizar(id);
    p.api.atualizar?.(id, r => { r.vendidoEm = p.api.iso(); });
    p.ir('');
    // Na tela larga todas as ações estão na linha; na janela "Ações" fica só o que não coube.
    const naLinha = p.w.document.querySelectorAll('[data-id="' + id + '"][data-v]');
    p.clicar('[data-act="cp-mais"][data-id="' + id + '"]');
    assert.match(p.$('#modal').textContent, /já estão na linha/);
    p.w.LS.fecharModal();
    naLinha.forEach(b => b.remove());
    p.clicar('[data-act="cp-mais"][data-id="' + id + '"]');
    const bloqueada = p.$('.lj-acessos [data-act="g-bloq"]');
    assert.ok(bloqueada, 'anúncio espera a aprovação da ADM');
    assert.equal(p.$('.lj-acessos button:disabled'), null);
    p.clicar(bloqueada);
    assert.match(p.$('#modal').textContent, /Ação bloqueada/);
    assert.ok(p.$('#modal .mcorpo').textContent.length > 20);
  });
}

test('todos os tipos: "Nova captação" no alto da lista e Voltar para a Home de quem entrou por ela', t => {
  for (const tipo of TIPOS) {
    const p = abrirTipo(t, tipo);
    p.ir('');
    assert.match(p.$('.lj-topo-lista > .btn.verm').getAttribute('href'), new RegExp('captar-imovel/index\\.html\\?de=' + tipo + '$'));
    const { id } = p.api.acoes.criar();
    p.ir('imovel/' + id + '/inicial');
    assert.equal(p.$('.topo-voltar').getAttribute('href'), '#/');
    p.w.LS.captacao.marcarEntrada('home');
    p.ir('imovel/' + id + '/inicial');
    assert.equal(p.$('.topo-voltar').href, p.w.LS.raiz + 'index.html');
  }
});

test('todos os tipos: o cartão de situação não aparece nos formulários, só na tela final', t => {
  for (const tipo of TIPOS) {
    const p = abrirTipo(t, tipo);
    const { id } = p.completa();
    for (const slug of p.api.SLUGS) {
      p.ir('imovel/' + id + '/' + slug);
      assert.ok(p.$('.cp-corpo'), tipo + ' ' + slug);
      assert.equal(p.$('.lj-situacao'), null, tipo + ' ' + slug);
    }
    p.ir('imovel/' + id + '/final');
    assert.ok(p.$('.lj-situacao'), tipo + ': tela final');
  }
});

test('todos os tipos: o pino da localização é a mesma linha de Lojas Comerciais', t => {
  for (const tipo of TIPOS) {
    const p = abrirTipo(t, tipo);
    const { id } = p.api.acoes.criar();
    p.api.acoes.salvar(id, 'proprietarios', p.api.exemplo('proprietarios', 700));
    const linha = () => [...p.w.document.querySelectorAll('#app p.dica')].find(x => x.textContent.startsWith('📍'));
    p.ir('imovel/' + id + '/inicial');
    assert.equal(linha(), undefined, 'sem endereço, sem pino');
    p.clicar('#prototipo [data-act="pt-preencher"]');
    const end = p.api.enderecoCompleto(p.api.st.ler('rascunhos', {})[id + ':inicial']);
    assert.equal(linha().textContent, '📍 Confira o pino do imóvel: ver ' + end + ' no mapa');
    assert.equal(linha().querySelector('a').href, 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(end));
    assert.equal(p.$('[data-f="pino"]'), null);
    assert.doesNotMatch(p.$('#app').textContent, /VER NO GOOGLE MAPS/);
  }
});
