// Bits every landing-page variant uses.

import '@fontsource/atkinson-hyperlegible-next/400.css';
import '@fontsource/atkinson-hyperlegible-next/700.css';
import '@fontsource/ibm-plex-sans-condensed/500.css';
import '@fontsource/ibm-plex-sans-condensed/600.css';
import './base.css';

/** Where the course itself lives. */
export const APP_URL = 'app/';
export const REPO_URL = 'https://github.com/chronotrigger21/bitbybit';

/** Has this browser already started the course? */
export function progress(): number {
  try {
    const raw = JSON.parse(localStorage.getItem('bitbybit:v1') ?? '{}');
    return Array.isArray(raw.done) ? raw.done.length : 0;
  } catch {
    return 0;
  }
}

export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" class="lp-logo">
      <path d="M5 7 H15 A9 9 0 0 1 15 25 H5 Z" />
      <circle cx="27" cy="16" r="3" />
      <line x1="24" y1="16" x2="25" y2="16" />
    </svg>
  );
}

export function StartButton({ class: cls = '' }: { class?: string }) {
  const done = progress();
  return (
    <a class={`lp-btn primary ${cls}`} href={APP_URL}>
      {done > 0 ? 'Continue the course' : 'Start the course'}
    </a>
  );
}

/** A count that rolls up to its new value, like a meter. */
export function fmt(n: number) {
  return Math.round(n).toLocaleString('en-US');
}
