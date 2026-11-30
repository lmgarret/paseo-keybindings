// Mouse buttons and the wheel as chords ("ctrl+click", "alt+wheelup"). Pure module (no DOM).
import { type Chord, MOUSE_BUTTON_KEYS } from "./keys";

interface ModifiersLike {
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  metaKey: boolean;
}

/** The subset of MouseEvent/PointerEvent this module reads. */
export interface MouseEventLike extends ModifiersLike {
  button: number;
}

/** The subset of WheelEvent this module reads. */
export interface WheelEventLike extends ModifiersLike {
  deltaX: number;
  deltaY: number;
  /** 0 pixels, 1 lines, 2 pages. */
  deltaMode: number;
  /** Legacy Chromium field: a multiple of 120 per notch for a wheel with notches. */
  wheelDeltaX?: number;
  wheelDeltaY?: number;
}

function withModifiers(event: ModifiersLike, key: string): Chord {
  return { ctrl: event.ctrlKey, shift: event.shiftKey, alt: event.altKey, meta: event.metaKey, key };
}

/** The chord for a mouse button press, or null for an unknown button. */
export function chordFromMouseEvent(event: MouseEventLike): Chord | null {
  const key = MOUSE_BUTTON_KEYS[event.button];
  return key ? withModifiers(event, key) : null;
}

/**
 * The chord for a wheel event, by its dominant axis. With Shift held, a horizontal scroll counts as
 * vertical: macOS (and Chromium elsewhere) turns Shift+wheel into horizontal scrolling.
 */
export function chordFromWheelEvent(event: WheelEventLike): Chord | null {
  const { deltaX: x, deltaY: y } = event;
  if (x === 0 && y === 0) return null;
  let key: string;
  if (Math.abs(y) >= Math.abs(x)) key = y < 0 ? "wheelup" : "wheeldown";
  else if (event.shiftKey) key = x < 0 ? "wheelup" : "wheeldown";
  else key = x < 0 ? "wheelleft" : "wheelright";
  return withModifiers(event, key);
}

/** A wheel with notches (one event per notch), as opposed to a trackpad or a free-spinning wheel. */
export function isNotchedWheel(event: WheelEventLike): boolean {
  if (event.deltaMode !== 0) return true;
  const delta = Math.abs(event.deltaY) >= Math.abs(event.deltaX) ? event.wheelDeltaY : event.wheelDeltaX;
  return delta !== undefined && delta !== 0 && delta % 120 === 0;
}

/** Quiet time (ms) that ends a smooth scroll gesture, momentum included. */
export const WHEEL_GESTURE_GAP = 200;
/** Minimum time (ms) between two notch steps, so a misdetected trackpad cannot fire at 60 Hz. */
export const WHEEL_NOTCH_INTERVAL = 50;

/**
 * Turns a stream of wheel events into steps, each running a binding once. A notched wheel steps
 * once per notch; a smooth scroll (trackpad) steps once per gesture, however long its momentum lasts.
 * A different chord (direction or modifiers) starts a new gesture.
 */
export class WheelSteps {
  private last: { key: string; time: number; stepTime: number } | null = null;

  /** Feeds one event (`key` is the formatted chord). True when it is a new step. */
  step(key: string, time: number, notched: boolean): boolean {
    const last = this.last;
    const sameGesture = last !== null && last.key === key && time - last.time < WHEEL_GESTURE_GAP;
    const stepped = !sameGesture || (notched && time - last.stepTime >= WHEEL_NOTCH_INTERVAL);
    this.last = { key, time, stepTime: stepped || !last ? time : last.stepTime };
    return stepped;
  }

  reset(): void {
    this.last = null;
  }
}
