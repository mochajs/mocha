"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const sinon = require("sinon");
const rewiremock = require("rewiremock/node");
const {
  CONFIG_FILES,
  findConfig,
  parsers,
} = require("../../../lib/cli/config.cjs");

describe("cli/config", function () {
  const phonyConfigObject = { ok: true };

  afterEach(function () {
    sinon.restore();
  });

  describe("loadConfig()", function () {
    let parsers;
    let loadConfig;

    beforeEach(function () {
      const config = rewiremock.proxy(
        require.resolve("../../../lib/cli/config.cjs"),
      );
      parsers = config.parsers;
      loadConfig = config.loadConfig;
    });

    describe("when parsing succeeds", function () {
      beforeEach(function () {
        sinon.stub(parsers, "yaml").returns(phonyConfigObject);
        sinon.stub(parsers, "json").returns(phonyConfigObject);
        sinon.stub(parsers, "js").returns(phonyConfigObject);
      });

      describe('when supplied a filepath with ".cjs" extension', function () {
        const filepath = "foo.cjs";

        it("should use the JS parser", function () {
          loadConfig(filepath);
          expect(parsers.js, "to have calls satisfying", [
            { args: [filepath], returned: phonyConfigObject },
          ]).and("was called once");
        });
      });

      describe('when supplied a filepath with ".js" extension', function () {
        const filepath = "foo.js";

        it("should use the JS parser", function () {
          loadConfig(filepath);
          expect(parsers.js, "to have calls satisfying", [
            { args: [filepath], returned: phonyConfigObject },
          ]).and("was called once");
        });
      });

      describe('when supplied a filepath with ".json" extension', function () {
        const filepath = "foo.json";

        it("should use the JSON parser", function () {
          loadConfig("foo.json");
          expect(parsers.json, "to have calls satisfying", [
            { args: [filepath], returned: phonyConfigObject },
          ]).and("was called once");
        });
      });

      describe('when supplied a filepath with ".jsonc" extension', function () {
        const filepath = "foo.jsonc";

        it("should use the JSON parser", function () {
          loadConfig("foo.jsonc");
          expect(parsers.json, "to have calls satisfying", [
            { args: [filepath], returned: phonyConfigObject },
          ]).and("was called once");
        });
      });

      describe('when supplied a filepath with ".mjs" extension', function () {
        const filepath = "foo.mjs";

        it("should use the JS parser", function () {
          loadConfig(filepath);
          expect(parsers.js, "to have calls satisfying", [
            { args: [filepath], returned: phonyConfigObject },
          ]).and("was called once");
        });
      });

      describe('when supplied a filepath with ".yaml" extension', function () {
        const filepath = "foo.yaml";

        it("should use the YAML parser", function () {
          loadConfig(filepath);
          expect(parsers.yaml, "to have calls satisfying", [
            { args: [filepath], returned: phonyConfigObject },
          ]).and("was called once");
        });
      });

      describe('when supplied a filepath with ".yml" extension', function () {
        const filepath = "foo.yml";

        it("should use the YAML parser", function () {
          loadConfig(filepath);
          expect(parsers.yaml, "to have calls satisfying", [
            { args: [filepath], returned: phonyConfigObject },
          ]).and("was called once");
        });
      });
    });

    describe("when supplied a filepath with unsupported extension", function () {
      beforeEach(function () {
        sinon.stub(parsers, "json").returns(phonyConfigObject);
      });

      it("should use the JSON parser", function () {
        loadConfig("foo.bar");
        expect(parsers.json, "was called");
      });
    });

    describe("when config file parsing fails", function () {
      beforeEach(function () {
        const err = new Error();
        err.name = "goo.yaml is unparsable";
        sinon.stub(parsers, "yaml").throws(err);
      });

      it("should throw", function () {
        expect(
          () => loadConfig("goo.yaml"),
          "to throw",
          "Unable to read/parse goo.yaml: goo.yaml is unparsable",
        );
      });
    });
  });

  describe("findConfig()", function () {
    let root;
    let cwd;

    const touch = (...segments) => {
      const filepath = path.join(root, ...segments);
      fs.writeFileSync(filepath, "");
      return filepath;
    };

    beforeEach(function () {
      root = fs.mkdtempSync(path.join(os.tmpdir(), "mocha-find-config-"));
      cwd = path.join(root, "some", "path");
      fs.mkdirSync(cwd, { recursive: true });
    });

    afterEach(function () {
      fs.rmSync(root, { recursive: true, force: true });
    });

    it("should look in the current working directory by default", function () {
      const expected = touch("some", "path", ".mocharc.yml");
      sinon.stub(process, "cwd").returns(cwd);
      expect(findConfig(), "to equal", expected);
    });

    it("should support an explicit `cwd`", function () {
      const expected = touch("some", "path", ".mocharc.js");
      expect(findConfig(cwd), "to equal", expected);
    });

    it("should prefer the earlier filename when config files are in the same directory", function () {
      const filepaths = CONFIG_FILES.map((file) => touch("some", "path", file));
      for (const filepath of filepaths) {
        expect(findConfig(cwd), "to equal", filepath);
        fs.rmSync(filepath);
      }
    });

    it("should return a config file in the current directory over one in an ancestor directory", function () {
      touch("some", ".mocharc.cjs");
      const expected = touch("some", "path", ".mocharc.json");
      expect(findConfig(cwd), "to equal", expected);
    });

    it("should return a config file from an ancestor directory when nothing nearer exists", function () {
      const expected = touch("some", ".mocharc.cjs");
      expect(findConfig(cwd), "to equal", expected);
    });

    it("should return undefined if no item is found", function () {
      if (findConfig(path.dirname(root))) {
        this.skip();
      }
      expect(findConfig(cwd), "to be undefined");
    });
  });

  describe("parsers()", function () {
    it("should print error message for faulty require", function () {
      // Fixture exists, but fails loading.
      // Prints correct error message without using fallback path.
      expect(
        () => parsers.js(require.resolve("./fixtures/bad-require.fixture.cjs")),
        "to throw",
        { message: /Cannot find module 'fake'/, code: "MODULE_NOT_FOUND" },
      );
    });

    it("should print error message for non-existing file", function () {
      expect(() => parsers.js("not-existing.js"), "to throw", {
        message: /Cannot find module 'not-existing.js'/,
        code: "MODULE_NOT_FOUND",
      });
    });
  });
});
