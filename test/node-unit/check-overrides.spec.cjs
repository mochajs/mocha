/**
 * Tests for `scripts/check-overrides.sh`.
 */

"use strict";

const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

/** Path of the script under test. */
const script = path.join(
  __dirname,
  "..",
  "..",
  "scripts",
  "check-overrides.sh",
);

describe("check-overrides.sh", function () {
  /** Temporary directory holding the fixture manifest and lockfile. */
  let dir;

  /**
   * Writes a manifest and a lockfile, then runs the script against them.
   * @param {Object} [overrides] - `overrides` field of the manifest
   * @param {string[]} [installed] - Package paths listed in the lockfile
   * @returns {import("node:child_process").SpawnSyncReturns<string>}
   */
  function run(overrides, installed = []) {
    const packages = Object.fromEntries(
      ["", ...installed].map((key) => [key, {}]),
    );
    fs.writeFileSync(
      path.join(dir, "package.json"),
      JSON.stringify({ overrides }),
    );
    fs.writeFileSync(
      path.join(dir, "package-lock.json"),
      JSON.stringify({ packages }),
    );
    return spawnSync("sh", [script, dir], { encoding: "utf8" });
  }

  before(function () {
    // the script needs `sh` and `jq`, and lint only runs on Linux in CI
    if (process.platform === "win32") {
      this.skip();
    }
  });

  beforeEach(function () {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "mocha-overrides-"));
  });

  afterEach(function () {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  it("should pass without overrides", function () {
    expect(run().status, "to be", 0);
  });

  it("should pass when the overridden package is installed", function () {
    expect(run({ a: "^1" }, ["node_modules/a"]).status, "to be", 0);
  });

  it("should fail when the overridden package is not installed", function () {
    expect(run({ a: "^1" }).status, "to be", 1);
  });

  it("should name only the unused override", function () {
    const { stderr } = run({ a: "^1", b: "^1" }, ["node_modules/a"]);
    expect(stderr.trim().split("\n").slice(1), "to equal", ["b"]);
  });

  it("should find a nested package", function () {
    const installed = ["node_modules/a/node_modules/b"];
    expect(run({ b: "^1" }, installed).status, "to be", 0);
  });

  it("should match a scoped name with a version selector", function () {
    const installed = ["node_modules/@s/a"];
    expect(run({ "@s/a@^1": "^1.1" }, installed).status, "to be", 0);
  });

  it("should not match a package whose name only ends the same", function () {
    expect(run({ a: "^1" }, ["node_modules/@s/a"]).status, "to be", 1);
  });
});
