"use strict";

// A timer set in a hook fires as soon as Mocha hands control to the browser.
// Mocha runs tests in batches, so the next test must still come first.
describe("browser batching", function () {
  var fired = false;

  before(function () {
    setTimeout(function () {
      fired = true;
    }, 0);
  });

  it("runs a test", function () {});

  it("runs the next test in the same task", function () {
    expect(fired, "to be false");
  });
});
