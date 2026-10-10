import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { runInThisContext } from "node:vm";

// Re-implement or import the pure functions for node test
function notificationRoute(route) {
  if (!route || !route.startsWith("/") || route.startsWith("//") || /[\\\x00-\x20]/.test(route)) return null;
  try {
    const url = new URL(route, "https://app.invalid");
    if (url.origin !== "https://app.invalid" || !(url.pathname.startsWith("/sharing/") || url.pathname === "/schedule")) return null;
    return url.pathname + url.search + url.hash;
  } catch { return null; }
}

const require = createRequire(import.meta.url);
const ts = require("typescript");
const eventsPath = fileURLToPath(new URL("../src/features/social/realtime/events.ts", import.meta.url));
const compiled = ts.transpileModule(readFileSync(eventsPath, "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText;
const loaded = { exports: {} };
runInThisContext(`(function(exports,module){${compiled}\n})`, { filename: eventsPath })(loaded.exports, loaded);
const { EventDeduper, readEvent, realtimeEvents } = loaded.exports;

const id = "a0000000-0000-0000-0000-000000000001";
const payloads = {
  "notification.created": { unreadCount: 0, notification: { id } },
  "content.interaction.updated": { contentId: id, likeCount: 0, commentCount: 2 },
  "comment.created": { contentId: id, commentId: id },
  "comment.updated": { contentId: id, commentId: id, version: 1 },
  "comment.deleted": { contentId: id, commentId: id, version: 1 },
  "comment.hidden": { contentId: id, commentId: id, version: 1 },
  "schedule.rsvp.updated": { scheduleId: id, going: 0, maybe: 1, notGoing: 2 },
};
const envelope = (eventName, data) => ({
  eventId: id, eventName, occurredAtUtc: "2026-10-10T00:00:00Z", version: 1, data,
});

for (const name of realtimeEvents) {
  test(`readEvent validates the production ${name} payload`, () => {
    const data = payloads[name];
    const valid = envelope(name, data);
    assert.deepEqual(readEvent(valid, name)?.data, data);
    for (const invalid of [null, undefined, [], {}, { ...valid, data: null },
      { ...valid, occurredAtUtc: "invalid-date" }]) {
      assert.equal(readEvent(invalid, name), null);
    }
    for (const key of Object.keys(data)) {
      const missing = { ...data };
      delete missing[key];
      assert.equal(readEvent(envelope(name, missing), name), null);
      const invalidValues = typeof data[key] === "number"
        ? [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, "1"]
        : [null, [], "not-a-uuid"];
      for (const value of invalidValues) {
        assert.equal(readEvent(envelope(name, { ...data, [key]: value }), name), null);
      }
    }
  });
}

test("notification parsing accepts only an id contract, not a full REST response", () => {
  const name = "notification.created";
  const parsed = readEvent(envelope(name, payloads[name]), name);
  assert.ok(parsed);
  assert.equal(parsed.data.notification.id, id);
  for (const notification of [{}, { id: "invalid" }, { id: 123 }]) {
    assert.equal(readEvent(envelope(name, { unreadCount: 0, notification }), name), null);
  }
});

test("notificationRoute validates safe internal routes and preserves hash/search", () => {
  assert.equal(notificationRoute("/sharing/post-1"), "/sharing/post-1");
  assert.equal(notificationRoute("/sharing/post-1#comment-123"), "/sharing/post-1#comment-123");
  assert.equal(notificationRoute("/schedule?id=456"), "/schedule?id=456");
  
  // Rejects unsafe or invalid routes
  assert.equal(notificationRoute("https://malicious.com"), null);
  assert.equal(notificationRoute("//malicious.com"), null);
  assert.equal(notificationRoute("/admin/secret"), null);
  assert.equal(notificationRoute("/login"), null);
  assert.equal(notificationRoute(null), null);
  assert.equal(notificationRoute(""), null);
});

test("EventDeduper deduplicates events within capacity limit", () => {
  const deduper = new EventDeduper(3);
  assert.equal(deduper.accept("e1"), true);
  assert.equal(deduper.accept("e1"), false);
  assert.equal(deduper.accept("e2"), true);
  assert.equal(deduper.accept("e3"), true);
  assert.equal(deduper.accept("e4"), true); // pushes out e1
  assert.equal(deduper.accept("e1"), true); // e1 is accepted again after eviction
  assert.equal(deduper.accept("e1"), false);
});

test("readEvent parses valid notification.created envelope and rejects invalid shapes", () => {
  const validEvent = {
    eventId: "a0000000-0000-0000-0000-000000000001",
    eventName: "notification.created",
    occurredAtUtc: "2026-09-29T10:00:00Z",
    version: 1,
    data: {
      unreadCount: 2,
      notification: {
        id: "b0000000-0000-0000-0000-000000000002",
        type: "ContentLiked",
        title: "New Like",
        message: "Someone liked your article",
      },
    },
  };

  const parsed = readEvent(validEvent, "notification.created");
  assert.ok(parsed);
  assert.equal(parsed.eventId, validEvent.eventId);
  assert.equal(parsed.eventName, "notification.created");

  // Invalid eventName mismatch
  assert.equal(readEvent(validEvent, "content.interaction.updated"), null);

  // Invalid version != 1
  assert.equal(readEvent({ ...validEvent, version: 2 }, "notification.created"), null);

  // Invalid eventId
  assert.equal(readEvent({ ...validEvent, eventId: "not-a-uuid" }, "notification.created"), null);

  // Negative unread count
  assert.equal(
    readEvent(
      { ...validEvent, data: { ...validEvent.data, unreadCount: -1 } },
      "notification.created"
    ),
    null
  );
});
