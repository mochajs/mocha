'use strict';

describe('retries with wait', function () {
  this.retries(1, { wait: 100 });
  var times = 0;

  it('should not pass an error thrown while waiting', function () {
    times++;
    if (times === 1) {
      setTimeout(function () {
        throw new Error('thrown while waiting');
      }, 20);
      throw new Error('retry error');
    }
  });
});
