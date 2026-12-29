"use strict";
var sinon = require("sinon");
var Mocha = require("../../lib/mocha.cjs");
var Hook = Mocha.Hook;
var Runnable = Mocha.Runnable;

describe("Hook", function () {
  var hook;

  beforeEach(function () {
    hook = new Hook("Some hook", function () {});
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("error", function () {
    it("should set the hook._error", function () {
      var expectedError = new Error("Expected error");
      hook.error(expectedError);
      expect(hook._error, "to be", expectedError);
    });
    it("should get the hook._error when called without arguments", function () {
      var expectedError = new Error("Expected error");
      hook._error = expectedError;
      expect(hook.error(), "to be", expectedError);
    });

    ["beforeAll", "afterAll"].forEach(function (name) {
      it(`should throw when set in a "${name}" hook`, function () {
        const suite = new Mocha.Suite("Some suite");
        const suiteHook = suite[name](function () {});
        const cause = new Error("Expected error");
        expect(() => suiteHook.error(cause), "to throw", {
          code: "ERR_MOCHA_TEST_ERROR_IN_SUITE_HOOK",
          cause,
        });
      });
    });

    ["beforeEach", "afterEach"].forEach(function (name) {
      it(`should set the hook._error in a "${name}" hook`, function () {
        const suite = new Mocha.Suite("Some suite");
        const testHook = suite[name](function () {});
        const expectedError = new Error("Expected error");
        testHook.error(expectedError);
        expect(testHook.error(), "to be", expectedError);
      });
    });
  });

  describe("reset", function () {
    it("should call Runnable.reset", function () {
      var runnableResetStub = sinon.stub(Runnable.prototype, "reset");
      hook.reset();
      expect(runnableResetStub, "was called once");
    });

    it("should reset the error state", function () {
      hook.error(new Error("Expected error for test"));
      hook.reset();
      expect(hook.error(), "to be undefined");
    });
  });
});
