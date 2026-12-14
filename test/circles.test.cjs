const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("../../api/node_modules/typescript");
const fs = require("fs");
const vm = require("vm");
function load(file, mocks = {}) {
  const module = { exports: {} };
  const result = ts.transpileModule(fs.readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
    reportDiagnostics: true,
  });
  assert.equal(result.diagnostics.length, 0);
  vm.runInNewContext(result.outputText, {
    module,
    exports: module.exports,
    URL,
    require(id) {
      if (id in mocks) return mocks[id];
      throw Error("Unmocked " + id);
    },
  });
  return module.exports;
}
const service = load("src/services/circles-service.ts", {
  "./api-client": { request: async (path, options) => ({ path, options }) },
});
test("missing or malformed server flags fail closed and invitation preview is not membership", () => {
  for (const value of [
    null,
    {},
    {
      version: 1,
      access: "invitation",
      capabilities: { sharedResources: true },
    },
  ])
    assert.equal(service.sharedCircle(value), false);
  assert.equal(
    service.enabledCircles({ version: 1, navigation: { myCircles: "true" } }),
    false,
  );
  assert.equal(
    service.sharedCircle({
      version: 1,
      access: "member",
      capabilities: { sharedResources: true },
    }),
    true,
  );
});
test("IDs reject injected paths and unsafe values", () => {
  for (const v of ["../1", "1?token=secret", "0", "9007199254740993", ["1"]])
    assert.equal(service.circleId(v), undefined);
  assert.equal(service.circleId("302"), "302");
});
test("warm and cold invitation rewriting carries no bearer codes", () => {
  const { redirectSystemPath } = load("src/app/+native-intent.tsx");
  for (const initial of [true, false]) {
    assert.equal(
      redirectSystemPath({
        path: "studycircleai://circles/join?circle=302&token=secret",
        initial,
      }),
      "/circles/join?circle=302",
    );
    assert.equal(
      redirectSystemPath({
        path: "https://usestudycircle.ai/study-circles/join/pilot?circle=302",
        initial,
      }),
      "/circles/join?circle=302",
    );
  }
});
test("join uses current account credential and existing idempotent acceptance endpoint", async () => {
  const response = await service.CirclesService.join(
    "synthetic-account",
    "302",
  );
  assert.equal(response.path, "/pilot/circles/302/join");
  assert.equal(response.options.token, "synthetic-account");
  assert.equal(response.options.method, "POST");
});
test('native discovery rejects unsupported capability versions even when new feature bits are true',async()=>{const s=load('src/services/circles-service.ts',{'./api-client':{request:async()=>({version:2,capabilities:{catalogue:true,paidPractice:true,challenges:true}})}});assert.equal(await s.CirclesService.capabilities('account'),null);});
