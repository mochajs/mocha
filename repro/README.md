# Mocha repros

This folder is completely separate from the Mocha project
so that you can test Mocha behavior in-repo
but in a way similar to an end-user.

Using this folder is completely optional.
If you prefer your own Git repo or some other method, go ahead!

## Usage

### Getting started

This is a minimal Node project.
`cd` to this directory, run `npm i`, then run `npm test` to make sure things work as expected.
Below is sample output; your versions of Mocha and Node may be different,
but the exit code should be 0.

```log
$ npm test

> test
> mocha; echo Exit code $?; echo Mocha $(mocha --version); echo Node $(node --version)



  ✔ works

  1 passing (1ms)

Exit code 0
Mocha 12.0.1
Node v22.21.1
```

### Reproducing an issue

You can modify `package.json`, `test/hello.spec.js`,
and any other file in this folder to make this project into a bug reproduction.
You can add new files if needed!
Maintainers appreciate comprehensive console logs like the one seen above
pasted as plain text for easy copy-pasting.

You can modify this README.md with bug details and repro logs here,
or you can create a new `repro.md` if you prefer.

If you need any support, feel free to [reach out on Discord](https://discord.gg/KeDn2uXhER) or [create an issue](https://github.com/mochajs/mocha/issues/new/choose).

Below you'll find more details about this folder.

#### Repro logs

[Issue 3009: Support setImmediate between hooks on Promises](https://github.com/mochajs/mocha/issues/3009)

We can still reproduce this on modern Mocha (2026-12-20, Mocha 12.0.3*, commit 62d61db6c, Node 26.9.0).

```log
$ npm test

> test
> mocha; echo Exit code $?; echo Mocha $(mocha --version); echo Node $(node --version)



  with a before hook
    ✔ should not log PromiseRejectionHandledWarning
(node:68198) PromiseRejectionHandledWarning: Promise rejection was handled asynchronously (rejection id: 1)
(Use `node --trace-warnings ...` to show where the warning was created)

  with a before each hook
    ✔ should not throw a PromiseRejectionHandledWarning


  2 passing (2ms)

Exit code 0
Mocha 12.0.3
Node v26.9.0
```

Further notes:

2016-10: A related issue is first reported in [chaijs/chai-as-promised#173](https://github.com/chaijs/chai-as-promised/issues/173). It's closed as a Node bug, discussed thoroughly, but never re-opened.

2017-09: User opens [Issue 3009](https://github.com/mochajs/mocha/issues/3009), stating "unlike the other hooks, the final beforeEach proceeds immediately to the test, without waiting for the next tick of the event loop. ... I'd expect neither of the examples to generate any unhandled promise rejection warnings, or at least for both examples to result in the same behavior. ... in most situations this issue isn't a problem"

2017-10-24: another user: "Is the tick before executing hooks necessary?"

2017-10-26: maintainer: "It's probably necessary, but I couldn't tell you why. Mocha does this in other places to compensate for the lack of tail call support in most JS runtimes & versions."

2017-11: Another maintainer posts a [workaround](https://github.com/mochajs/mocha/issues/3009#issuecomment-347560886), proposing a `makeMyPromise` function that is then called in each individual test to avoid timing issues. This looks like a great approach to me, but further research is needed to ensure it works in all cases, and we should update documentation to advertise this potential problem. The user complains that this adds boilerplate, but I find this an acceptable tradeoff.

2018-12: A maintainer opens [PR 3631](https://github.com/mochajs/mocha/pull/3631#issuecomment-450443737), a partial fix that was never merged. [That maintainer states in issue 3009](https://github.com/mochajs/mocha/issues/3009#issuecomment-449270815) that "setImmediate *is* what we want to be doing."

2019-01: A user opens [PR 3671](https://github.com/mochajs/mocha/pull/3671) as a (partial?) fix, but closes it after concerns for IE11 compatibility and lack of alternatives to `setImmediate`. Mocha no longer supports IE11, ref [Browsers - Mocha](https://mochajs.org/running/browsers/).

2019-04, another [user notes an inconsistency with the browser runner](https://github.com/mochajs/mocha/issues/3009#issuecomment-479626649) due to Mocha overriding `Mocha.Runner.immediately` in issue 3009.

Todo:

- Review validity of 2017-11 workaround in Mocha 12.0.3*
- Define many scenarios in which this bug could occur as tests for Mocha
  - beforeEach, before, nested suites, browser vs Node, etc.
  - non-Promise scenarios?


### Debug logs

For debug logs, use `npm run test:debug`.
Below are sample abbreviated logs.
Mocha uses [the `debug` project](https://npmx.dev/package/debug) for these logs.

```log
$ npm run test:debug

> test:debug
> npx cross-env DEBUG=mocha:* npm test


> test
> mocha; echo Exit code $?; echo Mocha $(mocha --version); echo Node $(node --version)

  mocha:esm-utils assigning requireOrImport, require_module === true +0ms
  mocha:cli:parse-args starting splitArgs() +0ms
  mocha:cli:parse-args splitArgs took in array, returning argument unchanged +0ms
  mocha:cli:parse-args starting splitArgs() +1ms
  mocha:cli:parse-args splitArgs took in falsy value, returning empty array +0ms
  mocha:cli:config findConfig: found config file /.../mocha/repro/.mocharc.yml +0ms
  mocha:cli:config loadConfig: trying to parse config at /.../mocha/repro/.mocharc.yml +0ms

  ...

  mocha:runner _addEventListener(): adding for event unhandledRejection; 0 current listeners +0ms
  mocha:runner run(): starting +0ms
  mocha:runner run(): emitting start +0ms

  mocha:runner run(): emitted start +1ms
  mocha:runner runSuite(): running  +0ms

  mocha:runner _addEventListener(): adding for event error; 0 current listeners +0ms
  ✔ works
  mocha:runner run(): root suite completed; emitting end +0ms

  1 passing (1ms)

  mocha:runner run(): emitted end +0ms
Exit code 0
  mocha:esm-utils assigning requireOrImport, require_module === true +0ms
  mocha:cli:parse-args starting splitArgs(--version) +0ms
  mocha:cli:parse-args splitArgs took in array, returning argument unchanged +0ms
  mocha:cli:mocha loaded opts { _: [], version: true } +0ms
  mocha:cli:mocha running Mocha in-process +0ms
  mocha:cli:cli entered main with raw args [] +0ms
Mocha 12.0.1
Node v22.21.1
```

#### Filtering debug logs

You can modify the `test:debug` script in `package.json` to filter the debug logs.

```diff
-"test:debug": "npx cross-env DEBUG=mocha:* npm test",
+"test:debug": "npx cross-env DEBUG=mocha:cli:run:helpers npm test",
```

```log
$ npm run test:debug

> test:debug
> npx cross-env DEBUG=mocha:cli:run:helpers npm test


> test
> mocha; echo Exit code $?; echo Mocha $(mocha --version); echo Node $(node --version)

  mocha:cli:run:helpers test files (in order):  [
  '/.../mocha/repro/test/hello.spec.js'
] +0ms
  mocha:cli:run:helpers single run with 1 file(s) +0ms


  ✔ works

  1 passing (1ms)

Exit code 0
Mocha 12.0.1
Node v22.21.1
```

### package.json

This is a normal package.json.
The `//` prop is just for humans, and the props inside are sample values.
`file:..` is how to use this exact checkout of Mocha for testing.
Otherwise, `12.0.1` and `11.8.0` are sample values of supported Mocha releases.
If they're outdated, feel free to update them!
