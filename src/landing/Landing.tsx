// The landing page: the zoom-out film driven by scrolling, then what the course is.

import { useEffect, useRef, useState } from 'preact/hooks';
import { REGISTRY } from '../circuits/chips';
import { compile } from '../sim/compile';
import { PartIcon } from '../ui/Bin';
import xorShot from './img/build-xor.webp';
import calcShot from './img/calculator.webp';
import { film } from './film';
import { FilmCanvas } from './FilmCanvas';
import { BEATS } from './story';
import { APP_URL, fmt, Logo, REPO_URL, StartButton } from './shared';

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const END = film.finale.closeEnd + 0.9;
/**
 * The film time for each card when it reaches the reading line: the hero shows the empty board,
 * each caption shows its board finished, and the last card shows the calculator. Scrolling between
 * two cards plays the zoom-out and build in between.
 */
const STOPS = [0.45, ...film.chapters.map((c) => c.end - 0.15), END, END];

/** Scroll position in captions (0 = first, fractional between) to film time. */
function timeAt(s: number) {
  const i = Math.min(Math.floor(s), STOPS.length - 2);
  // With reduced motion, show one settled picture per card instead of the zooms in between.
  if (reducedMotion()) return STOPS[Math.min(Math.round(s), STOPS.length - 1)];
  const f = Math.min(1, Math.max(0, s - i));
  // Ease within each stretch so the picture settles while its caption is in view.
  const e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2;
  return STOPS[i] + (STOPS[i + 1] - STOPS[i]) * e;
}

function Story() {
  const box = useRef<HTMLDivElement>(null);
  const [s, setS] = useState(0);
  const [gates, setGates] = useState(0);
  const [beat, setBeat] = useState(0);
  // The floating start button shows once the hero's own button has scrolled away, until the last card's.
  const [float, setFloat] = useState(false);
  const [bar, setBar] = useState(true);
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      // Each caption has a scroll position where it sits on the reading line (the first one sits
      // where it starts). Between two of those, the film moves between their moments.
      const cards = [...box.current!.querySelectorAll<HTMLElement>('.st-card')];
      const line = window.innerHeight * (window.innerWidth <= 900 ? 0.86 : 0.5);
      const y = window.scrollY;
      const rest = cards.map((el, i) => {
        const r = el.getBoundingClientRect();
        return i === 0 ? 0 : r.top + y + r.height / 2 - line;
      });
      let x = rest.length - 1;
      for (let i = 0; i < rest.length - 1; i++) {
        if (y < rest[i + 1]) {
          x = i + Math.max(0, (y - rest[i]) / (rest[i + 1] - rest[i]));
          break;
        }
      }
      setS(x);
      const first = cards[0].getBoundingClientRect();
      const last = cards[cards.length - 1].getBoundingClientRect();
      setFloat(first.bottom < 70 && last.top > window.innerHeight * 0.75);
      setBar(box.current!.getBoundingClientRect().bottom > 90);
    };
    const on = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, []);
  return (
    <div class="st" ref={box}>
      <div class="st-stage board-bg">
        <FilmCanvas
          class="st-canvas"
          time={timeAt(s)}
          onFrame={(f) => {
            setGates(f.gates);
            setBeat(f.chapter);
          }}
        />
      </div>
      <div class="st-steps">
        <section class="st-step st-intro">
          <div class="st-card hero">
            <a class="st-brand" href="./">
              <Logo /> Bit by Bit
            </a>
            <h1>Build a calculator out of AND, OR and NOT.</h1>
            <p>A guided course in 26 short lessons. You wire up gates on a circuit board, and every board you finish becomes a chip for the next one.</p>
            <div class="st-ctas">
              <StartButton />
            </div>
            <p class="st-hint">Or scroll down to watch four gates become a calculator.</p>
          </div>
        </section>
        {BEATS.map((b) => (
          <section class="st-step" key={b.name}>
            <div class="st-card">
              <h2>{b.name}</h2>
              <p>{b.line}</p>
            </div>
          </section>
        ))}
        <section class="st-step st-last">
          <div class="st-card">
            <h2>You place every one of those gates yourself.</h2>
            <p>Drag each part onto its outline, draw each wire, and watch the signals light up. Only the right part fits, so you can't go wrong.</p>
            <div class="st-ctas">
              <StartButton />
            </div>
          </div>
        </section>
      </div>
      <div class={`st-bar ${bar ? '' : 'gone'}`}>
        <div class="st-meter" aria-hidden="true">
          <span class="st-meter-n tabnum">{fmt(gates)}</span>
          <span class="st-meter-l">{gates === 1 ? 'gate' : 'gates'}</span>
          <span class="st-dots">
            {BEATS.map((_, i) => (
              <i key={i} class={i < beat ? 'past' : i === beat ? 'on' : ''} />
            ))}
          </span>
        </div>
        <a class={`lp-btn primary st-float ${float ? 'show' : ''}`} href={APP_URL} tabIndex={float ? 0 : -1} aria-hidden={!float}>
          Start the course
        </a>
      </div>
    </div>
  );
}

