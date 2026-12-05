// The zoom-out film as a Preact component.

import { useEffect, useRef } from 'preact/hooks';
import type { Frame } from './film';
import { mountFilm, type Player } from './player';

interface Props {
  class?: string;
  /** Plays on its own, looping. Ignored when `time` is given. */
  autoplay?: boolean;
  /** Shows this moment instead of playing (for scroll-driven use). */
  time?: number;
  onFrame?: (f: Frame, t: number) => void;
  playerRef?: { current: Player | null };
  label?: string;
}

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function FilmCanvas(props: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const player = useRef<Player | null>(null);
  const cb = useRef(props.onFrame);
  cb.current = props.onFrame;
  const timeRef = useRef(props.time);
  timeRef.current = props.time;

  useEffect(() => {
    let dead = false;
    mountFilm(ref.current!, {
      onFrame: (f, t) => cb.current?.(f, t),
    }).then((p) => {
      if (dead) return p.destroy();
      player.current = p;
      if (props.playerRef) props.playerRef.current = p;
      if (timeRef.current !== undefined) p.seek(timeRef.current);
      else if (props.autoplay && !reducedMotion()) p.play();
      else p.seek(1e9);
    });
    return () => {
      dead = true;
      player.current?.destroy();
    };
  }, []);

  useEffect(() => {
    if (props.time !== undefined) player.current?.seek(props.time);
  }, [props.time]);

  return <canvas ref={ref} class={props.class} role="img" aria-label={props.label ?? 'Animation: four logic gates are wired together, then the view pulls back again and again, through adders and a multiplier, until the whole circuit turns out to be inside a calculator.'} />;
}
