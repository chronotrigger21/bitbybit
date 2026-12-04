// Look inside a chip: shows its circuit with live values, and lets you keep
// going deeper.

import { useEffect } from 'preact/hooks';
import type { Circuit } from '../sim/types';
import type { Compiled, Registry } from '../sim/compile';
import { Board } from './Board';

interface Props {
  reg: Registry;
  /** The board the path starts from. */
  root: Circuit;
  rootLabel: string;
  compiled: Compiled;
  values: Uint8Array;
  /** Chip instance ids from the root inward. Empty shows the root itself. */
  stack: string[];
  onStack: (s: string[]) => void;
  onClose: () => void;
  onInput?: (node: string, v: number) => void;
  gateCount: (type: string) => number;
}

export function Peek(props: Props) {
  const { reg, root, stack } = props;
  // Walk down the stack to find each level's circuit and chip type.
  const levels: { circuit: Circuit; type?: string; id?: string }[] = [{ circuit: root }];
  for (const id of stack) {
    const cur = levels[levels.length - 1].circuit;
    const node = cur.nodes.find((n) => n.id === id);
    if (!node || node.kind !== 'chip' || !reg[node.type].circuit) break;
    levels.push({ circuit: reg[node.type].circuit!, type: node.type, id });
  }
  const here = levels[levels.length - 1];
  const path = levels
    .slice(1)
    .map((l) => l.id)
    .join('/');
  const t = here.type ? reg[here.type] : undefined;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') props.onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [props.onClose]);

  return (
    <div class="peek" role="dialog" aria-modal="true" aria-label={t ? `Inside ${t.title}` : props.rootLabel}>
      <div class="peek-bar">
        <nav class="crumbs" aria-label="Where you are">
          {levels.map((l, i) => {
            const label = i === 0 ? props.rootLabel : reg[l.type!].name;
            const last = i === levels.length - 1;
            return (
              <span key={i} class="crumb-wrap">
                {i > 0 && <span class="crumb-sep">›</span>}
                <button type="button" class={`crumb ${last ? 'here' : ''}`} disabled={last} onClick={() => props.onStack(stack.slice(0, i))}>
                  {label}
                </button>
              </span>
            );
          })}
        </nav>
        <button type="button" class="btn ghost peek-close" onClick={props.onClose}>
          Close
        </button>
      </div>
      <div class="peek-info">
        {t ? (
          <p>
            <strong>{t.title}</strong>: {t.blurb} {props.gateCount(t.id).toLocaleString()} gates inside. These are the live signals from the board you just left. Click a chip to go deeper.
          </p>
        ) : (
          <p>Flip the inputs to try it out. Click a chip to go inside.</p>
        )}
      </div>
      <div class="peek-board stage-bg">
        <Board
          key={path}
          circuit={here.circuit}
          reg={reg}
          placed="all"
          wired="all"
          sim={{ compiled: props.compiled, values: props.values, path }}
          onInput={levels.length === 1 ? props.onInput : undefined}
          onPeek={(id) => props.onStack([...stack, id])}
          label={t ? `Inside ${t.title}` : props.rootLabel}
        />
      </div>
    </div>
  );
}
