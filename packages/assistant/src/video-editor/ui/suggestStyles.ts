/* The --sp-* variables must not be redeclared on .sp: doing so shadows the host, and was why the cutting panel, deliberately light because it gets printed, rendered dark boxes with dark text. */

export const PICKER_CSS = `
.sp {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  font-size: 12px;
}

.sp-label {
  font-size: 10px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--sp-dim, var(--text-dim, #9aa1ab));
}

.sp[data-info-beside='true'] {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}

.sp[data-info-beside='true'] .sp-control {
  flex: 1 1 0;
  min-width: 4.5rem;
  order: 1;
}

.sp[data-info-beside='true'] .sp-labelRow {
  flex: 0 0 auto;
  order: 2;
  margin: 0;
}

.sp[data-info-beside='true'] .sp-info-btn {
  margin: 0;
}

.sp[data-info-beside='true'] .sp-info,
.sp[data-info-beside='true'] .sp-help {
  flex: 1 1 100%;
  width: 100%;
  order: 3;
}

.sp-control {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 0 6px 0 7px;
  border: 1px solid var(--sp-line, var(--line, #3a3f47));
  border-radius: 8px;
  background: var(--sp-bg, var(--bg-raised, #1b1e23));
  color: var(--sp-fg, var(--text, inherit));
}

.sp-control:focus-within {
  border-color: var(--sp-accent, #5bbfa6);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--sp-accent, #5bbfa6) 24%, transparent);
}

.sp-input {
  flex: 1 1 auto;
  min-width: 0;
  padding: 8px 0;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
}
.sp-input:focus { outline: none; }

.sp-trigger {
  text-align: left;
  cursor: pointer;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sp-trigger--wrap {
  white-space: normal;
  overflow: visible;
  text-overflow: clip;
  overflow-wrap: anywhere;
  height: auto;
  line-height: 1.3;
}
.sp-trigger[data-empty='true'] { color: var(--sp-dim, var(--text-dim, #9aa1ab)); }
.sp-trigger:disabled { cursor: not-allowed; }
.sp-input::placeholder { color: var(--sp-dim, var(--text-dim, #9aa1ab)); }

.sp[data-fit='true'] {
  flex: 0 0 auto;
  max-width: 100%;
}
.sp-fit {
  display: inline-grid;
  flex: 0 1 auto;
  min-width: 0;
}
.sp-fit > * { grid-area: 1 / 1; }
.sp-fit-size {
  visibility: hidden;
  height: 0;
  overflow: hidden;
  white-space: nowrap;
  pointer-events: none;
}
.sp-fit > .sp-input {
  width: 0;
  min-width: 100%;
}

.sp-caret {
  flex: 0 0 auto;
  border: 0;
  background: none;
  color: var(--sp-dim, var(--text-dim, #9aa1ab));
  cursor: pointer;
  padding: 2px 4px;
  line-height: 1;
}

@media (pointer: coarse) {
  .sp-caret {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 44px;
    min-height: 44px;
    margin-right: -6px;
  }
}

.sp-caret--glyph {
  pointer-events: none;
  -webkit-user-select: none;
  user-select: none;
}

.sp-action {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  margin-right: -4px;
}

.sp-chip {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  border: 1px solid color-mix(in srgb, currentColor 22%, transparent);
  background-size: cover;
  background-position: center;
}
.sp-chip--icon {
  border-color: transparent;
  background: color-mix(in srgb, var(--sp-accent, #5bbfa6) 16%, transparent);
  color: var(--sp-accent, #5bbfa6);
}

.sp-pop {
  position: fixed;
  inset: auto;
  margin: 0;
  padding: 0;
  overflow: hidden;
  box-sizing: border-box;
  z-index: 60;
  display: flex;
  flex-direction: column;
  width: max-content;
  min-width: var(--sp-anchor-w, 0px);
  max-width: calc(100vw - 32px);
  font: inherit;
  border: 1px solid var(--sp-line, var(--line, #3a3f47));
  border-radius: 9px;
  background: var(--sp-bg, var(--bg-raised, #1b1e23));
  color: var(--sp-fg, var(--text, inherit));
  box-shadow: 0 12px 28px rgb(0 0 0 / 28%);
}

.sp-search {
  flex: none;
  padding: 6px 6px 2px;
  min-width: 0;
}

.sp-search-input {
  display: block;
  width: 100%;
  min-width: 0;
  box-sizing: border-box;
  padding: 9px 10px;
  border: 1px solid var(--sp-line, var(--line, #3a3f47));
  border-radius: 7px;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 16px;
}
.sp-search-input:focus {
  outline: none;
  border-color: var(--sp-accent, #5bbfa6);
}
.sp-search-input::placeholder { color: var(--sp-dim, var(--text-dim, #9aa1ab)); }

.sp-hit {
  background: color-mix(in srgb, var(--sp-accent, #5bbfa6) 28%, transparent);
  color: inherit;
  border-radius: 2px;
}

.sp-list {
  flex: 1 1 auto;
  min-height: 0;
  margin: 0;
  padding: 4px;
  list-style: none;
  overflow-x: hidden;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.sp-group {
  position: sticky;
  top: -4px;
  padding: 7px 8px 4px;
  background: var(--sp-bg, var(--bg-raised, #1b1e23));
  font-size: 9.5px;
  font-weight: 650;
  letter-spacing: 0.07em;
  text-transform: uppercase;
  color: var(--sp-dim, var(--text-dim, #9aa1ab));
}

.sp-option {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 8px;
  border-radius: 7px;
  cursor: pointer;
}
.sp-option[data-active='true'] { background: color-mix(in srgb, currentColor 9%, transparent); }
.sp-option[aria-selected='true'] { color: var(--sp-accent, #5bbfa6); }
.sp-option[aria-disabled='true'] { opacity: 0.4; cursor: not-allowed; }

.sp-option-text {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  column-gap: 8px;
  row-gap: 2px;
}

.sp-option-label {
  flex: 1 1 auto;
  white-space: normal;
  overflow-wrap: normal;
}

.sp-hint {
  flex: 0 1 auto;
  min-width: 0;
  margin-left: auto;
  color: var(--sp-dim, var(--text-dim, #9aa1ab));
  font-size: 11px;
  white-space: normal;
  text-align: right;
}

.sp-empty { padding: 10px 8px; color: var(--sp-dim, var(--text-dim, #9aa1ab)); }

.sp-help { margin: 0; color: var(--sp-dim, var(--text-dim, #9aa1ab)); font-size: 11px; }

.sp-labelRow {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}

.sp-info-btn {
  flex: none;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  padding: 0;
  margin: -5px 0;
  border: 1px solid var(--sp-line, var(--line, #2c333d));
  border-radius: 50%;
  background: transparent;
  color: var(--sp-dim, var(--text-dim, #9aa1ab));
  font: inherit;
  font-size: 11px;
  line-height: 1;
  cursor: pointer;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
  position: relative;
}

.sp-info-btn::before {
  content: '';
  position: absolute;
  inset: -4px 0;
}

.sp-info-btn:hover,
.sp-info-btn:focus-visible {
  color: var(--sp-accent, #5bbfa6);
  border-color: var(--sp-accent, #5bbfa6);
}

.sp-info-btn[aria-expanded='true'] {
  color: var(--sp-accent, #5bbfa6);
  border-color: var(--sp-accent, #5bbfa6);
  background: color-mix(in srgb, var(--sp-accent, #5bbfa6) 14%, transparent);
}

.sp-info {
  margin: 0;
  padding: 6px 0 6px 8px;
  border-left: 2px solid color-mix(in srgb, var(--sp-accent, #5bbfa6) 45%, transparent);
  color: var(--sp-dim, var(--text-dim, #9aa1ab));
  font-size: 11px;
  line-height: 1.45;
}

@media (max-width: 420px) {
  .sp-hint { display: none; }
}

.sp[data-mode='dropdown'] .sp-option {
  min-height: 44px;
  padding: 10px 10px;
  gap: 10px;
}
.sp[data-mode='dropdown'] .sp-option[data-active='true'] { background: none; }
.sp[data-mode='dropdown'] .sp-option[aria-selected='true'] {
  background: color-mix(in srgb, var(--sp-accent, #5bbfa6) 14%, transparent);
}
.sp[data-mode='dropdown'] .sp-input { padding: 11px 0; }
.sp-pop[data-mode='dropdown'] .sp-search-input { min-height: 44px; }

.sp-pop.sp-sheet {
  min-width: 0;
  max-width: none;
  border-radius: 14px;
  box-shadow: 0 18px 48px rgb(0 0 0 / 45%);
  font-size: 15px;
}
.sp-pop.sp-sheet .sp-list { font-size: inherit; }
.sp-pop.sp-sheet .sp-hint { font-size: 0.85em; }
.sp-pop.sp-sheet .sp-group { font-size: 11px; }
.sp-pop.sp-sheet::backdrop { background: rgb(0 0 0 / 55%); }
.sp-sheet-head {
  flex: none;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 48px;
  padding: 6px 8px 0 14px;
}
.sp-sheet-title {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  font-size: inherit;
  font-weight: 650;
  overflow-wrap: anywhere;
}
.sp-sheet-head > button {
  flex: none;
  min-width: 44px;
  min-height: 44px;
}
.sp-pop.sp-sheet .sp-search { padding: 2px 8px 4px; }
.sp-pop.sp-sheet .sp-list { padding: 4px 6px 8px; }
.sp[data-mode='dropdown'] .sp-caret { padding: 10px 6px; }
.sp[data-mode='dropdown'] .sp-hint { display: initial; }

@media (pointer: coarse) {
  .sp-info-btn {
    width: 44px;
    height: 44px;
    margin: 0;
  }
  .sp-info-btn::before { inset: 0; }
  .sp-input { min-height: 44px; }
  .sp-caret {
    min-width: 44px;
    min-height: 44px;
  }
}
`;
