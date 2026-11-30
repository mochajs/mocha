"use strict";

var runMocha = require("../helpers.cjs").runMocha;
var path = require("node:path");

describe("--reporter", function () {
  it("should work for ESM", function (done) {
    runMocha(
      "passing.fixture.cjs",
      [
        "--reporter",
        path.join(
          __dirname,
          "..",
          "fixtures",
          "options",
          "reporter-esm.fixture.js",
        ),
      ],
      function (err, res) {
        if (err) {
          return done(err);
        }
        expect(res, "to have passed");
        done();
      },
      "inherit",
    );
  });

  it("should report the original error when a reporter dependency is missing", function (done) {
    runMocha(
      "passing.fixture.cjs",
      [
        "--reporter",
        require.resolve("../../node-unit/cli/fixtures/bad-require.fixture.cjs"),
      ],
      function (err, res) {
        if (err) {
          return done(err);
        }
        expect(res, "to have failed");
        expect(res.output, "to contain", "ERROR:");
        expect(res.output, "to contain", "Cannot find module 'fake'");
        expect(res.output, "to contain", "bad-require.fixture.cjs");
        expect(res.output, "not to contain", "Could not load reporter");
        done();
      },
      "pipe",
    );
  });
});
