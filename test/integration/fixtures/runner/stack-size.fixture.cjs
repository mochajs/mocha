"use strict";

// No hooks anywhere on purpose. Without a fresh stack between tests, files
// shaped like this overflow partway through and still exit 0.

describe("many suites", function () {
  for (let i = 0; i < 2000; i++) {
    describe(`suite ${i}`, function () {
      it(`test ${i}`, function () {});
    });
  }
});

describe("many tests", function () {
  for (let i = 0; i < 5000; i++) {
    it(`test ${i}`, function () {});
  }
});
