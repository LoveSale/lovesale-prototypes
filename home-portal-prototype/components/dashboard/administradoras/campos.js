/* Administradoras de Imóveis · tipo de campo próprio: Termo de Declaração Final (Termo 4 do C10).
   Mostra o texto do termo com a razão social e o CNPJ do cadastro e a caixa "Li e concordo".
   Usa só classes do kit (.campo, .aviso, .checks, .ck). Carregado também pela ADM (ficha). */
(() => {
  'use strict';

  const D = window.AdministradorasDados;
  const esc = LS.esc;

  // Texto oficial do Controle de Termos (versão mais recente) substitui o do módulo na tela e na ficha.
  const textoBase = () => {
    const registro = LS.termos?.catalogado?.('administradoras', 'final');
    const versao = registro?.versoes?.[registro.versoes.length - 1];
    return versao?.dados?.conteudo || D.TERMO_FINAL;
  };
  const textoTermo = d => {
    const valores = {
      razao_social: d.razao_social || '[razão social]',
      cnpj: d.cnpj || '[CNPJ]'
    };
    return textoBase().replace(/\[([a-z_]+)\]/g, (trecho, chave) => (valores[chave] != null ? valores[chave] : trecho));
  };

  LS.campos.tipos.admiTermoFinal = {
    html(f, d, erros = {}) {
      const erro = erros[f.id];
      const marcado = d[f.id] ? ' checked' : '';
      return '<div class="campo' + (erro ? ' tem-erro' : '') + '" style="grid-column: span ' + (f.span || 3) + '">' +
        '<div class="aviso">' + esc(textoTermo(d)) + '</div>' +
        '<div class="checks um"><label class="ck"><input type="checkbox" data-f="' + esc(f.id) + '"' + marcado + '> ' +
        '<span>' + LS.termos.rotulo(f.l, 'administradoras', 'final') + ' <span class="ast">*</span></span></label></div>' +
        (erro ? '<div class="erro">' + esc(erro) + '</div>' : '') +
        '</div>';
    },
    valor(f, v, d) {
      return v ? 'Assinado · ' + textoTermo(d || {}) : '';
    },
    validar(f, d) {
      return d[f.id] ? '' : 'Marque para continuar.';
    }
  };

  window.AdministradorasCampos = Object.freeze({ textoTermo });
})();
