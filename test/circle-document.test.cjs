const { test } = require("node:test");
const assert = require("node:assert/strict");
const ts = require("../../api/node_modules/typescript"),
  fs = require("fs"),
  vm = require("vm");
function setup(status = 200) {
  const files = new Set();
  let finish,
    cancelled = false;
  const task = new Promise((resolve) => {
    finish = resolve;
  });
  task.progress = () => task;
  task.cancel = () => {
    cancelled = true;
    return Promise.resolve();
  };
  const mock = {
    fs: {
      dirs: { CacheDir: "/synthetic" },
      exists: async (p) => files.has(p),
      unlink: async (p) => files.delete(p),
      ls: async () => ["circle-private-old.pdf", "personal.pdf"],
    },
    config: ({ path, trusty }) => {
      assert.equal(trusty, false);
      files.add(path);
      return {
        fetch: (method, url, headers) => {
          assert.match(url, /version=1/);
          assert.equal(headers.Authorization, "Bearer account");
          return task;
        },
      };
    },
  };
  const module = { exports: {} };
  vm.runInNewContext(
    ts.transpileModule(
      fs.readFileSync("src/services/circle-document.ts", "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          esModuleInterop: true,
          target: ts.ScriptTarget.ES2022,
        },
      },
    ).outputText,
    {
      module,
      exports: module.exports,
      Date,
      Math,
      Error,
      require: (id) =>
        id === "react-native-blob-util" ? mock : { endpoint: (p) => p },
    },
  );
  return {
    service: module.exports,
    files,
    finish: () => finish({ info: () => ({ status }) }),
    cancelled: () => cancelled,
  };
}
test("protected transfer has no persistent shared cache and close clears the file", async () => {
  const x = setup(),
    doc = x.service.openCircleDocument("account", "302", "id", 1, () => {});
  x.finish();
  const path = await doc.ready;
  assert.ok(x.files.has(path));
  await doc.close();
  assert.equal(x.files.size, 0);
  assert.ok(x.cancelled());
});
test("late completion after background/logout cannot reveal a document", async () => {
  const x = setup(),
    doc = x.service.openCircleDocument("account", "302", "id", 1, () => {});
  await doc.close();
  x.finish();
  await assert.rejects(doc.ready, /unavailable/);
  assert.equal(x.files.size, 0);
});
test("withdrawn or forbidden content is removed instead of displayed", async () => {
  const x = setup(404),
    doc = x.service.openCircleDocument("account", "302", "id", 1, () => {});
  x.finish();
  await assert.rejects(doc.ready, /unavailable/);
  assert.equal(x.files.size, 0);
});
