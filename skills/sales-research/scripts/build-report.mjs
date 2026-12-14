#!/usr/bin/env node
// Builds <Company>.md, <Company>.html and <Company>.pdf from a findings JSON.
// Usage: node build-report.mjs <findings.json> [outDir] [--keep-inputs]
// After a build, sentiment weights, bias and confidence are removed from findings.json (use --keep-inputs to keep them).
// Scores are computed here, not trusted from the JSON, so the maths is always consistent.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname, basename, resolve } from "node:path";
import { createRequire } from "node:module";

// Set the project's git URL here when it is known. Empty = a blank line for it in the footer.
const PROJECT_URL = "https://github.com/varunspike/GSTN-Based-Research-Skill";
const FOOTER = "Written in ASD-STE100 Simplified Technical English. Prepared with the open-source project: ";
const WEIGHTS = { Fit: 25, "Financial health": 20, "Payment risk": 20, "Access to decision-makers": 15, Potential: 20 };
const NOTE = "Each source has a score from 0 to 10. 0 is very bad, 5 is neutral, 10 is very good. A source with no data is not in the total.";
const MODES = { prospect: "Prospect", competitor: "Competitor", other: "Outside our domain" };

export function qualTotal(rows) {
  const scored = rows.filter(r => r.score != null);
  const t = Math.round(scored.reduce((a, r) => a + (r.score / 5) * (WEIGHTS[r.area] ?? r.weight), 0));
  return { total: t, provisional: scored.length < rows.length || rows.some(r => r.provisional) };
}

export function verdict(total, redFlags) {
  if (redFlags.length) return "Verify first";
  return total >= 75 ? "Pursue" : total >= 55 ? "Pursue with safeguards" : "Low priority";
}

// Each source: score 0-10 (5 = neutral), bias in points (corrects known skew), confidence 0-1 (volume and recency).
export function sentimentTotal(sources) {
  let num = 0, den = 0;
  for (const s of sources) {
    if (s.score == null || !s.confidence) continue;
    const adj = Math.min(10, Math.max(0, s.score + (s.bias || 0)));
    s.adjusted = Math.round(adj * 10) / 10;
    num += adj * s.weight * s.confidence;
    den += s.weight * s.confidence;
  }
  if (!den) return { score: null, band: "No data" };
  const score = Math.round((num / den) * 10);
  return { score, band: score >= 60 ? "Positive" : score >= 40 ? "Mixed / neutral" : "Negative" };
}

