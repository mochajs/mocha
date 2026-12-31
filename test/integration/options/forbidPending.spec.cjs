"use strict";

var path = require("node:path").posix;
var helpers = require("../helpers.cjs");
var runMocha = helpers.runMocha;
var runMochaJSON = helpers.runMochaJSON;

describe("--forbid-pending", function () {
  var args = [];
  var pendingErrorMessage = "Pending test forbidden";

  before(function () {
    args = ["--forbid-pending"];
  });

  it("should succeed if there are only passed tests", function (done) {
    var fixture = path.join("options", "forbid-pending", "passed.fixture.js");
    runMochaJSON(fixture, args, function (err, res) {
      if (err) {
        return done(err);
      }
      expect(res, "to have passed");
      done();
    });
  });

  it("should fail if there are tests in suites marked skip", function (done) {
    var fixture = path.join(
      "options",
      "forbid-pending",
      "skip-suite.fixture.js",
    );
    var spawnOpts = { stdio: "pipe" };
    runMocha(
      fixture,
      args,
      function (err, res) {
        if (err) {
          return done(err);
        }
        expect(res, "to satisfy", {
          code: 1,
          output: new RegExp(pendingErrorMessage),
        });
        done();
      },
      spawnOpts,
    );
  });

  it("should fail if there is empty suite marked pending", function (done) {
    var fixture = path.join(
      "options",
      "forbid-pending",
      "skip-empty-suite.fixture.js",
    );
    var spawnOpts = { stdio: "pipe" };
    runMocha(
      fixture,
      args,
      function (err, res) {
        if (err) {
          return done(err);
        }
        expect(res, "to satisfy", {
          code: 1,
          output: new RegExp(pendingErrorMessage),
        });
        done();
      },
      spawnOpts,
    );
  });

  var forbidPendingFailureTests = {
    "should fail if there are tests marked skip": "skip.fixture.js",
    "should fail if there are pending tests": "pending.fixture.js",
    "should fail if tests call `skip()`": "this-skip.fixture.js",
    "should fail if beforeEach calls `skip()`":
      "beforeEach-this-skip.fixture.js",
    "should fail if before calls `skip()`": "before-this-skip.fixture.js",
  };

  Object.keys(forbidPendingFailureTests).forEach(function (title) {
    it(title, function (done) {
      var fixture = path.join(
        "options",
        "forbid-pending",
        forbidPendingFailureTests[title],
      );
      runMochaJSON(fixture, args, function (err, res) {
        if (err) {
          return done(err);
        }
        expect(res, "to have failed with error", pendingErrorMessage);
        expect(res.failures[0].err.code, "to be", "ERR_MOCHA_UNSUPPORTED");
        done();
      });
    });
  });
});
