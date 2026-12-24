/* Colaboradores da Rede · modelo do contrato de prestação de serviços entre empresas (PJ), mostrado em Ver contrato.
   Só reúne as condições do documento do gestor. O texto definitivo depende do Jurídico e de um advogado trabalhista. */
window.ColaboradoresContrato = (() => {
  'use strict';

  const D = window.ColaboradoresDados;
  const esc = LS.esc;
  const clausula = (titulo, texto) => '<p><strong>' + titulo + '</strong> ' + texto + '</p>';
  const valor = (v, nome) => '<strong>' + esc(v || '[' + nome + ']') + '</strong>';

  // c: dados do contrato (API.contrato).
  const html = c =>
    '<div class="contrato-fot-aviso">Modelo para demonstração: o texto definitivo e os valores entre colchetes dependem do Jurídico e de um advogado trabalhista. A assinatura deste protótipo é simulada.</div>' +
    '<article class="contrato-fot-papel"><header><img src="' + LS.asset('logo-h.png') + '" alt="Love Sale"><h2>Contrato de prestação de serviços entre empresas (PJ)</h2>' +
    '<small>' + esc(c.codigo) + ' · ' + esc(c.situacao) + '</small></header>' +
    '<p>Contratante: <strong>[RAZÃO SOCIAL DA REDE LOVE SALE]</strong>, CNPJ <strong>[CNPJ DA REDE]</strong>. Contratada: ' + valor(c.razao_social, 'RAZÃO SOCIAL') +
    ', CNPJ ' + valor(c.cnpj, 'CNPJ') + ', representada por ' + valor(c.nome, 'NOME') + '.</p>' +
    clausula('1. Regime.', esc(D.REGIME) + ', sem vínculo empregatício.') +
    clausula('2. Serviço contratado.', valor(c.servico, 'SERVIÇO') + '.') +
    clausula('3. Prazo.', 'De ' + valor(c.data_inicio, 'INÍCIO') + ' a ' + valor(c.data_termino, 'TÉRMINO') + '.') +
    clausula('4. Condições.', c.condicoes.length ? c.condicoes.map(esc).join('; ') + '.' : '[CONDIÇÕES]') +
    clausula('5. Prêmio por resultado.', 'Variável, combinado por entrega e pago com nota fiscal.') +
    '</article>';

  return Object.freeze({ html });
})();
