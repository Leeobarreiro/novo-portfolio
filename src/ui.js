const SIMPLE_HASH = '#simples';
const THEME_KEY = 'tema';
const root = document.documentElement;

// Ícones desenhados em SVG: a fonte Fredoka não tem os símbolos ☾ e ☀.
const ICON_ATTRS = 'width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"';
const MOON_ICON = `<svg ${ICON_ATTRS}><path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/></svg>`;
const SUN_ICON = `<svg ${ICON_ATTRS}><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`;

function saveTheme(night) {
  try {
    localStorage.setItem(THEME_KEY, night ? 'noite' : 'dia');
  } catch {
    // Sem storage (aba anônima, bloqueio): o tema só não fica salvo.
  }
}

export function createUI() {
  const body = document.body;
  const panel = document.getElementById('painel');
  const panelContent = panel.querySelector('.painel-conteudo');
  const closeButton = panel.querySelector('.fechar');
  const tooltip = document.getElementById('tooltip');
  const nav = document.getElementById('atalhos');
  const modeToggle = document.getElementById('alternar-modo');
  const themeToggle = document.getElementById('alternar-tema');
  const articles = [...document.querySelectorAll('[data-hotspot]')];
  const handlers = { select: () => {}, close: () => {}, theme: () => {} };

  const isNight = () => root.classList.contains('noite');
  function updateThemeButton() {
    themeToggle.innerHTML = isNight() ? `${SUN_ICON} Dia` : `${MOON_ICON} Noite`;
    themeToggle.setAttribute('aria-label', isNight() ? 'Mudar para o modo dia' : 'Mudar para o modo noite');
  }
  themeToggle.addEventListener('click', () => {
    const night = !isNight();
    root.classList.toggle('noite', night);
    saveTheme(night);
    updateThemeButton();
    handlers.theme(night);
  });
  updateThemeButton();

  articles.forEach((article) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = article.dataset.label;
    button.dataset.id = article.dataset.hotspot;
    button.addEventListener('click', () => handlers.select(article.dataset.hotspot));
    nav.append(button);
  });

  closeButton.addEventListener('click', () => handlers.close());
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) handlers.close();
  });
  modeToggle.addEventListener('click', () => {
    location.hash = isSimpleMode() ? '' : SIMPLE_HASH;
    location.reload();
  });

  function isSimpleMode() {
    return location.hash === SIMPLE_HASH;
  }

  function setActive(id) {
    nav.querySelectorAll('button').forEach((button) => button.classList.toggle('ativo', button.dataset.id === id));
  }

  return {
    isSimpleMode,
    isNight,
    onThemeChange: (fn) => (handlers.theme = fn),
    onSelect: (fn) => (handlers.select = fn),
    onClose: (fn) => (handlers.close = fn),

    show2D() {
      body.classList.add('modo-2d');
      modeToggle.textContent = 'Ver em 3D';
      handlers.select = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
    },

    openPanel(id) {
      const article = articles.find((item) => item.dataset.hotspot === id);
      if (!article) return;
      panelContent.innerHTML = article.innerHTML;
      panel.hidden = false;
      panel.scrollTop = 0;
      body.classList.add('painel-aberto');
      setActive(id);
      closeButton.focus({ preventScroll: true });
    },

    closePanel() {
      panel.hidden = true;
      body.classList.remove('painel-aberto');
      setActive(null);
    },

    panelOffset() {
      if (innerWidth > 820) return { x: Math.min(420, innerWidth * 0.4) / 2, y: 0 };
      // Painel ocupa a metade de baixo e o cabeçalho o topo: centraliza no espaço entre os dois.
      return { x: 0, y: innerHeight * 0.12 };
    },

    showTooltip(text, x, y) {
      tooltip.textContent = text;
      tooltip.style.transform = `translate(${x + 14}px, ${y + 14}px)`;
      tooltip.hidden = false;
    },

    hideTooltip() {
      tooltip.hidden = true;
    },
  };
}
