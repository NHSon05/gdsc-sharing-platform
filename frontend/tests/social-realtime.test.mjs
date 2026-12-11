import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { runInThisContext } from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");

function loadModule(relativePath, dependencies = require) {
  const path = fileURLToPath(new URL(relativePath, import.meta.url));
  const compiled = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  }).outputText;
  const loaded = { exports: {} };
  runInThisContext(`(function(require,module,exports){${compiled}\n})`, {
    filename: path,
  })(dependencies, loaded, loaded.exports);
  return loaded.exports;
}

const { EventDeduper, readEvent, realtimeEvents } = loadModule(
  "../src/features/social/realtime/events.ts"
);
const { notificationRoute } = loadModule(
  "../src/features/social/utils/notification-route.ts"
);
const { createGroupSynchronizer } = loadModule(
  "../src/features/social/realtime/helpers/group-synchronizer.ts"
);
const { HubConnectionState } = require("@microsoft/signalr");

const id = "a0000000-0000-0000-0000-000000000001";
const payloads = {
  "notification.created": { unreadCount: 0, notification: { id } },
  "content.interaction.updated": {
    contentId: id,
    likeCount: 0,
    commentCount: 2,
  },
  "comment.created": { contentId: id, commentId: id },
  "comment.updated": { contentId: id, commentId: id, version: 1 },
  "comment.deleted": { contentId: id, commentId: id, version: 1 },
  "comment.hidden": { contentId: id, commentId: id, version: 1 },
  "schedule.rsvp.updated": { scheduleId: id, going: 0, maybe: 1, notGoing: 2 },
};
const envelope = (eventName, data) => ({
  eventId: id,
  eventName,
  occurredAtUtc: "2026-10-10T00:00:00Z",
  version: 1,
  data,
});

