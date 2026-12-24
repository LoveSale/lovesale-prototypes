/* Captação de imóveis · seção VÍDEOS da etapa de fotos, igual em todos os tipos de imóvel.
   Prévia: o cadastro guarda nome, tamanho, duração e uma imagem de capa em d.videos. O arquivo não cabe no armazenamento do navegador:
   ele toca só até a página ser recarregada. No sistema real, o arquivo vai para o servidor.
   Cada módulo chama ligar() uma vez e secao() dentro da etapa de fotos. */
window.CaptacaoVideos = (() => {
  'use strict';

  const LS = window.LS;
  const { esc } = LS;
  const MAX = 2;
  const MAX_MINUTOS = 3;
  const MAX_MB = 100;
  const TIPOS = /\.(mp4|mov|webm)$/i;
  const LADO_CAPA = 320;
  const ESPERA_CAPA = 8000; // vídeo que o navegador não consegue abrir entra sem capa
  const urls = new Map(); // id do vídeo → endereço do arquivo, enquanto a página está aberta
  let tela = null; // { dados(), mudou() }
  let problemas = [];
  let lendo = false;
  let dono = null; // cadastro a que os avisos acima pertencem

  const duracao = s => (s ? Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0') : '');
  const detalhe = v => [duracao(v.duracao), Math.max(0.1, v.tamanho / 1024 / 1024).toFixed(1).replace('.', ',') + ' MB'].filter(Boolean).join(' · ');

  function quadro(v, n) {
    const url = urls.get(v.id);
    const nome = 'Vídeo ' + n + ': ' + esc(v.titulo || v.nome);
    if (url) return '<video controls playsinline preload="metadata" src="' + esc(url) + '"' + (v.capa ? ' poster="' + esc(v.capa) + '"' : '') +
      ' aria-label="' + nome + '"></video>';
    return v.capa ? '<img src="' + esc(v.capa) + '" alt="' + nome + '">' : '<span class="cv-sem-capa" aria-hidden="true">🎬</span>';
  }
  const galeria = (videos, remover) => '<div class="cv-galeria">' + videos.map((v, i) => '<div class="cv-item"><div class="cv-quadro">' + quadro(v, i + 1) +
    '</div><div class="lj-foto-info"><b>Vídeo ' + (i + 1) + '</b><span>' + esc((!remover && v.titulo) || v.nome) + '</span><span>' + esc(detalhe(v)) + '</span>' +
    (remover ? '<input class="inp" type="text" maxlength="80" placeholder="Nome do vídeo" aria-label="Nome do vídeo ' + (i + 1) + '" data-video-nome="' +
      esc(v.id) + '" value="' + esc(v.titulo || '') + '">' : '') +
    (remover ? '<div class="lj-foto-acoes"><button type="button" data-act="video-remover" data-id="' + esc(v.id) + '">Remover</button></div>' : '') +
    '</div></div>').join('') + '</div>';

  function secao(d) {
    if (dono !== d) {
      dono = d;
      problemas = [];
      lendo = false;
    }
    const videos = d.videos || [];
    return '<section class="secao"><div class="sec-t">PARTE 2 · VÍDEOS</div><div class="sec-sub" role="status">' + videos.length + ' de ' + MAX +
      ' vídeos · até ' + MAX_MINUTOS + ' minutos cada · MP4, MOV ou WEBM de até ' + MAX_MB + ' MB</div>' +
      '<div class="fot-doc-lista"><div class="fot-doc-item"><div class="fot-doc-info"><b>🎥 Vídeos do imóvel</b><small>' + videos.length + ' de ' + MAX +
      ' vídeos</small></div><div class="fot-doc-acoes"><span class="fot-doc-status' + (videos.length ? '' : ' pendente') + '">' +
      (videos.length ? '✓ Anexado' : 'Pendente') + '</span><button type="button" class="btn azul mini" data-act="video-anexar"' +
      (lendo ? ' disabled' : '') + '>' + (lendo ? '⏳ Lendo o vídeo…' : '📎 Anexar') + '</button>' +
      '<input type="file" hidden multiple data-video-arquivo accept=".mp4,.mov,.webm"></div></div></div>' +
      (problemas.length ? '<div class="errbox" role="alert">' + problemas.map(esc).join('<br>') + '</div>' : '') +
      (videos.length ? galeria(videos, true) : '<p class="dica">Nenhum vídeo anexado ainda.</p>') +
      (videos.some(v => !urls.has(v.id))
        ? '<p class="dica">Nesta prévia, o vídeo só toca até a página ser recarregada. A capa e os dados continuam salvos.</p>'
        : '') +
      '</section>';
  }

  // Duração e capa (um quadro do início do vídeo).
  function lerVideo(url) {
    return new Promise(pronto => {
      const video = document.createElement('video');
      const fim = capa => {
        clearTimeout(limite);
        const segundos = Number.isFinite(video.duration) ? video.duration : 0;
        video.onloadeddata = video.onseeked = video.onerror = null;
        video.removeAttribute('src');
        video.load();
        pronto({ capa, duracao: segundos });
      };
      const limite = setTimeout(() => fim(''), ESPERA_CAPA);
      video.muted = true;
      video.playsInline = true;
      video.preload = 'auto';
      video.onerror = () => fim('');
      video.onloadeddata = () => {
        video.onseeked = () => {
          try {
            const escala = Math.min(1, LADO_CAPA / Math.max(video.videoWidth, video.videoHeight));
            const cv = document.createElement('canvas');
            cv.width = Math.max(1, Math.round(video.videoWidth * escala));
            cv.height = Math.max(1, Math.round(video.videoHeight * escala));
            cv.getContext('2d').drawImage(video, 0, 0, cv.width, cv.height);
            fim(cv.toDataURL('image/jpeg', 0.5));
          } catch {
            fim('');
          }
        };
        video.currentTime = Math.min(1, (video.duration || 0) / 2);
      };
      video.src = url;
    });
  }

  async function anexar(arquivos) {
    const d = tela.dados();
    if (!d || lendo) return;
    const erros = [];
    const novos = [];
    lendo = true;
    LS.render();
    for (const file of arquivos) {
      const nome = String(file.name).replace(/[^\p{L}\p{N}.\- ]/gu, '_').slice(0, 120);
      if (!TIPOS.test(nome) || file.size > MAX_MB * 1024 * 1024) {
        erros.push(nome + ': use MP4, MOV ou WEBM de até ' + MAX_MB + ' MB.');
        continue;
      }
      if ((d.videos || []).length + novos.length >= MAX) {
        erros.push('No máximo ' + MAX + ' vídeos. Remova um para trocar.');
        break;
      }
      const id = 'v' + Date.now() + Math.random().toString(36).slice(2, 6);
      const url = URL.createObjectURL(file);
      const lido = await lerVideo(url);
      if (lido.duracao > MAX_MINUTOS * 60 + 1) {
        URL.revokeObjectURL(url);
        erros.push(nome + ': o vídeo passa de ' + MAX_MINUTOS + ' minutos.');
        continue;
      }
      urls.set(id, url);
      novos.push({ id, nome, tamanho: file.size, ...lido });
    }
    if (tela.dados() !== d) { // saiu do cadastro durante a leitura: nada é anexado
      novos.forEach(v => {
        URL.revokeObjectURL(urls.get(v.id));
        urls.delete(v.id);
      });
      return;
    }
    lendo = false;
    problemas = erros;
    d.videos = [...(d.videos || []), ...novos];
    tela.mudou();
  }

  function ligar(ganchos) {
    tela = ganchos;
    LS.acao('video-anexar', () => document.querySelector('input[data-video-arquivo]')?.click());
    LS.acao('video-remover', el => {
      const d = tela.dados();
      if (!d) return;
      d.videos = (d.videos || []).filter(v => v.id !== el.dataset.id);
      problemas = [];
      tela.mudou();
    });
    // O nome é gravado ao sair do campo.
    document.addEventListener('change', ev => {
      const video = ev.target.dataset?.videoNome && tela.dados()?.videos?.find(v => v.id === ev.target.dataset.videoNome);
      if (video) {
        video.titulo = ev.target.value.trim();
        tela.mudou();
        return;
      }
      if (!ev.target.matches?.('input[data-video-arquivo]')) return;
      const arquivos = [...ev.target.files];
      ev.target.value = '';
      void anexar(arquivos);
    });
  }

  return Object.freeze({ MAX, ligar, secao, galeria });
})();
