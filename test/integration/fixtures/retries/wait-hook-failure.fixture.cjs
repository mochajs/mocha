'use strict';

describe('retries with wait and a failing afterEach hook', function () {
  this.retries(1, { wait: 60000 });

  afterEach(function () {
    throw new Error('afterEach failed');
  });

  it('should not wait before reporting the hook failure', function () {
    throw new Error('test failed');
  });
});
