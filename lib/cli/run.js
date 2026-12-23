/**
 * Definition for Mocha's default ("run tests") command
 *
 * @module
 * @private
 */

import Mocha from "../mocha.cjs";
import {
  createUnsupportedError,
  createInvalidArgumentValueError,
  createMissingArgumentError,
} from "../errors.js";

import {
  list,
  handleRequires,
  validateLegacyPlugin,
  runMocha,
} from "./run-helpers.js";
import { isInspectorActive } from "./node-flags.js";
import { ONE_AND_DONES } from "./one-and-dones.js";
import debugModule from "debug";

const debug = debugModule("mocha:cli:run");

export const command = ["$0 [spec..]", "inspect"];

export const describe = "Run tests with Mocha";

const camelCase = (name) =>
  name.replace(/-([a-z])/g, (_, char) => char.toUpperCase());

const coerceReporterOption = (opts) =>
  list(opts).reduce((acc, opt) => {
    const pair = opt.split("=");

    if (pair.length > 2 || !pair.length) {
      throw createInvalidArgumentValueError(
        `invalid reporter option '${opt}'`,
        "--reporter-option",
        opt,
        'expected "key=value" format',
      );
    }

    acc[pair[0]] = pair.length === 2 ? pair[1] : true;
    return acc;
  }, {});

const normalizeRunOptions = (argv) => {
  Object.keys(argv).forEach((name) => {
    const reporterOptionMatch = name.match(/^reporter-options?\.(.+)$/);
    if (reporterOptionMatch) {
      argv["reporter-option"] = Object.assign({}, argv["reporter-option"], {
        [reporterOptionMatch[1]]: argv[name],
      });
    }

    if (name.includes("-")) {
      const normalizedName = camelCase(name);
      if (!(normalizedName in argv)) {
        argv[normalizedName] = argv[name];
      }
    }
  });

  if (Array.isArray(argv["reporter-option"])) {
    argv["reporter-option"] = coerceReporterOption(argv["reporter-option"]);
  }
};

const validateRunOptions = (argv) => {
  // "one-and-dones"; help and version are handled by the top-level CLI.
  const oneAndDoneOptions = Object.keys(ONE_AND_DONES).filter((opt) =>
    Boolean(argv[opt]),
  );
  if (oneAndDoneOptions.length > 1) {
    throw createUnsupportedError(
      `Arguments ${oneAndDoneOptions.join(" and ")} are mutually exclusive`,
    );
  }

  Object.keys(ONE_AND_DONES).forEach((opt) => {
    if (argv[opt]) {
      ONE_AND_DONES[opt].call(null);
      process.exit(0);
    }
  });

  if (argv.invert && !("fgrep" in argv || "grep" in argv)) {
    throw createMissingArgumentError(
      '"--invert" requires one of "--fgrep <str>" or "--grep <regexp>"',
      "--fgrep|--grep",
      "string|regexp",
    );
  }

  if (argv.fgrep && argv.grep) {
    throw createUnsupportedError(
      "Arguments fgrep and grep are mutually exclusive",
    );
  }

  if (argv.parallel) {
    if (argv.file) {
      throw createUnsupportedError(
        "--parallel is mutually exclusive with --file",
      );
    }

    if (argv.sort) {
      throw createUnsupportedError(
        "--parallel is mutually exclusive with --sort",
      );
    }

    if (["progress", "markdown", "json-stream"].includes(argv.reporter)) {
      throw createUnsupportedError(
        `--reporter=${argv.reporter} is mutually exclusive with --parallel`,
      );
    }
  }
};

const prepareRunOptions = async (argv) => {
  const plugins = await handleRequires(argv.require);
  validateLegacyPlugin(argv, "reporter", Mocha.reporters);
  validateLegacyPlugin(argv, "ui", Mocha.interfaces);
  Object.assign(argv, plugins);
  // Plugins from `require` are already applied above; Mocha#run should not
  // load them again for a serial run. Workers still load them themselves.
  argv._requiresHandled = true;
  return argv;
};

export { validateRunOptions, prepareRunOptions, normalizeRunOptions };

export const handler = async function (argv) {
  normalizeRunOptions(argv);
  if (isInspectorActive()) {
    debug("inspector is active; disabling timeouts");
    argv.timeout = 0;
  }
  debug("running with config", argv);
  const mocha = new Mocha(argv);

  try {
    await runMocha(mocha, argv);
  } catch (err) {
    console.error("\n Exception during run:", err);
    process.exit(1);
  }
};
