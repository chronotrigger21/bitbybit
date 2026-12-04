import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { REGISTRY } from '../circuits/chips';
import { binAt, LESSONS, PARTS, type Lesson } from '../circuits/lessons';
import { compile, readPin, type Compiled } from '../sim/compile';
import type { Circuit } from '../sim/types';
import { Board, type BoardApi } from './Board';
import { Bin, PartIcon } from './Bin';
import { Peek } from './Peek';
import { Prose } from './Prose';
import { Calculator } from './Calculator';
import { BinaryWidget, DivWidget, MulWidget, TwosWidget } from './explainers/Explainers';

type Phase = 'intro' | 'build' | 'test' | 'package' | 'done';

interface Run {
  phase: Phase;
  step: number;
  placed: Set<string>;
  wired: Set<string>;
  inputs: Record<string, number>;
  seen: Set<string>;
  tried: Set<number>;
}

interface Progress {
  done: string[];
  unlockAll?: boolean;
}

const STORE = 'bitbybit:v1';

function loadProgress(): Progress {
  try {
    const p = JSON.parse(localStorage.getItem(STORE) ?? '');
    if (Array.isArray(p.done)) return p;
  } catch {
    /* first visit */
  }
  return { done: [] };
}

function prePlaced(lesson: Lesson): Set<string> {
  const later = new Set((lesson.steps ?? []).flatMap((s) => s.place ?? []));
  return new Set((lesson.board?.nodes ?? []).filter((n) => !later.has(n.id)).map((n) => n.id));
}

function freshRun(lesson: Lesson, done: boolean): Run {
  const board = lesson.board;
  return {
    phase: done ? 'done' : 'intro',
    step: 0,
    placed: done && board ? new Set(board.nodes.map((n) => n.id)) : prePlaced(lesson),
    wired: done && board ? new Set(board.wires.map((w) => w.id)) : new Set(),
    inputs: {},
    seen: new Set(),
    tried: new Set(),
  };
}

const gateCountCache = new Map<string, number>();
function gateCount(type: string) {
  if (!gateCountCache.has(type)) {
    const c = compile({ nodes: [{ id: 'x', kind: 'chip', type, x: 0, y: 0 }], wires: [] }, REGISTRY);
    gateCountCache.set(type, c.gateCount);
  }
  return gateCountCache.get(type)!;
}

