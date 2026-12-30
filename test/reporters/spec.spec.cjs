"use strict";

var sinon = require("sinon");
var Test = require("../../").Test;
var events = require("../../").Runner.constants;
var helpers = require("./helpers.cjs");
var reporters = require("../../").reporters;

var Base = reporters.Base;
var Spec = reporters.Spec;
var createMockRunner = helpers.createMockRunner;
var makeRunReporter = helpers.createRunReporterFunction;

var EVENT_SUITE_BEGIN = events.EVENT_SUITE_BEGIN;
var EVENT_TEST_FAIL = events.EVENT_TEST_FAIL;
var EVENT_TEST_PASS = events.EVENT_TEST_PASS;
var EVENT_TEST_PENDING = events.EVENT_TEST_PENDING;

describe("Spec reporter", function () {
  var runReporter = makeRunReporter(Spec);
  var expectedTitle = "expectedTitle";
  var noop = function () {};

  beforeEach(function () {
    sinon.stub(Base, "useColors").value(false);
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("event handlers", function () {
    describe("on 'suite' event", function () {
      it("should return title", async function () {
        var suite = {
          title: expectedTitle,
        };
        var runner = createMockRunner(
          "suite",
          EVENT_SUITE_BEGIN,
          null,
          null,
          suite,
        );
        var options = {};
        var { stdout } = await runReporter({ epilogue: noop }, runner, options);
        sinon.restore();

        var expectedArray = [expectedTitle + "\n"];
        expect(stdout, "to equal", expectedArray);
      });
    });

    describe("on 'pending' event", function () {
      it("should return title", async function () {
        var suite = {
          title: expectedTitle,
        };
        var runner = createMockRunner(
          "pending test",
          EVENT_TEST_PENDING,
          null,
          null,
          suite,
        );
        var options = {};
        var { stdout } = await runReporter({ epilogue: noop }, runner, options);
        sinon.restore();

        var expectedArray = ["  - " + expectedTitle + "\n"];
        expect(stdout, "to equal", expectedArray);
      });
    });

    describe("on 'pass' event", function () {
      for (const [retry, duration, suffix] of [
        [0, 1, ""],
        [1, 1, " (retry x1)"],
        [2, 3, " (3ms) (retry x2)"],
      ]) {
        it(`should format a pass with currentRetry() = ${retry}`, async function () {
          const test = new Test(expectedTitle, noop);
          test.retries(5);
          test.currentRetry(retry);
          test.slow(2);
          test.duration = duration;
          const runner = createMockRunner(
            "pass",
            EVENT_TEST_PASS,
            null,
            null,
            test,
          );
          const { stdout } = await runReporter({ epilogue: noop }, runner, {});
          expect(stdout, "to equal", [
            `  ${Base.symbols.ok} ${expectedTitle}${suffix}\n`,
          ]);
        });
      }

      describe("when test speed is slow", function () {
        it("should return expected tick, title, and duration", async function () {
          var expectedDuration = 2;
          var test = {
            title: expectedTitle,
            duration: expectedDuration,
            currentRetry: () => 0,
            slow: function () {
              return 1;
            },
          };
          var runner = createMockRunner(
            "pass",
            EVENT_TEST_PASS,
            null,
            null,
            test,
          );
          var options = {};
          var { stdout } = await runReporter(
            { epilogue: noop },
            runner,
            options,
          );
          sinon.restore();

          var expectedString =
            "  " +
            Base.symbols.ok +
            " " +
            expectedTitle +
            " (" +
            expectedDuration +
            "ms)" +
            "\n";
          expect(stdout[0], "to be", expectedString);
        });
      });

      describe("when test speed is fast", function () {
        it("should return expected tick, title without a duration", async function () {
          var expectedDuration = 1;
          var test = {
            title: expectedTitle,
            duration: expectedDuration,
            currentRetry: () => 0,
            slow: function () {
              return 2;
            },
          };
          var runner = createMockRunner(
            "pass",
            EVENT_TEST_PASS,
            null,
            null,
            test,
          );
          var options = {};
          var { stdout } = await runReporter(
            { epilogue: noop },
            runner,
            options,
          );
          sinon.restore();

          var expectedString =
            "  " + Base.symbols.ok + " " + expectedTitle + "\n";
          expect(stdout[0], "to be", expectedString);
        });
      });
    });

    describe("on 'fail' event", function () {
      it("should return title and function count", async function () {
        var functionCount = 1;
        var test = {
          title: expectedTitle,
        };
        var runner = createMockRunner(
          "fail",
          EVENT_TEST_FAIL,
          null,
          null,
          test,
        );
        var options = {};
        var { stdout } = await runReporter({ epilogue: noop }, runner, options);
        sinon.restore();

        var expectedArray = [
          "  " + functionCount + ") " + expectedTitle + "\n",
        ];
        expect(stdout, "to equal", expectedArray);
      });
    });
  });
});
