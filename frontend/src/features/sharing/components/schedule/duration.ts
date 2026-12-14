// Estimated session lengths, in minutes: 30m to 5h in half-hour steps.
export const DURATIONS = Array.from({ length: 10 }, (_, i) => (i + 1) * 30);

export function durationLabel(minutes: number) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return `${hours ? `${hours}h` : ""}${rest ? `${rest}m` : ""}`;
}

// Adds minutes to a datetime-local value ("YYYY-MM-DDTHH:mm") as wall-clock time.
export function addMinutes(local: string, minutes: number) {
  const ms = Date.parse(`${local}Z`);
  return Number.isNaN(ms)
    ? ""
    : new Date(ms + minutes * 60_000).toISOString().slice(0, 16);
}
