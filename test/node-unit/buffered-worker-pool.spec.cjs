"use strict";

const sinon = require("sinon");
const workerpool = require("workerpool");
const {
  BufferedWorkerPool,
} = require("../../lib/nodejs/buffered-worker-pool.js");
const { SerializableWorkerResult } = require("../../lib/nodejs/serializer.js");

describe("class BufferedWorkerPool", function () {
  let pool;
  let stats;
  let result;

  beforeEach(function () {
    stats = {
      totalWorkers: 10,
      busyWorkers: 8,
      idleWorkers: 2,
      pendingTasks: 3,
    };
    result = {
      __type: "SerializableWorkerResult",
      events: [],
      failureCount: 0,
    };
    pool = {
      terminate: sinon.stub().resolves(),
      exec: sinon.stub().resolves(result),
      stats: sinon.stub().returns(stats),
    };
    sinon.stub(workerpool, "pool").returns(pool);
    sinon.spy(BufferedWorkerPool, "serializeOptionsInternal");
    sinon.spy(SerializableWorkerResult, "deserialize");

    // reset cache
    BufferedWorkerPool.resetOptionsCache();
  });

  afterEach(function () {
    sinon.restore();
  });

  describe("static method", function () {
    describe("create()", function () {
      it("should return a BufferedWorkerPool instance", function () {
        expect(
          BufferedWorkerPool.create({ foo: "bar" }),
          "to be a",
          BufferedWorkerPool,
        );
      });

      describe("when passed no arguments", function () {
        it("should not throw", function () {
          expect(BufferedWorkerPool.create, "not to throw");
        });
      });
    });

    describe("serializeOptions()", function () {
      describe("when passed no arguments", function () {
        it("should not throw", function () {
          expect(BufferedWorkerPool.serializeOptions, "not to throw");
        });
      });

      it("should return a serialized string", function () {
        expect(
          BufferedWorkerPool.serializeOptions({ foo: "bar" }),
          "to be a",
          "string",
        );
      });

      describe("when called multiple times with the same object", function () {
        it("should not perform serialization twice", function () {
          const obj = { foo: "bar" };
          BufferedWorkerPool.serializeOptions(obj);
          BufferedWorkerPool.serializeOptions(obj);
          expect(
            BufferedWorkerPool.serializeOptionsInternal,
            "was called once",
          );
        });

        it("should return the same value", function () {
          const obj = { foo: "bar" };
          expect(
            BufferedWorkerPool.serializeOptions(obj),
            "to be",
            BufferedWorkerPool.serializeOptions(obj),
          );
        });
      });
    });
  });

  describe("constructor", function () {
    it("should apply defaults", function () {
      expect(new BufferedWorkerPool(), "to satisfy", {
        options: {
          workerType: "process",
          forkOpts: { execArgv: process.execArgv },
          maxWorkers: expect.it("to be greater than or equal to", 1),
        },
      });
    });
  });

  describe("instance method", function () {
    let workerPool;

    beforeEach(function () {
      workerPool = BufferedWorkerPool.create();
    });

    describe("stats()", function () {
      it("should return the object returned by `workerpool.Pool#stats`", function () {
        expect(workerPool.stats(), "to be", stats);
      });
    });

    describe("run()", function () {
      describe("when passed no arguments", function () {
        it("should reject", async function () {
          return expect(workerPool.run(), "to be rejected with", {
            code: "ERR_MOCHA_INVALID_ARG_TYPE",
          });
        });
      });

      describe("when passed a non-string filepath", function () {
        it("should reject", async function () {
          return expect(workerPool.run(123), "to be rejected with", {
            code: "ERR_MOCHA_INVALID_ARG_TYPE",
          });
        });
      });

      it("should serialize the options object", async function () {
        await workerPool.run("file.js", { foo: "bar" });

        expect(pool.exec, "to have a call satisfying", [
          "run",
          ["file.js", '{"foo":"bar"}'],
        ]).and("was called once");
      });

      it("should deserialize the result", async function () {
        await workerPool.run("file.js", { foo: "bar" });
        expect(
          SerializableWorkerResult.deserialize,
          "to have a call satisfying",
          [result],
        ).and("was called once");
      });

      describe("when the task fails", function () {
        let taskError;

        beforeEach(function () {
          taskError = new Error("worker terminated");
          pool.exec.rejects(taskError);
        });

        describe("when tasks remain queued and no workers remain", function () {
          beforeEach(function () {
            pool.stats.returns({
              totalWorkers: 0,
              busyWorkers: 0,
              idleWorkers: 0,
              pendingTasks: 1,
            });
          });

          it("should terminate the pool, so the queued tasks reject instead of never settling", async function () {
            await expect(workerPool.run("file.js"), "to be rejected with", {
              message: "worker terminated",
            });
            expect(pool.terminate, "to have a call satisfying", [true]).and(
              "was called once",
            );
          });

          it("should reject with the error of the failed task", async function () {
            let caught;
            try {
              await workerPool.run("file.js");
            } catch (err) {
              caught = err;
            }
            expect(caught, "to be", taskError);
          });
        });

        describe("when a worker remains", function () {
          beforeEach(function () {
            pool.stats.returns({
              totalWorkers: 1,
              busyWorkers: 1,
              idleWorkers: 0,
              pendingTasks: 1,
            });
          });

          it("should not terminate the pool", async function () {
            await expect(workerPool.run("file.js"), "to be rejected with", {
              message: "worker terminated",
            });
            expect(pool.terminate, "was not called");
          });
        });

        describe("when stats still show a worker, then show none", function () {
          beforeEach(function () {
            pool.stats
              .onFirstCall()
              .returns({
                totalWorkers: 1,
                busyWorkers: 1,
                idleWorkers: 0,
                pendingTasks: 1,
              })
              .onSecondCall()
              .returns({
                totalWorkers: 0,
                busyWorkers: 0,
                idleWorkers: 0,
                pendingTasks: 1,
              });
            pool.stats.returns({
              totalWorkers: 0,
              busyWorkers: 0,
              idleWorkers: 0,
              pendingTasks: 1,
            });
          });

          it("should re-check the stats and terminate the pool", async function () {
            await expect(workerPool.run("file.js"), "to be rejected with", {
              message: "worker terminated",
            });
            expect(pool.terminate, "to have a call satisfying", [true]).and(
              "was called once",
            );
          });
        });

        describe("when terminating the pool throws", function () {
          beforeEach(function () {
            pool.stats.returns({
              totalWorkers: 0,
              busyWorkers: 0,
              idleWorkers: 0,
              pendingTasks: 1,
            });
            pool.terminate.rejects(new Error("terminate failed"));
          });

          it("should still reject with the error of the failed task", async function () {
            let caught;
            try {
              await workerPool.run("file.js");
            } catch (err) {
              caught = err;
            }
            expect(caught, "to be", taskError);
          });
        });

        describe("when no tasks remain queued", function () {
          beforeEach(function () {
            pool.stats.returns({
              totalWorkers: 0,
              busyWorkers: 0,
              idleWorkers: 0,
              pendingTasks: 0,
            });
          });

          it("should not terminate the pool", async function () {
            await expect(workerPool.run("file.js"), "to be rejected with", {
              message: "worker terminated",
            });
            expect(pool.terminate, "was not called");
          });
        });
      });
    });

    describe("terminate()", function () {
      describe("when called with `force`", function () {
        beforeEach(async function () {
          await workerPool.terminate(true);
        });

        it('should delegate to the underlying pool w/ "force" behavior', async function () {
          expect(pool.terminate, "to have a call satisfying", [true]).and(
            "was called once",
          );
        });
      });

      describe("when called without `force`", function () {
        beforeEach(async function () {
          await workerPool.terminate();
        });

        it('should delegate to the underlying pool w/o "force" behavior', async function () {
          expect(pool.terminate, "to have a call satisfying", [false]).and(
            "was called once",
          );
        });
      });
    });
  });
});
