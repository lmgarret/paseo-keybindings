import { describe, expect, it } from "vitest";
import { parseChord } from "../client/keys";
import {
  chordFromMouseEvent,
  chordFromWheelEvent,
  isNotchedWheel,
  WHEEL_GESTURE_GAP,
  WHEEL_NOTCH_INTERVAL,
  WheelSteps,
} from "../client/mouse";

const mods = { ctrlKey: false, shiftKey: false, altKey: false, metaKey: false };
const wheel = (over: Partial<Parameters<typeof chordFromWheelEvent>[0]>) => ({
  ...mods,
  deltaX: 0,
  deltaY: 0,
  deltaMode: 0,
  ...over,
});

describe("chordFromMouseEvent", () => {
  it("maps buttons to keys with modifiers", () => {
    expect(chordFromMouseEvent({ ...mods, button: 0, ctrlKey: true })).toEqual(parseChord("ctrl+click"));
    expect(chordFromMouseEvent({ ...mods, button: 1 })).toEqual(parseChord("middleclick"));
    expect(chordFromMouseEvent({ ...mods, button: 2, shiftKey: true })).toEqual(parseChord("shift+rightclick"));
    expect(chordFromMouseEvent({ ...mods, button: 3 })).toEqual(parseChord("mouse4"));
    expect(chordFromMouseEvent({ ...mods, button: 4, metaKey: true })).toEqual(parseChord("meta+mouse5"));
  });

  it("ignores unknown buttons", () => {
    expect(chordFromMouseEvent({ ...mods, button: 7 })).toBeNull();
    expect(chordFromMouseEvent({ ...mods, button: -1 })).toBeNull();
  });
});

describe("chordFromWheelEvent", () => {
  it("uses the dominant axis", () => {
    expect(chordFromWheelEvent(wheel({ deltaY: -10, deltaX: 2 }))?.key).toBe("wheelup");
    expect(chordFromWheelEvent(wheel({ deltaY: 10 }))?.key).toBe("wheeldown");
    expect(chordFromWheelEvent(wheel({ deltaX: -10, deltaY: 1 }))?.key).toBe("wheelleft");
    expect(chordFromWheelEvent(wheel({ deltaX: 10 }))?.key).toBe("wheelright");
  });

  it("treats Shift+horizontal as vertical", () => {
    expect(chordFromWheelEvent(wheel({ deltaX: 10, shiftKey: true }))).toEqual(parseChord("shift+wheeldown"));
    expect(chordFromWheelEvent(wheel({ deltaX: -10, shiftKey: true }))).toEqual(parseChord("shift+wheelup"));
  });

  it("ignores empty events", () => {
    expect(chordFromWheelEvent(wheel({}))).toBeNull();
  });
});

describe("isNotchedWheel", () => {
  it("detects line/page deltas and 120-multiples", () => {
    expect(isNotchedWheel(wheel({ deltaY: 3, deltaMode: 1 }))).toBe(true);
    expect(isNotchedWheel(wheel({ deltaY: 100, wheelDeltaY: -120 }))).toBe(true);
    expect(isNotchedWheel(wheel({ deltaY: 7, wheelDeltaY: -21 }))).toBe(false);
    expect(isNotchedWheel(wheel({ deltaY: 7 }))).toBe(false);
  });
});

describe("WheelSteps", () => {
  it("steps once per smooth gesture, momentum included", () => {
    const steps = new WheelSteps();
    const fired = [0, 16, 32, 48, 150, 300].map((t) => steps.step("wheeldown", t, false));
    expect(fired).toEqual([true, false, false, false, false, false]);
    expect(steps.step("wheeldown", 300 + WHEEL_GESTURE_GAP, false)).toBe(true);
  });

  it("steps once per notch, at most every WHEEL_NOTCH_INTERVAL", () => {
    const steps = new WheelSteps();
    expect(steps.step("wheeldown", 0, true)).toBe(true);
    expect(steps.step("wheeldown", 10, true)).toBe(false);
    expect(steps.step("wheeldown", WHEEL_NOTCH_INTERVAL, true)).toBe(true);
    expect(steps.step("wheeldown", WHEEL_NOTCH_INTERVAL * 2 + 5, true)).toBe(true);
  });

  it("starts a new gesture on another direction or modifiers", () => {
    const steps = new WheelSteps();
    expect(steps.step("wheeldown", 0, false)).toBe(true);
    expect(steps.step("wheelup", 10, false)).toBe(true);
    expect(steps.step("ctrl+wheelup", 20, false)).toBe(true);
    expect(steps.step("ctrl+wheelup", 30, false)).toBe(false);
  });
});
