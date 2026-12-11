'use strict';
const assert = require('assert');

describe('retries with wait', function () {
  this.retries(1, { wait: 100 });
  var suiteAttempts = [];
  var testAttempts = [];

  it('should wait before retrying a suite level retry', function () {
    suiteAttempts.push(Date.now());
    if (suiteAttempts.length < 2) {
      throw new Error('retry error ' + suiteAttempts.length);
    }
    assert.ok(suiteAttempts[1] - suiteAttempts[0] >= 90);
  });

  it('should wait before each retry of a test level retry', function () {
    this.retries(2, { wait: 50 });
    testAttempts.push(Date.now());
    if (testAttempts.length < 3) {
      throw new Error('retry error ' + testAttempts.length);
    }
    assert.ok(testAttempts[1] - testAttempts[0] >= 40);
    assert.ok(testAttempts[2] - testAttempts[1] >= 40);
  });
});
