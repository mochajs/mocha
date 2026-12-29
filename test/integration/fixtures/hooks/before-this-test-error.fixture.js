describe('fail from the "before all" hook', function() {
  it('should pass', function() {});

  before(function() {
    this.test.error(new Error('failing from before all'));
  });
});

describe('next suite', function() {
  it('should still run', function() {});
});
