"use strict";

const path = require("node:path");
const { collectCacheKeysToDelete } = require("../../../lib/cli/watch-run.js");

describe("watch-run", function () {
  describe("collectCacheKeysToDelete()", function () {
    it("includes watched files and their transitive unwatched dependents", function () {
      const libA = "/project/lib-a/index.js";
      const libB = "/project/lib-b/index.js";
      const testMain = "/project/test/main.js";
      const unrelated = "/project/lib-c/helper.js";

      const modA = { id: libA, children: [] };
      const modB = { id: libB, children: [modA] };
      const modUnrelated = { id: unrelated, children: [] };
      const modTest = { id: testMain, children: [modB, modUnrelated] };

      const cache = {
        [libA]: modA,
        [libB]: modB,
        [testMain]: modTest,
        [unrelated]: modUnrelated,
      };

      const keys = collectCacheKeysToDelete([libA], cache);
      expect(
        Array.from(keys).sort(),
        "to equal",
        [libB, libA, testMain].sort(),
      );
    });

    it("handles circular dependencies without infinite recursion", function () {
      const fileA = "/project/a.js";
      const fileB = "/project/b.js";
      const modA = { id: fileA, children: [] };
      const modB = { id: fileB, children: [modA] };
      modA.children.push(modB);

      const cache = {
        [fileA]: modA,
        [fileB]: modB,
      };

      const keys = collectCacheKeysToDelete([fileA], cache);
      expect(Array.from(keys).sort(), "to equal", [fileA, fileB]);
    });

    it("does not invalidate Mocha internal modules as transitive dependents", function () {
      const testFile = "/project/test/main.js";
      const mochaFile = path.resolve(__dirname, "../../../lib/mocha.cjs");

      const modTest = { id: testFile, children: [] };
      const modMocha = { id: mochaFile, children: [modTest] };

      const cache = {
        [testFile]: modTest,
        [mochaFile]: modMocha,
      };

      const keys = collectCacheKeysToDelete([testFile], cache);
      expect(Array.from(keys), "to equal", [testFile]);
    });

    it("resolves cache keys by module identity when id differs from cache key", function () {
      const childFile = "/project/dep.js";
      const entryFile = "/project/entry.js";

      const modChild = { id: childFile, children: [] };
      const modEntry = { id: ".", children: [modChild] };

      const cache = {
        [childFile]: modChild,
        [entryFile]: modEntry,
      };

      const keys = collectCacheKeysToDelete([childFile], cache);
      expect(Array.from(keys).sort(), "to equal", [childFile, entryFile]);
    });
  });
});