for (const name of realtimeEvents) {
  test(`readEvent validates the production ${name} payload`, () => {
    const data = payloads[name];
    const valid = envelope(name, data);
    assert.deepEqual(readEvent(valid, name)?.data, data);
    for (const invalid of [
      null,
      undefined,
      [],
      {},
      { ...valid, data: null },
      { ...valid, occurredAtUtc: "invalid-date" },
    ]) {
      assert.equal(readEvent(invalid, name), null);
    }
    for (const key of Object.keys(data)) {
      const missing = { ...data };
      delete missing[key];
      assert.equal(readEvent(envelope(name, missing), name), null);
      const invalidValues =
        typeof data[key] === "number"
          ? [-1, 0.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, "1"]
          : [null, [], "not-a-uuid"];
      for (const value of invalidValues) {
        assert.equal(
          readEvent(envelope(name, { ...data, [key]: value }), name),
          null
        );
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
    assert.equal(
      readEvent(envelope(name, { unreadCount: 0, notification }), name),
      null
    );
  }
});

test("notificationRoute validates safe internal routes and preserves hash/search", () => {
  assert.equal(notificationRoute("/sharing/post-1"), "/sharing/post-1");
  assert.equal(
    notificationRoute("/sharing/post-1#comment-123"),
    "/sharing/post-1#comment-123"
  );
  assert.equal(notificationRoute("/schedule?id=456"), "/schedule?id=456");
  assert.equal(notificationRoute("/admin?tab=reports"), "/admin?tab=reports");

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
  assert.equal(
    readEvent({ ...validEvent, version: 2 }, "notification.created"),
    null
  );

  // Invalid eventId
  assert.equal(
    readEvent({ ...validEvent, eventId: "not-a-uuid" }, "notification.created"),
    null
  );

  // Negative unread count
  assert.equal(
    readEvent(
      { ...validEvent, data: { ...validEvent.data, unreadCount: -1 } },
      "notification.created"
    ),
    null
  );
});

test("room synchronization retries a transient failure and refreshes after the join is acknowledged", async ({
  mock,
}) => {
  mock.timers.enable({ apis: ["setTimeout"] });
  const group = { kind: "Content", id, count: 1 };
  let attempts = 0;
  const invoke = mock.fn(async () => {
    if (++attempts === 1) throw new Error("RATE_LIMITED");
    await acknowledgement;
  });
  let acknowledge;
  const acknowledgement = new Promise((resolve) => {
    acknowledge = resolve;
  });
  const onJoined = mock.fn();
  const onWarn = mock.fn();
  const onSynchronized = mock.fn();
  const sync = createGroupSynchronizer({
    connection: { state: HubConnectionState.Connected, invoke },
    getGroups: () => new Map([[`Content:${id}`, group]]),
    isActive: () => true,
    onJoined,
    onWarn,
    onSynchronized,
  });

  const flush = () => new Promise(setImmediate);
  sync.sync();
  mock.timers.tick(150);
  await flush();
  assert.equal(onWarn.mock.callCount(), 1);
  assert.equal(onJoined.mock.callCount(), 0);

  mock.timers.tick(999);
  await flush();
  assert.equal(invoke.mock.callCount(), 1);
  mock.timers.tick(1);
  mock.timers.tick(150);
  await flush();
  assert.equal(invoke.mock.callCount(), 2);
  assert.deepEqual(invoke.mock.calls[1].arguments, ["SubscribeContent", id]);
  assert.equal(onJoined.mock.callCount(), 0);

  acknowledge();
  await flush();
  assert.deepEqual(onJoined.mock.calls[0].arguments, [group]);
  assert.equal(onSynchronized.mock.callCount(), 1);
  sync.reset();
});

function* elements(node) {
  if (Array.isArray(node)) {
    for (const child of node) yield* elements(child);
  } else if (node && typeof node === "object" && "props" in node) {
    yield node;
    yield* elements(node.props.children);
  }
}

test("an open comment edit submits the version captured when editing started", async () => {
  const comment = {
    id,
    authorUserId: id,
    bodyMarkdown: "Original text",
    status: "Active",
    version: 1,
  };
  const mutateAsync = async (action) => {
    submitted = action;
  };
  let submitted;
  const state = [];
  let stateIndex = 0;
  const dependencies = {
    react: {
      useEffect() {},
      useRef: (current) => ({ current }),
      useState(initial) {
        const index = stateIndex++;
        if (!(index in state)) state[index] = initial;
        return [
          state[index],
          (value) => {
            state[index] = value;
          },
        ];
      },
    },
    "@/components/ui/button": { Button: "button" },
    "@/components/ui/input": { Textarea: "textarea" },
    "@/components/ui/dropdown": { Dropdown: "div" },
    "@/features/sharing": { MarkdownViewer: "div" },
    "@/core/session/session.store": {
      useSessionStore: (select) => select({ user: { id, roles: ["Member"] } }),
    },
    "../hooks/use-social": {
      useComments: () => ({ data: { pages: [{ items: [comment] }] } }),
      useCommentMutation: () => ({ reset() {}, mutateAsync }),
    },
    "./SocialFeedback": { LoadMore: "div", SocialError: "div" },
    "../realtime/RealtimeProvider": { useRealtimeGroup() {} },
    "@/components/ui/user-avatar": { UserAvatar: "div" },
  };
  const { CommentPanel } = loadModule(
    "../src/features/social/components/CommentPanel.tsx",
    (name) => dependencies[name] ?? require(name)
  );

  const panel = CommentPanel({ contentId: id, canWrite: true });
  const row = [...elements(panel)].find(
    ({ props }) => props.comment === comment
  );
  assert.ok(row);
  state.length = 0;
  const renderRow = (current) => {
    stateIndex = 0;
    return [...elements(row.type({ ...row.props, comment: current }))];
  };
  const edit = renderRow(comment).find(
    ({ props }) => props.children === "Edit"
  );
  assert.ok(edit);
  edit.props.onClick();

  const latest = {
    ...comment,
    bodyMarkdown: "Changed in another tab",
    version: 2,
  };
  const form = renderRow(latest).find(
    ({ props }) => props.label === "Edit comment"
  );
  assert.ok(form);
  assert.equal(form.props.initial, comment.bodyMarkdown);
  await form.props.submit("My draft");
  assert.deepEqual(submitted, {
    action: "edit",
    id,
    body: "My draft",
    version: 1,
  });
});
