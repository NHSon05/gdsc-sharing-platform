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
const { parseDirectoryParams, buildMemberTree } = mod.exports;

test("keeps valid directory filters from the URL", () => {
  const q = parseDirectoryParams(new URLSearchParams("generation=8&page=3"));
  assert.deepEqual(q, {
    generation: 8,
    page: 3,
    pageSize: 100,
  });
});

test("drops malformed filters and the removed role/department params", () => {
  const q = parseDirectoryParams(
    new URLSearchParams("generation=-1&role=Lead&department=ai&page=abc")
  );
  assert.deepEqual(q, {
    generation: undefined,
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
      positions: positions.map(([slug, role]) => ({
        role,
        department: { slug, name: slug.toUpperCase() },
        groupDepartment: { slug, name: slug },
      })),
    },
  ],
});

test("builds Community Lead → department Lead → Vice Lead → Members", () => {
  const chief = member("chief", ["community", "Lead"]);
  // One person leads backend and is vice lead of frontend.
  const both = member("both", ["backend", "Lead"], ["frontend", "SubLead"]);
  const feLead = member("feLead", ["frontend", "Lead"]);
  const dev = member("dev", ["backend", "Member"]);
  const tree = buildMemberTree(
    [chief, both, feLead, dev],
    ["frontend", "backend"]
  );

  assert.deepEqual(
    tree.root.map((m) => m.id),
    ["chief"]
  );
  assert.deepEqual(
    tree.branches.map((b) => [
      b.slug,
      b.leads.map((m) => m.id),
      b.viceLeads.map((m) => m.id),
      b.members.map((m) => m.id),
    ]),
    [
      ["frontend", ["feLead"], ["both"], []],
      ["backend", ["both"], [], ["dev"]],
    ]
  );
});

test("a search deep link selects one member and resets unrelated filters", () => {
  const memberId = "003b6c96-e61f-46bf-a124-c46789c84873";
  assert.deepEqual(
    parseDirectoryParams(
      new URLSearchParams({ memberId, generation: "2", page: "3" })
    ),
    { memberId, page: 1, pageSize: 100 }
  );
  assert.equal(
    parseDirectoryParams(new URLSearchParams("memberId=bad")).memberId,
    undefined
  );
});
