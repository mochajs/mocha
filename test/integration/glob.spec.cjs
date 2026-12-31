"use strict";

var exec = require("node:child_process").exec;
var path = require("node:path");
const fs = require("node:fs");
const os = require("node:os");
const { runMochaJSONAsync } = require("./helpers.cjs");

var node = '"' + process.execPath + '"';

describe("globbing", function () {
  describe("by the shell", function () {
    it("should find the first level test", function (done) {
      testGlob.shouldSucceed(
        "./*.js",
        function (results) {
          expect(
            results.stdout,
            "to contain",
            '["end",{"suites":1,"tests":1,"passes":1,"pending":0,"failures":0,',
          );
        },
        done,
      );
    });

    it("should not find a non-matching pattern", function (done) {
      testGlob.shouldFail(
        "./*-none.js",
        function (results) {
          expect(
            results.stderr,
            "to contain",
            'Error: No test files found: "./*-none.js"',
          );
        },
        done,
      );
    });

    it("should handle multiple non-matching patterns", function (done) {
      testGlob.shouldFail(
        "./*-none.js ./*-none-twice.js",
        function (results) {
          expect(results.stderr, "to contain", "Error: No test files found");
          expect(results.stderr, "not to contain", "*-none");
        },
        done,
      );
    });

    it("should handle both matching and non-matching patterns in the same command", function (done) {
      testGlob.shouldSucceed(
        "./*.js ./*-none.js",
        function (results) {
          expect(
            results.stdout,
            "to contain",
            '["end",{"suites":1,"tests":1,"passes":1,"pending":0,"failures":0,',
          );
          expect(
            results.stderr,
            "to contain",
            "Warning: Cannot find any files matching pattern",
          );
        },
        done,
      );
    });
  });

  describe("by Mocha", function () {
    it("should find the first level test", function (done) {
      testGlob.shouldSucceed(
        '"./*.js"',
        function (results) {
          expect(
            results.stdout,
            "to contain",
            '["end",{"suites":1,"tests":1,"passes":1,"pending":0,"failures":0,',
          );
        },
        done,
      );
    });

    it("should not find a non-matching pattern", function (done) {
      testGlob.shouldFail(
        '"./*-none.js"',
        function (results) {
          expect(
            results.stderr,
            "to contain",
            'Error: No test files found: "./*-none.js"',
          );
        },
        done,
      );
    });

    it("should handle multiple non-matching patterns", function (done) {
      testGlob.shouldFail(
        '"./*-none.js" "./*-none-twice.js"',
        function (results) {
          expect(results.stderr, "to contain", "Error: No test files found");
        },
        done,
      );
    });

    it("should handle both matching and non-matching patterns in the same command", function (done) {
      testGlob.shouldSucceed(
        '"./*.js" "./*-none.js"',
        function (results) {
          expect(
            results.stdout,
            "to contain",
            '["end",{"suites":1,"tests":1,"passes":1,"pending":0,"failures":0,',
          );
          expect(
            results.stderr,
            "to contain",
            "Warning: Cannot find any files matching pattern",
          );
        },
        done,
      );
    });

    describe("double-starred", function () {
      describe("directory symlinks", function () {
        let root;
        let pattern;

        before(function () {
          root = fs.mkdtempSync(path.join(os.tmpdir(), "mocha-glob-"));
          const target = path.join(root, "shared");
          const tests = path.join(root, "tests");
          fs.mkdirSync(path.join(target, "nested"), { recursive: true });
          fs.mkdirSync(tests);
          fs.writeFileSync(
            path.join(tests, "local.cjs"),
            'it("local", () => {});',
          );
          fs.writeFileSync(
            path.join(target, "nested", "linked.cjs"),
            'it("linked", () => {});',
          );
          fs.symlinkSync(
            target,
            path.join(tests, "link"),
            process.platform === "win32" ? "junction" : "dir",
          );
          pattern = path.join(tests, "**", "*.cjs");
        });

        after(function () {
          fs.rmSync(root, { recursive: true, force: true });
        });

        async function titles(...args) {
          const result = await runMochaJSONAsync(pattern, args);
          return result.tests.map((test) => test.title);
        }

        it("should not descend through a symlink by default", async function () {
          expect(await titles(), "to equal", ["local"]);
        });

        it("should descend through a symlink with --follow-symlinks", async function () {
          expect(await titles("--follow-symlinks"), "to equal", [
            "linked",
            "local",
          ]);
        });

        it("should let --no-follow-symlinks override the config file", async function () {
          const config = path.join(root, ".mocharc.json");
          fs.writeFileSync(config, JSON.stringify({ followSymlinks: true }));
          expect(
            await titles("--config", config, "--no-follow-symlinks"),
            "to equal",
            ["local"],
          );
        });
      });

      it("should find the tests on multiple levels", function (done) {
        testGlob.shouldSucceed(
          '"./**/*.js"',
          function (results) {
            expect(
              results.stdout,
              "to contain",
              '["end",{"suites":2,"tests":2,"passes":2,"pending":0,"failures":0,',
            );
          },
          done,
        );
      });

      it("should not find a non-matching pattern", function (done) {
        testGlob.shouldFail(
          '"./**/*-none.js"',
          function (results) {
            expect(
              results.stderr,
              "to contain",
              'Error: No test files found: "./**/*-none.js"',
            );
          },
          done,
        );
      });

      it("should handle both matching and non-matching patterns in the same command", function (done) {
        testGlob.shouldSucceed(
          '"./**/*.js" "./**/*-none.js"',
          function (results) {
            expect(
              results.stdout,
              "to contain",
              '["end",{"suites":2,"tests":2,"passes":2,"pending":0,"failures":0,',
            );
            expect(
              results.stderr,
              "to contain",
              "Warning: Cannot find any files matching pattern",
            );
          },
          done,
        );
      });
    });
  });
});

var testGlob = {
  shouldSucceed: execMochaWith(function shouldNotError(error) {
    if (error) {
      throw error;
    }
  }),

  shouldFail: execMochaWith(function shouldFailWithStderr(error, stderr) {
    expect(error && error.message, "to contain", stderr);
  }),
};

function execMochaWith(validate) {
  return function execMocha(glob, assertOn, done) {
    exec(
      node +
        ' "' +
        path.join("..", "..", "..", "..", "bin", "mocha") +
        '" -R json-stream --no-config ' +
        glob,
      { cwd: path.join(__dirname, "fixtures", "glob") },
      function (error, stdout, stderr) {
        try {
          validate(error, stderr);
          assertOn({ stdout, stderr });
          done();
        } catch (assertion) {
          done(assertion);
        }
      },
    );
  };
}
