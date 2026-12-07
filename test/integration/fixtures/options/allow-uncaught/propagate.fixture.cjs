'use strict';

describe('Uncaught exception - throw and exit', () => {
  it('test1', () => {
    setTimeout(() => {
      throw new Error('Uncaught error after test1');
    }, 1);
  });
  it('test2', function (done) {
    // Wait for the uncaught error scheduled in test1. Without a
    // pending test here, test2 to test4 can finish before the 1ms
    // timer fires under load, and the run reports them as passing.
    setTimeout(done, 1000);
  });
  it('test3', function () { });
  it('test4', function () { });
});
