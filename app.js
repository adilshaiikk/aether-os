/**
 * AETHER OS // 2035 AI Command Center
 * Interactive Engine (app.js)
 */

(() => {
  'use strict';

  // ============================================================================
  // 1. State & Configuration
  // ============================================================================
  const state = {
    orbMode: 'idle', // 'idle' | 'listening' | 'thinking' | 'speaking'
    themeAccent: 'cyan', // 'cyan' | 'violet' | 'emerald'
    cmdOpen: false,
    helpOpen: false,
    cmdSelectedIndex: 0,
    terminalHistory: [],
    terminalHistoryIndex: -1,
    activeView: 'dashboard',
    particles: [],
    mouse: { x: null, y: null, radius: 140 },
  };

  // ============================================================================
  // 2. Particle Background (#particle-canvas) - 60fps requestAnimationFrame
  // ============================================================================
  function initParticles() {
    const canvas = document.getElementById('particle-canvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const PARTICLE_COUNT = Math.min(90, Math.floor((width * height) / 16000));
    const MAX_DIST = 130;

    function createParticle() {
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.45,
        vy: (Math.random() - 0.5) * 0.45,
        size: Math.random() * 1.8 + 0.6,
        alpha: Math.random() * 0.5 + 0.25,
      };
    }

    state.particles = Array.from({ length: PARTICLE_COUNT }, createParticle);

    window.addEventListener('resize', () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });

    window.addEventListener('mousemove', (e) => {
      state.mouse.x = e.clientX;
      state.mouse.y = e.clientY;
    });

    window.addEventListener('mouseleave', () => {
      state.mouse.x = null;
      state.mouse.y = null;
    });

    function animate() {
      ctx.clearRect(0, 0, width, height);

      const themeRgbMap = {
        cyan: { primary: '0, 240, 255', secondary: '139, 92, 246' },
        violet: { primary: '139, 92, 246', secondary: '0, 240, 255' },
        emerald: { primary: '16, 185, 129', secondary: '0, 240, 255' },
      };
      const { primary: primaryRgb, secondary: secondaryRgb } = themeRgbMap[state.themeAccent] || themeRgbMap.cyan;

      for (let i = 0; i < state.particles.length; i++) {
        const p = state.particles[i];
        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 0 || p.x > width) p.vx *= -1;
        if (p.y < 0 || p.y > height) p.vy *= -1;

        // Subtle mouse repulsion
        if (state.mouse.x !== null && state.mouse.y !== null) {
          const dx = p.x - state.mouse.x;
          const dy = p.y - state.mouse.y;
          const dist = Math.hypot(dx, dy);
          if (dist < state.mouse.radius && dist > 0) {
            const force = (state.mouse.radius - dist) / state.mouse.radius;
            p.x += (dx / dist) * force * 1.2;
            p.y += (dy / dist) * force * 1.2;
          }
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${primaryRgb}, ${p.alpha})`;
        ctx.fill();

        for (let j = i + 1; j < state.particles.length; j++) {
          const p2 = state.particles[j];
          const dx = p.x - p2.x;
          const dy = p.y - p2.y;
          const dist = Math.hypot(dx, dy);

          if (dist < MAX_DIST) {
            const lineAlpha = (1 - dist / MAX_DIST) * 0.18;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(p2.x, p2.y);
            ctx.strokeStyle = `rgba(${secondaryRgb}, ${lineAlpha})`;
            ctx.lineWidth = 0.7;
            ctx.stroke();
          }
        }
      }

      requestAnimationFrame(animate);
    }

    requestAnimationFrame(animate);
  }

  // ============================================================================
  // 3. Live System Clock (#sys-clock)
  // ============================================================================
  function initClock() {
    const clockEl = document.getElementById('sys-clock');
    if (!clockEl) return;

    function updateClock() {
      const now = new Date();
      const dateStr = now.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
      });
      const timeStr = now.toLocaleTimeString('en-US', {
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      clockEl.textContent = `${dateStr.toUpperCase()} // ${timeStr} UTC`;
    }

    updateClock();
    setInterval(updateClock, 1000);
  }

  // ============================================================================
  // 4. Real-Time Activity Feed (#activity-feed)
  // ============================================================================
  function pushActivity(message, level = 'info') {
    const feed = document.getElementById('activity-feed');
    if (!feed) return;

    const now = new Date();
    const time = now.toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });

    const item = document.createElement('div');
    item.className = `activity-item activity-${level}`;
    item.innerHTML = `
      <span class="activity-time">[${time}]</span>
      <span class="activity-msg">${escapeHtml(message)}</span>
    `;

    feed.prepend(item);

    // Keep feed bounded to 25 items
    while (feed.children.length > 25) {
      feed.removeChild(feed.lastChild);
    }
  }

  function initActivityFeed() {
    const feed = document.getElementById('activity-feed');
    if (!feed) return;

    const ambientEvents = [
      { msg: 'Neural mesh synchronized across 128 nodes', level: 'info' },
      { msg: 'Quantum encryption key rotated (AES-512-Q)', level: 'success' },
      { msg: 'Telemetry stream: latency 1.4ms nominal', level: 'info' },
      { msg: 'Memory core defragmentation completed', level: 'success' },
      { msg: 'Sub-orbital relay link verified', level: 'info' },
      { msg: 'Anomaly detector: 0 threats in sector 7G', level: 'info' },
    ];

    pushActivity('AETHER OS kernel initialized', 'success');

    setInterval(() => {
      const evt = ambientEvents[Math.floor(Math.random() * ambientEvents.length)];
      pushActivity(evt.msg, evt.level);
    }, 9000);
  }

  // ============================================================================
  // 5. Animated AI Assistant Orb (#ai-orb)
  // ============================================================================
  function setOrbState(mode) {
    const orb = document.getElementById('ai-orb');
    const validModes = ['idle', 'listening', 'thinking', 'speaking'];
    const nextMode = validModes.includes(mode) ? mode : 'idle';
    state.orbMode = nextMode;

    if (orb) {
      orb.dataset.state = nextMode;
      validModes.forEach((m) => orb.classList.remove(`orb-${m}`));
      orb.classList.add(`orb-${nextMode}`);
    }

    const statusLabel = document.getElementById('orb-status');
    if (statusLabel) {
      statusLabel.textContent = nextMode.toUpperCase();
    }

    pushActivity(`AI Orb state -> ${nextMode.toUpperCase()}`, 'info');
  }

  function initOrb() {
    const orb = document.getElementById('ai-orb');
    if (!orb) return;

    setOrbState('idle');

    orb.addEventListener('click', () => {
      const cycle = ['idle', 'listening', 'thinking', 'speaking'];
      const next = cycle[(cycle.indexOf(state.orbMode) + 1) % cycle.length];
      setOrbState(next);
    });
  }

  // ============================================================================
  // 6. Theme Accent Switcher (Cyan / Violet / Emerald)
  // ============================================================================
  const THEME_ORDER = ['cyan', 'violet', 'emerald'];
  const THEME_STORAGE_KEY = 'aether.themeAccent';

  function applyTheme(nextTheme, silent = false) {
    const theme = THEME_ORDER.includes(nextTheme) ? nextTheme : 'cyan';
    state.themeAccent = theme;
    document.documentElement.dataset.theme = theme;

    const paletteMap = {
      cyan: { primary: '#00f0ff', secondary: '#8b5cf6' },
      violet: { primary: '#8b5cf6', secondary: '#00f0ff' },
      emerald: { primary: '#10b981', secondary: '#00f0ff' },
    };
    const colors = paletteMap[theme];
    document.documentElement.style.setProperty('--accent-primary', colors.primary);
    document.documentElement.style.setProperty('--accent-secondary', colors.secondary);

    document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.themeBtn === theme);
    });

    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch (_) {}

    if (!silent) {
      pushActivity(`Accent theme switched to ${theme.toUpperCase()}`, 'info');
    }
  }

  function toggleTheme(forceTheme) {
    if (forceTheme) {
      applyTheme(forceTheme);
      return;
    }
    const idx = THEME_ORDER.indexOf(state.themeAccent);
    const next = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
    applyTheme(next);
  }

  function initThemeSwitcher() {
    let saved = 'cyan';
    try {
      saved = localStorage.getItem(THEME_STORAGE_KEY) || 'cyan';
    } catch (_) {}
    applyTheme(saved, true);

    document.querySelectorAll('[data-theme-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        applyTheme(btn.dataset.themeBtn);
      });
    });
  }

  // ============================================================================
  // 7. Interactive Ctrl+K Command Palette (#cmd-palette)
  // ============================================================================
  const commands = [
    { id: 'orb-cycle', label: 'Cycle AI Orb State', shortcut: 'O', action: () => document.getElementById('ai-orb')?.click() },
    { id: 'orb-listen', label: 'AI Orb: Listening Mode', shortcut: '', action: () => setOrbState('listening') },
    { id: 'orb-think', label: 'AI Orb: Thinking Mode', shortcut: '', action: () => setOrbState('thinking') },
    { id: 'theme-toggle', label: 'Cycle Accent Theme (Cyan / Violet / Emerald)', shortcut: 'T', action: () => toggleTheme() },
    { id: 'help-open', label: 'Show Quick Help & Shortcuts', shortcut: '?', action: () => openHelpOverlay() },
    { id: 'term-focus', label: 'Focus Terminal Input', shortcut: '`', action: () => document.getElementById('terminal-input')?.focus() },
    { id: 'term-clear', label: 'Clear Terminal Output', shortcut: '', action: () => clearTerminal() },
    { id: 'widgets-collapse', label: 'Collapse All Expanded Widgets', shortcut: 'Esc', action: () => collapseAllWidgets() },
  ];

  function openCmdPalette() {
    const palette = document.getElementById('cmd-palette');
    if (!palette) return;
    state.cmdOpen = true;
    state.cmdSelectedIndex = 0;
    palette.classList.remove('hidden');
    palette.classList.add('open');
    palette.setAttribute('aria-hidden', 'false');

    const input = palette.querySelector('input');
    if (input) {
      input.value = '';
      renderCmdList('');
      setTimeout(() => input.focus(), 10);
    } else {
      renderCmdList('');
    }
  }

  function closeCmdPalette() {
    const palette = document.getElementById('cmd-palette');
    if (!palette) return;
    state.cmdOpen = false;
    palette.classList.remove('open');
    palette.classList.add('hidden');
    palette.setAttribute('aria-hidden', 'true');
  }

  function getFilteredCommands(query) {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter((c) => c.label.toLowerCase().includes(q));
  }

  function renderCmdList(query) {
    const palette = document.getElementById('cmd-palette');
    if (!palette) return;
    const list = palette.querySelector('.cmd-list, #cmd-list, ul');
    if (!list) return;

    const filtered = getFilteredCommands(query);
    if (state.cmdSelectedIndex >= filtered.length) {
      state.cmdSelectedIndex = Math.max(0, filtered.length - 1);
    }

    list.innerHTML = '';
    filtered.forEach((cmd, idx) => {
      const li = document.createElement('li');
      li.className = `cmd-item${idx === state.cmdSelectedIndex ? ' selected' : ''}`;
      li.innerHTML = `
        <span class="cmd-label">${escapeHtml(cmd.label)}</span>
        ${cmd.shortcut ? `<kbd class="cmd-kbd">${escapeHtml(cmd.shortcut)}</kbd>` : ''}
      `;
      li.addEventListener('click', () => {
        cmd.action();
        closeCmdPalette();
      });
      list.appendChild(li);
    });
  }

  function initCmdPalette() {
    const palette = document.getElementById('cmd-palette');
    if (!palette) return;

    const input = palette.querySelector('input');
    if (input) {
      input.addEventListener('input', (e) => {
        state.cmdSelectedIndex = 0;
        renderCmdList(e.target.value);
      });

      input.addEventListener('keydown', (e) => {
        const filtered = getFilteredCommands(input.value);
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          state.cmdSelectedIndex = (state.cmdSelectedIndex + 1) % Math.max(1, filtered.length);
          renderCmdList(input.value);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          state.cmdSelectedIndex = (state.cmdSelectedIndex - 1 + filtered.length) % Math.max(1, filtered.length);
          renderCmdList(input.value);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          const selected = filtered[state.cmdSelectedIndex];
          if (selected) {
            selected.action();
            closeCmdPalette();
          }
        }
      });
    }

    document.getElementById('cmd-trigger')?.addEventListener('click', openCmdPalette);

    palette.addEventListener('click', (e) => {
      if (e.target === palette || e.target.classList.contains('cmd-backdrop')) closeCmdPalette();
    });
  }

  // ============================================================================
  // 8. Expandable Widgets & Draggable Dashboard Cards (.widget-card)
  // ============================================================================
  const WIDGET_ORDER_KEY = 'aether.widgetOrder';
  const WIDGET_EXPANDED_KEY = 'aether.widgetExpanded';

  function saveWidgetState() {
    const grid = document.querySelector('.workspace-grid');
    if (!grid) return;
    const order = [];
    const expanded = [];
    grid.querySelectorAll('.widget-card').forEach((card) => {
      const id = card.dataset.widget;
      if (!id) return;
      order.push(id);
      if (card.classList.contains('expanded')) {
        expanded.push(id);
      }
    });
    try {
      localStorage.setItem(WIDGET_ORDER_KEY, JSON.stringify(order));
      localStorage.setItem(WIDGET_EXPANDED_KEY, JSON.stringify(expanded));
    } catch (_) {}
  }

  function restoreWidgetState() {
    const grid = document.querySelector('.workspace-grid');
    if (!grid) return;
    try {
      const savedOrder = JSON.parse(localStorage.getItem(WIDGET_ORDER_KEY) || 'null');
      if (Array.isArray(savedOrder)) {
        savedOrder.forEach((id) => {
          const card = grid.querySelector(`.widget-card[data-widget="${id}"]`);
          if (card) grid.appendChild(card);
        });
      }
      const savedExpanded = JSON.parse(localStorage.getItem(WIDGET_EXPANDED_KEY) || 'null');
      if (Array.isArray(savedExpanded)) {
        savedExpanded.forEach((id) => {
          const card = grid.querySelector(`.widget-card[data-widget="${id}"]`);
          if (card) card.classList.add('expanded');
        });
      }
    } catch (_) {}
  }

  function collapseAllWidgets() {
    document.querySelectorAll('.widget-card.expanded').forEach((card) => {
      card.classList.remove('expanded');
    });
    saveWidgetState();
  }

  function initWidgets() {
    restoreWidgetState();
    const cards = document.querySelectorAll('.widget-card');
    if (!cards.length) return;

    let draggedCard = null;

    cards.forEach((card) => {
      // Expand/collapse button
      const expandBtn = card.querySelector('.expand-btn, .widget-expand, [data-action="expand"]');
      if (expandBtn) {
        expandBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          card.classList.toggle('expanded');
          saveWidgetState();
        });
      }

      // Drag and drop reordering
      card.setAttribute('draggable', 'true');

      card.addEventListener('dragstart', (e) => {
        draggedCard = card;
        card.classList.add('dragging');
        if (e.dataTransfer) {
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', card.id || 'widget');
        }
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        draggedCard = null;
        document.querySelectorAll('.widget-card.drag-over').forEach((c) => c.classList.remove('drag-over'));
      });

      card.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (draggedCard && draggedCard !== card) {
          card.classList.add('drag-over');
        }
      });

      card.addEventListener('dragleave', () => {
        card.classList.remove('drag-over');
      });

      card.addEventListener('drop', (e) => {
        e.preventDefault();
        card.classList.remove('drag-over');
        if (draggedCard && draggedCard !== card && card.parentNode === draggedCard.parentNode) {
          const parent = card.parentNode;
          const all = Array.from(parent.children);
          const draggedIdx = all.indexOf(draggedCard);
          const targetIdx = all.indexOf(card);
          if (draggedIdx < targetIdx) {
            parent.insertBefore(draggedCard, card.nextSibling);
          } else {
            parent.insertBefore(draggedCard, card);
          }
          saveWidgetState();
          pushActivity('Dashboard layout updated', 'info');
        }
      });
    });
  }

  // ============================================================================
  // 9. Interactive Terminal (#terminal-input / #terminal-output)
  // ============================================================================
  function appendTerminalLine(text, type = 'output') {
    const output = document.getElementById('terminal-output');
    if (!output) return;
    const line = document.createElement('div');
    line.className = `term-line term-${type}`;
    line.textContent = text;
    output.appendChild(line);
    output.scrollTop = output.scrollHeight;
  }

  function clearTerminal() {
    const output = document.getElementById('terminal-output');
    if (output) output.innerHTML = '';
  }

  function runGithubPortfolioFetch(label) {
    appendTerminalLine('Fetching GitHub repositories for adilshaiikk...');
    fetch('https://api.github.com/users/adilshaiikk/repos?per_page=6')
      .then((res) => {
        const remaining = res.headers && typeof res.headers.get === 'function' ? res.headers.get('x-ratelimit-remaining') : null;
        if (res.status === 403 || res.status === 429 || remaining === '0') {
          const resetHeader = res.headers && typeof res.headers.get === 'function' ? res.headers.get('x-ratelimit-reset') : null;
          const resetAt = resetHeader ? new Date(Number(resetHeader) * 1000).toISOString() : 'later';
          throw new Error(`GitHub API rate limit exceeded (resets at ${resetAt})`);
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((repos) => {
        const fetchedAt = new Date().toISOString();
        appendTerminalLine(`[LIVE] GitHub API (source: api.github.com/users/adilshaiikk/repos, at: ${fetchedAt})`);
        if (!Array.isArray(repos) || repos.length === 0) {
          appendTerminalLine('[LIVE] No repositories found.');
          return;
        }
        repos.forEach((repo) => {
          const updated = repo.updated_at ? new Date(repo.updated_at).toISOString().split('T')[0] : 'unknown';
          const lang = repo.language ? ` | ${repo.language}` : '';
          appendTerminalLine(`[LIVE] ${repo.name}${lang} | ★ ${repo.stargazers_count ?? 0} | Updated: ${updated}`);
        });
      })
      .catch((err) => {
        appendTerminalLine(`Failed to fetch ${label}: ${err.message}`, 'error');
      });
  }

  function executeTerminalCommand(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return;

    appendTerminalLine(`aether@2035:~$ ${trimmed}`, 'prompt');
    state.terminalHistory.unshift(trimmed);
    state.terminalHistoryIndex = -1;

    const [cmd, ...args] = trimmed.toLowerCase().split(/\s+/);

    switch (cmd) {
      case 'help':
        appendTerminalLine('Available commands: help, status, clear, orb [state], theme [cyan|violet|emerald], time, project status, portfolio');
        break;
      case 'status': {
        const ts = new Date().toISOString();
        appendTerminalLine(`[DEMO] Simulated Telemetry (source: local-sim, at: ${ts}) | KERNEL: AETHER v4.2 | ORB: ${state.orbMode.toUpperCase()} | THEME: ${state.themeAccent.toUpperCase()} | NODES: 128 (DEMO)`);
        break;
      }
      case 'clear':
        clearTerminal();
        break;
      case 'orb': {
        const target = args[0];
        if (target) {
          setOrbState(target);
          appendTerminalLine(`AI Orb state set to ${state.orbMode.toUpperCase()}.`);
        } else {
          appendTerminalLine(`AI Orb current state: ${state.orbMode.toUpperCase()}. Usage: orb [idle|listening|thinking|speaking]`);
        }
        break;
      }
      case 'theme': {
        const target = args[0];
        if (target === 'cyan' || target === 'violet' || target === 'emerald') {
          toggleTheme(target);
        } else {
          toggleTheme();
        }
        appendTerminalLine(`Theme set to ${state.themeAccent.toUpperCase()}.`);
        break;
      }
      case 'time':
        appendTerminalLine(`SYSTEM TIME: ${new Date().toISOString()}`);
        break;
      case 'project': {
        if (args[0] === 'status') {
          runGithubPortfolioFetch('project status');
        } else {
          appendTerminalLine('Usage: project status');
        }
        break;
      }
      case 'portfolio': {
        runGithubPortfolioFetch('portfolio');
        break;
      }
      default:
        appendTerminalLine(`Command not found: ${cmd}. Type "help" for available commands.`, 'error');
    }
  }

  function initTerminal() {
    const input = document.getElementById('terminal-input');
    if (!input) return;

    appendTerminalLine('AETHER OS Terminal v4.2 — Type "help" for commands.');

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        executeTerminalCommand(input.value);
        input.value = '';
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (state.terminalHistoryIndex < state.terminalHistory.length - 1) {
          state.terminalHistoryIndex++;
          input.value = state.terminalHistory[state.terminalHistoryIndex];
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (state.terminalHistoryIndex > 0) {
          state.terminalHistoryIndex--;
          input.value = state.terminalHistory[state.terminalHistoryIndex];
        } else {
          state.terminalHistoryIndex = -1;
          input.value = '';
        }
      }
    });
  }

  // ============================================================================
  // 10. Keyboard Shortcuts & Smooth View Transitions
  // ============================================================================
  function openHelpOverlay() {
    const overlay = document.getElementById('help-overlay');
    if (!overlay) return;
    state.helpOpen = true;
    overlay.classList.remove('hidden');
  }

  function closeHelpOverlay() {
    const overlay = document.getElementById('help-overlay');
    if (!overlay) return;
    state.helpOpen = false;
    overlay.classList.add('hidden');
  }

  function toggleHelpOverlay() {
    if (state.helpOpen) closeHelpOverlay();
    else openHelpOverlay();
  }

  function initShortcutsAndViews() {
    // View navigation buttons (if present)
    document.querySelectorAll('[data-view]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetView = btn.getAttribute('data-view');
        if (!targetView) return;
        state.activeView = targetView;

        document.querySelectorAll('[data-view]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');

        document.querySelectorAll('.view-section').forEach((sec) => {
          sec.classList.toggle('active', sec.id === targetView || sec.dataset.viewSection === targetView);
        });
      });
    });

    document.getElementById('help-trigger')?.addEventListener('click', toggleHelpOverlay);
    document.getElementById('help-close')?.addEventListener('click', closeHelpOverlay);
    document.getElementById('help-backdrop')?.addEventListener('click', closeHelpOverlay);

    document.addEventListener('keydown', (e) => {
      // Ctrl+K or Cmd+K -> Command Palette
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (state.helpOpen) closeHelpOverlay();
        if (state.cmdOpen) closeCmdPalette();
        else openCmdPalette();
        return;
      }

      // ? -> Quick Help Overlay (ignore when typing in inputs)
      const tag = document.activeElement?.tagName;
      if (e.key === '?' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        e.preventDefault();
        if (state.cmdOpen) closeCmdPalette();
        toggleHelpOverlay();
        return;
      }

      if (e.key === 'Escape') {
        if (state.helpOpen) {
          closeHelpOverlay();
        } else if (state.cmdOpen) {
          closeCmdPalette();
        } else {
          collapseAllWidgets();
        }
      }
    });
  }

  // ============================================================================
  // 11. Utilities & Bootstrap
  // ============================================================================
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function init() {
    initThemeSwitcher();
    initParticles();
    initClock();
    initActivityFeed();
    initOrb();
    initCmdPalette();
    initWidgets();
    initTerminal();
    initShortcutsAndViews();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
