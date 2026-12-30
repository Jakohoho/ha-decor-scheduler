import { css } from "lit";

/** Gemeinsame Gestaltung (Entwurf B: weiß/blau, Dunkelmodus nach HA-Theme). Nur Theme-Variablen mit Fallback. */
export const shared = css`
  :host {
    --ds-accent: var(--primary-color, #3f51b5);
    --ds-accent-soft: color-mix(in srgb, var(--ds-accent) 12%, var(--card-background-color, #fff));
    --ds-bg: var(--primary-background-color, #eef2f8);
    --ds-card: var(--card-background-color, #fff);
    --ds-text: var(--primary-text-color, #1b2442);
    --ds-text2: var(--secondary-text-color, #5a6480);
    --ds-line: var(--divider-color, #d9deea);
    --ds-warn: var(--warning-color, #b26a00);
    --ds-warn-soft: color-mix(in srgb, var(--ds-warn) 14%, var(--card-background-color, #fff));
    --ds-error: var(--error-color, #b3261e);
    --ds-error-soft: color-mix(in srgb, var(--ds-error) 12%, var(--card-background-color, #fff));
    --ds-ok: var(--success-color, #2e7d32);
    --ds-radius: var(--ha-border-radius-lg, 14px);
    --ds-gap: var(--ha-space-3, 12px);
    color: var(--ds-text);
    font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, Roboto, "Noto Sans", sans-serif));
    font-size: 1rem;
    line-height: 1.4;
    box-sizing: border-box;
    text-wrap: pretty;
  }
  /* Ausdrücklich border-box statt inherit: Inhalte von <details> erben sonst über dessen UA-Schatten content-box. */
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }
  h1,
  h2,
  h3,
  p {
    margin: 0;
  }
  h1 {
    font-size: 1.75rem;
    line-height: 1.15;
    font-weight: 700;
  }
  /* Schmales Handy: Platz für den Knopf neben der Überschrift */
  @container (max-width: 380px) {
    h1 {
      font-size: 1.5rem;
    }
  }
  h2 {
    font-size: 1.15rem;
    font-weight: 700;
  }
  h3 {
    font-size: 1rem;
    font-weight: 700;
  }
  .muted {
    color: var(--ds-text2);
  }
  .small {
    font-size: 0.8125rem;
  }
  .tnum {
    font-variant-numeric: tabular-nums;
  }
  /* Zahl+Einheit, Uhrzeiten: nie getrennt umbrechen */
  .nb {
    white-space: nowrap;
  }
  /* Ohne Silbentrennung; nur Wörter, die allein nicht in die Zeile passen, dürfen brechen (break-word ändert die Mindestbreite nicht). */
  p,
  .wrap {
    hyphens: manual;
    overflow-wrap: break-word;
    text-wrap: pretty;
  }
  :lang(zh) {
    line-break: strict;
  }
  svg.icon {
    width: 1.5rem;
    height: 1.5rem;
    flex: none;
    fill: currentColor;
  }
  svg.icon.sm {
    width: 1.125rem;
    height: 1.125rem;
  }
  button,
  input,
  select,
  textarea {
    font: inherit;
    color: inherit;
  }
  button {
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
    cursor: pointer;
  }
  .btn {
    min-height: 48px;
    min-width: 48px;
    padding: 0 16px;
    border-radius: 24px;
    border: 1px solid var(--ds-line);
    background: var(--ds-card);
    color: var(--ds-text);
    font-weight: 600;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    text-align: center;
    line-height: 1.2;
    max-width: 100%;
  }
  .btn.primary {
    background: var(--ds-accent);
    border-color: var(--ds-accent);
    color: var(--text-primary-color, #fff);
  }
  .btn.danger {
    color: var(--ds-error);
    border-color: color-mix(in srgb, var(--ds-error) 45%, var(--ds-line));
  }
  .btn.ghost {
    border-color: transparent;
    background: transparent;
    color: var(--ds-accent);
  }
  .btn[disabled] {
    opacity: 0.5;
    cursor: default;
  }
  .btn.chip {
    min-height: 48px;
    padding: 0 14px;
    font-weight: 600;
  }
  .btn.chip[aria-pressed="true"] {
    background: var(--ds-accent);
    color: var(--text-primary-color, #fff);
    border-color: var(--ds-accent);
  }
  .icon-btn {
    width: 48px;
    height: 48px;
    border: 0;
    background: transparent;
    border-radius: 50%;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--ds-text2);
    flex: none;
  }
  .card {
    box-shadow: 0 2px 6px rgb(15 32 64 / 5%);
    background: var(--ds-card);
    border: 1px solid var(--ds-line);
    border-radius: var(--ds-radius);
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--ds-gap);
  }
  .grow {
    flex: 1 1 auto;
    min-width: 0;
  }
  .stack {
    display: flex;
    flex-direction: column;
    gap: var(--ds-gap);
  }
  .tone-on {
    color: var(--ds-text);
  }
  .tone-off {
    color: var(--ds-text2);
  }
  .tone-warn {
    color: var(--ds-warn);
  }
  .tone-error {
    color: var(--ds-error);
  }
  .tone-muted {
    color: var(--ds-text2);
  }
  .pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-height: 28px;
    padding: 2px 12px;
    border-radius: 14px;
    background: var(--ds-accent-soft);
    color: var(--ds-accent);
    font-size: 0.8125rem;
    font-weight: 700;
  }
  .pill.warn {
    background: var(--ds-warn-soft);
    color: var(--ds-warn);
  }
  .pill.error {
    background: var(--ds-error-soft);
    color: var(--ds-error);
  }
  .banner {
    display: flex;
    align-items: center;
    gap: var(--ds-gap);
    padding: 10px 14px;
    border-radius: var(--ds-radius);
    background: var(--ds-warn-soft);
    color: var(--ds-warn);
    font-weight: 600;
  }
  .banner.error {
    background: var(--ds-error-soft);
    color: var(--ds-error);
  }
  .banner.info {
    background: var(--ds-accent-soft);
    color: var(--ds-accent);
  }
  label.field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 0.8125rem;
    color: var(--ds-text2);
    font-weight: 600;
  }
  input[type="text"],
  input[type="search"],
  input[type="number"],
  input[type="time"],
  input[type="date"],
  select,
  textarea {
    min-height: 48px;
    padding: 0 12px;
    font-size: 1rem; /* ≥ 16 px: iOS zoomt sonst beim Fokussieren */
    border-radius: 12px;
    border: 1px solid var(--ds-line);
    background: var(--ds-card);
    color: var(--ds-text);
    max-width: 100%;
    width: 100%;
    font-weight: 400;
  }
  .group-accent {
    background: color-mix(in srgb, var(--ds-accent) 42%, #123568);
    color: white;
    padding: 4px 10px;
    border-radius: 9px;
    width: fit-content;
    max-width: 100%;
    overflow-wrap: anywhere;
    font-weight: 650;
  }
  input:focus-visible,
  select:focus-visible,
  button:focus-visible,
  summary:focus-visible,
  [tabindex]:focus-visible {
    outline: 2px solid var(--ds-accent);
    outline-offset: 2px;
  }
  /* Kopfzeilen schließen bündig mit ihrer Karte ab, außen wäre der Rahmen abgeschnitten */
  summary:focus-visible {
    outline-offset: -2px;
  }
  .switch {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 56px;
    height: 48px;
    flex: none;
  }
  .switch input {
    appearance: none;
    margin: 0;
    width: 52px;
    height: 32px;
    border-radius: 16px;
    background: var(--ds-line);
    position: relative;
    cursor: pointer;
    transition: background 0.15s;
  }
  .switch input::after {
    content: "";
    position: absolute;
    top: 4px;
    left: 4px;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 3px rgb(0 0 0 / 0.3);
    transition: transform 0.15s;
  }
  .switch input:checked {
    background: var(--ds-accent);
  }
  .switch input:checked::after {
    transform: translateX(20px);
  }
  .switch input:disabled {
    opacity: 0.5;
  }
  /* Seitenkopf: Überschrift links, rechts am Rand der Knopf für das zugehörige Blatt */
  .page-head {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .page-head h1 {
    flex: 1 1 auto;
    min-width: 0;
  }
  .page-head .btn {
    flex: 0 1 auto;
    padding: 4px 12px;
    gap: 6px;
    color: var(--ds-accent);
  }
  .occ {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 10px;
    padding-top: 6px;
  }
  .occ .grow {
    flex-basis: 6.5rem;
    min-width: min-content;
  }
  .occ .ic {
    width: 40px;
    height: 40px;
    border-radius: 12px;
    background: var(--ds-accent-soft);
    color: var(--ds-accent);
    display: grid;
    place-items: center;
    flex: none;
  }
  .group-switch {
    display: flex;
    flex-direction: column;
    align-items: center;
    flex: none;
    max-width: 5.5rem; /* lange Beschriftungen umbrechen, statt den Gruppennamen zu quetschen */
    gap: 6px;
    font-size: 0.75rem;
    color: var(--ds-text2);
    text-align: center;
  }
  .group-switch .switch {
    width: 68px;
  }
  .group-switch .switch input {
    width: 64px;
    height: 44px;
    border-radius: 22px;
  }
  .group-switch .switch input::after {
    top: 6px;
    left: 6px;
    width: 32px;
    height: 32px;
  }
  /* Zeile mit Haken oder Auswahlpunkt; nur das direkte Kind, damit Schalter in der Zeile ihre Form behalten */
  .cb {
    display: flex;
    gap: 12px;
    align-items: center;
    min-height: 48px;
  }
  .cb > input {
    width: 24px;
    height: 24px;
    flex: none;
  }
  .seg {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .sr {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
`;
