import test from "node:test";
import assert from "node:assert/strict";
import { dueBadge, statusLabel } from "../src/features/assignments/status.ts";

test("assignment deadlines use instants, including exact due and 48-hour boundaries", () => {
  const due = "2026-12-31T23:00:00+07:00";
  const now = Date.parse("2026-12-31T16:00:00Z");
  assert.equal(dueBadge(due, now + 1), "overdue");
  assert.equal(dueBadge(due, now), "soon");
  assert.equal(dueBadge(due, now - 172800000), "soon");
  assert.equal(dueBadge(due, now - 172800001), null);
});
test("the member label preserves feedback and closed results", () => {
  assert.equal(statusLabel("Published"), "todo");
  assert.equal(
    statusLabel("Published", "ChangesRequested"),
    "ChangesRequested"
  );
  assert.equal(statusLabel("Closed", "Approved"), "Approved");
  assert.equal(statusLabel("Closed", "NotSubmitted"), "Closed");
  assert.equal(statusLabel("Draft"), "Draft");
});
