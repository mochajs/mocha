"use strict";

const assert = require("node:assert");

it("should only invoke unhandledRejection listeners once", function (done) {
  let count = 0;
  let scheduled = false;

  const onUnhandledRejection = () => {
    count += 1;
    if (!scheduled) {
      scheduled = true;
      setImmediate(() => {
        process.removeListener("unhandledRejection", onUnhandledRejection);
        try {
          assert.strictEqual(count, 1);
          done();
        } catch (err) {
          done(err);
        }
      });
    }
  };

  process.on("unhandledRejection", onUnhandledRejection);
  Promise.reject(new Error("user rejection"));
});
