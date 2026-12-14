import test from "node:test";
import assert from "node:assert/strict";
import {
  DURATIONS,
  addMinutes,
  durationLabel,
} from "../src/features/sharing/components/schedule/duration.ts";

test("time estimates run from 30m to 5h in half-hour steps", () => {
  assert.deepEqual(DURATIONS.map(durationLabel), [
    "30m", "1h", "1h30m", "2h", "2h30m", "3h", "3h30m", "4h", "4h30m", "5h",
  ]);
});

test("end time is start plus the estimate, across midnight and month ends", () => {
  assert.equal(addMinutes("2026-12-14T09:00", 90), "2026-12-14T10:30");
  assert.equal(addMinutes("2026-12-31T22:30", 120), "2027-01-01T00:30");
  assert.equal(addMinutes("2026-12-14T09:00:00", 30), "2026-12-14T09:30");
  assert.equal(addMinutes("", 60), "");
});
