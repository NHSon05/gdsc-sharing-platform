import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { runInThisContext } from "node:vm";

const require = createRequire(import.meta.url);
const ts = require("typescript");
const path = fileURLToPath(
  new URL(
    "../src/features/member-management/utils/member-directory-params.ts",
    import.meta.url
  )
);
const compiled = ts.transpileModule(readFileSync(path, "utf8"), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const mod = { exports: {} };
const stub = () => ({ memberDirectoryRoles: ["Lead", "SubLead", "Member"] });
runInThisContext(`(function(require,module,exports){${compiled}\n})`, {
  filename: path,
})(stub, mod, mod.exports);
const { parseDirectoryParams, groupByDepartment } = mod.exports;

test("keeps valid directory filters from the URL", () => {
  const q = parseDirectoryParams(
    new URLSearchParams("generation=8&role=Lead&department=software&page=3")
  );
  assert.deepEqual(q, {
    generation: 8,
    role: "Lead",
    department: "software",
    page: 3,
    pageSize: 100,
  });
});

test("drops untrusted or malformed directory filters", () => {
  const q = parseDirectoryParams(
    new URLSearchParams("generation=-1&role=Admin&department=../x&page=abc")
  );
  assert.deepEqual(q, {
    generation: undefined,
    role: undefined,
    department: undefined,
    page: 1,
    pageSize: 100,
  });
});

const member = (id, ...positions) => ({
  id,
  displayName: id,
  avatarUrl: null,
  memberships: [
    {
      generation: { id: "g7", number: 7, name: "Gen 7" },
      positions: positions.map(([slug, name]) => ({
        role: "Member",
        department: {},
        groupDepartment: { slug, name },
      })),
    },
  ],
});

test("groups members by department with Lead first and department order after", () => {
  const a = member("a", ["backend", "Backend"]);
  const b = member("b", ["lead", "Ban Lead"], ["frontend", "Frontend"]);
  const c = member("c", ["frontend", "Frontend"]);
  const sections = groupByDepartment([a, b, c], ["frontend", "backend"]);
  assert.deepEqual(
    sections.map((s) => [s.slug, s.members.map((m) => m.id)]),
    [
      ["lead", ["b"]],
      ["frontend", ["b", "c"]],
      ["backend", ["a"]],
    ]
  );
});
