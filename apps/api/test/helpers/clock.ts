import { vi } from "vitest";

// Stops the clock at one time, so tests can move it forward without waiting.
export function freezeClock(start: string | Date = new Date()) {
  vi.useFakeTimers({ toFake: ["Date"], now: new Date(start) });
}

export function moveClock(milliseconds: number) {
  vi.setSystemTime(Date.now() + milliseconds);
}
