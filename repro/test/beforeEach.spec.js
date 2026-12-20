let promise;

describe("with a before each hook", function () {
  beforeEach(function () {  // This is the only different line
    promise = Promise.reject(new Error());
  });

  it("should not throw a PromiseRejectionHandledWarning", function () {
    promise.catch(function () {});
  });
});