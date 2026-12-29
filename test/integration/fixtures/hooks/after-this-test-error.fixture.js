describe('fail from the "after all" hook', function() {
  it('should pass', function() {});

  after(function() {
    this.test.error(new Error('failing from after all'));
  });
});

describe('next suite', function() {
  it('should still run', function() {});
});