// File name = the company researched, safe on Windows, macOS and Linux.
export function fileStem(company) {
  return String(company).replace(/[\\/:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 120) || "Company";
}

// Colour follows the level, so a glance tells good from bad.
export function level(v, max) {
  if (v == null) return "none";
  const r = v / max;
  return r < 0.4 ? "low" : r < 0.6 ? "mid" : r < 0.75 ? "good" : "high";
}

const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const segs = (v, max, n = 10) => Math.round(((v ?? 0) / max) * n);
const mdBar = (v, max, n = 10) => v == null ? "— no data" : "▰".repeat(segs(v, max, n)) + "▱".repeat(n - segs(v, max, n));
const htmlBar = (v, max, n = 10, cls = "") =>
  `<span class="bar ${cls} lv-${level(v, max)}">${Array.from({ length: n }, (_, i) => `<i${v != null && i < segs(v, max, n) ? ' class="on"' : ""}></i>`).join("")}</span>`;
const link = l => l.url ? `<a href="${esc(l.url)}">${esc(l.title || l.url)}</a>` : esc(l.title);
const mdLink = l => l.url ? `[${l.title || l.url}](${l.url})` : l.title;
const footerMd = () => `*${FOOTER}${PROJECT_URL ? `[${PROJECT_URL}](${PROJECT_URL})` : "____________________________"}*`;

function toMarkdown(d, q, s) {
  const L = [];
  L.push(...(d.logo && !/^https?:/.test(d.logo) ? [`![${d.company} logo](${basename(d.logo)})`, ""] : d.logo ? [`![${d.company} logo](${d.logo})`, ""] : []), `# ${d.company}`, "", `Prospect research report${d.prepared_for ? ` for ${d.prepared_for}` : ""}. Type: **${MODES[d.mode] || MODES.prospect}**.`, "");
  L.push(`**CIN:** ${d.cin || "—"} | **GSTIN:** ${d.gstin || "—"} | **Location:** ${d.location || "—"} | **Segment:** ${d.segment || "—"} | **Depth:** ${d.depth || "Quick"} | **Date:** ${d.date}`, "");
  L.push(`| Qualification score | Sentiment score |`, `|---|---|`);
  L.push(`| **${q.total}** / 100${q.provisional ? " (provisional)" : ""}, min 0, max 100, ${mdBar(q.total, 100)} | **${s.score ?? "—"}** / 100, min 0, max 100, ${mdBar(s.score, 100)} |`);
  L.push(`| **${d.verdict}** | **${s.band}** (news window: ${d.sentiment?.window || "—"}) |`, "");
  if (d.summary) L.push(d.summary, "");
  if (d.snapshot) L.push(`## Company snapshot`, "", `| Item | Detail |`, `|---|---|`, ...Object.entries(d.snapshot).map(([k, v]) => `| ${k} | ${v} |`), "");
  if (d.comparison?.length) L.push(`## How we compare`, "", `| Area | Us | Them |`, `|---|---|---|`, ...d.comparison.map(c => `| ${c.aspect} | ${c.us} | ${c.them} |`), "");
  if (d.contacts?.length) L.push(`## Key contacts`, "", `| Name | Role in the deal | How to reach | Note |`, `|---|---|---|---|`, ...d.contacts.map(c => `| ${c.name} | ${c.role || ""} | ${c.reach || ""} | ${c.note || ""} |`), "");
  if (d.events?.length) L.push(`## Recent events`, "", ...d.events.map(e => `- **${e.date || ""}** ${e.event}${e.url ? ` ([link](${e.url}))` : ""}`), "");
  L.push(`## Scorecard`, "", `| Area | Weight | Score (1–5) | Evidence | Source |`, `|---|---|---|---|---|`);
  for (const r of d.scorecard) L.push(`| ${r.area} | ${WEIGHTS[r.area] ?? r.weight} | ${r.score ?? "—"} ${mdBar(r.score, 5, 5)} | ${r.evidence || ""} | ${r.source || ""} |`);
  L.push("", `## Public opinion (sentiment)`, "", NOTE, "");
  L.push(`| Source | Score (0–10) | Finding |`, `|---|---|---|`);
  for (const x of d.sentiment?.sources || [])
    L.push(`| ${x.name} | ${mdBar(x.adjusted ?? null, 10)} ${x.adjusted ?? ""} | ${x.summary || "Nothing found"}${(x.links || []).length ? " — " + x.links.map(mdLink).join(", ") : ""} |`);
  L.push("", `## Red flags`, "", ...(d.red_flags?.length ? d.red_flags.map(x => `- ${x}`) : ["- None confirmed."]));
  if (d.unverified?.length) L.push("", `## Unverified`, "", ...d.unverified.map(x => `- ${x}`));
  if (d.to_verify?.length) L.push("", `## Check before you give credit`, "", ...d.to_verify.map(x => `- [ ] ${x}`));
  L.push("", `## Verdict: ${d.verdict}`, "", d.terms || "", "");
  if (d.pitch) L.push(`**Sales angle:** ${d.pitch}`, "");
  if (d.next_steps?.length) L.push(`## Next steps`, "", ...d.next_steps.map((x, i) => `${i + 1}. ${x}`), "");
  if (d.competitors?.length) L.push(`## Current vendors and competitors`, "", ...d.competitors.map(x => `- ${x}`), "");
  L.push(`## Before the meeting`, "", `**What we know**`, ...(d.brief?.learned || []).map((x, i) => `${i + 1}. ${x}`), "");
  L.push(`**What they may need**`, ...(d.brief?.hypotheses || []).map((x, i) => `${i + 1}. ${x}`), "");
  L.push(`**Questions to ask**`, ...(d.brief?.questions || []).map((x, i) => `${i + 1}. ${x}`), "");
  L.push(`## Sources`, "", ...(d.sources || []).map(x => `- ${mdLink(x)}${x.date ? ` (${x.date})` : ""}${x.status ? ` — ${x.status}` : ""}`), "");
  const ap = d.appendix;
  if (ap) {
    L.push(`## Appendix: quick links`, "");
    if (ap.website) L.push(`**Company website:** ${mdLink(ap.website)}`, "");
    if (ap.people?.length) L.push(`**Key people on LinkedIn**`, "", ...ap.people.map(x => `- ${x.name}${x.role ? `, ${x.role}` : ""}: ${x.linkedin ? `[LinkedIn profile](${x.linkedin})` : "profile not found"}`), "");
    if (ap.news?.length) L.push(`**Latest news**`, "", ...ap.news.map(x => `- ${x.date ? `**${x.date}** ` : ""}${mdLink(x)}${x.source ? ` (${x.source})` : ""}`), "");
  }
  L.push("---", "", footerMd(), "");
  return L.join("\n");
}

const VERDICT_CLASS = { Pursue: "v-go", "Pursue with safeguards": "v-care", "Low priority": "v-low", "Verify first": "v-check" };
const AREA_CLASS = { Fit: "a1", "Financial health": "a2", "Payment risk": "a3", "Access to decision-makers": "a4", Potential: "a5" };

const CSS = `
@page{size:A4;margin:0}
:root{--ink:#221a4d;--ink2:#5b5480;--line:#e4e0f3;--tint:#f6f4ff;--blue:#3b5bdb;--violet:#7048e8;
--low:#e8484d;--mid:#f08c00;--good:#0ca678;--high:#2f9e44;--none:#d6d2e6}
*{box-sizing:border-box}
html,body{margin:0;background:#fff;color:var(--ink);font:10.5pt/1.5 "Atkinson Hyperlegible",Inter,system-ui,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
a{color:var(--blue);text-decoration:none}
h1,h2,.num{font-family:"Bricolage Grotesque",Inter,system-ui,sans-serif}
.pg{width:100%;border-collapse:collapse}.pg>thead td{height:12mm;padding:0}.pg>tfoot td{height:16mm;padding:0;vertical-align:bottom}
.pfoot{display:flex;justify-content:space-between;gap:4mm;white-space:nowrap;margin:0 14mm 6mm;padding-top:2.5mm;border-top:1.5px solid var(--line);font-size:8pt;color:var(--ink2)}
.pfoot a{font-weight:700}.pg>tbody>tr>td{padding:0}
.hero{margin-top:-12mm}
.body{padding:0 14mm}
/* hero: the band colour is the verdict */
.hero{color:#fff;padding:13mm 14mm 9mm;position:relative;overflow:hidden;margin-bottom:8mm}
.hero.v-go{background:#12805c}.hero.v-care{background:#c25a00}.hero.v-low{background:#c92a2a}.hero.v-check{background:#a61e78}
.hero::after{content:"";position:absolute;right:-30mm;top:-34mm;width:110mm;height:110mm;border-radius:50%;background:rgba(255,255,255,.09)}
.hero::before{content:"";position:absolute;right:28mm;bottom:-46mm;width:70mm;height:70mm;border-radius:50%;background:rgba(255,255,255,.07)}
.logo{position:absolute;top:10mm;right:14mm;z-index:2;background:#fff;border-radius:4mm;padding:2.5mm 3.5mm;box-shadow:0 2mm 6mm rgba(0,0,0,.18)}
.logo img{display:block;max-height:17mm;max-width:42mm}
.for{font-size:9.5pt;opacity:.85;position:relative}
.mode{display:inline-block;margin-left:6px;padding:1px 9px;border-radius:99px;background:rgba(255,255,255,.2);font-weight:700}
h1{font-size:31pt;line-height:1.02;letter-spacing:-.025em;margin:5mm 0 3mm;font-weight:800;max-width:128mm;position:relative}
.ids{display:flex;flex-wrap:wrap;gap:2mm 6mm;font-size:9pt;position:relative;margin-bottom:7mm}
.ids span{opacity:.75}.ids b{font-weight:700}
.tiles{display:grid;grid-template-columns:1fr 1fr 1.15fr;gap:4mm;position:relative}
.tile{background:#fff;color:var(--ink);border-radius:5mm;padding:4mm 5mm}
.tile .k{font-size:9pt;color:var(--ink2);font-weight:700}
.num{font-size:34pt;font-weight:800;line-height:1;letter-spacing:-.03em;margin:2mm 0 3mm}
.num small{font-size:12pt;color:var(--ink2);font-weight:600;margin-left:1mm}
.mm{display:flex;justify-content:space-between;font-size:8pt;color:var(--ink2);margin-top:1.5mm}
.tile .band{font-weight:700;margin-top:1.5mm;font-size:9.5pt}
.verdict .big{font-family:"Bricolage Grotesque",Inter,sans-serif;font-size:17pt;font-weight:800;line-height:1.1;margin:2mm 0 2mm}
.verdict p{margin:0;font-size:9pt;color:var(--ink2)}
.v-go .verdict .big{color:#12805c}.v-care .verdict .big{color:#c25a00}.v-low .verdict .big{color:#c92a2a}.v-check .verdict .big{color:#a61e78}
/* bars: colour = level */
.bar{display:inline-flex;gap:2px;vertical-align:middle}
.bar i{display:block;width:3.4mm;height:3mm;border-radius:1px;background:var(--none)}
.lv-low i.on{background:var(--low)}.lv-mid i.on{background:var(--mid)}.lv-good i.on{background:var(--good)}.lv-high i.on{background:var(--high)}
.bar.wide{display:flex}.bar.wide i{flex:1;height:4.5mm;border-radius:1.5px}
.lead{font-size:12pt;line-height:1.5;margin:0 0 6mm;max-width:165mm}
h2{font-size:14pt;font-weight:800;letter-spacing:-.01em;margin:7mm 0 3mm;display:flex;align-items:center;gap:2.5mm}
h2 .dot{width:3.2mm;height:3.2mm;border-radius:50%;background:var(--c,var(--violet))}
table.t{width:100%;border-collapse:collapse;font-size:9.5pt}
.t th{text-align:left;color:var(--ink2);font-weight:700;font-size:8.5pt;padding:1.5mm 2mm;border-bottom:2px solid var(--line)}
.t td{padding:2.2mm 2mm;border-bottom:1px solid var(--line);vertical-align:top}
.t td.n{white-space:nowrap}.muted{color:var(--ink2);font-size:8.5pt}
.two{display:grid;grid-template-columns:1fr 1fr;gap:6mm}
.stack .kv{grid-template-columns:40mm 1fr}
.kv{display:grid;grid-template-columns:34mm 1fr;gap:1.6mm 4mm;background:var(--tint);border-radius:4mm;padding:4mm 5mm;font-size:9.5pt}
.kv b{color:var(--ink2);font-weight:700}
.area{display:flex;align-items:center;gap:2mm;font-weight:700}
.area::before{content:"";width:1.4mm;height:5mm;border-radius:1mm;background:var(--ac)}
.a1{--ac:#3b5bdb}.a2{--ac:#0ca678}.a3{--ac:#f08c00}.a4{--ac:#ae3ec9}.a5{--ac:#e64980}
.tl{list-style:none;margin:0;padding:0 0 0 5mm;border-left:2px solid #d0bfff}
.tl li{position:relative;margin:0 0 3mm}
.tl li::before{content:"";position:absolute;left:-6.6mm;top:1.3mm;width:2.8mm;height:2.8mm;border-radius:50%;background:var(--violet);border:2px solid #fff}
.tl .d{font-weight:700;color:var(--violet);font-size:9pt;margin-right:2mm}
.panel{border-radius:4mm;padding:3.5mm 5mm;font-size:9.5pt}
.panel h3,.ax h3{display:inline-block;margin:0 0 2.5mm;padding:.7mm 3.2mm;border-radius:99px;background:var(--pc);color:#fff;font-size:8.8pt;font-weight:700}
.panel ul,.panel ol{margin:0;padding-left:5mm}
.panel,.ax{background:var(--pbg);border:1px solid var(--pbd)}
.p-red{--pc:#e03131;--pbg:#fff5f5;--pbd:#ffc9c9}
.p-amber{--pc:#e67700;--pbg:#fff9db;--pbd:#ffe08a}
.p-blue{--pc:#3b5bdb;--pbg:#edf2ff;--pbd:#c5d1fb}
.p-green{--pc:#099268;--pbg:#ebfbee;--pbd:#b2f2bb}
.chk{list-style:none;padding-left:0!important}.chk li::before{content:"☐ ";color:var(--mid);font-weight:700}
.angle{font-family:"Bricolage Grotesque",Inter,sans-serif;font-size:13pt;font-weight:700;line-height:1.3;color:#087f5b;margin:0 0 2.5mm}
.steps{counter-reset:s;list-style:none;padding:0!important;margin:0}
.steps li{counter-increment:s;display:flex;gap:3mm;margin-bottom:2mm}
.steps li::before{content:counter(s);flex:none;width:6mm;height:6mm;border-radius:50%;background:var(--good);color:#fff;font-weight:700;font-size:9pt;display:flex;align-items:center;justify-content:center}
.three{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}

.three .q{--pc:#7048e8;--pbg:#f3f0ff;--pbd:#d0bfff}
.three .k1{--pc:#3b5bdb;--pbg:#edf2ff;--pbd:#c5d1fb}.three .k2{--pc:#d6336c;--pbg:#fff0f6;--pbd:#fcc2d7}
.src{columns:2;column-gap:8mm;font-size:8.5pt;color:var(--ink2);padding-left:4mm}
.src li{break-inside:avoid;margin-bottom:1mm;word-break:break-word}
.pfoot .blank{display:inline-block;width:60mm;border-bottom:1px solid var(--ink2);height:3.5mm;vertical-align:bottom}
.legend{font-size:8.5pt;color:var(--ink2);margin-top:2mm;display:flex;gap:4mm;flex-wrap:wrap}
.legend i{display:inline-block;width:3mm;height:3mm;border-radius:1px;margin-right:1mm;vertical-align:-.3mm}
tr,.panel,.tile,.kv>*,.tl li,.appx{break-inside:avoid}
h2{break-after:avoid}
section.keep{break-inside:avoid}
section.last{break-inside:auto}
.appx{break-inside:avoid;margin-top:2mm}
.axg{display:grid;grid-template-columns:1fr 1.4fr;gap:4mm;margin-bottom:4mm}
.ax{--pc:#3b5bdb;--pbg:#edf2ff;--pbd:#c5d1fb;border-radius:4mm;padding:3.5mm 5mm;font-size:9.5pt}
.ax ul{margin:0;padding-left:4.5mm}.ax li{margin-bottom:1.5mm}
.big-link{display:block;font-family:"Bricolage Grotesque",Inter,sans-serif;font-size:13pt;font-weight:800;word-break:break-all}
.news{list-style:none;padding-left:0!important}.news .d{display:inline-block;min-width:22mm;font-weight:700;color:var(--violet)}.foot{break-inside:avoid}
`;

// Footer sits in the outer table footer, so Chromium repeats it at the bottom of every PDF page.
const footerHtml = () => `<span>Written in ASD-STE100 Simplified Technical English.</span><span>Prepared with the open-source project: ${PROJECT_URL ? `<a href="${esc(PROJECT_URL)}">${esc(PROJECT_URL.replace(/^https?:\/\//, ""))}</a>` : `<span class="blank"></span>`}</span>`;

function appendixHtml(ap, h2) {
  if (!ap) return "";
  const card = (t, body) => `<div class="ax"><h3>${t}</h3>${body}</div>`;
  return `<div class="appx">${h2("Appendix: quick links", "#3b5bdb")}<div class="axg">
  ${ap.website ? card("Company website", `<a class="big-link" href="${esc(ap.website.url)}">${esc(ap.website.title || ap.website.url)}</a>`) : ""}
  ${ap.people?.length ? card("Key people on LinkedIn", `<ul>${ap.people.map(x => `<li><b>${esc(x.name)}</b>${x.role ? `<span class="muted">, ${esc(x.role)}</span>` : ""}<br>${x.linkedin ? `<a href="${esc(x.linkedin)}">LinkedIn profile</a>` : `<span class="muted">Profile not found</span>`}</li>`).join("")}</ul>`) : ""}
  </div>
  ${ap.news?.length ? card("Latest news", `<ul class="news">${ap.news.map(x => `<li>${x.date ? `<span class="d">${esc(x.date)}</span>` : ""}${link(x)}${x.source ? ` <span class="muted">${esc(x.source)}</span>` : ""}</li>`).join("")}</ul>`) : ""}</div>`;
}

function htmlRaw(d, q, s) {
  const vc = VERDICT_CLASS[d.verdict] || "v-care";
  const h2 = (t, c) => `<h2 style="--c:${c}"><span class="dot"></span>${esc(t)}</h2>`;
  const ul = (xs, cls = "") => `<ul class="${cls}">${(xs || []).map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
  const ol = xs => `<ol>${(xs || []).map(x => `<li>${esc(x)}</li>`).join("")}</ol>`;
  const tile = (k, v, band) => `<div class="tile"><div class="k">${k}</div><div class="num">${v ?? "—"}<small>/ 100</small></div>${htmlBar(v, 100, 10, "wide")}<div class="mm"><span>min 0</span><span>max 100</span></div><div class="band">${esc(band)}</div></div>`;
  const ids = [["CIN", d.cin], ["GSTIN", d.gstin], ["Location", d.location], ["Segment", d.segment], ["Depth", d.depth || "Quick"], ["Date", d.date]]
    .filter(([, v]) => v).map(([k, v]) => `<div><span>${k}</span> <b>${esc(v)}</b></div>`).join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>${esc(d.company)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,800&display=swap" rel="stylesheet">
<style>${CSS}</style></head><body><table class="pg"><thead><tr><td></td></tr></thead><tfoot><tr><td><div class="pfoot">${footerHtml()}</div></td></tr></tfoot><tbody><tr><td>
<header class="hero ${vc}">
  ${d.logoSrc ? `<div class="logo"><img src="${esc(d.logoSrc)}" alt="${esc(d.company)} logo"></div>` : ""}
  <div class="for">Prospect research report${d.prepared_for ? ` for ${esc(d.prepared_for)}` : ""} <span class="mode">${esc(MODES[d.mode] || MODES.prospect)}</span></div>
  <h1>${esc(d.company)}</h1>
  <div class="ids">${ids}</div>
  <div class="tiles">
    ${tile("Qualification score" + (q.provisional ? " (provisional)" : ""), q.total, d.verdict)}
    ${tile("Sentiment score", s.score, `${s.band}, news from the last ${d.sentiment?.window || "—"}`)}
    <div class="tile verdict"><div class="k">Decision</div><div class="big">${esc(d.verdict)}</div><p>${esc(d.terms || "")}</p></div>
  </div>
</header>
<div class="body">
${d.summary ? `<p class="lead">${esc(d.summary)}</p>` : ""}
${d.snapshot || d.events?.length ? `<div class="stack">
  ${d.snapshot ? `<section>${h2("Company snapshot", "#3b5bdb")}<div class="kv">${Object.entries(d.snapshot).map(([k, v]) => `<b>${esc(k)}</b><span>${esc(v)}</span>`).join("")}</div></section>` : "<div></div>"}
  ${d.events?.length ? `<section>${h2("Recent events", "#7048e8")}<ul class="tl">${d.events.map(e => `<li><span class="d">${esc(e.date)}</span>${esc(e.event)}${e.url ? ` <a href="${esc(e.url)}">link</a>` : ""}</li>`).join("")}</ul></section>` : ""}
</div>` : ""}
${d.contacts?.length ? `<section>${h2("Key contacts", "#e64980")}<table class="t"><tr><th>Name</th><th>Role in the deal</th><th>How to reach</th><th>Note</th></tr>${d.contacts.map(c => `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.role)}</td><td>${esc(c.reach)}</td><td class="muted">${esc(c.note)}</td></tr>`).join("")}</table></section>` : ""}
${d.comparison?.length ? `<section>${h2("How we compare", "#f08c00")}<table class="t"><tr><th>Area</th><th>Us</th><th>Them</th></tr>${d.comparison.map(c => `<tr><td><b>${esc(c.aspect)}</b></td><td>${esc(c.us)}</td><td>${esc(c.them)}</td></tr>`).join("")}</table></section>` : ""}
<section>${h2("Scorecard", "#3b5bdb")}
<table class="t"><tr><th>Area</th><th>Weight</th><th>Score</th><th>Evidence</th><th>Source</th></tr>
${d.scorecard.map(r => `<tr><td><span class="area ${AREA_CLASS[r.area] || "a1"}">${esc(r.area)}</span></td><td>${WEIGHTS[r.area] ?? r.weight}</td><td class="n">${htmlBar(r.score, 5, 5)} <b>${r.score ?? "—"}</b>/5</td><td>${esc(r.evidence)}</td><td class="muted">${esc(r.source)}</td></tr>`).join("")}</table>
<div class="legend"><span><i style="background:var(--low)"></i>Weak</span><span><i style="background:var(--mid)"></i>Medium</span><span><i style="background:var(--good)"></i>Good</span><span><i style="background:var(--high)"></i>Strong</span></div></section>
<section>${h2("Public opinion (sentiment)", "#7048e8")}
<table class="t"><tr><th>Source</th><th>Score (0–10)</th><th>Finding</th></tr>
${(d.sentiment?.sources || []).map(x => `<tr><td><b>${esc(x.name)}</b></td><td class="n">${htmlBar(x.adjusted ?? null, 10)} <b>${x.adjusted ?? "—"}</b></td><td>${esc(x.summary || "Nothing found")}${(x.links || []).length ? `<div class="muted">${x.links.map(link).join(", ")}</div>` : ""}</td></tr>`).join("")}</table>
<p class="muted">${NOTE}</p></section>
<section class="two keep">
  <div class="panel p-red"><h3>Red flags</h3>${ul(d.red_flags?.length ? d.red_flags : ["None confirmed."])}</div>
  <div class="panel p-amber"><h3>Not verified yet</h3>${ul(d.unverified)}</div>
</section>
${d.to_verify?.length ? `<section>${h2("Check before you give credit", "#f08c00")}<div class="panel p-amber">${ul(d.to_verify, "chk")}</div></section>` : ""}
${d.pitch || d.next_steps?.length ? `<section>${h2("Next steps", "#0ca678")}<div class="panel p-green">${d.pitch ? `<p class="angle">${esc(d.pitch)}</p>` : ""}${d.next_steps?.length ? `<ol class="steps">${d.next_steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol>` : ""}</div></section>` : ""}
${d.competitors?.length ? `<section>${h2("Current vendors and competitors", "#ae3ec9")}<div class="panel p-blue">${ul(d.competitors)}</div></section>` : ""}
<section>${h2("Before the meeting", "#e64980")}
<div class="three"><div class="panel k1"><h3>What we know</h3>${ol(d.brief?.learned)}</div><div class="panel k2"><h3>What they may need</h3>${ol(d.brief?.hypotheses)}</div><div class="panel q"><h3>Questions to ask</h3>${ol(d.brief?.questions)}</div></div></section>
<section class="last">${h2("Sources", "#5b5480")}<ul class="src">${(d.sources || []).map(x => `<li>${link(x)}${x.date ? ` (${esc(x.date)})` : ""}${x.status ? `, ${esc(x.status)}` : ""}</li>`).join("")}</ul>
${appendixHtml(d.appendix, h2)}</section>
</div></td></tr></tbody></table></body></html>`;
}

async function main() {
  const args = process.argv.slice(2), keep = args.includes("--keep-inputs");
  const [inPath, outArg] = args.filter(a => a !== "--keep-inputs");
  if (!inPath) { console.error("Usage: node build-report.mjs <findings.json> [outDir]"); process.exit(1); }
  const d = JSON.parse(readFileSync(inPath, "utf8"));
  if (!d.company || !Array.isArray(d.scorecard)) throw new Error("findings.json needs company and scorecard[]");
  d.date ||= new Date().toISOString().slice(0, 10);
  const q = qualTotal(d.scorecard);
  const src = d.sentiment?.sources || [];
  // After the first build the scoring inputs are purged; then reuse the stored result.
  const s = src.some(x => x.weight != null) ? sentimentTotal(src) : { score: d.sentiment?.score ?? null, band: d.sentiment?.band || "No data" };
  d.verdict = verdict(q.total, d.red_flags || []);
  const outDir = resolve(outArg || dirname(inPath));
  mkdirSync(outDir, { recursive: true });
  const stem = join(outDir, fileStem(d.company));
  // Logo: a URL is used as is; a local file (path relative to the JSON) is embedded so the PDF and HTML stand alone.
  if (d.logo) {
    if (/^https?:\/\//.test(d.logo)) d.logoSrc = d.logo;
    else {
      const lp = resolve(dirname(inPath), d.logo), ext = lp.split(".").pop().toLowerCase();
      const mime = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", svg: "image/svg+xml", gif: "image/gif" }[ext];
      if (mime && existsSync(lp)) d.logoSrc = `data:${mime};base64,${readFileSync(lp).toString("base64")}`;
      else console.log(`Logo skipped: ${lp} is missing or not an image file.`);
    }
  }
  writeFileSync(stem + ".md", toMarkdown(d, q, s));
  // Header rows go in <thead> so they repeat when a table breaks across pages.
  writeFileSync(stem + ".html", htmlRaw(d, q, s).replace(/<table class="t"><tr>([\s\S]*?)<\/tr>/g, '<table class="t"><thead><tr>$1</tr></thead>'));
  console.log(`Qualification ${q.total}/100${q.provisional ? " (provisional)" : ""}, ${d.verdict}. Sentiment ${s.score ?? "—"}/100, ${s.band}.`);
  let chromium;
  try { chromium = createRequire(import.meta.url)("playwright").chromium; }
  catch { try { chromium = createRequire(join(process.cwd(), "x"))("playwright").chromium; } catch {} }
  if (!chromium) { console.log(`Wrote ${stem}.md and ${stem}.html. Playwright not found: open the HTML and Print > Save as PDF.`); if (!keep) purge(inPath, s); return; }
  const browser = await chromium.launch();
  const page = await browser.newPage();
  // shortcut: web fonts load from Google Fonts; offline, the PDF falls back to system fonts.
  await page.goto("file://" + stem + ".html", { waitUntil: "networkidle", timeout: 20000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({ path: stem + ".pdf", format: "A4", printBackground: true });
  await browser.close();
  console.log(`Wrote ${stem}.md, ${stem}.html, ${stem}.pdf`);
  if (!keep) purge(inPath, s);
}

// Weights, bias and confidence are internal working data: drop them from the findings once the report exists.
export function purgeSentiment(json, s) {
  if (!json.sentiment) return json;
  json.sentiment.score = s.score; json.sentiment.band = s.band;
  json.sentiment.sources = (json.sentiment.sources || []).map(({ weight, bias, confidence, score, ...keep }) => keep);
  return json;
}
function purge(inPath, s) {
  const raw = JSON.parse(readFileSync(inPath, "utf8"));
  if (!(raw.sentiment?.sources || []).some(x => x.weight != null)) return;
  const d = JSON.parse(readFileSync(inPath, "utf8"));
  sentimentTotal(d.sentiment.sources); // sets adjusted per source
  writeFileSync(inPath, JSON.stringify(purgeSentiment(d, s), null, 2));
  console.log("Purged weights, bias and confidence from " + inPath);
}

if (process.argv[1] && basename(process.argv[1]) === "build-report.mjs") main().catch(e => { console.error(e.message); process.exit(1); });
