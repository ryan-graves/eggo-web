'use client';

import { useEffect, useImperativeHandle, useRef, type Ref, type RefObject } from 'react';
import { drawTrack, scaleOptics } from '@/components/liquid-glass/controls/glass/draw';
import {
  PRESS,
  pressedLens,
  sliderOptics,
  stepSpring,
} from '@/components/liquid-glass/controls/glass/physics';
import { useGlassCanvas } from '@/components/liquid-glass/controls/glass/useGlassCanvas';
import { KNOB, PAD, TRACK, TRAVEL, UNIT } from './switchModel';
import type { Spring } from '@/components/liquid-glass/controls/glass/physics';
import styles from './Switch.module.css';

/** What the switch's pointer handlers tell the glass. */
export interface SwitchGlassHandle {
  /** The knob is held (it swells into the lens) or let go. */
  setPressed: (pressed: boolean) => void;
  /** A drag holds the knob at this place, 0 (off) to 1 (on); null lets it go. */
  dragTo: (position: number | null) => void;
}

export interface SwitchGlassProps {
  ref: Ref<SwitchGlassHandle>;
  /** The switch button: its colors are read from it and it is told when the glass has drawn. */
  hostRef: RefObject<HTMLButtonElement | null>;
  on: boolean;
}

interface Sim {
  /** The knob's place, 0 (off) to 1 (on). */
  pos: Spring;
  /** How far the knob has swollen into a lens, 0 to 1. */
  press: Spring;
  pressed: boolean;
  dragPos: number | null;
}

type Rgb = [number, number, number];

interface Palette {
  track: string;
  trackOn: string;
  rim: string;
  knob: Rgb;
  knobOn: Rgb;
}

/** Room around the track for the swollen lens and its shadow, in design units. */
const MARGIN = { x: 60, top: 50, bottom: 130 };
/** The lens the knob swells into, relative to the resting knob, and how hard it bends. */
const LENS_SCALE = 1.55;
const REFRACTION = 26;
const KNOB_BOUNCE = 0.3;
const WHITE: Rgb = [255, 255, 255];

const CANVAS_WIDTH = (TRACK.w + MARGIN.x * 2) * UNIT;
const CANVAS_HEIGHT = (TRACK.h + MARGIN.top + MARGIN.bottom) * UNIT;

function parseRgb(color: string): { rgb: Rgb; alpha: number } | null {
  const parts = color.match(/[\d.]+/g);
  if (!color.startsWith('rgb') || !parts || parts.length < 3) return null;
  return {
    rgb: [Number(parts[0]), Number(parts[1]), Number(parts[2])],
    alpha: parts.length > 3 ? Number(parts[3]) : 1,
  };
}

function mix(from: Rgb, to: Rgb, amount: number): Rgb {
  return [0, 1, 2].map((i) => from[i] + (to[i] - from[i]) * amount) as Rgb;
}

