# GSTN-Based-Research-Skill
This repo is built for anyone who wants to research about a company in India, especially for sales associates. All the data is available in public domain, nothing proprietary is displayed.

A [Claude](https://claude.ai) skill (packaged as a Claude Code plugin) that turns a company name into a decision before the first sales meeting.

## What it does
- **Knows who is selling.** On first use it asks your name, role and your company's GSTIN, checks the GSTIN (format and check digit), finds your company and products, and saves a profile on your machine (`~/.sales-research/profile.json`) so it does not ask again.
- **Knows why you are looking.** Each run asks if the company is a prospect, a competitor or outside your domain, and scores it for that purpose. For competitors it adds a "How we compare" table.
- **Checks the company.** MCA data (CIN, status, directors, charges), GST, litigation (eCourts, NCLT), website, group companies, key people, projects and news.
- **Measures public opinion.** News from the last 3 months (widens to 6 or 12 if empty), plus LinkedIn, X, Facebook, Instagram, Reddit and Glassdoor / AmbitionBox, scored into a sentiment score.
- **Scores and decides.** Qualification score out of 100 (fit, financial health, payment risk, access, potential), red flags, and a decision: Pursue, Pursue with safeguards, Low priority or Verify first, with suggested credit terms.
- **Delivers a report.** A colourful PDF and an editable Markdown file named after the company, with the company logo, key contacts, recent events, next steps, a pre-meeting brief, sources and an appendix of quick links. All report text follows ASD-STE100 Simplified Technical English.

See [the sample report](skills/sales-research/assets/) built from made-up data.

## Install
In Claude Code:
```
/plugin marketplace add varunspike/GSTN-Based-Research-Skill
/plugin install sales-research@gstn-based-research
```
Or copy `skills/sales-research` into `~/.claude/skills/` (personal) or `.claude/skills/` (one project). On claude.ai, upload the `skills/sales-research` folder as a skill.

The PDF needs Node.js 18+ and Playwright (`npm i -g playwright && npx playwright install chromium`). Without Playwright you still get the Markdown and HTML report and can print the HTML to PDF.

## Use
Ask Claude, for example: "Research KAS Group in Bangalore" or `/sales-research Cleantech Services India Pvt Ltd`.

## Files
| Path | What it is |
|---|---|
| `skills/sales-research/SKILL.md` | The instructions Claude follows |
| `skills/sales-research/references/checklist.md` | Source-by-source research checklist |
| `skills/sales-research/scripts/build-report.mjs` | Builds the PDF, HTML and Markdown report from findings JSON and computes all scores |
| `skills/sales-research/scripts/gstin.mjs` | Offline GSTIN check (format, check digit, state, PAN, entity type) |
| `skills/sales-research/assets/example-findings.json` | Fictional sample showing every field |
| `skills/sales-research/assets/scorecard.html` | Fillable one-page scorecard for scoring by hand |

Run the tests with `node --test skills/sales-research/scripts/build-report.test.mjs`.

## Limits
Registry portals (MCA, GST, eCourts) use captchas or logins, so the skill tells you the exact lookup and asks you to paste the result. Third-party aggregators are labelled as secondary sources. Social sites often block automated reading; a source with no data is left out of the sentiment score, not counted as negative.

## License
[MIT](LICENSE)
