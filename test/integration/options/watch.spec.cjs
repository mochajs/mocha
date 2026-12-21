"use strict";

const fs = require("node:fs");
const path = require("node:path");
const {
  copyFixture,
  runMochaWatchJSONAsync,
  sleep,
  runMochaWatchAsync,
  touchFile,
  replaceFileContents,
  createTempDir,
  DEFAULT_FIXTURE,
} = require("../helpers.cjs");
const { DEFAULT_WATCH_BUDGET_MS } = require("../constants.js");

describe("--watch", function () {
  describe("when enabled", function () {
    /**
     * @type {string}
     */
    let tempDir;
    /**
     * @type {import('../helpers.cjs').RemoveTempDirCallback}
     */
    let cleanup;

    this.slow(5000);
    // with diagnostic output; keep Mocha's own timeout above that budget
    this.timeout(DEFAULT_WATCH_BUDGET_MS + 10_000);

    beforeEach(async function () {
      const { dirpath, removeTempDir } = await createTempDir();
      tempDir = dirpath;
      cleanup = removeTempDir;
    });

    afterEach(function () {
      cleanup();
    });

    it("reruns test when watched test file is touched", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      return runMochaWatchJSONAsync([testFile], tempDir, () => {
        touchFile(testFile);
      }).then((results) => {
        expect(results, "to have length", 2);
      });
    });

    it("reruns test when watched test file crashes", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      replaceFileContents(testFile, "done();", "done((;");

      return runMochaWatchJSONAsync(
        [testFile],
        { cwd: tempDir, firstRunCrashPattern: /SyntaxError/, expectedRuns: 1 },
        () => {
          replaceFileContents(testFile, "done((;", "done();");
        },
      ).then((results) => {
        expect(results, "to have length", 1);
      });
    });

    it("keeps watching when the last test file is removed", function () {
      const testFile = path.join(tempDir, "test/a.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      return runMochaWatchJSONAsync(
        ["test/**/*.js", "--watch-files", "test/**/*.js"],
        { cwd: tempDir, expectedRuns: 3 },
        async (_mochaProcess, { waitForRuns }) => {
          fs.rmSync(testFile, { force: true });
          await waitForRuns(2);
          copyFixture("passing.fixture.cjs", path.join(tempDir, "test/b.js"));
        },
      ).then((results) => {
        expect(results, "to have length", 3);
        expect(results[0].passes, "to have length", 1);
        expect(results[1].passes, "to have length", 0);
        expect(results[2].passes, "to have length", 2);
      });
    });

    describe("when in parallel mode", function () {
      it("reruns test when watched test file is touched", function () {
        const testFile = path.join(tempDir, "test.js");
        copyFixture(DEFAULT_FIXTURE, testFile);

        return runMochaWatchJSONAsync(["--parallel", testFile], tempDir, () => {
          touchFile(testFile);
        }).then((results) => {
          expect(results, "to have length", 2);
        });
      });

      it("keeps watching when the last test file is removed", function () {
        const testFile = path.join(tempDir, "test/a.js");
        copyFixture(DEFAULT_FIXTURE, testFile);

        return runMochaWatchJSONAsync(
          ["--parallel", "test/**/*.js", "--watch-files", "test/**/*.js"],
          { cwd: tempDir, expectedRuns: 3 },
          async (_mochaProcess, { waitForRuns }) => {
            fs.rmSync(testFile, { force: true });
            await waitForRuns(2);
            copyFixture("passing.fixture.cjs", path.join(tempDir, "test/b.js"));
          },
        ).then((results) => {
          expect(results, "to have length", 3);
          expect(results[0].passes, "to have length", 1);
          expect(results[1].passes, "to have length", 0);
          expect(results[2].passes, "to have length", 2);
        });
      });
    });

    it("reruns test when file matching --watch-files changes", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, "dir/file.xyz");
      touchFile(watchedFile);

      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", "dir/*.xyz"],
        tempDir,
        () => {
          touchFile(watchedFile);
        },
      ).then((results) => {
        expect(results.length, "to equal", 2);
      });
    });

    it("reruns test when file matching --watch-files is added", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, "lib/file.xyz");
      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", "**/*.xyz"],
        tempDir,
        () => {
          touchFile(watchedFile);
        },
      ).then((results) => {
        expect(results, "to have length", 2);
      });
    });

    it("reruns test when file and directory paths under --watch-files are added", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      // only create 'lib', 'dir', and 'file.xyz' when watching
      const libPath = path.join(tempDir, "lib");
      const dirPath = path.join(libPath, "dir");
      const watchedFile = path.join(dirPath, "file.xyz");
      // 1 first run + 3 creations = 4
      const expectedRunCount = 4;
      const graceMs = 1_000; // buffer time for watcher

      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", "lib"],
        { cwd: tempDir, expectedRuns: expectedRunCount },
        async (mochaProcess, { waitForRuns, runCount }) => {
          fs.mkdirSync(libPath);
          await waitForRuns(2); // wait for second run
          await sleep(graceMs); // let the watch on `lib` install
          fs.mkdirSync(dirPath);
          await waitForRuns(3); // wait for third run
          // re-touch until the new subdir's watch catches the change, only re-touches when idle (no rerun happened) so it can not abort a run
          while (runCount() < expectedRunCount) {
            touchFile(watchedFile);
            await sleep(graceMs);
          }
        },
      ).then((results) => {
        expect(results, "to have length", expectedRunCount);
      });
    });

    it("reruns test when file matching --watch-files is removed", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, "lib/file.xyz");
      touchFile(watchedFile);

      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", "lib/**/*.xyz"],
        tempDir,
        () => {
          fs.rmSync(watchedFile, { recursive: true, force: true });
        },
      ).then((results) => {
        expect(results, "to have length", 2);
      });
    });

    it("reruns test when file matching exact --watch-files changes", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, "lib/file.xyz");
      touchFile(watchedFile);

      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", "lib/file.xyz"],
        tempDir,
        () => {
          touchFile(watchedFile);
        },
      ).then((results) => {
        expect(results, "to have length", 2);
      });
    });

    it("reruns test when file under --watch-files changes", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, "lib/dir/file.xyz");
      touchFile(watchedFile);

      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", "lib"],
        tempDir,
        () => {
          touchFile(watchedFile);
        },
      ).then((results) => {
        expect(results, "to have length", 2);
      });
    });

    it("reruns test when file matching --watch-files starting with a glob pattern changes", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, "lib/dir/file.xyz");
      touchFile(watchedFile);

      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", "**/lib"],
        tempDir,
        () => {
          touchFile(watchedFile);
        },
      ).then((results) => {
        expect(results, "to have length", 2);
      });
    });

    it("reruns test when file matching --watch-files ending with a glob pattern changes", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, "lib/dir/file.xyz");
      touchFile(watchedFile);

      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", "lib/**/*"],
        tempDir,
        () => {
          touchFile(watchedFile);
        },
      ).then((results) => {
        expect(results, "to have length", 2);
      });
    });

    it("reruns test when file matching --watch-files with glob pattern in between changes", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, "lib/dir/file.xyz");
      touchFile(watchedFile);

      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", "lib/**/dir"],
        tempDir,
        () => {
          touchFile(watchedFile);
        },
      ).then((results) => {
        expect(results, "to have length", 2);
      });
    });

    // large ranges expand to many watched paths,
    // and glob may keep a range of 100 or more values as a single matcher
    for (const [description, pattern, watched] of [
      ["a large numeric range", "lib/{1..200}.xyz", "lib/150.xyz"],
      ["a zero-padded numeric range", "lib/{001..200}.xyz", "lib/007.xyz"],
      [
        "a large numeric range before a glob",
        "lib/{1..200}/*.xyz",
        "lib/150/file.xyz",
      ],
    ]) {
      it(`reruns test when file matching --watch-files with ${description} changes`, function () {
        const testFile = path.join(tempDir, "test.js");
        copyFixture(DEFAULT_FIXTURE, testFile);

        const watchedFile = path.join(tempDir, watched);
        touchFile(watchedFile);

        return runMochaWatchJSONAsync(
          [testFile, "--watch-files", pattern],
          tempDir,
          () => {
            touchFile(watchedFile);
          },
        ).then((results) => {
          expect(results, "to have length", 2);
        });
      });
    }

    it("does not rerun test when file matching --watch-ignore with a large numeric range is changed", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const ignoredFile = path.join(tempDir, "lib/150.xyz");
      touchFile(ignoredFile);

      return runMochaWatchJSONAsync(
        [
          testFile,
          "--watch-files",
          "lib/*.xyz",
          "--watch-ignore",
          "lib/{1..200}.xyz",
        ],
        { cwd: tempDir, noRerun: true },
        () => {
          touchFile(ignoredFile);
        },
      ).then((results) => {
        expect(results, "to have length", 1);
      });
    });

    it("reruns test when file matching --watch-files outside the current working directory changes", function () {
      // create a subdirectory to watch as the current working directory
      const tempCwd = path.join(tempDir, "dir");
      const testFile = path.join(tempCwd, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, "lib/file.xyz");
      touchFile(watchedFile);

      // use an absolute path for the watch file pattern,
      // otherwise it would be read relative to the current working directory
      const watchFilePattern = path.join(tempDir, "lib/**/*.xyz");

      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", watchFilePattern],
        tempCwd,
        () => {
          touchFile(watchedFile);
        },
      ).then((results) => {
        expect(results, "to have length", 2);
      });
    });

    it("does not rerun test when file not matching --watch-files is changed", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, "dir/file.js");
      touchFile(watchedFile);

      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", "dir/*.xyz"],
        { cwd: tempDir, noRerun: true },
        () => {
          touchFile(watchedFile);
        },
      ).then((results) => {
        expect(results.length, "to equal", 1);
      });
    });

    it("picks up new test files when they are added", function () {
      const testFile = path.join(tempDir, "test/a.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      return runMochaWatchJSONAsync(
        ["test/**/*.js", "--watch-files", "test/**/*.js"],
        tempDir,
        () => {
          const addedTestFile = path.join(tempDir, "test/b.js");
          copyFixture("passing.fixture.cjs", addedTestFile);
        },
      ).then((results) => {
        expect(results, "to have length", 2);
        expect(results[0].passes, "to have length", 1);
        expect(results[1].passes, "to have length", 3);
      });
    });

    it("reruns test when file matching --extension is changed", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, "file.xyz");
      touchFile(watchedFile);

      return runMochaWatchJSONAsync(
        [testFile, "--extension", "xyz,js"],
        tempDir,
        () => {
          touchFile(watchedFile);
        },
      ).then((results) => {
        expect(results, "to have length", 2);
      });
    });

    it('reruns when "rs\\n" typed', function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      return runMochaWatchJSONAsync([testFile], tempDir, (mochaProcess) => {
        mochaProcess.stdin.write("rs\n");
      }).then((results) => {
        expect(results, "to have length", 2);
      });
    });

    it("reruns test when file starting with . and matching --extension is changed", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, ".file.xyz");
      touchFile(watchedFile);

      return runMochaWatchJSONAsync(
        [testFile, "--extension", "xyz,js"],
        tempDir,
        () => {
          touchFile(watchedFile);
        },
      ).then((results) => {
        expect(results, "to have length", 2);
      });
    });

    it('ignores files in "node_modules" and ".git" by default', function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const nodeModulesFile = path.join(tempDir, "node_modules", "file.xyz");
      const gitFile = path.join(tempDir, ".git", "file.xyz");

      touchFile(gitFile);
      touchFile(nodeModulesFile);

      return runMochaWatchJSONAsync(
        [testFile, "--extension", "xyz,js"],
        { cwd: tempDir, noRerun: true },
        () => {
          touchFile(gitFile);
          touchFile(nodeModulesFile);
        },
      ).then((results) => {
        expect(results, "to have length", 1);
      });
    });

    it("ignores files matching --watch-ignore", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, "dir/file-to-ignore.xyz");
      touchFile(watchedFile);

      return runMochaWatchJSONAsync(
        [
          testFile,
          "--watch-files",
          "dir/*.xyz",
          "--watch-ignore",
          "dir/*ignore*",
        ],
        { cwd: tempDir, noRerun: true },
        () => {
          touchFile(watchedFile);
        },
      ).then((results) => {
        expect(results.length, "to equal", 1);
      });
    });

    // Workaround: escape via e.g. `dir/[[]ab[]].js`
    it("ignores files whose name is the watch glob", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      const watchedFile = path.join(tempDir, "dir/[ab].js");
      touchFile(watchedFile);

      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", "dir/[ab].js"],
        { cwd: tempDir, noRerun: true },
        () => {
          touchFile(watchedFile);
        },
      ).then((results) => {
        expect(results.length, "to equal", 1);
      });
    });

    it("reloads test files when they change", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture("options/watch/test-file-change.fixture.js", testFile);

      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", "**/*.js"],
        tempDir,
        () => {
          replaceFileContents(
            testFile,
            "testShouldFail = true",
            "testShouldFail = false",
          );
        },
      ).then((results) => {
        expect(results, "to have length", 2);
        expect(results[0].passes, "to have length", 0);
        expect(results[0].failures, "to have length", 1);
        expect(results[1].passes, "to have length", 1);
        expect(results[1].failures, "to have length", 0);
      });
    });

    it("reloads test dependencies when they change", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture("options/watch/test-with-dependency.fixture.cjs", testFile);

      const dependency = path.join(tempDir, "lib", "dependency.js");
      copyFixture("options/watch/dependency.fixture.cjs", dependency);

      return runMochaWatchJSONAsync(
        [testFile, "--watch-files", "lib/**/*.js"],
        tempDir,
        () => {
          replaceFileContents(
            dependency,
            "module.exports.testShouldFail = false",
            "module.exports.testShouldFail = true",
          );
        },
      ).then((results) => {
        expect(results, "to have length", 2);
        expect(results[0].passes, "to have length", 1);
        expect(results[0].failures, "to have length", 0);
        expect(results[1].passes, "to have length", 0);
        expect(results[1].failures, "to have length", 1);
      });
    });

    // Regression test for https://github.com/mochajs/mocha/issues/1948
    it("reports a global leak on every run", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture("options/watch/global-leak.fixture.cjs", testFile);

      return runMochaWatchJSONAsync(
        [testFile, "--check-leaks"],
        tempDir,
        () => {
          touchFile(testFile);
        },
      ).then((results) => {
        expect(results, "to have length", 2);
        expect(results[0].failures, "to have length", 1);
        expect(results[1].failures, "to have length", 1);
      });
    });

    it("keeps globals introduced by the first run", function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture(
        "options/watch/test-with-global-install.fixture.cjs",
        testFile,
      );
      copyFixture(
        "options/watch/global-install.fixture.cjs",
        path.join(tempDir, "lib", "global-install.js"),
      );

      return runMochaWatchJSONAsync(
        [testFile, "--check-leaks", "--watch-files", "test.js"],
        tempDir,
        () => {
          touchFile(testFile);
        },
      ).then((results) => {
        expect(results, "to have length", 2);
        expect(results[0].failures, "to have length", 0);
        expect(results[1].failures, "to have length", 0);
        expect(results[1].passes, "to have length", 1);
      });
    });

    // Regression test for https://github.com/mochajs/mocha/issues/2027
    it("respects --fgrep on re-runs", async function () {
      const testFile = path.join(tempDir, "test.js");
      copyFixture("options/grep.fixture.js", testFile);

      return expect(
        runMochaWatchJSONAsync([testFile, "--fgrep", "match"], tempDir, () => {
          touchFile(testFile);
        }),
        "when fulfilled",
        "to satisfy",
        {
          length: 2,
          0: { tests: expect.it("to have length", 2) },
          1: { tests: expect.it("to have length", 2) },
        },
      );
    });

    describe("with required hooks", function () {
      /**
       * Helper for setting up hook tests
       *
       * @param {string} hookName name of hook to test
       * @return {function}
       */
      function setupHookTest(hookName) {
        return function () {
          const testFile = path.join(tempDir, "test.js");
          const hookFile = path.join(tempDir, "hook.js");

          copyFixture("__default__.fixture.js", testFile);
          copyFixture("options/watch/hook.fixture.cjs", hookFile);

          replaceFileContents(hookFile, "<hook>", hookName);

          return runMochaWatchJSONAsync(
            [testFile, "--require", hookFile],
            tempDir,
            () => {
              touchFile(testFile);
            },
          ).then((results) => {
            expect(results.length, "to equal", 2);
            expect(results[0].failures, "to have length", 1);
            expect(results[1].failures, "to have length", 1);
          });
        };
      }

      it("mochaHooks.beforeAll runs as expected", setupHookTest("beforeAll"));
      it("mochaHooks.beforeEach runs as expected", setupHookTest("beforeEach"));
      it("mochaHooks.afterAll runs as expected", setupHookTest("afterAll"));
      it("mochaHooks.afterEach runs as expected", setupHookTest("afterEach"));
    });

    it("should not leak event listeners", function () {
      this.timeout(20000);
      const testFile = path.join(tempDir, "test.js");
      copyFixture(DEFAULT_FIXTURE, testFile);

      // we want to cause _n + 1_ reruns (n + 2 total runs), which should cause the warning
      // to occur if the listeners aren't properly destroyed
      const totalRuns = process.getMaxListeners() + 2;

      return expect(
        runMochaWatchAsync(
          [testFile],
          { cwd: tempDir, expectedRuns: totalRuns },
          async (mochaProcess, { waitForRuns }) => {
            // 1-based indexing, starting with second run
            for (let run = 2; run <= totalRuns; run++) {
              touchFile(testFile);
              await waitForRuns(run);
              // watchers coalesce same-file touches made in very quick
              // succession; space them out so every touch causes a rerun
              if (run < totalRuns) await sleep(250);
            }
          },
        ),
        "when fulfilled",
        "to satisfy",
        {
          stderr: expect.it("not to match", /MaxListenersExceededWarning/),
        },
      );
    });

    describe("--clear-screen", function () {
      const CLEAR_SCREEN = String.fromCharCode(27) + "[2J";

      it("clears the terminal before each run when enabled", function () {
        const testFile = path.join(tempDir, "test.js");
        copyFixture(DEFAULT_FIXTURE, testFile);

        return runMochaWatchAsync([testFile, "--clear-screen"], tempDir, () => {
          touchFile(testFile);
        }).then((result) => {
          expect(result.output, "to contain", CLEAR_SCREEN);
        });
      });

      it("does not clear the terminal when disabled", function () {
        const testFile = path.join(tempDir, "test.js");
        copyFixture(DEFAULT_FIXTURE, testFile);

        return runMochaWatchAsync([testFile], tempDir, () => {
          touchFile(testFile);
        }).then((result) => {
          expect(result.output, "not to contain", CLEAR_SCREEN);
        });
      });
    });
  });
});
