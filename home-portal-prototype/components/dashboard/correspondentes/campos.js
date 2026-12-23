/* Correspondentes Bancários · dois campos próprios registrados no kit: assessores (um bloco por pessoa) e assinatura do termo. */
(() => {
  'use strict';
  const C = LS.campos;
  const esc = LS.esc;
  const D = () => window.CorrespondentesDados;
  const VAZIO = { nome: '', cpf: '', zap: '', email: '' };
  const CAMPOS = [
    { id: 'nome', l: 'Nome do assessor', tipo: 'texto' },
    { id: 'cpf', l: 'CPF', tipo: 'texto', mask: 'cpf' },
    { id: 'zap', l: 'WhatsApp', tipo: 'texto', mask: 'tel' },
    { id: 'email', l: 'E-mail', tipo: 'texto', ph: LS.exemplos.email }
  ];
  // O primeiro bloco já aparece aberto; ele só entra no cadastro quando a pessoa começa a preencher.
  const linhas = d => (Array.isArray(d.assessores) && d.assessores.length ? d.assessores : [VAZIO]);
  const erroAssessor = a => {
    if (String(a.nome || '').trim().split(/\s+/).length < 2) return 'informe nome e sobrenome';
    if (!LS.valido.cpf(a.cpf)) return 'informe um CPF válido';
    if (!LS.valido.tel(a.zap)) return 'informe o WhatsApp com DDD';
    return LS.valido.email(a.email) ? '' : 'informe um e-mail válido';
  };
  // Botão Preencher: mantém todos os assessores e troca só o que falta, está inválido ou repete o CPF de um anterior.
  const completarAssessores = d => {
    const lista = linhas(d);
    const usados = new Set(lista.map(a => LS.dig(a.cpf)));
    const vistos = new Set();
    const cpfLivre = () => {
      let base = 987660001;
      while (usados.has(LS.dig(LS.cpfTeste(base)))) base++;
      const cpf = LS.cpfTeste(base);
      usados.add(LS.dig(cpf));
      return LS.mascara('cpf', cpf);
    };
    return lista.map((a, i) => {
      const cpfOk = LS.valido.cpf(a.cpf) && !vistos.has(LS.dig(a.cpf));
      const cpf = cpfOk ? a.cpf : cpfLivre();
      vistos.add(LS.dig(cpf));
      return {
        ...a,
        nome: C.completarNome(a.nome, 'Assessor de Teste'),
        cpf,
        zap: LS.valido.tel(a.zap) ? a.zap : '(13) 90000-' + String(i + 2).padStart(4, '0'),
        email: LS.valido.email(a.email) ? a.email : 'assessor' + (i + 1) + '@example.invalid'
      };
    });
  };
  let obter = () => null;
  let salvar = () => {};
  let codigo = () => '';

  C.tipos.assessores = {
    html(f, d, erros) {
      const blocos = linhas(d).map((a, i) =>
        '<div class="card"><div class="rot">Assessor ' + (i + 1) + '</div><div class="campos tres">' +
        CAMPOS.map(c => C.html(c, a).replace('data-f="' + c.id + '"', 'data-cor-ass="' + c.id + '" data-i="' + i + '"')).join('') +
        '</div>' +
        (linhas(d).length > 1 ? '<div class="linha"><button type="button" class="mini" data-act="cor-ass-del" data-i="' + i + '">Remover assessor</button></div>' : '') +
        '</div>'
      );
      return '<div class="campo campo-cheio' + (erros[f.id] ? ' tem-erro' : '') + '"><div class="rot">' + esc(f.l) + ' <span class="ast">*</span></div>' +
        blocos.join('') +
        '<div class="linha"><button type="button" class="btn contorno" data-act="cor-ass-add">+ Mais um assessor</button></div>' +
        (erros[f.id] ? '<div class="erro">' + esc(erros[f.id]) + '</div>' : '') + '</div>';
    },
    valor: (f, v) => (v || []).map(a => esc([a.nome, a.cpf, a.zap, a.email].join(' · '))).join('<br>') || '<span class="fc-vazio">Não preenchido</span>',
    validar(f, d) {
      const lista = linhas(d);
      const i = lista.findIndex(erroAssessor);
      if (i >= 0) return 'Assessor ' + (i + 1) + ': ' + erroAssessor(lista[i]) + '.';
      const cpfs = lista.map(a => LS.dig(a.cpf));
      return new Set(cpfs).size < cpfs.length ? 'Há dois assessores com o mesmo CPF.' : '';
    }
  };

  // A assinatura vale para o nome e o documento do momento. Se um deles mudar, a pessoa assina de novo.
  const valida = d => {
    const a = d.assina_termo_servicos;
    return !!a?.em && a.nome === d.nome_completo && a.documento === D().documento(d);
  };
  const assinar = d => {
    d.assina_termo_servicos = { em: LS.agora(), versao: window.CorrespondentesTermos.VERSAO, nome: d.nome_completo, documento: D().documento(d) };
  };
  C.tipos.assinatura = {
    html(f, d, erros) {
      const ok = valida(d);
      return '<div class="campo campo-cheio' + (erros[f.id] ? ' tem-erro' : '') + '"><div class="rot">' + esc(f.l) + ' <span class="ast">*</span></div><div class="linha">' +
        '<button type="button" class="btn ' + (ok ? 'contorno' : 'azul') + '" data-act="cor-assinar">' + (ok ? 'Ver termo assinado' : 'Ler e assinar termo') + '</button>' +
        (ok ? LS.ui.selo('Assinado em ' + d.assina_termo_servicos.em, 'verde') : '') + '</div>' +
        (erros[f.id] ? '<div class="erro">' + esc(erros[f.id]) + '</div>' : '') + '</div>';
    },
    valor: (f, v) => (v?.em ? '✓ Assinado em ' + esc(v.em) : '<span class="fc-vazio">Não assinado</span>'),
    validar: (f, d) => (valida(d) ? '' : d.assina_termo_servicos ? 'Seus dados mudaram. Leia e assine o termo de novo.' : 'Leia e assine o termo de prestação de serviços.')
  };

  // Termo na janela padrão: para ler e assinar ou, depois da assinatura, só para consulta.
  const verTermo = (d, cod, em) =>
    LS.modal({
      titulo: 'Termo de prestação de serviços',
      largo: true,
      corpo: (em ? '<div class="aviso">Termo assinado por ' + esc(d.nome_completo) + ' em ' + esc(em) + '.</div>' : '') + window.CorrespondentesTermos.contrato(d, cod)
    });

  LS.acao('cor-ass-add', () => {
    const d = obter();
    if (!d) return;
    d.assessores = [...linhas(d), { ...VAZIO }];
    salvar('assessores');
    LS.render();
  });
  LS.acao('cor-ass-del', el => {
    const d = obter();
    if (!d) return;
    d.assessores = linhas(d).filter((_, i) => i !== +el.dataset.i);
    salvar('assessores');
    LS.render();
  });
  document.addEventListener('input', ev => {
    const campo = ev.target.dataset?.corAss;
    const d = campo ? obter() : null;
    if (!d) return;
    const mask = CAMPOS.find(c => c.id === campo).mask;
    if (mask) ev.target.value = LS.mascara(mask, ev.target.value);
    d.assessores = linhas(d).map((a, i) => (i === +ev.target.dataset.i ? { ...a, [campo]: ev.target.value } : a));
    ev.target.classList.toggle('ok', !!ev.target.value);
    ev.target.classList.toggle('vazio', !ev.target.value);
    salvar('assessores');
  });
  LS.acao('cor-assinar', () => {
    const d = obter();
    if (!d) return;
    if (valida(d)) return verTermo(d, codigo(), d.assina_termo_servicos.em);
    LS.modal({
      titulo: 'Ler e assinar termo',
      largo: true,
      corpo: window.CorrespondentesTermos.contrato(d, codigo()) +
        '<label class="ck sep-topo"><input type="checkbox" id="cor_li_termo"> <span>Li o termo inteiro e aceito todas as cláusulas.</span></label>' +
        '<div class="erro" id="cor_termo_erro" role="alert" hidden>Marque que você leu e aceita o termo.</div>',
      botoes: [
        {
          txt: 'Assinar termo',
          cls: 'verde',
          fn: () => {
            if (!document.getElementById('cor_li_termo').checked) {
              document.getElementById('cor_termo_erro').hidden = false;
              return false;
            }
            assinar(d);
            salvar('assina_termo_servicos');
            LS.toast('Termo assinado.');
            LS.render();
          }
        },
        { txt: 'Cancelar', cls: 'contorno' }
      ]
    });
  });

  window.CorrespondentesCampos = {
    ligar(aoObter, aoSalvar, aoCodigo) {
      obter = aoObter;
      salvar = aoSalvar;
      codigo = aoCodigo;
    },
    assinar,
    completarAssessores,
    valida,
    verTermo
  };
})();
