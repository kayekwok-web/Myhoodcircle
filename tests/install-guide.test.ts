import assert from "node:assert/strict";
import test from "node:test";
import {
  browserOptions,
  detectBrowser,
  stepsForPick,
  type Browser,
} from "../src/lib/install-guide.ts";

const UA = {
  iosSafari: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  iosChrome: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1",
  iosFirefox: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/120.0 Mobile/15E148 Safari/605.1.15",
  androidChrome: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  androidEdge: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 EdgA/120.0.0.0",
  samsung: "Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/23.0 Chrome/115.0.0.0 Mobile Safari/537.36",
  androidOpera: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36 OPR/78.0",
  androidFirefox: "Mozilla/5.0 (Android 14; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0",
  desktopEdge: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
  desktopChrome: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  desktopOpera: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 OPR/106.0.0.0",
  desktopFirefox: "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0",
  macSafari: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15",
};

test("detects the browser in the right order", () => {
  const cases: Array<[string, string, Browser]> = [
    [UA.iosSafari, "ios", "safari"],
    [UA.iosChrome, "ios", "chrome"],
    [UA.iosFirefox, "ios", "firefox"],
    [UA.androidChrome, "android", "chrome"],
    [UA.androidEdge, "android", "edge"],
    [UA.samsung, "android", "samsung"],
    [UA.androidOpera, "android", "opera"],
    [UA.androidFirefox, "android", "firefox"],
    [UA.desktopEdge, "desktop", "edge"],
    [UA.desktopChrome, "desktop", "chrome"],
    [UA.desktopOpera, "desktop", "opera"],
    [UA.desktopFirefox, "desktop", "firefox"],
    [UA.macSafari, "desktop", "safari"],
  ];
  for (const [ua, platform, browser] of cases) {
    assert.deepEqual(detectBrowser(ua), { platform, browser }, ua);
  }
});

test("iPadOS asking for a desktop site is still iOS", () => {
  assert.equal(detectBrowser(UA.macSafari, { platform: "MacIntel", maxTouchPoints: 5 }).platform, "ios");
});

test("every browser on iOS shows Share, Add to Home Screen", () => {
  for (const b of ["safari", "chrome", "firefox", "edge", "opera", "samsung"] as const) {
    assert.match(stepsForPick("ios", b), /Share, Add to Home Screen/, b);
  }
});

test("agreed minimal wording on Android", () => {
  assert.match(stepsForPick("android", "chrome"), /^Menu, Install app/);
  assert.equal(stepsForPick("android", "firefox"), "Menu, Install");
  assert.equal(stepsForPick("android", "edge"), "Menu, Add to phone");
  assert.equal(stepsForPick("android", "samsung"), "Menu, Add page to, Home screen");
});

test("list has all six browsers with the detected one first", () => {
  const list = browserOptions({ platform: "android", browser: "samsung" });
  assert.deepEqual(
    list.map((o) => o.browser),
    ["samsung", "safari", "chrome", "firefox", "edge", "opera"],
  );
  assert.equal(list[0].detected, true);
  assert.equal(list.filter((o) => o.detected).length, 1);
});
