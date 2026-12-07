/**
 * A wrapper around a third-party child process worker pool implementation.
 * Used by {@link module:buffered-runner}.
 * @private
 * @module buffered-worker-pool
 */

import { fileURLToPath } from "node:url";
import debugFactory from "debug";
import serializeJavascript from "serialize-javascript";
import workerpool from "workerpool";
import { createInvalidArgumentTypeError } from "../errors.js";
import { deserialize } from "./serializer.js";

/**
 * @typedef {import('workerpool').WorkerPoolOptions} WorkerPoolOptions
 * @typedef {import('../types.d.ts').MochaOptions} MochaOptions
 * @typedef {import('../types.d.ts').SerializedWorkerResult} SerializedWorkerResult
 */

const debug = debugFactory("mocha:parallel:buffered-worker-pool");
// Bare setImmediate is banned by the lint rules, as is importing from
// "node:timers". Follow lib/nodejs/parallel-buffered-runner.js and
// lib/nodejs/worker-core.js and take it from `global` instead. Mocha
// never replaces global.setImmediate at runtime and no test stubs it,
// so freezing it at import time is fine here.
const { setImmediate } = global;

const WORKER_PATH = fileURLToPath(new URL("./worker.js", import.meta.url));

/**
 * A mapping of Mocha `Options` objects to serialized values.
 *
 * This is helpful because we tend to send the same options repeatedly
 * over IPC.
 * @type {WeakMap<MochaOptions,string>}
 */
let optionsCache = new WeakMap();

/**
 * These options are passed into the [workerpool](https://npm.im/workerpool) module.
 * @type {Partial<WorkerPoolOptions>}
 */
const WORKER_POOL_DEFAULT_OPTS = {
  // use child processes, not worker threads!
  workerType: "process",
  // ensure the same flags sent to `node` for this `mocha` invocation are passed
  // along to children
  forkOpts: { execArgv: process.execArgv },
  maxWorkers: workerpool.cpus - 1,
};

/**
 * A wrapper around a third-party worker pool implementation.
 * @private
 */
export class BufferedWorkerPool {
  /**
   * Creates an underlying worker pool instance; determines max worker count
   * @param {Partial<WorkerPoolOptions>} [opts] - Options
   */
  constructor(opts = {}) {
    const maxWorkers = Math.max(
      1,
      typeof opts.maxWorkers === "undefined"
        ? WORKER_POOL_DEFAULT_OPTS.maxWorkers
        : opts.maxWorkers,
    );

    /* istanbul ignore next */
    if (workerpool.cpus < 2) {
      // TODO: decide whether we should warn
      debug(
        "not enough CPU cores available to run multiple jobs; avoid --parallel on this machine",
      );
    } else if (maxWorkers >= workerpool.cpus) {
      // TODO: decide whether we should warn
      debug(
        "%d concurrent job(s) requested, but only %d core(s) available",
        maxWorkers,
        workerpool.cpus,
      );
    }
    /* istanbul ignore next */
    debug(
      "run(): starting worker pool of max size %d, using node args: %s",
      maxWorkers,
      process.execArgv.join(" "),
    );

    let counter = 0;
    const onCreateWorker = ({ forkOpts }) => {
      return {
        forkOpts: {
          ...forkOpts,
          // adds an incremental id to all workers, which can be useful to allocate resources for each process
          env: { ...process.env, MOCHA_WORKER_ID: counter++ },
        },
      };
    };

    this.options = {
      ...WORKER_POOL_DEFAULT_OPTS,
      ...opts,
      maxWorkers,
      onCreateWorker,
    };
    this._pool = workerpool.pool(WORKER_PATH, this.options);
  }

  /**
   * Terminates all workers in the pool.
   * @param {boolean} [force] - Whether to force-kill workers. By default, lets workers finish their current task before termination.
   * @private
   * @returns {Promise<void>}
   */
  async terminate(force = false) {
    /* istanbul ignore next */
    debug("terminate(): terminating with force = %s", force);
    return this._pool.terminate(force);
  }

