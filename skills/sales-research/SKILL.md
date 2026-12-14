---
name: "sales-research"
description: Qualify an Indian B2B prospect, competitor or partner before the first meeting, using public sources and Indian company registries (MCA, GST, eCourts/NCLT). Remembers the seller by their GSTIN, scores the company (qualification and public-opinion sentiment from news, LinkedIn, X, Facebook, Instagram, Reddit, Glassdoor), and produces a colourful PDF and editable Markdown report in ASD-STE100 Simplified English with red flags, contacts, next steps and a pre-meeting brief. Use this skill whenever the user mentions researching, vetting, qualifying, profiling or "checking out" a company, customer, competitor, lead, RFQ sender or director, asks about MCA, CIN, GSTIN, charges, DIN, annual returns or credit risk, or says they are about to meet or quote a new customer, even if they never say "scorecard".
---

# Sales Research

Turn a company name into a decision: pursue, pursue with safeguards, verify first, or deprioritise. Be fast, evidence-based and honest about what could not be verified.

## Principles
- **Never invent facts.** Every finding carries a source and date, or is marked `Unverified`.
- **Missing is not bad.** No website is common for solid Indian industrial firms. Lean on MCA, GST and references instead.
- **Time-box by deal size.** Quick (15 min) for small or unknown deals, Deep for large or credit-heavy ones. Ask if unclear.
- **Registry portals are login or captcha walled.** MCA, GST and eCourts often cannot be fetched. Say so, give the exact lookup steps, and ask the user to paste values or screenshots. Third-party aggregators (Tofler, Zauba, Probe42, Volza) are fine for summaries but label them secondary.
- **Promoters count.** Search directors by name, not only the company.

## Report language: ASD-STE100
Write all report text in ASD-STE100 Simplified Technical English, so any sales person (also a non-native English speaker) can read it fast:
- One idea in each sentence. Descriptive sentences: 25 words or fewer. Instructions: 20 words or fewer.
- Use the active voice and simple present or past tense. Write instructions as commands ("Ask for the vendor form").
- Use common words with one meaning. No idioms, slang or jargon; spell out an abbreviation the first time (Letter of credit (LC)).
- Use lists and tables instead of long paragraphs. Paragraphs: 6 sentences or fewer.
- Keep facts and numbers exact. Simple words must not change the meaning.
The report footer says the report follows ASD-STE100 and names the open-source project. Set the project URL in `PROJECT_URL` at the top of `scripts/build-report.mjs`; while it is empty, the footer shows a blank line for it.

## First: know the user (ask once, then remember)
Personal results need to know who sells. Before the first research run:
1. Look for a saved profile at `~/.sales-research/profile.json`. If it exists, greet the user by name, show the company on file in one line, and go to *Every run*. To change it, the user says "update my profile".
2. If there is no profile, ask two short questions in one message:
   - "What is your name and role?"
   - "What is your company's GSTIN?"
3. Check the GSTIN with `node <skill-dir>/scripts/gstin.mjs <GSTIN>`. It checks the format and check digit and returns state, PAN and entity type. If it is not valid, show the error and ask again.
4. Find the company behind the GSTIN: search the GSTIN and the PAN on the web (aggregators such as Tofler, Zauba, KnowYourGST, Mastersindia, and the company website). Get: legal and trade name, CIN, address, business type, what they make or sell (products, HSN codes, brands), industries and customers they serve, size. The GST portal (services.gst.gov.in, Search Taxpayer) has a captcha: if web sources are thin, ask the user to paste what it shows.
5. Show the result in 5 to 8 lines and ask: "Is this correct? Add your main products and typical order size if they are missing." Then save it:
```json
{"name": "", "role": "", "gstin": "", "legal_name": "", "trade_name": "", "cin": "", "state": "",
 "products": [], "industries": [], "customers": [], "order_size": "", "website": "", "updated": "YYYY-MM-DD"}
```
Create the folder if needed. The file stays on the user's machine; never send it anywhere. In a cloud or temporary workspace, tell the user it is lost when the session ends.

