import assert from "node:assert/strict";
import { test } from "node:test";
import { emailDomain, emailDomainType } from "../src/lib/email-domain.ts";
import { GOV_HOST } from "../src/lib/extract.ts";

test("every allow-listed government suffix is recognised", () => {
  const addresses = [
    "events@city.gov",
    "events@leeds.gov.uk",
    "events@holyrood.gov.scot",
    "events@cardiff.gov.wales",
    "events@met.police.uk",
    "events@trust.nhs.uk",
    "events@army.mod.uk",
    "events@parliament.uk",
    "events@senedd.parliament.uk",
    "events@cardiff.llyw.cymru",
    "events@board.nhs.scot",
  ];
  for (const a of addresses) assert.equal(emailDomainType(a), "government", a);
});

test("the general gov.<country> pattern covers other countries", () => {
  for (const a of ["a@health.gov.ie", "a@dept.gov.au", "a@ministry.gov.in", "a@dept.gov.nz"]) {
    assert.equal(emailDomainType(a), "government", a);
  }
});

test("bare domains match without a leading dot", () => {
  for (const a of ["a@gov.uk", "a@nhs.uk", "a@police.uk", "a@mod.uk", "a@llyw.cymru", "a@nhs.scot", "a@gov.scot", "a@gov.wales"]) {
    assert.equal(emailDomainType(a), "government", a);
  }
  assert.ok(GOV_HOST.test("gov.uk"));
  assert.ok(GOV_HOST.test("www.gov.uk"));
});

test("look-alike domains are not government", () => {
  for (const a of ["a@mygov.uk", "a@notnhs.uk", "a@gov.uk.example.com", "a@councilgov.scot", "a@example.org.uk", "a@fakellyw.cymru"]) {
    assert.equal(emailDomainType(a), "other", a);
  }
});

test("free-mail providers are classified as free-mail", () => {
  for (const a of ["a@gmail.com", "a@GMAIL.com", "a@outlook.com", "a@btinternet.com", "a@icloud.com"]) {
    assert.equal(emailDomainType(a), "free-mail", a);
  }
});

test("ordinary organisation domains are other", () => {
  for (const a of ["info@oaktrust.org", "hello@charity.org.uk", "x@shop.co.uk"]) {
    assert.equal(emailDomainType(a), "other", a);
  }
});

test("invalid or empty values are other and have no domain", () => {
  for (const a of ["", "no-at-sign", "@gov.uk", "a@", "a@nodot"]) {
    assert.equal(emailDomainType(a), "other", a);
    assert.equal(emailDomain(a), null, a);
  }
});

test("emailDomain returns the lower-case part after the last @", () => {
  assert.equal(emailDomain(" Events@Leeds.GOV.uk "), "leeds.gov.uk");
  assert.equal(emailDomain("a@b@oaktrust.org"), "oaktrust.org");
  assert.equal(emailDomain("events@leeds.gov.uk."), "leeds.gov.uk");
});
