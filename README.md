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
The skill follows the open [Agent Skills](https://agentskills.io) format (a folder with a `SKILL.md`), so it works in any harness that loads skills. First get the files:
```bash
git clone https://github.com/varunspike/GSTN-Based-Research-Skill.git
cd GSTN-Based-Research-Skill
```
Then pick your harness. `./install.sh <name>` copies the skill to the right folder; the manual path is shown too. Start a new session after you install.

| Harness | Install | Skill folder (user level) | Project level |
|---|---|---|---|
| **Claude Code** (plugin, with icon) | `/plugin marketplace add varunspike/GSTN-Based-Research-Skill` then `/plugin install sales-research@gstn-based-research` | `~/.claude/skills/` (`./install.sh claude`) | `.claude/skills/` |
| **Claude.ai / Claude desktop** | Zip `skills/sales-research` and upload it under Settings > Capabilities > Skills | — | — |
| **OpenAI Codex** | `./install.sh codex` | `~/.codex/skills/` | `.agents/skills/` |
| **Hermes Agent** (Nous Research) | `./install.sh hermes` | `~/.hermes/skills/` | — |
| **OpenClaw** | `./install.sh openclaw` | `~/.openclaw/workspace/skills/` | `<workspace>/skills/` |
| **Pi** coding agent | `./install.sh pi` | `~/.pi/agent/skills/` | `.pi/skills/` |
| **DeepSeek Harness** (`dsh`, developer preview) | `./install.sh dsh` | `~/.dsh/skills/` | `.agents/skills/` |
| **Any other skills-aware agent** | `./install.sh agents` or `./install.sh /path/to/skills` | `~/.agents/skills/` (shared folder read by Codex, Hermes, Pi and dsh) | `.agents/skills/` |
| **Agent without skills support** | Point the agent at `skills/sales-research/SKILL.md` in its instructions file (for example `AGENTS.md`): "For company research, follow skills/sales-research/SKILL.md." | — | — |

Folder names and commands change often in young harnesses; if a path does not load, check that harness's skills documentation.

**For the PDF report** every harness needs Node.js 18+ and Playwright:
```bash
npm i -g playwright && npx playwright install chromium
```
Without Playwright you still get the Markdown and HTML report and can print the HTML to PDF.

The skill also needs web search and web page reading. In harnesses without them, it asks you to paste what it cannot fetch.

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
