import { css } from "lit";

/** Gemeinsame Gestaltung. Alle Farben leiten sich aus HA-Theme-Variablen ab (Fallback nur für Themes ohne sie). */
export const shared = css`
  :host {
    /* Farbrollen: Gold = Licht, Akzent = Bedienung, Orange/Rot = Achtung, alles andere neutral.
       Hier stehen die reinen Theme-Farben (ältere Browser), darunter in @supports die fein abgestimmten Mischungen. */
    --ds-bg: var(--primary-background-color, #eef2f8);
    --ds-card: var(--card-background-color, #fff);
    --ds-card-solid: linear-gradient(var(--ds-card), var(--ds-card)) var(--ds-bg); /* deckend, falls die Karte durchscheint: für alles, was über Inhalt liegt */
    --ds-text: var(--primary-text-color, #1b2442);
    --ds-text2: var(--secondary-text-color, #5a6480);
    --ds-line: var(--divider-color, #d9deea);
    --ds-outline: var(--ds-text2); /* Rand von Feldern und Schaltern */
    --ds-surface: var(--secondary-background-color, var(--ds-card)); /* ruhige Fläche in und neben Karten */
    --ds-accent: var(--primary-color, #3f51b5);
    --ds-on-accent: var(--text-primary-color, #fff);
    --ds-on-text: var(--ds-bg); /* Schrift auf einer Fläche in Textfarbe; die Kartenfarbe kann durchscheinen (Glas-Themes) */
    --ds-accent-soft: var(--ds-surface);
    --ds-accent-tag: var(--ds-surface); /* Namensschild */
    --ds-light: var(--state-light-active-color, #ffc107); /* wie leuchtende Lampen in HA */
    --ds-light-line: var(--ds-text2);
    --ds-light-soft: var(--ds-surface);
    --ds-light-ring: var(--ds-text2); /* um den hellen Schalterknopf */
    --ds-warn: var(--warning-color, #ffa600);
    --ds-warn-soft: var(--ds-surface);
    --ds-error: var(--error-color, #db4437);
    --ds-error-soft: var(--ds-surface);
    --ds-ok: var(--success-color, #43a047);
    --ds-radius: var(--ha-border-radius-lg, 14px);
    --ds-radius-in: var(--ha-border-radius-md, 8px); /* alles, was in einer Karte liegt */
    accent-color: var(--ds-accent);
    --ds-gap: var(--ha-space-3, 12px);
    color: var(--ds-text);
    font-family: var(--ha-font-family-body, var(--paper-font-body1_-_font-family, Roboto, "Noto Sans", sans-serif));
    font-size: 1rem;
    line-height: 1.4;
    box-sizing: border-box;
    text-wrap: pretty;
  }
  /* Farbige Schrift ist mit der Textfarbe gemischt: auf Hell wird sie dunkler, auf Dunkel heller und bleibt so lesbar. */
  @supports (color: color-mix(in srgb, red, blue)) {
    :host {
      --ds-text2: color-mix(in srgb, var(--secondary-text-color, #5a6480) 88%, var(--ds-text)); /* auch auf getönten Flächen lesbar */
      --ds-outline: color-mix(in srgb, var(--ds-text) 52%, var(--ds-card)); /* 3:1 */
      --ds-surface: color-mix(in srgb, var(--ds-text) 7%, var(--ds-card));
      --ds-accent: color-mix(in srgb, var(--primary-color, #3f51b5) 60%, var(--ds-text));
      --ds-on-accent: var(--ds-on-text);
      --ds-accent-soft: color-mix(in srgb, var(--primary-color, #3f51b5) 16%, var(--ds-card));
      --ds-accent-tag: color-mix(in srgb, var(--primary-color, #3f51b5) 30%, var(--ds-card));
      --ds-light-line: color-mix(in srgb, var(--ds-light) 58%, var(--ds-text));
      --ds-light-soft: color-mix(in srgb, var(--ds-light) 28%, var(--ds-card));
      --ds-light-ring: color-mix(in srgb, var(--ds-light) 45%, black);
      /* Rot im Orange hält „Achtung“ vom Gold der Lichter fern */
      --ds-warn-base: color-mix(in srgb, var(--warning-color, #ffa600), var(--error-color, #db4437));
      --ds-warn: color-mix(in srgb, var(--ds-warn-base) 60%, var(--ds-text));
      --ds-warn-soft: color-mix(in srgb, var(--ds-warn-base) 16%, var(--ds-card));
      --ds-error: color-mix(in srgb, var(--error-color, #db4437) 65%, var(--ds-text));
      --ds-error-soft: color-mix(in srgb, var(--error-color, #db4437) 16%, var(--ds-card));
      --ds-ok: color-mix(in srgb, var(--success-color, #43a047) 80%, var(--ds-text));
    }
  }
  @supports (color: oklch(from red clamp(0.2, (0.6 - l) * 99, 1) 0 h)) {
    :host {
      /* Fast Schwarz oder Weiß, je nach Theme. */
      --ds-on-text: oklch(from var(--ds-text) clamp(0.2, (0.6 - l) * 99, 1) 0 h);
      --ds-card-solid: linear-gradient(var(--ds-card), var(--ds-card)) oklch(from var(--ds-bg) l c h / 1);
      /* Etwas wärmer: Dunkles Gold wirkt sonst oliv */
      --ds-light-soft: color-mix(in srgb, oklch(from var(--ds-light) l c calc(h - 14)) 28%, var(--ds-card));
    }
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
    line-height: 1.25;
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
    color: var(--ds-on-accent);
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
    color: var(--ds-on-accent);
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
  /* Bleibt beim Umbruch beisammen, bricht nur in sich, wenn die Zeile nicht reicht */
  .unreachable {
    display: inline-block;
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
    background: var(--ds-surface);
    color: var(--ds-text);
    font-size: 0.8125rem;
    font-weight: 600;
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
    padding: 10px 12px;
    border-radius: var(--ds-radius-in);
    background: var(--ds-warn-soft);
    color: var(--ds-text);
    font-weight: 500;
  }
  /* Der Text bleibt gut lesbar, die Farbe tragen Fläche und Symbol */
  .banner > svg {
    color: var(--ds-text2);
  }
  .banner > svg:first-child {
    color: var(--ds-warn);
  }
  .banner.error {
    background: var(--ds-error-soft);
  }
  /* Ohne Symbol trägt ein Streifen die Farbe */
  .banner:not(.info):not(:has(> svg:first-child)) {
    border-inline-start: 4px solid var(--ds-warn);
  }
  .banner.error:not(:has(> svg:first-child)) {
    border-inline-start-color: var(--ds-error);
  }
  .banner.error > svg:first-child {
    color: var(--ds-error);
  }
  .banner.info {
    background: var(--ds-surface);
  }
  .banner.info > svg:first-child {
    color: var(--ds-text2);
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
    border-radius: var(--ds-radius-in);
    border: 1px solid var(--ds-outline);
    background: var(--ds-card);
    color: var(--ds-text);
    max-width: 100%;
    width: 100%;
    font-weight: 400;
  }
  .group-accent {
    background: var(--ds-accent-tag);
    color: var(--ds-text);
    padding: 5px 10px;
    border-radius: var(--ds-radius-in);
    line-height: 1.3;
    width: fit-content;
    max-width: 100%;
    overflow-wrap: anywhere;
    text-wrap: balance;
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
    width: 52px;
    height: 48px;
    flex: none;
  }
  .switch input {
    appearance: none;
    margin: 0;
    width: 52px;
    height: 32px;
    border-radius: 24px;
    border: 2px solid var(--ds-outline);
    background: transparent;
    position: relative;
    cursor: pointer;
    transition: background 0.15s;
  }
  .switch input::after {
    content: "";
    position: absolute;
    top: 2px;
    left: 2px;
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--ds-text2);
    transform: scale(0.75); /* aus = kleiner Knopf im Rahmen, an = großer auf voller Fläche: auch ohne Farbe zu erkennen */
    transition: transform 0.15s;
  }
  .switch input:checked {
    background: var(--ds-accent);
    border-color: var(--ds-accent);
  }
  .switch input:checked::after {
    background: var(--ds-on-accent);
    transform: translateX(20px);
  }
  /* Schaltet echtes Licht statt einer Einstellung */
  .lights .switch input:checked {
    background: var(--ds-light);
    border-color: var(--ds-light-line);
  }
  .lights .switch input:checked::after {
    background: var(--text-primary-color, #fff);
    box-shadow: 0 0 0 2px var(--ds-light-ring);
  }
  .switch input:disabled {
    opacity: 0.4;
    cursor: default;
  }
  @media (forced-colors: active) {
    .switch input::after {
      forced-color-adjust: none;
      background: ButtonText;
    }
    :is(.switch, .lights .switch) input:checked {
      forced-color-adjust: none;
      background: Highlight;
      border-color: Highlight;
    }
    :is(.switch, .lights .switch) input:checked::after {
      box-shadow: none;
      background: HighlightText;
    }
    .switch input:disabled {
      border-color: GrayText;
      opacity: 1;
    }
    .switch input:disabled::after {
      background: GrayText;
    }
    .btn.chip[aria-pressed="true"] {
      forced-color-adjust: none;
      background: Highlight;
      color: HighlightText;
    }
  }
  /* Seitenkopf: Überschrift links, rechts am Rand der Knopf für das zugehörige Blatt */
  .page-head {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .page-head h1 {
    flex: 1 1 auto;
    min-width: min-content; /* ein langes Wort darf nicht in den Knopf ragen */
  }
  .page-head .btn {
    flex: 0 1 auto;
    padding: 4px 20px;
    color: var(--ds-accent);
  }
  .page-head .btn .wrap {
    text-wrap: balance; /* „heute“ steht sonst in manchen Sprachen allein in der zweiten Zeile */
  }
  /* Sehr schmal: Der Platz gehört der Überschrift */
  @container (max-width: 340px) {
    .page-head .btn {
      padding-inline: 12px;
    }
  }
  .occ {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 8px 12px;
    padding-top: 8px;
  }
  .occ .small {
    display: block;
  }
  .occ .grow {
    flex-basis: 6.5rem;
    min-width: min-content;
  }
  .occ .ic {
    width: 40px;
    height: 40px;
    border-radius: var(--ds-radius-in);
    background: var(--ds-surface);
    color: var(--ds-text);
    display: grid;
    place-items: center;
    flex: none;
  }
  /* Was gerade gilt, liest man zuerst; die nächste Schaltung tritt zurück */
  .status {
    font-size: 0.8125rem; /* betont durch Stärke und Farbe: größer bräuchte sie in vielen Sprachen eine Zeile mehr */
    font-weight: 500;
  }
  .group-switch {
    display: flex;
    flex-direction: column;
    align-items: center;
    flex: none;
    max-width: 5.5rem; /* lange Beschriftungen umbrechen, statt den Gruppennamen zu quetschen */
    gap: 6px;
    font-size: 0.75rem;
    line-height: 1.25;
    color: var(--ds-text2);
    text-align: center;
  }
  .group-switch b {
    color: var(--ds-text);
    white-space: nowrap;
  }
  /* Tippziel ist die ganze Beschriftung, der Schalter selbst braucht keinen Rand */
  .group-switch .switch {
    width: 60px;
    height: 36px;
  }
  .group-switch .switch input {
    width: 60px;
    height: 36px;
  }
  .group-switch .switch input::after {
    width: 28px;
    height: 28px;
  }
  .group-switch .switch input:checked::after {
    transform: translateX(24px);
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
    margin: 0;
    flex: none;
  }
  /* Erklärung unter der Beschriftung: eigene Zeilenhöhe statt der größeren des umgebenden Textes */
  :is(.cb, .set) > span > br + .small {
    display: inline-block;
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
