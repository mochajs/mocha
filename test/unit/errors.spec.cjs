"use strict";

var errors = require("../../lib/errors.js");
var { constants } = require("../../lib/error-constants.js");
const sinon = require("sinon");
const { createNoFilesMatchPatternError } = require("../../lib/errors.js");

describe("Errors", function () {
  afterEach(function () {
    sinon.restore();
  });

  var message = "some message";

  describe("createInvalidReporterError()", function () {
    it("should include expected code in thrown reporter errors", function () {
      expect(
        errors.createInvalidReporterError(message, "badReporter"),
        "to satisfy",
        {
          message,
          code: "ERR_MOCHA_INVALID_REPORTER",
          reporter: "badReporter",
        },
      );
    });

    it("should keep the original error as cause when given one", function () {
      var cause = new Error("bad weirdness");
      expect(
        errors.createInvalidReporterError(message, "badReporter", cause),
        "to have property",
        "cause",
        cause,
      );
    });
  });

  describe("createInvalidInterfaceError()", function () {
    it("should include expected code in thrown interface errors", function () {
      expect(
        errors.createInvalidInterfaceError(message, "badUi"),
        "to satisfy",
        {
          message,
          code: "ERR_MOCHA_INVALID_INTERFACE",
          interface: "badUi",
        },
      );
    });
  });

  describe("createForbiddenExclusivityError()", function () {
    describe("when Mocha instance is running in a worker process", function () {
      it("should output a message regarding incompatibility", function () {
        var mocha = { isWorker: true };
        expect(
          errors.createForbiddenExclusivityError(mocha, {}),
          "to satisfy",
          {
            message: /parallel/,
            code: constants.FORBIDDEN_EXCLUSIVITY,
          },
        );
      });
    });

    describe("when Mocha instance is not running in a worker process", function () {
      it("should output a message regarding --forbid-only", function () {
        var mocha = {};
        expect(
          errors.createForbiddenExclusivityError(mocha, {}),
          "to satisfy",
          {
            message: /--forbid-only/,
            code: constants.FORBIDDEN_EXCLUSIVITY,
          },
        );
      });
    });
  });

  describe("createUnparsableFileError()", function () {
    it("should include expected code in thrown unparsable file errors", function () {
      expect(
        errors.createUnparsableFileError(message, "badFilePath"),
        "to satisfy",
        {
          message,
          code: "ERR_MOCHA_UNPARSABLE_FILE",
        },
      );
    });
  });

  describe("createInvalidExceptionError()", function () {
    it("should keep a primitive value", function () {
      expect(
        errors.createInvalidExceptionError(message, "oops"),
        "to satisfy",
        {
          message,
          code: "ERR_MOCHA_INVALID_EXCEPTION",
          valueType: "string",
          value: "oops",
        },
      );
    });

    [1n, { n: 1n }].forEach(function (value) {
      it(`should be serializable when given a ${typeof value}`, function () {
        const err = errors.createInvalidExceptionError(message, value);
        expect(JSON.parse(JSON.stringify(err)), "to equal", {
          code: "ERR_MOCHA_INVALID_EXCEPTION",
          valueType: typeof value,
        });
      });
    });
  });

  describe("isMochaError()", function () {
    describe("when provided an Error object having a known Mocha error code", function () {
      it("should return true", function () {
        expect(
          errors.isMochaError(createNoFilesMatchPatternError("derp")),
          "to be true",
        );
      });
    });

    describe("when provided an Error object with a non-Mocha error code", function () {
      it("should return false", function () {
        const err = new Error();
        err.code = "ENOTEA";
        expect(errors.isMochaError(err), "to be false");
      });
    });

    describe("when provided a non-error", function () {
      it("should return false", function () {
        expect(errors.isMochaError(), "to be false");
      });
    });
  });
});
