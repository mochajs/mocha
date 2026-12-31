import { createRequire } from "node:module";
import path from "node:path";
import pc from "picocolors";
import debugModule from "debug";
import { minimatch } from "minimatch";
import { constants } from "../error-constants.js";
import { lookupFiles } from "./lookup-files.js";
import { castArray } from "../utils.cjs";

const require = createRequire(import.meta.url);
const debug = debugModule("mocha:cli:run:helpers");
const { NO_FILES_MATCH_PATTERN } = constants;

/**
 * Exports a function that collects test files from CLI parameters.
 * @see module:lib/cli/run-helpers
 * @see module:lib/cli/watch-run
 * @module
 * @private
 */

/**
 * @typedef {import('../types.d.ts').FileCollectionOptions} FileCollectionOptions
 * @typedef {import('../types.d.ts').FileCollectionResponse} FileCollectionResponse
 */

/**
 * Smash together an array of test files in the correct order
 * @param {FileCollectionOptions} [opts] - Options
 * @returns {FileCollectionResponse} An object containing a list of files to test and unmatched files.
 * @private
 */
export const collectFiles = ({
  allowEmpty,
  ignore,
  extension,
  file: fileArgs,
  followSymlinks,
  recursive,
  sort,
  spec,
} = {}) => {
  const unmatchedSpecFiles = [];
  const specFiles = spec.reduce((specFiles, arg) => {
    try {
      const moreSpecFiles = castArray(
        lookupFiles(arg, extension, recursive, followSymlinks),
      )
        .filter((filename) =>
          ignore.every(
            (pattern) =>
              !minimatch(filename, pattern, { windowsPathsNoEscape: true }),
          ),
        )
        .map((filename) => path.resolve(filename));
      return [...specFiles, ...moreSpecFiles];
    } catch (err) {
      if (err.code === NO_FILES_MATCH_PATTERN) {
        unmatchedSpecFiles.push({ message: err.message, pattern: err.pattern });
        return specFiles;
      }

      throw err;
    }
  }, []);

  // check that each file passed in to --file exists

  const unmatchedFiles = [];
  fileArgs.forEach((file) => {
    const fileAbsolutePath = path.resolve(file);
    try {
      // Used instead of fs.existsSync to ensure that file-ending less files are still resolved correctly
      require.resolve(fileAbsolutePath);
    } catch (err) {
      if (err.code === "MODULE_NOT_FOUND") {
        unmatchedFiles.push({
          pattern: file,
          absolutePath: fileAbsolutePath,
        });
        return;
      }

      throw err;
    }
  });

  // ensure we don't sort the stuff from fileArgs; order is important!
  if (sort) {
    specFiles.sort();
  }

  // add files given through --file to be ran first
  const files = [
    ...fileArgs.map((filepath) => path.resolve(filepath)),
    ...specFiles,
  ];
  debug("test files (in order): ", files);

  if (!files.length) {
    // give full message details when only 1 file is missing
    const noneFoundMsg =
      unmatchedSpecFiles.length === 1
        ? `No test files found: ${JSON.stringify(
            unmatchedSpecFiles[0].pattern,
          )}` // stringify to print escaped characters raw
        : "No test files found";

    if (allowEmpty) {
      console.warn(pc.yellow(`Warning: ${noneFoundMsg}`));
      return { files: [], unmatchedFiles: [] };
    }

    console.error(pc.red(`Error: ${noneFoundMsg}`));
    process.exit(1);
  } else {
    // print messages as a warning
    unmatchedSpecFiles.forEach((warning) => {
      console.warn(pc.yellow(`Warning: ${warning.message}`));
    });
  }

  return {
    files,
    unmatchedFiles,
  };
};
