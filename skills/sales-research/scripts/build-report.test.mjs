// Run: node --test scripts/build-report.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { qualTotal, verdict, sentimentTotal } from "./build-report.mjs";

test("qualification total uses rubric weights", () => {
  const rows = [["Fit",4],["Financial health",3],["Payment risk",3],["Access to decision-makers",4],["Potential",4]].map(([area, score]) => ({ area, score }));
  assert.equal(qualTotal(rows).total, 72);
  assert.equal(qualTotal(rows).provisional, false);
  assert.equal(qualTotal([{ area: "Fit", score: null }]).provisional, true);
});

test("verdict bands and red-flag override", () => {
  assert.equal(verdict(80, []), "Pursue");
  assert.equal(verdict(60, []), "Pursue with safeguards");
  assert.equal(verdict(40, []), "Low priority");
  assert.equal(verdict(90, ["NCLT case"]), "Verify first");
});

test("sentiment: bias, confidence, clamp, no-data exclusion", () => {
  const s = sentimentTotal([
    { weight: 30, bias: 0, confidence: 1, score: 8 },
    { weight: 10, bias: -1, confidence: 1, score: 10 },   // 9
    { weight: 15, bias: 0.5, confidence: 0.5, score: 10 }, // clamped to 10
    { weight: 10, bias: 0, confidence: 0, score: 2 },     // excluded
    { weight: 10, bias: 0, confidence: 1, score: null }   // excluded
  ]);
  // (8*30 + 9*10 + 10*7.5) / 47.5 * 10 = 85.26 -> 85
  assert.equal(s.score, 85);
  assert.equal(s.band, "Positive");
  assert.equal(sentimentTotal([]).score, null);
});

import { fileStem, level } from "./build-report.mjs";
import { parseGstin, checkDigit } from "./gstin.mjs";

test("file name is the company name, safe for any OS", () => {
  assert.equal(fileStem("KAS Group / UHP: Tech*"), "KAS Group UHP Tech");
  assert.equal(fileStem("   "), "Company");
});

test("bar colour follows level", () => {
  assert.equal(level(2, 5), "mid"); assert.equal(level(1, 5), "low");
  assert.equal(level(3, 5), "good"); assert.equal(level(80, 100), "high"); assert.equal(level(null, 5), "none");
});

test("GSTIN check digit and decode", () => {
  const g = "27AAPFU0939F1Z" + checkDigit("27AAPFU0939F1Z");
  assert.equal(g, "27AAPFU0939F1ZV"); // widely published sample GSTIN
  const r = parseGstin(g.toLowerCase());
  assert.equal(r.valid, true); assert.equal(r.state, "Maharashtra"); assert.equal(r.entity_type, "Firm / LLP");
  assert.equal(parseGstin("27AAPFU0939F1ZX").valid, false);
  assert.equal(parseGstin("12345").valid, false);
});

import { purgeSentiment } from "./build-report.mjs";
test("purge removes scoring inputs and keeps the result", () => {
  const j = purgeSentiment({ sentiment: { sources: [{ name: "News", weight: 30, bias: 0, confidence: 1, score: 8, adjusted: 8, summary: "ok" }] } }, { score: 80, band: "Positive" });
  assert.deepEqual(j.sentiment.sources[0], { name: "News", adjusted: 8, summary: "ok" });
  assert.equal(j.sentiment.score, 80);
});
