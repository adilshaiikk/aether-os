# Changelog

## [1.4.0] - 2026-12-24

### Fixed (P0)
- Fixed `initClock()` and `pushActivity()` to format timestamps strictly in `timeZone: 'UTC'`.
- Hardened `restoreWidgetState()` against CSS selector injection by using `Map` / `dataset.widget` iteration instead of interpolating untrusted storage IDs into `querySelector`.
- Isolated simulated telemetry and ambient feed intervals behind an explicit `[SIMULATED DEMO]` toggle (default OFF).
- Explicitly labeled the AI Orb `Not Configured (No Backend)`.
- Removed dead `[data-view]` event listeners and unused `activeView` state.
- Unified version metadata (`1.4.0`) across `package.json`, `index.html`, and `app.js`.

### Added (P1)
- Upgraded GitHub Portfolio integration to fetch all 6 `adilshaiikk` repositories (`promptbench-lite`, `prompt-bench`, `aether-os`, `neural-viz`, `signal-rf`, `babel-translate`) with `AbortController` timeouts, ETag/memory caching, and rate-limit handling.
- Added GUI **Portfolio Overview** widget and real GitHub/Audit **Activity Timeline**.
- Added **Project Task Management** (`localStorage` CRUD) and **Audit Log** recording write actions.
- Added **Confirmation Modal** (`#confirm-modal`) before destructive actions.
- Added **Render Monitor** scoped strictly to PromptBench Lite (defaults to `Not configured`, reports healthy only on live HTTP 200).
- Added behavioral unit tests in `tests/smoke.test.mjs`.

## [1.3.0] - 2026-12-24

### Added
- Responsive mobile breakpoints (`@media (max-width: 768px)`) in `styles.css` for `.topbar`, `.workspace-grid`, and `.widget-card`.
- `@media (prefers-reduced-motion: reduce)` support in `styles.css` to minimize animations and transitions.

## [1.2.0] - 2026-12-24

### Fixed
- Command Palette (`#cmd-palette`) now properly removes/adds the `hidden` class on open/close, opens when clicking `#cmd-trigger`, and closes when clicking `.cmd-backdrop`.
- Terminal `theme` command now accepts `emerald` in addition to `cyan` and `violet`, and `help` output reflects all three themes.

## [1.1.0] - 2026-12-24

### Added
- Theme accent switcher in the topbar supporting Cyan, Violet, and Emerald palettes with `localStorage` persistence.
- `localStorage` persistence for dashboard widget drag-and-drop ordering and expanded/collapsed states.
- Quick-help overlay modal (`?` shortcut and topbar `?` button) listing keyboard shortcuts, workspace controls, and theme commands.

## [1.0.0] - 2026-12-24

### Added
- 60fps animated particle canvas (`#particle-canvas`) with depth and motion.
- Interactive Command Palette (`Ctrl+K`) with keyboard navigation and instant action dispatch.
- Reactive AI Assistant Orb (`#ai-orb`) with dynamic state transitions.
- Draggable and expandable dashboard cards (`.widget-card`) for custom workspace layouts.
- Interactive Terminal (`#terminal-input` / `#terminal-output`) supporting `help`, `status`, `clear`, `orb`, `theme`, `time`, and command history.
- Live system clock and real-time activity feed.
