import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInThisContext } from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const source = (path) =>
  readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8");

// Exercise the real hooks without mounting React or making network requests.
function loadModule(path, dependencies = {}) {
  const compiled = ts.transpileModule(source(path), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const loaded = { exports: {} };
  const localRequire = (name) => {
    assert.ok(
      Object.hasOwn(dependencies, name),
      `Unexpected dependency: ${name}`
    );
    return dependencies[name];
  };
  runInThisContext(`(function(require,module,exports){${compiled}\n})`, {
    filename: path,
  })(localRequire, loaded, loaded.exports);
  return loaded.exports;
}

const keys = loadModule("features/sharing/queries/sharing.keys.ts");
const api = Object.fromEntries(
  ["getSchedulesApi", "getMineSchedulesApi", "getAdminSchedulesApi"].map(
    (name) => [name, (params, signal) => ({ name, params, signal })]
  )
);
const hooks = loadModule("features/sharing/hooks/use-schedules-query.ts", {
  "@tanstack/react-query": { useQuery: (options) => options },
  "../api/sharing-schedule.api": api,
  "../queries/sharing.keys": keys,
});

for (const [hookName, apiName, keyName] of [
  ["useSchedulesQuery", "getSchedulesApi", "list"],
  ["useMineSchedulesQuery", "getMineSchedulesApi", "mineList"],
  ["useAdminSchedulesQuery", "getAdminSchedulesApi", "adminList"],
]) {
  test(`${hookName} keeps foreground fallback polling and focus refresh`, () => {
    const params = { pageSize: 3 };
    const options = hooks[hookName](params);
    assert.equal(options.refetchInterval, 10_000);
    assert.equal(options.refetchIntervalInBackground, false);
    assert.equal(options.refetchOnWindowFocus, true);
    assert.equal(options.staleTime, 5_000);
    assert.deepEqual(
      options.queryKey,
      keys.sharingKeys.schedules[keyName](params)
    );
    const { signal } = new AbortController();
    assert.deepEqual(options.queryFn({ signal }), {
      name: apiName,
      params,
      signal,
    });
  });

  test(`${hookName} preserves interval and enabled overrides`, () => {
    for (const refetchInterval of [60_000, false]) {
      const options = hooks[hookName](undefined, {
        refetchInterval,
        enabled: false,
      });
      assert.equal(options.refetchInterval, refetchInterval);
      assert.equal(options.refetchIntervalInBackground, false);
      assert.equal(options.enabled, false);
    }
  });
}

test("recent sessions expire exactly 24 hours after the end, newest first", () => {
  const { recentSessions } = loadModule("components/home/recent-sessions.ts");
  const now = new Date("2026-12-15T12:00:00Z");
  const ended = { status: "Ongoing", endsAtUtc: "2026-12-15T19:00:00+07:00" };
  const recent = { status: "Completed", endsAtUtc: "2026-12-14T12:00:00.001Z" };
  assert.deepEqual(
    recentSessions(
      [
        { ...recent, endsAtUtc: "2026-12-14T12:00:00Z" },
        recent,
        { ...ended, status: "Cancelled" },
        { ...ended, status: "Draft" },
        { ...ended, endsAtUtc: "2026-12-15T12:00:01Z" },
        ended,
      ],
      now
    ),
    [ended, recent]
  );
});

test("a session stops being live at its scheduled end even if still marked ongoing", () => {
  const { getScheduleRealtimeState } = loadModule(
    "features/sharing/hooks/use-schedule-realtime.ts",
    { react: {}, "@/core/i18n/i18n.context": {} }
  );
  const session = {
    status: "Ongoing",
    startsAtUtc: "2026-12-15T10:00:00Z",
    endsAtUtc: "2026-12-15T12:00:00Z",
  };
  const end = Date.parse(session.endsAtUtc);
  assert.equal(
    getScheduleRealtimeState(session, new Date(end - 1)).isLive,
    true
  );
  assert.equal(getScheduleRealtimeState(session, new Date(end)).isPast, true);
});

test("homepage requests three upcoming schedules and conditionally loads recent sessions", () => {
  const path = "components/home/HomeSidebar.tsx";
  const file = ts.createSourceFile(
    path,
    source(path),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  const calls = [];
  function visit(node) {
    if (
      ts.isCallExpression(node) &&
      ts.isIdentifier(node.expression) &&
      node.expression.text === "useSchedulesQuery"
    )
      calls.push(node);
    ts.forEachChild(node, visit);
  }
  visit(file);
  assert.equal(calls.length, 2);
  function numericProperty(node, name) {
    assert.ok(node && ts.isObjectLiteralExpression(node));
    const property = node.properties.find(
      (item) =>
        ts.isPropertyAssignment(item) &&
        ts.isIdentifier(item.name) &&
        item.name.text === name
    );
    assert.ok(property && ts.isNumericLiteral(property.initializer));
    return Number(property.initializer.text);
  }
  assert.equal(numericProperty(calls[0].arguments[0], "pageSize"), 3);
  assert.match(
    calls[1].arguments[1].getText(file),
    /enabled: query.isSuccess && upcoming.length < 3/
  );
  const interval = numericProperty(calls[0].arguments[1], "refetchInterval");
  assert.equal(interval, 60_000);
  assert.equal(
    hooks.useSchedulesQuery({ pageSize: 3 }, { refetchInterval: interval })
      .refetchInterval,
    60_000
  );
});
