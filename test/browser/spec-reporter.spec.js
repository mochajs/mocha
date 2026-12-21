import { expect, test } from "@playwright/test";

// GH-2943: in the browser, the spec reporter must write its lines and its epilogue to `Mocha.process.stdout`, formatted
// like `console.log` arguments, so that a page can capture them there.
test("spec reporter writes formatted output to Mocha.process.stdout", async ({
  page,
}) => {
  const consoleMessages = [];
  page.on("console", (message) => consoleMessages.push(message.text()));

  await page.goto("/");
  await page.addScriptTag({ url: "/mocha.js" });
  const stdout = await page.evaluate(
    () =>
      new Promise((resolve) => {
        const chunks = [];
        Mocha.process.stdout.write = (chunk) => {
          chunks.push(String(chunk));
          return true;
        };
        mocha.setup({ ui: "bdd", reporter: "spec" });
        describe("Browser group", () => {
          it("passing test", () => {});
          it("failing test", () => {
            throw new Error("Expected example failure");
          });
        });
        mocha.run(() => resolve(chunks.join("")));
      }),
  );

  expect(stdout).toContain("Browser group");
  expect(stdout).toContain("passing test");
  expect(stdout).toContain("1) failing test");
  expect(stdout).toMatch(/1 passing \(\d+m?s\)/);
  expect(stdout).toContain("1 failing");
  expect(stdout).toContain("Expected example failure");
  expect(stdout).not.toMatch(/%[sd]/);
  expect(
    consoleMessages.filter((text) => text.includes("passing")),
  ).toHaveLength(0);
});
