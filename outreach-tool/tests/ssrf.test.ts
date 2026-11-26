import assert from "node:assert/strict";
import { test } from "node:test";
import { GuardError, isBlockedIp, isSocialHost, resolvePublicAddresses, validatePublicUrl } from "../src/lib/net-guard.ts";
import { fetchPublicPage } from "../src/lib/safe-fetch.ts";
import { isPathAllowed, parseRobots } from "../src/lib/robots.ts";

test("private, loopback, link-local and reserved IPv4 addresses are blocked", () => {
  for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "172.31.255.255", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "255.255.255.255", "198.18.0.1"]) {
    assert.equal(isBlockedIp(ip), true, ip);
  }
  for (const ip of ["8.8.8.8", "1.1.1.1", "172.15.0.1", "172.32.0.1", "93.184.216.34"]) {
    assert.equal(isBlockedIp(ip), false, ip);
  }
});

test("private, mapped and unparseable IPv6 addresses are blocked", () => {
  for (const ip of ["::1", "::", "fe80::1", "fc00::1", "fd12:3456::1", "::ffff:127.0.0.1", "::ffff:10.0.0.1", "::ffff:7f00:1", "64:ff9b::7f00:1", "2002:7f00:0001::1", "2001:db8::1", "not-an-ip", "ff02::1"]) {
    assert.equal(isBlockedIp(ip), true, ip);
  }
  assert.equal(isBlockedIp("2606:4700:4700::1111"), false);
  assert.equal(isBlockedIp("::ffff:8.8.8.8"), false);
});

test("only http and https URLs on standard ports without credentials are accepted", () => {
  for (const bad of [
    "file:///etc/passwd", "ftp://example.com/", "gopher://example.com", "javascript:alert(1)", "data:text/html,x",
    "http://localhost/", "http://127.0.0.1/", "http://[::1]/", "http://169.254.169.254/latest/meta-data/",
    "http://2130706433/", "http://0x7f.0.0.1/", "http://0177.0.0.1/", "http://user:pass@example.com/",
    "http://example.com:8080/", "http://intranet.local/", "http://service.internal/", "http://printer/", "not a url",
  ]) {
    assert.throws(() => validatePublicUrl(bad), GuardError, bad);
  }
  assert.equal(validatePublicUrl("https://www.example.org/contact").hostname, "www.example.org");
});

test("a host that resolves to any private address is refused (DNS rebinding style)", async () => {
  await assert.rejects(() => resolvePublicAddresses("evil.example.org", async () => [{ address: "93.184.216.34", family: 4 }, { address: "10.0.0.5", family: 4 }]), GuardError);
  await assert.rejects(() => resolvePublicAddresses("evil.example.org", async () => [{ address: "127.0.0.1", family: 4 }]), GuardError);
  await assert.rejects(() => resolvePublicAddresses("nx.example.org", async () => { throw new Error("ENOTFOUND"); }), GuardError);
  const ok = await resolvePublicAddresses("good.example.org", async () => [{ address: "93.184.216.34", family: 4 }]);
  assert.equal(ok[0].address, "93.184.216.34");
});

test("the fetcher refuses internal targets and social media hosts without any network call", async () => {
  for (const url of ["http://127.0.0.1:80/", "http://169.254.169.254/", "file:///etc/hosts", "https://www.facebook.com/somegroup", "https://instagram.com/someone", "https://x.com/someone"]) {
    await assert.rejects(() => fetchPublicPage(url), GuardError, url);
  }
  assert.equal(isSocialHost("m.facebook.com"), true);
  assert.equal(isSocialHost("notfacebook.com"), false);
});

test("robots.txt rules: longest match wins, specific agent beats wildcard, empty disallow allows all", () => {
  const rules = parseRobots("User-agent: *\nDisallow: /private/\nAllow: /private/open/\n\nUser-agent: MyHoodCircleBot\nDisallow: /contact-us/\n");
  assert.equal(isPathAllowed(rules, "/contact-us/team"), false);
  assert.equal(isPathAllowed(rules, "/private/x"), true, "specific group replaces wildcard group");
  const wildcard = parseRobots("User-agent: *\nDisallow: /private/\nAllow: /private/open/\n");
  assert.equal(isPathAllowed(wildcard, "/private/x"), false);
  assert.equal(isPathAllowed(wildcard, "/private/open/page"), true);
  assert.equal(isPathAllowed(parseRobots("User-agent: *\nDisallow:\n"), "/anything"), true);
  assert.equal(isPathAllowed(parseRobots("User-agent: *\nDisallow: /\n"), "/anything"), false);
  assert.equal(isPathAllowed(parseRobots("User-agent: *\nDisallow: /*.pdf$\n"), "/a/b.pdf"), false);
});