  /**
   * Adds a test file run to the worker pool queue for execution by a worker process.
   *
   * Handles serialization/deserialization.
   *
   * @param {string} filepath - Filepath of test file
   * @param {MochaOptions} [options] - Options for Mocha instance
   * @private
   * @returns {Promise<SerializedWorkerResult>}
   */
  async run(filepath, options = {}) {
    if (!filepath || typeof filepath !== "string") {
      throw createInvalidArgumentTypeError(
        "Expected a non-empty filepath",
        "filepath",
        "string",
      );
    }
    const serializedOptions = BufferedWorkerPool.serializeOptions(options);
    let result;
    try {
      result = await this._pool.exec("run", [filepath, serializedOptions]);
    } catch (err) {
      // If this failure leaves tasks queued with no workers to run them
      // (e.g. every worker crashed while starting), the queued tasks
      // are never dispatched and the run never completes. See workerpool
      // Pool._next and Pool._removeWorker, and mochajs/mocha#5184 for
      // the related case. Terminate the pool instead, which rejects the
      // queued tasks so the run can report the failure.
      const { pendingTasks, totalWorkers } = await this._statsAfterSettle();
      if (pendingTasks > 0 && totalWorkers === 0) {
        debug(
          "run(): no workers remain to run %d queued task(s); terminating pool",
          pendingTasks,
        );
        // terminate(true) only rejects the tasks still queued here: with
        // no workers left there is nothing in flight to drop, and
        // workerpool Pool.terminate rejects each queued task with
        // "Pool terminated".
        try {
          await this.terminate(true);
        } catch (terminateErr) {
          // The original task error is the one to report; a failed
          // termination must not replace it.
          debug("run(): pool termination failed: %O", terminateErr);
        }
      }
      throw err;
    }
    return deserialize(result);
  }

  /**
   * Waits for workerpool to update its bookkeeping for the terminated
   * worker, then returns the pool stats. One turn of the event loop is
   * normally enough, but under load the removal can lag, so poll a few
   * more turns before concluding a worker remains. The bound keeps a
   * misbehaving pool from delaying the run forever.
   * @private
   * @returns {Promise<import('workerpool').WorkerPoolStats>}
   */
  async _statsAfterSettle() {
    let stats = this.stats();
    for (
      let attempt = 0;
      attempt < 10 && stats.totalWorkers > 0 && stats.pendingTasks > 0;
      attempt++
    ) {
      await new Promise((resolve) => {
        setImmediate(resolve);
      });
      stats = this.stats();
    }
    return stats;
  }

  /**
   * Returns stats about the state of the worker processes in the pool.
   *
   * Used for debugging.
   *
   * @private
   */
  stats() {
    return this._pool.stats();
  }

  /**
   * Instantiates a {@link WorkerPool}.
   * @private
   */
  static create(...args) {
    return new BufferedWorkerPool(...args);
  }

  /**
   * Given Mocha options object `opts`, serialize into a format suitable for
   * transmission over IPC.
   *
   * @param {MochaOptions} [opts] - Mocha options
   * @private
   * @returns {string} Serialized options
   */
  static serializeOptions(opts = {}) {
    if (!optionsCache.has(opts)) {
      BufferedWorkerPool.serializeOptionsInternal(opts);
    }
    return optionsCache.get(opts);
  }

  /**
   * Hard-updates internal cache of serialized options objects.
   * (Separate function for test spies)
   * @private
   */
  static serializeOptionsInternal(opts) {
    const serialized = serializeJavascript(opts, {
      unsafe: true, // this means we don't care about XSS
      ignoreFunction: true, // do not serialize functions
    });
    optionsCache.set(opts, serialized);
    /* istanbul ignore next */
    debug("serializeOptions(): serialized options %O to: %s", opts, serialized);
  }

  /**
   * Resets internal cache of serialized options objects.
   *
   * For testing/debugging
   * @private
   */
  static resetOptionsCache() {
    optionsCache = new WeakMap();
  }
}
