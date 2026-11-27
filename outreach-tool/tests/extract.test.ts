import assert from "node:assert/strict";
import { test } from "node:test";
import { extractRoleEmails, findEventHint, guessCategory, isRoleLocalPart, linkMentionsGovUk, parseSocialUrl, registrableDomain } from "../src/lib/extract.ts";

const page = "https://www.example-council.gov.uk/contact";

test("keeps role or organisation addresses printed on the site's own domain", () => {
  const html = `<p>Email <a href="mailto:Events@example-council.gov.uk?subject=Hi">us</a> or enquiries@example-council.gov.uk</p>`;
  assert.deepEqual(extractRoleEmails(html, page).map((e) => e.email).sort(), ["enquiries@example-council.gov.uk", "events@example-council.gov.uk"]);
});

test("never keeps personal named addresses", () => {
  const html = `Contact jane.smith@example-council.gov.uk, j.smith@example-council.gov.uk, bob@example-council.gov.uk and john-doe@example-council.gov.uk`;
  assert.deepEqual(extractRoleEmails(html, page), []);
});

test("never keeps free-mail or third-party domain addresses, even with role names", () => {
  const html = `info@gmail.com info@hotmail.co.uk info@someone-else.org <a href="mailto:hello@thirdparty.com">x</a> info@example-council.gov.uk.evil.com`;
  assert.deepEqual(extractRoleEmails(html, page), []);
});

test("does not guess addresses: nothing on the page means nothing returned", () => {
  assert.deepEqual(extractRoleEmails("<html><body>No contact details here. Visit example-council.gov.uk</body></html>", page), []);
});

test("decodes HTML entities and ignores script content and image names", () => {
  const html = `<script>var e="info@example-council.gov.uk"</script><p>info&#64;example-council.gov.uk</p><img src="logo@2x.png">`;
  assert.deepEqual(extractRoleEmails(html, page).map((e) => e.email), ["info@example-council.gov.uk"]);
});

test("role detection and registrable domains", () => {
  for (const ok of ["info", "enquiries", "events.team", "hello", "customer.services", "town-clerk", "info2"]) assert.equal(isRoleLocalPart(ok), true, ok);
  for (const bad of ["jane.smith", "bob", "j.smith", "mary-ann", "sarah.events.manager"]) assert.equal(isRoleLocalPart(bad), false, bad);
  assert.equal(registrableDomain("www.norfolk.gov.uk"), "norfolk.gov.uk");
  assert.equal(registrableDomain("mail.charity.org.uk"), "charity.org.uk");
  assert.equal(registrableDomain("a.b.example.com"), "example.com");
});

test("social media URLs give an account name from the URL alone", () => {
  assert.equal(parseSocialUrl("https://www.facebook.com/NorwichChoir/posts/123")?.label, "Facebook: @NorwichChoir");
  assert.equal(parseSocialUrl("https://www.instagram.com/norwich.parkrun/")?.label, "Instagram: @norwich.parkrun");
  assert.equal(parseSocialUrl("https://www.tiktok.com/@localbakes/video/1")?.label, "TikTok: @localbakes");
  assert.equal(parseSocialUrl("https://www.facebook.com/groups/norwichmums/")?.handle, "@norwichmums");
  assert.equal(parseSocialUrl("https://x.com/someone/status/1")?.label, "X: @someone");
  assert.equal(parseSocialUrl("https://example.org/page"), null);
  assert.equal(guessCategory("https://www.facebook.com/x", "x"), "social");
  assert.equal(guessCategory("https://www.norfolk.gov.uk/", "Norfolk"), "government");
  assert.equal(guessCategory("https://www.somecharity.org.uk/", "Some Charity"), "organisation");
});

test("a link containing gov.uk is government, even on a social media domain", () => {
  assert.equal(linkMentionsGovUk("https://www.facebook.com/NorfolkCouncil.gov.uk"), true);
  assert.equal(linkMentionsGovUk("https://www.facebook.com/l.php?u=https%3A%2F%2Fwww.norfolk.gov.uk%2Fevents"), true);
  assert.equal(linkMentionsGovUk("https://www.norfolk.gov.uk/events"), true);
  assert.equal(linkMentionsGovUk("https://www.facebook.com/dcmsgovuk"), false);
  assert.equal(linkMentionsGovUk("https://www.facebook.com/notgov.uk.example"), false);
  assert.equal(linkMentionsGovUk("https://example.org/page"), false);
  assert.equal(guessCategory("https://www.facebook.com/NorfolkCouncil.gov.uk", "Norfolk"), "government");
  assert.equal(guessCategory("https://www.facebook.com/dcmsgovuk", "DCMS"), "social");
});

test("event hints need an event word and a date", () => {
  assert.match(findEventHint("Welcome to our site. Our summer fete takes place on 14 June at the village hall. Contact us."), /summer fete/);
  assert.equal(findEventHint("We are a friendly group of people."), "");
});
