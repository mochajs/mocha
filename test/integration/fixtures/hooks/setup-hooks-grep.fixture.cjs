"use strict";

const assert = require("node:assert");

// Run with --grep checked, so the other tests and suites get skipped on the way.
function armTickProbe() {
  const probe = { ticked: false };
  setImmediate(() => {
    probe.ticked = true;
  });
  return probe;
}

describe("an outer before hook with skipped tests in between", function () {
  let probe;
  before(function () {
    probe = armTickProbe();
  });

  it("is skipped", function () {});

  describe("a skipped suite", function () {
    it("is skipped too", function () {});
  });

  describe("nested", function () {
    it("checked: runs in the same turn as the test", function () {
      assert.strictEqual(probe.ticked, false);
    });
  });
});

describe("a promise rejected in an outer before hook with skipped tests in between", function () {
  let promise;
  before(function () {
    promise = Promise.reject(new Error("rejected in outer before"));
  });

  it("is skipped", function () {});

  describe("nested", function () {
    it("checked: can be handled in the test", function () {
      return promise.catch(function () {});
    });
  });
});
