// Runs the film on a canvas: sizing for the screen, autoplay, or a time you set.

import { film, type Frame } from './film';

export interface Player {
  /** Shows the frame at t seconds (stops autoplay). */
  seek(t: number): void;
  play(): void;
  pause(): void;
  readonly playing: boolean;
  destroy(): void;
}

interface Options {
  autoplay?: boolean;
  loop?: boolean;
  /** Called after every drawn frame. */
  onFrame?: (f: Frame, t: number) => void;
  /** Seconds to start from. */
  start?: number;
}

export async function mountFilm(canvas: HTMLCanvasElement, opts: Options = {}): Promise<Player> {
  const ctx = canvas.getContext('2d')!;
  await Promise.all([document.fonts.load(`600 14px "IBM Plex Sans Condensed"`), document.fonts.load(`500 14px "IBM Plex Sans Condensed"`)]).catch(() => {});
  let t = opts.start ?? 0;
  let playing = false;
  let onScreen = true;
  let last = 0;
  let raf = 0;
  let size = { w: 0, h: 0, dpr: 1 };

  const draw = () => {
    if (!size.w || !size.h) return;
    const f = film.draw(ctx, size.w, size.h, size.dpr, t);
    opts.onFrame?.(f, t);
  };
  const resize = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    size = { w: r.width, h: r.height, dpr };
    canvas.width = Math.round(r.width * dpr);
    canvas.height = Math.round(r.height * dpr);
    draw();
  };
  const tick = (now: number) => {
    raf = 0;
    if (!playing || !onScreen) return;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    t += dt;
    if (t >= film.duration) t = opts.loop === false ? film.duration : 0;
    draw();
    if (opts.loop === false && t >= film.duration) playing = false;
    else raf = requestAnimationFrame(tick);
  };
  const kick = () => {
    if (!raf && playing && onScreen) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  };

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    kick();
  });
  io.observe(canvas);
  resize();

  const player: Player = {
    seek(x) {
      playing = false;
      t = Math.max(0, Math.min(film.duration, x));
      draw();
    },
    play() {
      playing = true;
      kick();
    },
    pause() {
      playing = false;
    },
    get playing() {
      return playing;
    },
    destroy() {
      playing = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    },
  };
  if (opts.autoplay) player.play();
  return player;
}
