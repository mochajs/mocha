"use strict";

// Run with a --grep that only matches the last suite and the last test, so
// Mocha skips past everything else. Moving to the next one without a fresh
// stack overflows at these sizes and still exits 0.

describe("many suites", function () {
  for (let i = 0; i < 5000; i++) {
    describe(`suite ${i}`, function () {
      it(`test ${i}`, function () {});
    });
  }
});

describe("many tests", function () {
  for (let i = 0; i < 10000; i++) {
    it(`test ${i}`, function () {});
  }
});