## Every run: what is this company to you?
Ask one question with three choices, then go on:
- **Prospect** (a possible customer): score Fit against the products in the profile.
- **Competitor**: use the user's own GSTIN profile as the base. Add a *How we compare* table (products, size, customers, locations, strengths) and score Fit as "overlap with us". The sales angle becomes "where we win".
- **Outside our domain** (a supplier, partner or other check): ask for that company's GSTIN or CIN, if the user has it, to find the right legal entity. Score Fit against the user's stated purpose; if none, mark Fit as not scored.
For a prospect or competitor, also ask for the target's GSTIN if the user has it; it removes name confusion. If the user does not have it, go on with the name and location.
Set `mode` (prospect, competitor or other) and `prepared_for` ("Name, Company") in the findings JSON.

## Workflow
1. **Intake.** Profile and mode from the two sections above. Then company name, location, contact person, product or application of interest, rough deal size, Quick or Deep. Proceed with what is given; do not interrogate further.
2. **Identity and scale.** Website (about, team, manpower, locations, plants), LinkedIn headcount and recent hires, founder posts, recent social activity, open positions. See `references/checklist.md`.
3. **Legitimacy and credit.** CIN and status (Active vs Active non-compliant), last filed annual return and financials, charge register, directors and DIN status, other directorships, GST status and filing regularity, litigation and insolvency (eCourts, NCLT, IBBI), credit rating, peer reference if available.
4. **Buying intelligence.** Decision map (buyer, influencer, signer), live projects, capex, expansions, tenders, current vendors, import data, job postings that reveal tech and standards.
5. **Fit and economics.** Application, specs and standards, volumes, repeat vs one-off, whether order size justifies effort and credit exposure.
6. **Sentiment and reputation.** See the section below. News first, then social media and employer reviews.
7. **Score.** Use the rubric and the sentiment model below.
8. **Deliver.** Write the findings JSON, build the PDF and .md report, send both files to the user, and give the short report in chat. See *Report files* below. The fillable `assets/scorecard.html` is still there for anyone who prefers to score by hand.

## Scoring rubric
Score 1 (poor) to 5 (strong). For Payment risk, 5 means low risk. Total = sum of (score / 5 x weight), out of 100.

| Area | Weight |
|---|---|
| Fit | 25 |
| Financial health | 20 |
| Payment risk | 20 |
| Access to decision-makers | 15 |
| Potential | 20 |

Verdict: 75+ **Pursue**; 55 to 74 **Pursue with safeguards** (advance or part payment, limited credit); under 55 **Low priority**. If any red flag is present the verdict becomes **Verify first**, whatever the total. If an area cannot be scored for lack of data, say so and show the total as provisional.

**Red flags:** disqualified DIN; Active non-compliant status; heavy secured charges relative to size; insolvency or NCLT case; adverse peer feedback; identity or address cannot be verified; credible adverse news (fraud, default, raid, wage or payment disputes, plant closure) in the search window.

## Sentiment and reputation
**News window.** Search news about the company, its group and its promoters for the past 3 months. If nothing relevant turns up, widen to 6 months, then 12 months. Record the window you ended on; a wider window lowers confidence.

**Social and employer checks** (quick, one or two searches each; read what is public, never log in):
- LinkedIn: page activity, follower and headcount trend, hiring, leadership posts.
- X, Facebook, Instagram: last post date, tone, customer complaints in replies or comments.
- Reddit: threads naming the company (customers, employees, vendors).
- Glassdoor (AmbitionBox is a good Indian substitute): rating, review count, recurring themes, especially salary delays, which hint at cash stress.

**Score each source 0 to 10**: 0 very negative, 5 neutral or mixed, 10 very positive. Base it on what was found, not on volume of marketing.

| Source | Weight | Bias | Why the bias |
|---|---|---|---|
| News | 30 | 0 | Independent coverage |
| LinkedIn | 15 | -1 | Company-run, self-promotional |
| Glassdoor / AmbitionBox | 15 | +0.5 | Reviews skew negative |
| Reddit | 10 | 0 | Independent, but thin for B2B firms |
| X | 10 | -1 | Company-run |
| Facebook | 10 | -1 | Company-run |
| Instagram | 10 | -1 | Company-run |

**Confidence** per source: 1 = three or more relevant items inside 3 months; 0.6 = one or two items, or only found in the 6 to 12 month window; 0 = nothing found (the source drops out of the total, it does not count as negative).

