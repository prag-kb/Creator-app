// Tells the open page that the agent changed the calendar, so it loads its data again.
const EVENT_NAME = "calendar-changed";

export function announceCalendarChange() {
  window.dispatchEvent(new Event(EVENT_NAME));
}

// Returns a function that stops listening, for useEffect.
export function onCalendarChange(listener: () => void) {
  window.addEventListener(EVENT_NAME, listener);
  return () => window.removeEventListener(EVENT_NAME, listener);
}
