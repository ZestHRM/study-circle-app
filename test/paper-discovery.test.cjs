const { test } = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("fs"),
  vm = require("vm"),
  ts = require("../../api/node_modules/typescript");
const moduleExport = { exports: {} };
vm.runInNewContext(
  ts.transpileModule(
    fs.readFileSync("src/services/paper-discovery.ts", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText,
  {
    module: moduleExport,
    exports: moduleExport.exports,
    URLSearchParams,
    require: () => ({ request: async (path, options) => ({ path, options }) }),
  },
);
const s = moduleExport.exports;
test("old API, disabled flags, and removed or preview membership fail closed", () => {
  for (const v of [
    null,
    {},
    {
      version: 1,
      access: "invitation",
      capabilities: { examAnalysis: true, sharedResources: true },
    },
    {
      version: 1,
      access: "none",
      capabilities: { examAnalysis: true, sharedResources: true },
    },
  ])
    assert.equal(s.examPreparationEnabled(v, true), false);
  assert.equal(
    s.examPreparationEnabled({
      version: 1,
      capabilities: { examAnalysis: true },
    }),
    true,
  );
});
test("evidence navigation preserves exam, syllabus, range and scope with escaped parameters and no credentials", () => {
  const q = new URLSearchParams(
    s.paperFrequencyParams({
      source: "circle",
      circleId: 10,
      subjectId: "dbms",
      exam: "DBMS & SQL",
      syllabus: "v2",
      session: "May",
      fromYear: 2021,
      toYear: 2025,
      token: "secret",
    }),
  );
  assert.equal(q.get("exam"), "DBMS & SQL");
  assert.equal(q.get("circleId"), "10");
  assert.equal(q.get("fromYear"), "2021");
  assert.equal(q.get("token"), null);
  const personal = new URLSearchParams(
    s.paperFrequencyParams({
      source: "personal",
      subjectId: "201",
      circleId: 10,
      exam: "DBMS",
      syllabus: "v1",
    }),
  );
  assert.equal(personal.has("circleId"), false);
});
test("native paper list requests published originals only; detail uses current account", async () => {
  const x = await s.PaperDiscovery.list("account", "10", "subject", 1);
  assert.match(x.path, /drafts=false/);
  assert.equal(x.options.token, "account");
  const y = await s.PaperDiscovery.get("new-account", "20", "paper");
  assert.equal(y.path, "/pilot/circles/20/papers/paper");
  assert.equal(y.options.token, "new-account");
});
