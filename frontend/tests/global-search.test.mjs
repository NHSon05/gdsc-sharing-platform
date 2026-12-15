import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

test("debouncing cancels earlier searches and clears the timer on unmount", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const changes = [];
  let cleanup;
  const react = {
    useState: (initial) => [initial, (value) => changes.push(value)],
    useEffect: (effect) => {
      cleanup?.();
      cleanup = effect();
    },
  };
  const source = readFileSync(
    new URL("../src/hooks/use-debounce.ts", import.meta.url),
    "utf8"
  );
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  });
  const hooks = {};
  new Function("require", "exports", outputText)(() => react, hooks);
  for (const term of ["ng", "ngu", "nguyen"]) {
    hooks.useDebounce(term, 300);
    t.mock.timers.tick(100);
  }
  t.mock.timers.tick(199);
  assert.deepEqual(changes, []);
  t.mock.timers.tick(1);
  assert.deepEqual(changes, ["nguyen"]);
  hooks.useDebounce("other", 300);
  cleanup();
  t.mock.timers.tick(300);
  assert.deepEqual(changes, ["nguyen"]);
});
