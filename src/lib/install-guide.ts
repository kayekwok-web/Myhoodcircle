export type Platform = "ios" | "android" | "desktop";
export type Browser = "edge" | "samsung" | "opera" | "firefox" | "chrome" | "safari";

export type Detected = { platform: Platform; browser: Browser };

export const BROWSER_NAMES: Record<Browser, string> = {
  chrome: "Chrome",
  safari: "Safari",
  firefox: "Firefox",
  edge: "Edge",
  samsung: "Samsung Internet",
  opera: "Opera",
};

/**
 * Order matters: Edge, Samsung and Opera all say "Chrome" in their user agent,
 * and Chrome and everything else on iOS say "Safari". Safari is the last resort.
 */
export function detectBrowser(
  ua: string,
  hints: { platform?: string; maxTouchPoints?: number } = {},
): Detected {
  const isIos =
    /iPad|iPhone|iPod/.test(ua) ||
    (hints.platform === "MacIntel" && (hints.maxTouchPoints ?? 0) > 1);
  const platform: Platform = isIos ? "ios" : /Android/i.test(ua) ? "android" : "desktop";

  let browser: Browser;
  if (/Edg\/|EdgA\/|EdgiOS\//.test(ua)) browser = "edge";
  else if (/SamsungBrowser/.test(ua)) browser = "samsung";
  else if (/OPR\/|OPiOS\/|Opera/.test(ua)) browser = "opera";
  else if (/FxiOS|Firefox/.test(ua)) browser = "firefox";
  else if (/CriOS|Chrome|Chromium/.test(ua)) browser = "chrome";
  else if (/Safari\//.test(ua)) browser = "safari";
  else browser = "chrome";
  return { platform, browser };
}

/** Every iOS browser is WebKit underneath, so they all use Share. */
const IOS_STEPS = "Share, Add to Home Screen";

const STEPS: Record<Platform, Partial<Record<Browser, string>>> = {
  ios: {
    safari: IOS_STEPS,
    chrome: IOS_STEPS,
    firefox: IOS_STEPS,
    edge: IOS_STEPS,
    opera: IOS_STEPS,
  },
  android: {
    chrome: "Menu, Install app (or Add to Home screen)",
    firefox: "Menu, Install",
    edge: "Menu, Add to phone",
    samsung: "Menu, Add page to, Home screen",
    opera: "Menu, Add to, Home screen",
  },
  desktop: {
    chrome: "Install icon in the address bar, or Menu, Install",
    edge: "Install icon in the address bar, or Menu, Apps, Install",
    opera: "Install icon in the address bar",
    safari: "Share, Add to Dock",
    firefox: "Not available in Firefox on desktop. Use Chrome or Edge.",
  },
};

const ORDER: Browser[] = ["safari", "chrome", "firefox", "edge", "samsung", "opera"];

const NOT_AVAILABLE: Record<Platform, Partial<Record<Browser, string>>> = {
  ios: { samsung: `Samsung Internet isn't on iPhone or iPad. Use ${IOS_STEPS}.` },
  android: { safari: "Safari isn't available on Android. Use Chrome: Menu, Install app." },
  desktop: { samsung: "Samsung Internet is for Android phones. Use Chrome or Edge." },
};

/** The detected browser first, then the rest in a fixed order. */
export function browserOptions(detected: Detected): Array<{ browser: Browser; name: string; detected: boolean }> {
  const rest = ORDER.filter((b) => b !== detected.browser);
  return [detected.browser, ...rest].map((b) => ({
    browser: b,
    name: BROWSER_NAMES[b],
    detected: b === detected.browser,
  }));
}

/** Minimal steps for the browser the visitor picked, on their kind of device. */
export function stepsForPick(platform: Platform, browser: Browser): string {
  return STEPS[platform][browser] ?? NOT_AVAILABLE[platform][browser] ?? stepsFor({ platform, browser: "chrome" });
}

export function stepsFor({ platform, browser }: Detected): string {
  return STEPS[platform][browser] ?? STEPS[platform].chrome ?? IOS_STEPS;
}
