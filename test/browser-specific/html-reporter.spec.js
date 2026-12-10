// A lone surrogate is half of a UTF-16 surrogate pair without its other half.
// It used to make the HTML reporter throw "URIError: URI malformed" when it
// built the replay links, which stopped the whole run.
describe("HTML reporter with a lone surrogate \uD800 in a suite title", function () {
  function grepOf(link) {
    return new RegExp(new URL(link.href).searchParams.get("grep"));
  }

  it("renders a test with a lone surrogate \uDF7E in its title", function () {});

  it("links to tests and suites with lone surrogates", function () {
    var report = document.getElementById("mocha-report");
    var suiteLink = report.querySelector(".suite h1 a");
    var testLink = report.querySelector(".test .replay");
    var suiteTitle = this.test.parent.fullTitle();
    var testTitle = this.test.parent.tests[0].fullTitle();

    expect(grepOf(suiteLink).test(suiteTitle + " x"), "to be true");
    expect(grepOf(testLink).test(testTitle), "to be true");
    expect(grepOf(testLink).test(this.test.fullTitle()), "to be false");
  });
});
