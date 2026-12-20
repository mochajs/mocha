let promise;

describe("with a before hook", function () {
  before(function () {
    promise = Promise.reject(new Error());
  });

  it("should not log PromiseRejectionHandledWarning", function () {
    promise.catch(function () {});
  });
});