// ===== Módulos ADM · entradas na Home =====
// No menu lateral da Home (mesma peça .nav-link):
// - Ir para ADM, logo abaixo de "Área de trabalho": Dashboard ADM (o Login pede a conta SuperADM e já vem preenchido com o acesso de demonstração);
// - SUPORTE, dentro de "Mais informações" (desde 14/12/2026): tela do Suporte v5 (app/suporte/), com o número de respostas SU-10 ainda não vistas.
(function () {
  var CHAVE_SUPORTE = 'lovesale_previa_suporte_v1'; // mesmo estado lido pelo módulo Suporte
  function naoLidas() {
    try {
      var st = JSON.parse(localStorage.getItem(CHAVE_SUPORTE) || 'null');
      if (!st) return 0;
      return (st.avisos || []).filter(function (a) { return a.codigo === 'SU-10' && a.para_id === st.corretor_id && !a.lido; }).length;
    } catch (e) { return 0; }
  }
  // Itens no menu lateral da Home (mesma peça .nav-link do Roberto), logo abaixo de "Área de trabalho":
  // na barra do topo eles apertavam as ferramentas rápidas.
  var ICONE_SUP = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" /><path d="m5.6 5.6 3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6" /></svg>';
  var ICONE_ADM = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" /><path d="M3 9h18M8 14h8" /></svg>';
  function montar() {
    var nav = document.querySelector('.landing-nav');
    if (!nav || document.getElementById('previa-suporte')) return;
    var n = naoLidas();
    var suporte = document.createElement('a');
    suporte.id = 'previa-suporte';
    suporte.className = 'nav-link previa-suporte';
    // ?de= leva a área de origem: o CANCELAR do Suporte volta para cá
    suporte.href = 'app/suporte/index.html?de=' + encodeURIComponent('#/inicio') + (n ? '#/meus' : '#/t1');
    suporte.title = n ? n + ' resposta(s) do suporte ainda não vista(s)' : 'Pedir suporte';
    suporte.innerHTML = '<span class="nav-icon">' + ICONE_SUP + '</span><span>SUPORTE</span>' + (n ? '<span class="previa-sino" aria-label="' + n + ' resposta(s) nova(s)">' + n + '</span>' : '');
    var adm = document.createElement('a');
    adm.id = 'previa-ir-adm';
    adm.className = 'nav-link previa-ir-adm';
    adm.href = 'dashboard-adm/index.html';
    adm.innerHTML = '<span class="nav-icon">' + ICONE_ADM + '</span><span>Ir para ADM</span>';
    var area = nav.querySelector('a[href*="area-trabalho"]');
    var depois = area ? area.nextSibling : nav.firstChild;
    nav.insertBefore(adm, depois);
    // 14/12/2026 (reunião): o atalho SUPORTE fica dentro de "Mais informações". Com resposta nova, o número também aparece
    // no título do grupo, para ser visto com o grupo fechado.
    var sub = nav.querySelector('.nav-group .nav-sub');
    if (sub) {
      sub.appendChild(suporte);
      var titulo = sub.parentNode.querySelector('.nav-group-titulo');
      if (n && titulo && !titulo.querySelector('.previa-sino')) {
        var sino = document.createElement('span');
        sino.className = 'previa-sino';
        sino.id = 'previa-suporte-sino';
        sino.setAttribute('aria-label', n + ' resposta(s) nova(s) do suporte');
        sino.textContent = n;
        titulo.appendChild(sino);
      }
    } else nav.insertBefore(suporte, depois);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', montar); else montar();
  // voltar do Suporte pelo botão do navegador (bfcache): atualiza o número de respostas
  window.addEventListener('pageshow', function (ev) {
    if (!ev.persisted) return;
    var el = document.getElementById('previa-suporte'); if (el) el.remove();
    var a = document.getElementById('previa-ir-adm'); if (a) a.remove();
    var s = document.getElementById('previa-suporte-sino'); if (s) s.remove();
    montar();
  });
})();
