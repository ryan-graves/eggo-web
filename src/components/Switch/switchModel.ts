/**
 * The switch's geometry in the glass renderer's design units (the kit's
 * switch is a 60-unit-tall track). At 24px tall the track comes to 55 × 24 and
 * the knob to 32 × 20 with a 2px inset: the boxes `Switch.module.css` draws
 * from the `--size-toggle-*` tokens, so nothing shifts when the canvas takes
 * over from the CSS switch.
 */
export const TRACK = { w: 137.5, h: 60 };
export const KNOB = { w: 80, h: 50 };
export const PAD = (TRACK.h - KNOB.h) / 2;
export const TRAVEL = TRACK.w - KNOB.w - PAD * 2;

/** CSS px per design unit: the track is `--size-toggle-height` (24px) tall. */
export const UNIT = 24 / TRACK.h;
