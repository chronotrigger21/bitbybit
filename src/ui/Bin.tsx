// The parts bin: every part collected so far.

import { useEffect, useRef } from 'preact/hooks';
import type { ChipType } from '../sim/types';
import type { Registry } from '../sim/compile';
import { gatePath } from './Board';

export function PartIcon({ t, size = 44 }: { t: ChipType; size?: number }) {
  const w = 60;
  const h = 40;
  return (
    <svg class="part-icon" viewBox="-12 -6 84 52" width={size * 1.6} height={size} aria-hidden="true">
      {t.shape === 'box' ? (
        <g>
          <rect class="body" x={0} y={0} width={w} height={h} rx={3} />
          {[8, 20, 32].map((y) => (
            <g key={y}>
              <line class="leg" x1={-7} y1={y} x2={0} y2={y} />
              <line class="leg" x1={w} y1={y} x2={w + 7} y2={y} />
            </g>
          ))}
          <path class="notch" d={`M${w / 2 - 5},0 a5,5 0 0 0 10,0`} />
          <text x={w / 2} y={h / 2 + 5} class="icon-name">
            {t.name.length > 6 ? t.name.split(' ')[0] : t.name}
          </text>
        </g>
      ) : (
        <g>
          <path class="body" d={gatePath(t.shape, 4, 2, 52, 36)} />
          {t.shape === 'not' && <circle class="body" cx={52} cy={20} r={4} />}
          {t.shape === 'mux' && (
            <text x={30} y={25} class="icon-name small">
              {t.name}
            </text>
          )}
        </g>
      )}
    </svg>
  );
}

interface Props {
  reg: Registry;
  parts: string[];
  needed: Set<string>;
  fresh: string | null;
  gateCount: (type: string) => number;
  onGrab: (type: string, e: PointerEvent) => void;
  onInspect: (type: string) => void;
}

export function Bin({ reg, parts, needed, fresh, gateCount, onGrab, onInspect }: Props) {
  const listRef = useRef<HTMLUListElement>(null);
  const want = [...needed].join() + '|' + fresh;
  useEffect(() => {
    const el = listRef.current?.querySelector('.part.needed, .part.fresh') as HTMLElement | null;
    el?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [want]);
  return (
    <div class="bin" aria-label="Parts bin">
      <div class="bin-title">
        Parts bin <span class="bin-count">{parts.length}</span>
      </div>
      <ul class="bin-list" ref={listRef}>
        {parts.length === 0 && <li class="bin-empty">Parts you collect will appear here.</li>}
        {parts.map((id) => {
          const t = reg[id];
          const need = needed.has(id);
          const count = gateCount(id);
          return (
            <li key={id} class={`part ${need ? 'needed' : ''} ${t.circuit ? 'inspectable' : ''} ${fresh === id ? 'fresh' : ''}`}>
              <button
                type="button"
                class="part-grab"
                onPointerDown={(e) => need && onGrab(id, e as PointerEvent)}
                onClick={() => !need && t.circuit && onInspect(id)}
                title={need ? `Drag onto the board, or click to place` : t.circuit ? `Look inside the ${t.title.toLowerCase()}` : t.blurb}
                aria-label={need ? `Place ${t.title}` : t.circuit ? `Look inside ${t.title}` : t.title}
              >
                <PartIcon t={t} />
                <span class="part-text">
                  <span class="part-name">{t.title}</span>
                  <span class="part-meta">{t.prim ? 'gate' : `${count.toLocaleString()} gates`}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