function toHex(rgb: Rgb): string {
  return `#${rgb.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * The opaque color behind an element: its ancestors' backgrounds, composited
 * until one is solid. The renderer needs it as a hex (`--glass-surface`) to
 * know what the lens bends where the track ends.
 */
function surfaceBehind(element: HTMLElement): string | null {
  const layers: { rgb: Rgb; alpha: number }[] = [];
  for (let node = element.parentElement; node; node = node.parentElement) {
    const fill = parseRgb(getComputedStyle(node).backgroundColor);
    if (!fill || fill.alpha === 0) continue;
    layers.push(fill);
    if (fill.alpha === 1) break;
  }
  const base = layers.pop();
  if (!base || base.alpha < 1) return null;
  return toHex(layers.reduceRight((under, layer) => mix(under, layer.rgb, layer.alpha), base.rgb));
}

/**
 * The switch's colors as the canvas can use them. They are custom properties
 * on the button (`Switch.module.css`), so they follow the theme; the knob's
 * are read through a probe because the renderer takes them as numbers.
 */
function readPalette(host: HTMLButtonElement, probe: HTMLElement): Palette {
  const style = getComputedStyle(host);
  const resolve = (property: string): Rgb => {
    probe.style.color = `var(${property})`;
    return parseRgb(getComputedStyle(probe).color)?.rgb ?? WHITE;
  };
  return {
    track: style.getPropertyValue('--switch-track').trim(),
    trackOn: style.getPropertyValue('--switch-track-on').trim(),
    rim: style.getPropertyValue('--switch-rim').trim(),
    knob: resolve('--switch-knob'),
    knobOn: resolve('--switch-knob-on'),
  };
}

/**
 * The glass half of `Switch`: a canvas over the button that draws the track
 * and a knob which swells into a clear lens while it is pressed or crossing.
 * Geometry and springs follow the Liquid Glass kit's switch.
 */
export function SwitchGlass({ ref, hostRef, on }: SwitchGlassProps): React.JSX.Element {
  const probeRef = useRef<HTMLSpanElement>(null);
  const palette = useRef<Palette | null>(null);
  const sim = useRef<Sim>({
    pos: { x: on ? 1 : 0, v: 0 },
    press: { x: 0, v: 0 },
    pressed: false,
    dragPos: null,
  });

  useImperativeHandle(
    ref,
    () => ({
      setPressed: (pressed): void => {
        sim.current.pressed = pressed;
      },
      dragTo: (position): void => {
        sim.current.dragPos = position;
      },
    }),
    []
  );

  const { canvasRef, invalidate } = useGlassCanvas({
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    unit: UNIT,
    cursorLight: true,
    step(dt, reducedMotion) {
      const s = sim.current;
      const target = s.dragPos ?? (on ? 1 : 0);
      if (reducedMotion) {
        s.pos = { x: target, v: 0 };
        s.press = { x: s.pressed ? 1 : 0, v: 0 };
        return false;
      }
      // The knob swells into the clear lens while it crosses the track, then settles.
      const travelling = s.dragPos === null && Math.abs(s.pos.x - target) > 0.08;
      const moving =
        s.dragPos !== null
          ? stepSpring(s.pos, target, 40, 1, dt)
          : stepSpring(s.pos, target, 15, 1 - KNOB_BOUNCE, dt);
      const swelling = stepSpring(
        s.press,
        s.pressed || travelling ? 1 : 0,
        PRESS.omega,
        PRESS.zeta,
        dt
      );
      return moving || swelling;
    },
    draw(bg) {
      const s = sim.current;
      const host = hostRef.current;
      const probe = probeRef.current;
      if (host && probe && !palette.current) {
        palette.current = readPalette(host, probe);
        const surface = surfaceBehind(host);
        if (surface) canvasRef.current?.style.setProperty('--glass-surface', surface);
      }
      const colors = palette.current;
      const position = Math.max(0, Math.min(1, s.pos.x));
      const x = MARGIN.x * UNIT;
      const y = (MARGIN.top + TRACK.h / 2) * UNIT;
      const width = TRACK.w * UNIT;
      const height = TRACK.h * UNIT;

      if (colors) {
        drawTrack(bg, {
          x,
          y,
          length: width,
          height,
          fillEnd: x + width,
          track: colors.track,
          accent: colors.trackOn,
          fillOpacity: position,
        });
        // The off track's hairline rim, fading as the fill comes in.
        bg.save();
        bg.globalAlpha = 1 - position;
        bg.strokeStyle = colors.rim;
        bg.lineWidth = 1;
        bg.beginPath();
        bg.roundRect(x + 0.5, y - height / 2 + 0.5, width - 1, height - 1, height / 2);
        bg.stroke();
        bg.restore();
      }
      // The canvas now shows the switch; the CSS one steps aside.
      if (host && colors && !('glassReady' in host.dataset)) host.dataset.glassReady = '';

      const optics = {
        ...scaleOptics(sliderOptics, (KNOB.h * LENS_SCALE) / 120),
        refraction: REFRACTION,
        cornerRadius: 999,
      };
      const lens = pressedLens(
        s.press.x,
        KNOB,
        { w: KNOB.w * LENS_SCALE, h: KNOB.h * LENS_SCALE },
        1,
        optics
      );
      const knob = colors ? mix(colors.knob, colors.knobOn, position) : WHITE;
      return {
        ...lens,
        x: MARGIN.x + PAD + KNOB.w / 2 + s.pos.x * TRAVEL,
        y: MARGIN.top + TRACK.h / 2,
        stretchX: 1,
        stretchY: 1,
        shiftX: 0,
        frostCenter: toHex(knob),
        frostEdge: toHex(mix(knob, [128, 128, 128], 0.08)),
      };
    },
  });

  // Colors are read once and kept; a theme change reads them again.
  useEffect(() => {
    const refresh = (): void => {
      palette.current = null;
      invalidate();
    };
    const scheme = window.matchMedia('(prefers-color-scheme: dark)');
    scheme.addEventListener('change', refresh);
    const observer = new MutationObserver(refresh);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => {
      scheme.removeEventListener('change', refresh);
      observer.disconnect();
    };
  }, [invalidate]);

  // The button goes back to its CSS look when the glass is taken away.
  useEffect(() => {
    const host = hostRef.current;
    return () => {
      if (host) delete host.dataset.glassReady;
    };
  }, [hostRef]);

  return (
    <>
      <span ref={probeRef} aria-hidden="true" hidden />
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className={styles.glass}
        style={{
          left: -MARGIN.x * UNIT,
          top: -MARGIN.top * UNIT,
          width: CANVAS_WIDTH,
          height: CANVAS_HEIGHT,
        }}
      />
    </>
  );
}