const count = (id: string) => compile(REGISTRY[id].circuit!, REGISTRY).gateCount;

const PARTS = [
  { title: 'Switches and gates', build: 'NOT, AND and OR, then XOR from those three', chip: 'XOR' },
  { title: 'Adding', build: 'Half adder, full adder, 4-bit adder, 8-bit adder', chip: 'ADD8' },
  { title: 'Subtracting', build: 'Negative numbers in binary, then an adder that also subtracts', chip: 'ADDSUB8' },
  { title: 'Multiplying', build: 'Long multiplication in base 2, one step at a time, eight steps stacked', chip: 'MUL8' },
  { title: 'Choosing and dividing', build: 'A switch for numbers, then long division in base 2', chip: 'DIV8' },
  { title: 'The machine', build: 'A selector that picks the operation, and the calculator', chip: 'CALC' },
];

function About() {
  return (
    <div class="about paper-bg">
      <section class="ab-wrap ab-parts">
        <h2>Six parts, each built out of the last</h2>
        <p class="ab-sub">Every board you finish becomes a chip in your parts bin, and the next board uses it. That's the whole trick, and it's how real computers are designed.</p>
        <ol class="ab-ladder">
          {PARTS.map((p, i) => (
            <li key={p.chip}>
              <span class="ab-via" aria-hidden="true" />
              <div class="ab-part">
                <h3>
                  <span class="ab-num">Part {i + 1}</span> {p.title}
                </h3>
                <p>{p.build}</p>
              </div>
              <div class="ab-chip">
                <PartIcon t={REGISTRY[p.chip]} size={40} />
                <span>
                  <b>{REGISTRY[p.chip].title}</b>
                  <span class="tabnum">{fmt(count(p.chip))} gates</span>
                </span>
              </div>
            </li>
          ))}
        </ol>
      </section>
      <section class="ab-wrap ab-feat">
        <img src={xorShot} width={1600} height={1000} alt="Building XOR: dashed outlines show where the next gate goes, and the guide explains why" loading="lazy" />
        <div>
          <h2>Guided, not a puzzle</h2>
          <p>Every step says what to do and why. A dashed outline shows where the next part goes, and only the right part fits it. Wires only connect to the right pad, so nothing can break.</p>
          <p>Stuck? Every step has a “Do this step for me” button.</p>
        </div>
      </section>
      <section class="ab-wrap ab-feat flip">
        <img src={calcShot} width={1600} height={1000} alt="The finished calculator working out 200 ÷ 7 = 28 r 4, with its live circuit below" loading="lazy" />
        <div>
          <h2>Then look inside</h2>
          <p>Click any chip to open it with live signals, and keep going: calculator, divider, adder, full adder, gates. Every answer is worked out by the circuit you built, gate by gate.</p>
        </div>
      </section>
    </div>
  );
}

function Closing() {
  return (
    <section class="closing board-bg">
      <h2>Start with one switch and one wire.</h2>
      <p>Twenty-six lessons later, it's a calculator.</p>
      <div class="st-ctas center">
        <StartButton />
      </div>
      <footer class="foot">
        Free, no account: your progress stays in your browser. Open source under the MIT license, <a href={REPO_URL}>on GitHub</a>.
      </footer>
    </section>
  );
}

export function Landing() {
  return (
    <main>
      <Story />
      <About />
      <Closing />
    </main>
  );
}
