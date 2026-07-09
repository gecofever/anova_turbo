let entries = [];
let anchorSeq = 0;
let observer = null;
let rebuildTimer = null;

// Gera um id único para servir de âncora da primeira página de uma tabela.
export function nextTableAnchorId() {
  return 'table-page-' + ++anchorSeq;
}

// Registra uma nova pesquisa no índice (chamado ao adicionar a primeira tabela).
export function registerTableEntry(id, title) {
  entries.push({ id, title });
  scheduleRebuild();
}

// Retorna, em ordem de documento, todos os elementos que representam uma página
// impressa (capa, contracapa e cada folha A4), ignorando páginas ocultas.
function getPageElements() {
  const nodes = Array.from(
    document.querySelectorAll('.backgroundHome, .backgroundSecondPage, .a4')
  );

  return nodes.filter((el) => {
    // Ignora páginas internas do perfil da amostra (evita contagem dupla).
    if (el.classList.contains('a4') && el.closest('#sampleProfileSection')) {
      return false;
    }
    // Ignora páginas ocultas/removidas.
    const section = el.closest('section');
    if (section && getComputedStyle(section).display === 'none') return false;
    if (getComputedStyle(el).display === 'none') return false;
    return true;
  });
}

// Escreve/atualiza o número no canto inferior direito de cada página.
function stampPageNumbers(pages, numberOf) {
  pages.forEach((el) => {
    const isCover =
      el.classList.contains('backgroundHome') ||
      el.classList.contains('backgroundSecondPage');

    let badge = el.querySelector(':scope > .page-number');

    // A capa e a contracapa contam como página, mas não exibem o número.
    if (isCover) {
      if (badge) badge.remove();
      return;
    }

    if (!badge) {
      badge = document.createElement('div');
      badge.className = 'page-number';
      el.appendChild(badge);
    }
    badge.textContent = numberOf.get(el);
  });
}

function getWatermarkText() {
  const el = document.getElementById('copyrightValue');
  return el ? el.textContent.trim() : '';
}

function stampWatermark(pages) {
  const text = getWatermarkText();

  pages.forEach((el) => {
    const excluded =
      el.classList.contains('backgroundHome') ||
      el.classList.contains('backgroundSecondPage') ||
      el.classList.contains('lastPage');

    let mark = el.querySelector(':scope > .watermark');

    if (excluded || !text) {
      if (mark) mark.remove();
      return;
    }

    if (!mark) {
      mark = document.createElement('div');
      mark.className = 'watermark';
      el.appendChild(mark);
    }
    mark.textContent = text;
  });
}

// (Re)constroi a lista do índice a partir das pesquisas registradas.
function buildIndexList(numberOf) {
  const list = document.getElementById('indexList');
  if (!list) return;

  // Mantém apenas as pesquisas cujas páginas ainda existem no documento.
  entries = entries.filter((e) => document.getElementById(e.id));

  // Ordena pela ordem em que as páginas aparecem no documento.
  entries.sort((a, b) => {
    const na = numberOf.get(document.getElementById(a.id)) || 0;
    const nb = numberOf.get(document.getElementById(b.id)) || 0;
    return na - nb;
  });

  list.innerHTML = '';

  entries.forEach((e) => {
    const pageEl = document.getElementById(e.id);
    const num = numberOf.get(pageEl) || '';

    const li = document.createElement('li');
    li.className = 'index-item';

    const a = document.createElement('a');
    a.className = 'index-link';
    a.href = '#' + e.id;

    const titleSpan = document.createElement('span');
    titleSpan.className = 'index-title';
    titleSpan.textContent = e.title;

    const leader = document.createElement('span');
    leader.className = 'index-leader';

    const numSpan = document.createElement('span');
    numSpan.className = 'index-page';
    numSpan.textContent = num;

    a.appendChild(titleSpan);
    a.appendChild(leader);
    a.appendChild(numSpan);
    li.appendChild(a);
    list.appendChild(li);
  });
}

// Recalcula numeração e índice. Desconecta o observer durante a escrita para
// não disparar a si mesmo.
function rebuild() {
  if (observer) observer.disconnect();
  try {
    const pages = getPageElements();
    const numberOf = new Map();
    pages.forEach((el, i) => numberOf.set(el, i + 1));

    stampPageNumbers(pages, numberOf);
    stampWatermark(pages);
    buildIndexList(numberOf);
  } finally {
    if (observer) {
      observer.observe(document.body, { childList: true, subtree: true });
    }
  }
}

function scheduleRebuild() {
  if (rebuildTimer) clearTimeout(rebuildTimer);
  rebuildTimer = setTimeout(rebuild, 200);
}

export function initIndexAndPageNumbers() {
  observer = new MutationObserver(() => scheduleRebuild());
  observer.observe(document.body, { childList: true, subtree: true });
  scheduleRebuild();
  // Garante numeração/índice atualizados imediatamente antes de gerar o PDF.
  window.addEventListener('beforeprint', rebuild);
}
