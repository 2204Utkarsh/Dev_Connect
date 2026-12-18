import test from "node:test";
import assert from "node:assert/strict";
import {
  validPassword,
  validEmail,
  regex,
  httpUrl,
  tags,
  pageNumber,
  has,
  digest,
} from "../utils.js";
test("bcrypt byte limit and minimum", () => {
  assert(!validPassword("short"));
  assert(!validPassword("😀".repeat(19)));
  assert(validPassword("longpassword"));
});
test("email validation", () => {
  assert(validEmail("person@example.com"));
  assert(!validEmail("bad email"));
});
test("search input is literal", () => {
  assert(regex("a.*").test("a.*"));
  assert(!regex("a.*").test("abc"));
  assert(regex("[").test("["));
});
test("URLs only allow http/https", () => {
  assert.equal(httpUrl("javascript:alert(1)"), "");
  assert(httpUrl("https://example.com"));
});
test("bounded tags and pages", () => {
  assert.deepEqual(tags([" JS ", "JS", ""]), ["JS"]);
  assert.equal(pageNumber(9999), 100);
  assert.equal(pageNumber(-1), 0);
});
test("id comparisons and digest", () => {
  assert(has([{ _id: "id" }], "id"));
  assert.equal(digest("hello").length, 64);
});