export function App() {
  const [progress, setProgress] = useState<Progress>(loadProgress);
  const firstOpen = LESSONS.findIndex((l) => !progress.done.includes(l.id));
  const [li, setLi] = useState(firstOpen === -1 ? LESSONS.length - 1 : firstOpen);
  const lesson = LESSONS[li];
  const [run, setRun] = useState<Run>(() => freshRun(lesson, progress.done.includes(lesson.id)));
  const [mapOpen, setMapOpen] = useState(false);
  const [fresh, setFresh] = useState<string | null>(null);
  const [peek, setPeek] = useState<{ kind: 'board'; stack: string[] } | { kind: 'bench'; type: string; stack: string[] } | null>(null);
  const [drag, setDrag] = useState<{ type: string; x: number; y: number; sx: number; sy: number; moved: boolean; target: string | null } | null>(null);
  const boardApi = useRef<BoardApi | null>(null);

  useEffect(() => {
    localStorage.setItem(STORE, JSON.stringify(progress));
  }, [progress]);

  const markDone = (id: string) => setProgress((p) => (p.done.includes(id) ? p : { ...p, done: [...p.done, id] }));

  const open = (i: number) => {
    const l = LESSONS[i];
    setLi(i);
    setRun(freshRun(l, progress.done.includes(l.id)));
    setFresh(null);
    setPeek(null);
    setMapOpen(false);
    document.querySelector('.guide-scroll')?.scrollTo(0, 0);
  };

  const board = lesson.board;
  const partial: Circuit | null = useMemo(
    () => (board ? { nodes: board.nodes.filter((n) => run.placed.has(n.id)), wires: board.wires.filter((w) => run.wired.has(w.id)) } : null),
    [board, run.placed, run.wired],
  );
  const compiled = useMemo(() => (partial ? compile(partial, REGISTRY) : null), [partial]);
  const values = useMemo(() => (compiled ? compiled.run(run.inputs) : null), [compiled, run.inputs]);

  const steps = lesson.steps ?? [];
  const step = run.phase === 'build' ? steps[run.step] : undefined;
  const pendingPlace = new Set((step?.place ?? []).filter((id) => !run.placed.has(id)));
  const pendingWires = new Set((step?.wire ?? []).filter((id) => !run.wired.has(id)));
  const needed = new Set([...pendingPlace].map((id) => (board!.nodes.find((n) => n.id === id) as { type: string }).type));

  // Move on once the current step is complete.
  useEffect(() => {
    if (run.phase !== 'build' || !step) return;
    if (pendingPlace.size || pendingWires.size) return;
    const t = setTimeout(() => {
      setRun((r) => (r.step + 1 < steps.length ? { ...r, step: r.step + 1 } : { ...r, phase: 'test' }));
    }, 600);
    return () => clearTimeout(t);
  }, [run]);

  // Remember which input combinations have been tried, for the truth table.
  const truth = useMemo(() => truthTable(lesson, compiled), [lesson, compiled && run.phase === 'test', compiled && run.phase === 'done']);
  useEffect(() => {
    if (!truth || (run.phase !== 'test' && run.phase !== 'done')) return;
    const key = truth.ins.map((n) => run.inputs[n] ?? 0).join('');
    if (!run.seen.has(key)) setRun((r) => ({ ...r, seen: new Set([...r.seen, key]) }));
  }, [run.inputs, run.phase, truth]);

  const place = (id: string) => setRun((r) => ({ ...r, placed: new Set([...r.placed, id]) }));
  const wire = (id: string) => setRun((r) => ({ ...r, wired: new Set([...r.wired, id]) }));
  const setInput = (id: string, v: number) => setRun((r) => ({ ...r, inputs: { ...r.inputs, [id]: v } }));
  const finishStep = () =>
    setRun((r) => ({ ...r, placed: new Set([...r.placed, ...(step?.place ?? [])]), wired: new Set([...r.wired, ...(step?.wire ?? [])]) }));

  const nearestGhost = (type: string, x?: number, y?: number) => {
    const candidates = [...pendingPlace].filter((id) => (board!.nodes.find((n) => n.id === id) as { type: string }).type === type);
    if (!candidates.length) return null;
    if (x === undefined || y === undefined) return candidates[0];
    const geoms = boardApi.current?.geoms;
    let best = candidates[0];
    let bestD = Infinity;
    for (const id of candidates) {
      const n = geoms?.get(id)?.node;
      if (!n) continue;
      const d = Math.hypot(n.x - x, n.y - y);
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    return best;
  };

  // Dragging a part out of the bin.
  const grab = (type: string, e: PointerEvent) => {
    e.preventDefault();
    setDrag({ type, x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, target: null });
  };
  useEffect(() => {
    if (!drag) return;
    const move = (e: PointerEvent) => {
      const pt = boardApi.current?.toBoard(e.clientX, e.clientY);
      setDrag((d) =>
        d && {
          ...d,
          x: e.clientX,
          y: e.clientY,
          moved: d.moved || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6,
          target: pt ? nearestGhost(d.type, pt.x, pt.y) : null,
        },
      );
    };
    const up = (e: PointerEvent) => {
      const d = drag;
      setDrag(null);
      if (!d) return;
      const pt = boardApi.current?.toBoard(e.clientX, e.clientY);
      const moved = d.moved || Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > 6;
      if (!moved) {
        const id = nearestGhost(d.type);
        if (id) place(id);
      } else if (pt) {
        const id = nearestGhost(d.type, pt.x, pt.y);
        if (id) place(id);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
    };
  }, [drag?.type, drag?.sx, drag?.sy, drag?.moved, run]);

  const packageChip = () => {
    setRun((r) => ({ ...r, phase: 'package' }));
    setTimeout(() => {
      setRun((r) => ({ ...r, phase: 'done' }));
      setFresh(lesson.chip ?? null);
      markDone(lesson.id);
    }, 2300);
  };

  const finish = () => {
    markDone(lesson.id);
    setRun((r) => ({ ...r, phase: 'done' }));
  };

  useEffect(() => {
    if (lesson.kind === 'finale') markDone(lesson.id);
  }, [lesson]);

  const parts = binAt(li, run.phase === 'done' && !!lesson.chip);
  const isOpen = (i: number) => progress.unlockAll || i <= Math.max(firstOpen === -1 ? LESSONS.length : firstOpen, 0) || progress.done.includes(LESSONS[i].id);
  const next = li + 1 < LESSONS.length ? LESSONS[li + 1] : null;

  return (
    <div class={`app ${drag ? 'dragging' : ''}`}>
      <header class="top">
        <button type="button" class="brand" onClick={() => setMapOpen(true)} aria-label="Open the lesson map">
          <Logo />
          <span>Bit by Bit</span>
        </button>
        <div class="trail" aria-label="Course progress">
          {LESSONS.map((l, i) => (
            <button
              type="button"
              key={l.id}
              class={`via ${progress.done.includes(l.id) ? 'done' : ''} ${i === li ? 'here' : ''} ${l.chip ? 'chip' : ''}`}
              disabled={!isOpen(i)}
              onClick={() => open(i)}
              title={`${i + 1}. ${l.title}`}
              aria-label={`Lesson ${i + 1}: ${l.title}`}
            />
          ))}
        </div>
        <button type="button" class="btn ghost small" onClick={() => setMapOpen(true)}>
          Lessons
        </button>
      </header>

      <main class={`main kind-${lesson.kind}`}>
        <section class="stage">
          {lesson.kind === 'build' && board && compiled && values && (
            <div class={`stage-board stage-bg phase-${run.phase}`}>
              <Board
                circuit={board}
                reg={REGISTRY}
                placed={run.placed}
                wired={run.wired}
                pendingPlace={pendingPlace}
                pendingWires={pendingWires}
                sim={{ compiled, values, path: '' }}
                onInput={setInput}
                onWire={wire}
                onPeek={(id) => setPeek({ kind: 'board', stack: [id] })}
                ripple
                dropTarget={drag?.target}
                apiRef={boardApi}
                label={`Circuit board for ${lesson.title}`}
              />
              {run.phase === 'package' && lesson.chip && <PackageAnim type={lesson.chip} />}
            </div>
          )}
          {lesson.kind === 'explain' && (
            <div class="stage-explain stage-bg">
              {lesson.widget === 'binary' && <BinaryWidget />}
              {lesson.widget === 'twos' && <TwosWidget />}
              {lesson.widget === 'mul' && <MulWidget />}
              {lesson.widget === 'div' && <DivWidget />}
            </div>
          )}
          {lesson.kind === 'finale' && <Calculator gateCount={gateCount} />}
          {lesson.kind === 'build' && (
            <Bin
              reg={REGISTRY}
              parts={parts}
              needed={run.phase === 'build' ? needed : new Set()}
              fresh={fresh}
              gateCount={gateCount}
              onGrab={grab}
              onInspect={(type) => setPeek({ kind: 'bench', type, stack: [] })}
            />
          )}
        </section>

        <aside class="guide">
          <div class="guide-scroll">
            <p class="guide-part">
              Part {lesson.part + 1}: {PARTS[lesson.part]}
            </p>
            <h1 class="guide-title">{lesson.title}</h1>
            <Guide
              lesson={lesson}
              run={run}
              setRun={setRun}
              pendingPlace={pendingPlace}
              pendingWires={pendingWires}
              finishStep={finishStep}
              truth={truth}
              compiled={compiled}
              setInput={setInput}
              onPackage={packageChip}
              onFinish={finish}
              next={next}
              onNext={() => {
                if (lesson.kind === 'explain') markDone(lesson.id);
                open(li + 1);
              }}
            />
          </div>
        </aside>
      </main>

      {drag && drag.moved && (
        <div class="drag-ghost" style={{ left: `${drag.x}px`, top: `${drag.y}px` }}>
          <PartIcon t={REGISTRY[drag.type]} size={40} />
        </div>
      )}

      {peek?.kind === 'board' && board && compiled && values && (
        <Peek
          reg={REGISTRY}
          root={board}
          rootLabel={lesson.title}
          compiled={compiled}
          values={values}
          stack={peek.stack}
          onStack={(s) => (s.length ? setPeek({ kind: 'board', stack: s }) : setPeek(null))}
          onClose={() => setPeek(null)}
          gateCount={gateCount}
        />
      )}
      {peek?.kind === 'bench' && <BenchPeek type={peek.type} stack={peek.stack} onStack={(s) => setPeek({ ...peek, stack: s })} onClose={() => setPeek(null)} />}

      {mapOpen && (
        <LessonMap
          li={li}
          progress={progress}
          isOpen={isOpen}
          onOpen={open}
          onClose={() => setMapOpen(false)}
          onUnlockAll={() => setProgress((p) => ({ ...p, unlockAll: true }))}
          onReset={() => {
            if (!confirm('Start the course over? This clears your progress.')) return;
            setProgress({ done: [] });
            setLi(0);
            setRun(freshRun(LESSONS[0], false));
            setMapOpen(false);
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------- guide

interface Truth {
  ins: string[];
  outs: string[];
  insNames: string[];
  outsNames: string[];
  rows: { key: string; bits: number[]; outs: number[] }[];
}

function truthTable(lesson: Lesson, compiled: Compiled | null): Truth | null {
  if (!lesson.test?.truth || !lesson.board || !compiled) return null;
  const ins = lesson.board.nodes.filter((n) => n.kind === 'in');
  const outs = lesson.board.nodes.filter((n) => n.kind === 'out');
  const rows = Array.from({ length: 2 ** ins.length }, (_, r) => {
    const bits = ins.map((_, i) => (r >> (ins.length - 1 - i)) & 1);
    const inputs = Object.fromEntries(ins.map((n, i) => [n.id, bits[i]]));
    const v = compiled.run(inputs);
    return { key: bits.join(''), bits, outs: outs.map((n) => readPin(compiled, v, '', n.id, 'v') ?? 0) };
  });
  const name = (n: { name: string }) => n.name;
  return { ins: ins.map((n) => n.id), outs: outs.map((n) => n.id), insNames: ins.map(name), outsNames: outs.map(name), rows };
}

interface GuideProps {
  lesson: Lesson;
  run: Run;
  setRun: (f: (r: Run) => Run) => void;
  pendingPlace: Set<string>;
  pendingWires: Set<string>;
  finishStep: () => void;
  truth: Truth | null;
  compiled: Compiled | null;
  setInput: (id: string, v: number) => void;
  onPackage: () => void;
  onFinish: () => void;
  next: Lesson | null;
  onNext: () => void;
}

function Guide(p: GuideProps) {
  const { lesson, run } = p;
  useEffect(() => {
    if (run.phase === 'intro') return;
    const sel = run.phase === 'build' ? '.step.now' : run.phase === 'done' ? '.outro' : '.test';
    const t = setTimeout(() => document.querySelector(sel)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
    return () => clearTimeout(t);
  }, [run.phase, run.step]);
  if (lesson.kind === 'explain' || lesson.kind === 'finale') {
    return (
      <>
        <Prose text={lesson.intro} />
        {lesson.outro && <Prose text={lesson.outro} class="aside" />}
        {p.next && (
          <button type="button" class="btn primary block" onClick={p.onNext}>
            Next: {p.next.title}
          </button>
        )}
        {!p.next && <p class="fin">That's the whole course. Thanks for building it.</p>}
      </>
    );
  }

  const steps = lesson.steps ?? [];
  const startBuild = () => p.setRun((r) => ({ ...r, phase: 'build' }));
  const t = REGISTRY[lesson.chip ?? ''];

  return (
    <>
      {run.phase === 'intro' ? (
        <>
          <Prose text={lesson.intro} />
          <button type="button" class="btn primary block" onClick={startBuild}>
            Start building
          </button>
        </>
      ) : (
        <details class="intro-recap">
          <summary>Read the introduction again</summary>
          <Prose text={lesson.intro} />
        </details>
      )}

      {run.phase !== 'intro' && (
        <ol class="steps">
          {steps.map((s, i) => {
            const state = run.phase !== 'build' || i < run.step ? 'done' : i === run.step ? 'now' : 'later';
            if (state === 'later') return null;
            const total = (s.place?.length ?? 0) + (s.wire?.length ?? 0);
            const left = state === 'now' ? p.pendingPlace.size + p.pendingWires.size : 0;
            const doneCount = total - left;
            return (
              <li key={i} class={`step ${state}`}>
                <span class="step-mark" aria-hidden="true">
                  {state === 'done' ? '✓' : i + 1}
                </span>
                <div class="step-body">
                  <Prose text={s.say} />
                  {state === 'now' && (
                    <>
                      <p class="step-progress">
                        {progressText(s.place?.length ?? 0, p.pendingPlace.size, s.wire?.length ?? 0, p.pendingWires.size)}
                      </p>
                      <div class="step-actions">
                        {s.helper && doneCount >= 0 && left > 0 && (
                          <button type="button" class="btn" onClick={p.finishStep}>
                            {s.helper}
                          </button>
                        )}
                        {!s.helper && left > 0 && (
                          <button type="button" class="link" onClick={p.finishStep}>
                            Do this step for me
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {(run.phase === 'test' || run.phase === 'package' || run.phase === 'done') && lesson.test && (
        <div class="test">
          <h2 class="test-title">Try it</h2>
          <Prose text={lesson.test.say} />
          {p.truth && <TruthTable truth={p.truth} run={run} setInput={p.setInput} />}
          {lesson.test.tries && (
            <div class="tries">
              {lesson.test.tries.map((c, i) => {
                const active = Object.entries(c.set).every(([k, v]) => (run.inputs[k] ?? 0) === v);
                return (
                  <button
                    type="button"
                    key={i}
                    class={`try ${run.tried.has(i) ? 'tried' : ''} ${active ? 'active' : ''}`}
                    onClick={() => p.setRun((r) => ({ ...r, inputs: { ...r.inputs, ...c.set }, tried: new Set([...r.tried, i]) }))}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      )}

      {run.phase === 'test' &&
        (lesson.chip ? (
          <div class="package-cta">
            <p>
              When you're ready, package this circuit into a single part: the <strong>{t.title.toLowerCase()}</strong>.
            </p>
            <button type="button" class="btn primary block" onClick={p.onPackage}>
              Package it as a chip
            </button>
          </div>
        ) : (
          <button type="button" class="btn primary block" onClick={p.onFinish}>
            Finish this lesson
          </button>
        ))}

      {run.phase === 'package' && <p class="packaging">Packaging…</p>}

      {run.phase === 'done' && (
        <div class="outro">
          {lesson.chip && (
            <p class="new-part">
              <PartIcon t={t} size={30} /> <span>The {t.title.toLowerCase()} is in your parts bin now.</span>
            </p>
          )}
          {lesson.outro && <Prose text={lesson.outro} />}
          {p.next && (
            <button type="button" class="btn primary block" onClick={p.onNext}>
              Next: {p.next.title}
            </button>
          )}
        </div>
      )}
    </>
  );
}

function progressText(places: number, placesLeft: number, wires: number, wiresLeft: number) {
  const bits: string[] = [];
  if (places) bits.push(`${places - placesLeft} of ${places} ${places === 1 ? 'part' : 'parts'} placed`);
  if (wires) bits.push(`${wires - wiresLeft} of ${wires} ${wires === 1 ? 'wire' : 'wires'} connected`);
  return bits.join(', ');
}

function TruthTable({ truth, run, setInput }: { truth: Truth; run: Run; setInput: (id: string, v: number) => void }) {
  const cur = truth.ins.map((n) => run.inputs[n] ?? 0).join('');
  return (
    <table class="truth">
      <thead>
        <tr>
          {truth.insNames.map((n) => (
            <th key={n}>{n}</th>
          ))}
          {truth.outsNames.map((n, i) => (
            <th key={`o${i}`} class="out">
              {n}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {truth.rows.map((r) => {
          const seen = run.seen.has(r.key);
          return (
            <tr
              key={r.key}
              class={`${seen ? 'seen' : ''} ${cur === r.key ? 'current' : ''}`}
              onClick={() => truth.ins.forEach((id, i) => setInput(id, r.bits[i]))}
              title="Set the switches to this row"
            >
              {r.bits.map((b, i) => (
                <td key={i}>{b}</td>
              ))}
              {r.outs.map((o, i) => (
                <td key={`o${i}`} class={`out ${seen && o ? 'one' : ''}`}>
                  {seen ? o : '?'}
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
      <caption>
        {run.seen.size} of {truth.rows.length} rows tried
      </caption>
    </table>
  );
}

// ---------------------------------------------------------------- packaging

function PackageAnim({ type }: { type: string }) {
  const t = REGISTRY[type];
  return (
    <div class="package-anim" aria-live="polite">
      <div class="package-chip">
        <PartIcon t={t} size={120} />
        <div class="package-name">{t.title}</div>
        <div class="package-count">{gateCount(type).toLocaleString()} gates</div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- bench

function BenchPeek({ type, stack, onStack, onClose }: { type: string; stack: string[]; onStack: (s: string[]) => void; onClose: () => void }) {
  const circuit = REGISTRY[type].circuit!;
  const compiled = useMemo(() => compile(circuit, REGISTRY), [circuit]);
  const [inputs, setInputs] = useState<Record<string, number>>({});
  const values = useMemo(() => compiled.run(inputs), [compiled, inputs]);
  return (
    <Peek
      reg={REGISTRY}
      root={circuit}
      rootLabel={REGISTRY[type].name}
      compiled={compiled}
      values={values}
      stack={stack}
      onStack={onStack}
      onClose={onClose}
      onInput={(id, v) => setInputs((s) => ({ ...s, [id]: v }))}
      gateCount={gateCount}
    />
  );
}

// ---------------------------------------------------------------- map

function LessonMap(props: {
  li: number;
  progress: Progress;
  isOpen: (i: number) => boolean;
  onOpen: (i: number) => void;
  onClose: () => void;
  onUnlockAll: () => void;
  onReset: () => void;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && props.onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);
  return (
    <div class="map-backdrop" onClick={props.onClose}>
      <nav class="map" onClick={(e) => e.stopPropagation()} aria-label="Lessons">
        <div class="map-head">
          <h2>Lessons</h2>
          <button type="button" class="btn ghost small" onClick={props.onClose}>
            Close
          </button>
        </div>
        {PARTS.map((part, pi) => (
          <section key={part} class="map-part">
            <h3>
              Part {pi + 1}: {part}
            </h3>
            <ol>
              {LESSONS.map((l, i) =>
                l.part !== pi ? null : (
                  <li key={l.id}>
                    <button
                      type="button"
                      class={`map-item ${i === props.li ? 'here' : ''} ${props.progress.done.includes(l.id) ? 'done' : ''}`}
                      disabled={!props.isOpen(i)}
                      onClick={() => props.onOpen(i)}
                    >
                      <span class="map-num">{i + 1}</span>
                      <span class="map-title">{l.title}</span>
                      {l.chip && <span class="map-chip">{REGISTRY[l.chip].name}</span>}
                    </button>
                  </li>
                ),
              )}
            </ol>
          </section>
        ))}
        <div class="map-foot">
          {!props.progress.unlockAll && (
            <button type="button" class="link" onClick={props.onUnlockAll}>
              Unlock every lesson
            </button>
          )}
          <button type="button" class="link" onClick={props.onReset}>
            Start over
          </button>
        </div>
      </nav>
    </div>
  );
}

function Logo() {
  return (
    <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true" class="logo">
      <path d="M5 7 H15 A9 9 0 0 1 15 25 H5 Z" />
      <circle cx="27" cy="16" r="3" />
      <line x1="24" y1="16" x2="25" y2="16" />
    </svg>
  );
}