**Sentiment score** = sum of (clamp(score + bias, 0, 10) x weight x confidence) / sum of (weight x confidence) x 10, shown as **N / 100 (min 0, max 100)**. 60+ Positive, 40 to 59 Mixed / neutral, under 40 Negative. If every source is empty, say "No data", not 0.

Sentiment is reported beside the qualification score, not inside it. Use what it reveals as evidence for Potential (growth, hiring) and Payment risk (salary delays, vendor complaints), and raise a red flag for credible adverse news.

## Report files
1. Get the company logo: open the company website home page, take the header logo image (or the largest `apple-touch-icon` / `og:image` if there is no logo), and save it next to the findings as `logo.png` (or its real extension). Set `"logo": "logo.png"` in the JSON. A URL also works. If there is no usable logo, leave the field out; never use another company's logo.
2. Write the findings to `reports/<company-slug>/findings.json` in the working directory, following `assets/example-findings.json` (fictional sample showing every field: prepared_for, mode, snapshot, comparison, contacts, events, scorecard, sentiment, to_verify, pitch, next_steps, competitors, brief, sources, appendix). Fill each sentiment source with `score`, `bias`, `confidence` from the table, a one-line `summary` and `links` with dates.
3. Run `node <skill-dir>/scripts/build-report.mjs reports/<company-slug>/findings.json`. It computes both scores and the verdict itself (do not hand-compute them). The report shows each source's final 0 to 10 score only; weights, bias and confidence are internal and are not printed. After the build the script purges them from the findings JSON and keeps the final scores (`--keep-inputs` keeps them, for example for the sample file) and writes `<Company>.md`, `.html` and `.pdf` next to the JSON, named after the company researched (for example `KAS Group.pdf`). It needs Playwright for the PDF; without it, it still writes the .md and .html and says to print the HTML to PDF.
4. Send the PDF and the .md to the user (the .md is the editable copy), and paste the short report in chat.

## Report format
Keep each section short. The chat version is about one page; the PDF carries the detail.
1. **Header:** company logo (top right of the first page), company, CIN/GSTIN, location, segment, depth, date, and a 2 to 3 sentence summary (what they do, fit, the decision).
   Directly under it: **Qualification N / 100** and **Sentiment N / 100**, each with min 0 and max 100 and a 10-block bar (filled ▰, empty ▱).
2. **Company snapshot:** what they do, founded, size (headcount, revenue range), group and related companies, locations, customers they name.
3. **Key contacts:** name, role in the deal (buyer, influencer, signer), how to reach them (public channel only), one note. Only use contact details the company or person published for business.
4. **Recent events:** dated list of triggers (plant, funding, hires, orders, tenders) with links.
5. **How we compare** (competitor mode only): area, us, them.
6. **Scorecard table:** area, score, one-line evidence, source.
7. **Sentiment table:** source, final score (0 to 10) as a bar, one-line finding with link and date. Do not show weights, bias or confidence.
8. **Red flags, unverified items, and a check list of what to verify before credit** (portal and field to look up).
9. **Verdict and suggested commercial terms** (advance %, credit days, LC or not).
10. **Sales angle and next steps:** why they would buy from us (one line), then 2 to 4 concrete actions with who to contact.
11. **Current vendors and competitors** they use, if found.
12. **Before the meeting:** 3 things we know, 2 things they may need, 3 questions to ask.
13. **Sources checked** with dates, and what could not be accessed.
14. **Appendix: quick links** (clickable in the PDF and .md):
    - Company website.
    - LinkedIn profiles of the top 2 people for the deal, normally the MD/CEO and the buyer or technical head. Use only public profile URLs found by search (`site:linkedin.com/in "<name>" "<company>"`); never guess a URL. If none is found, write "profile not found".
    - Latest news: 3 to 5 newest relevant articles from the news search, with date and publisher.
15. **Footer:** ASD-STE100 note and project link (added by the script).

## Tuning for the user's domain
Defaults suit industrial and engineering sales in India. If the user sells UHP fluid control, semiconductor or high-purity process products, add to Fit: end-user type (fab, OEM, EPC, system integrator), media and purity class, standards or certification needs (for example SEMI), materials and cleanroom requirements, and whether the order comes via an EPC or directly. Edit this section to match the user's business.

## References
Read `references/checklist.md` for the source-by-source checklist and lookup steps.
