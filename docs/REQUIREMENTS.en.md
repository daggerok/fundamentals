# REQUIREMENTS: SEC EDGAR Financial Fundamentals Dashboard

**Project:** fundamentals  
**Version:** 0.2 (the current app)  
**Date:** 2026-12-03  
**Purpose:** what the app does today and the rules it keeps, for people and AI agents working on it. The prototype requirements of 2026-07-13 (one HTML file, React 18 UMD, Babel in the browser) describe [fundamentals-runtime](https://github.com/daggerok/fundamentals-runtime); they stay in the git history of this file. Russian: [REQUIREMENTS.ru.md](REQUIREMENTS.ru.md)

---

## 1. Overview

A static web app for the fundamentals of companies that file with the SEC (US filers and foreign 20-F, 40-F and 6-K filers):
- search a ticker or a company name, load its SEC companyfacts
- four sections: Income Statement, Cash Flow, Balance Sheet, Per Share & Other, each as charts or as a table
- annual (Y), quarterly (Q) and foreign interim 6-K (I) periods
- English and Russian: one flag button shows the language in use, a click switches, the choice is remembered; theme light, dark or system (follows the device, the default); color palette green (the default), indigo or blue in Settings; the right colors from the first paint

Hosted on GitHub Pages: https://daggerok.github.io/fundamentals/ (CACHE mode); on localhost it can read SEC live through the local proxies

---

## 2. Functional requirements

### 2.1 Data

| ID | Requirement | Where |
|----|-------------|-------|
| D-01 | CACHE mode (default on GitHub Pages): `./data/fundamentals/{TICKER}.json` and `company_tickers.json`, pre-fetched by `scripts/fundamentals-data.py` (uv) and copied to `dist/data` by `postbuild` | `src/ui/App.tsx`, `src/app/sec-client.ts`, `src/data-utils.ts` |
| D-02 | LIVE mode (default on localhost): ticker to CIK through `company_tickers.json`, then `data.sec.gov` companyfacts through the www proxy (port 8011) and the data proxy (port 8012), or a Cloudflare Worker URL set in Settings | `scripts/fundamentals-local-proxy.ts`, `scripts/fundamentals-cloudflare-proxy.js`, `src/app/sec-client.ts` |
| D-03 | Every SEC request carries a descriptive User-Agent (proxies and fetcher); the fetcher stops at the first 403 and commits nothing | scripts |
| D-04 | A hosted page in CACHE mode never probes localhost; a failed load says why (unknown ticker, not in the published cache, proxy not running, SEC refused) and Retry repeats the failed search while the loaded company stays dimmed | `src/app/load-error.ts` |
| D-05 | Periods are keyed by the fact's own dates and duration, never by the filing's `fy` and `fp`; Y: 10-K, 20-F, 40-F, ROE and ROA on the average of the opening and closing balance (`(avg)`, empty for the first year, `n/m` when equity is <= 0 at either end), equal to the FY columns of Q mode; Q: 10-Q plus FY columns, a Q4 column per year (reported, else FY minus the first-filed 9 months, marked) and a TTM column at the newest end, ROE and ROA on TTM net income over average balances (ROE `n/m` when equity is <= 0 at either end, as in Y), charts with quarters only (`src/app/quarters.ts`); I: 6-K durations labelled by their real period | `src/data-utils.ts` |
| D-06 | Income statement concepts are chosen by meaning, not by size; a cost of revenue alias below half of another alias of the same filing and period is a sub-line, not the total (CAT, BE); total debt without double counting, `n/m` for ratios on negative equity, share counts checked against net income and EPS | `src/concepts.ts`, `src/data-utils.ts` |
| D-07 | Issuer currency by default; Prefer USD (Settings) takes SEC-provided USD units per metric where they exist; no FX conversion | `src/app/process.ts` `proc` |
| D-08 | Predecessor CIKs merged in the cache file (XOM and CIK 34088); LIVE reads only the current CIK | `scripts/fundamentals-data.py` |
| D-09 | Core metrics (`src/app/metrics.ts`, formula in the tooltip of each row): revenue and net income YoY (Q: same quarter a year earlier, TTM against the TTM a year earlier), revenue and net income CAGR 3Y and 5Y (Q: on the 12 months to the column), EBITDA = operating income + D&A, interest coverage = operating income / interest expense (`InterestExpense`, a period without it from `InterestExpenseNonoperating`, `InterestAndDebtExpense` or `InterestExpenseDebt`), SBC, FCF margin, cash conversion = OCF / net income, FCF minus SBC, payout = (dividends + buybacks) / FCF, net debt = total debt - cash - short-term investments (`ShortTermInvestments`, `MarketableSecuritiesCurrent`, `AvailableForSaleSecuritiesDebtSecuritiesCurrent`; not when the cash line already holds them), net debt / EBITDA, DSO, DIO, DPO (closing balance x 365 over the 12-month flow), diluted weighted shares and dilution YoY; `n/m` with the reason when a denominator is <= 0, a share count jumps 20 times (scale error) or the company is a bank or broker (a full-year NoninterestIncome: EBITDA, coverage, FCF ratios, net debt, working capital days) or an insurer (full-year `PremiumsEarnedNet` of at least half of the revenue of the same filing: the same rows); the rows of `EXTRA_CON` add no columns | `src/app/process.ts` `proc`, `src/concepts.ts` |
| D-10 | Statements by industry (`src/app/industry.ts`, `src/app/statements.ts` `INDUSTRY_SECTIONS`): the SIC code of the cache wrapper decides (banks 6020-6199 and brokers 6211, 6221; insurers 6300-6411; REITs 6798; utilities 4900-4991), without one (LIVE mode) the tags of the facts (full-year `NoninterestIncome` = bank, `PremiumsEarnedNet` of at least half of the revenue = insurer, `RealEstateInvestmentPropertyNet` of at least half of the assets = REIT). A bank shows net interest income, noninterest income, provision for credit losses, noninterest expense, efficiency ratio = noninterest expense / revenue, loans, deposits, loans/deposits; an insurer premiums earned, net investment income, benefits and claims, benefits, losses and expenses, loss ratio (approx.) = benefits and claims / premiums; a REIT gains on sale of real estate, FFO (approx.) = net income + D&A - gains on sale (a missing gain = 0), FFO per share, real estate, net. Gross profit, working capital, EBITDA and free cash flow rows are left out where they mean nothing; a utility keeps the industrial rows. Compare keeps the industrial rows with n/m for banks and insurers | `src/app/process.ts` `proc`, `src/concepts.ts` `INDUSTRY_ROWS` |

### 2.2 Screen

| ID | Requirement |
|----|-------------|
| S-01 | Toolbar: search with suggestions (arrows, Enter, Escape), load button, Y Q I, charts or table, CACHE or LIVE, proxy dots, theme, language, Settings; on a phone the buttons fold under a menu button and the search takes its own row |
| S-02 | Settings and Debug are slide panels, one open at a time, closed by Escape, their button or the close button, never by a click on the page; both start closed |
| S-03 | Tables open at their right end, newest periods in view; the columns stay oldest first |
| S-04 | A section without data keeps its head and says why in one line; the I pill is off with a tip for a company without 6-K reports; each section names the metrics the company does not report |
| S-05 | Numbers (`src/ui/format.ts`): money in millions, no decimals from 1,000 M up and one fixed decimal below; per share two decimals; percents one; ratios two with `x`; share counts in millions with one; days one; ASCII minus; `--` for unknown; tabular figures; the money unit once in the table's section head (`USD, millions`) |
| S-06 | Charts (`src/app/chart-scale.ts`): ticks on 1, 2, 5 steps with zero on the axis (no negative tick under positive values), a zero line and fill toward zero when values change sign, labels with their unit (`$400B`, `12.5%`, `1.8x`), 11 px text, horizontal period labels ending at the newest; the points sit by their period on a time axis (missing years stay a gap); the head of each chart shows the latest value and its change against a year before (percent, points for a percent metric; `src/app/chart-head.ts`); a pointer or a finger shows a crosshair and a tip with the period and the value; each chart is `role="img"` with a name that says the periods and the latest value |
| S-07 | `<html lang>` follows the language switch |
| S-08 | Company header above the sections (`src/ui/CompanyHeader.tsx`): name (h2), ticker, CIK, fiscal year end (the newest full year of an annual report), currency, data source CACHE or LIVE and the cache file's fetch time (`updated` of the wrapper, LIVE: the load time), a link to the company's EDGAR filings, the industry (the SIC description of the cache wrapper, LIVE: the industry its tags show) and under the chips one line on the statements of a bank, an insurer, a REIT or a utility; the page title names the company |
| S-09 | Provenance of every table cell (`src/app/provenance.ts`, `src/ui/CellTipHost.tsx`): one tooltip element for the page, found by event delegation, so a hover never re-renders the tables; it says the concept, period, form, filed date and accession number with a link to the filing folder on sec.gov (`https://www.sec.gov/Archives/edgar/data/<cik>/<accn without dashes>/`), reported or derived (the Δ and ÷ kinds, the formula of a computed row, the TTM sum, the n/m reason); a click pins it (✕ or Esc closes it) |
| S-10 | The address holds the company, the period and the view (`?t=JPM&p=Q&v=T`, `src/app/url-state.ts`): a link opens them before the saved choices and loads its company without a click (the cached one only when the link names it); a new company adds a history entry and Back returns to the one before; a switch of the period or the view replaces the entry; Reset clears them |
| S-11 | A verdict per row: good, so-so, weak or none (`src/app/verdict-rules.ts`, `src/app/verdict.ts`), one per row in every period (the TTM at the newest quarter, else the newest year; the tooltip names the date); the chart line in the palette colour, amber or red, grey with no verdict, and a glyph ✓ ≈ ! beside the number and after a table row's name; Settings -> Chart colour: by verdict or by section. The company verdict over five weighted areas (`src/app/scorecard.ts`): a chip in the header and the Overview card above the sections with the problem rows, a click goes to the chart; a section head counts its weak, else so-so charts. Business quality from the filings, not the price and not advice. Rules and bounds: README, section Verdicts |

### 2.3 Not in scope today

- accounts and logins, server state
- compare several companies, export, shareable links (planned in P4: ticker, period and view in the URL)
- investment advice

---

## 3. Non-functional requirements

- **Stack:** Bun, Parcel 2, React 19, TypeScript, Tailwind CSS 4; plain SVG charts, no chart library
- **Quality gates** (CI order, every PR): `bun test`; `bunx -p typescript@5.9.3 tsc -p tsconfig.json --noEmit --jsx react`; `bun run build`; `bun run build-github-pages`
- **Tests:** unit tests of every pure rule (`src/app/*.test.ts`, `src/ui/format.test.ts`, data and concept tests on real cached companies) and render tests of the App on happy-dom (`src/*.test.tsx` with the kit `src/render-app.tsx`); no test pins markup by source text
- **Reusable components:** a control or rule used twice gets its own file (`src/ui/`, `src/app/`), its rules a tested pure function
- **Storage:** the page shares its origin with the owner's other apps on daggerok.github.io, so it never calls `localStorage.clear()` and removes only its own keys; every key starts with `fundamentals` (`fundamentals.prefs`, `fundamentals-theme`, `fundamentals-palette`, `fundamentals.lang`, `fundamentals.proxy-www`, `fundamentals.proxy-data`), the last company lives in the IndexedDB database `fundamentals`; the earlier `sec-*` keys are moved once on start (`src/app/migrate.ts`); Full reset in Settings removes only these keys and that database
- **Theme, palette and CSP:** the accent of the app is the `--brand*` CSS variables of `src/index.css` on `html[data-palette]` (pattern color-palettes; components use `src/ui/brand.ts`, never a fixed accent class), gains, losses and the section and chart colours stay fixed; the inline `#theme-boot` script in `src/index.html` sets `.dark` and `data-palette` before the bundle loads, so there is no white flash (its copy of the rules is pinned to `src/shared/theme` by `src/theme-inline.test.ts`); `src/build/postbuild.ts` writes a Content-Security-Policy meta into every built page with the hash of that script, `connect-src` stays open for https and the localhost proxy ports
- **Texts:** every visible text goes through `t('English text')` of `src/app/i18n` (pattern i18n-en-ru): the English text is the key, `src/app/i18n/ru.ts` holds the Russian lines, `src/app/i18n/i18n.test.ts` fails on a text without a Russian line, a key built at run time or a variable passed to `t()`; the words of the data (metric names, formulas, n/m reasons, load errors) are literal maps in `src/ui/words.ts`; logs and Debug activity lines stay English
- **Proxies:** the local proxy binds 127.0.0.1 only; the Cloudflare Worker answers only https://daggerok.github.io and only the tickers and companyfacts paths
- **Dependencies:** only what `src` imports; `bun install -E`

---

## 4. Layout

```
src/
  main.tsx          the entry: moves the earlier keys, draws ui/App
  app/              pure rules with tests: process, prefs, load-error, sec-client, chart-scale, section-data, table-fit, scroll-end, focus, overlay, travel, provenance
  ui/               components: App, TickerSearch, Dashboard, Card, Zoom, SectionCard, MetricTable, MetricChart, ChartGrid, Chip, CompanyHeader, CellTipHost, ProvenanceTip, SlidePanel, SettingsPanel, DebugPanel, MobileMenu, ProxyHelp, TableBox, format.ts
  build/            source scans (imports.test.ts)
  data-utils.ts, concepts.ts, request-guard.ts and their tests
scripts/            local proxy, Cloudflare Worker, Python fetcher
data/fundamentals/  company_tickers.json, index.json, {TICKER}.json
```

---

## 5. Plan

The UI review of 2026-12-03 (findings U1 to U35) and the financial review (F1 to F19) drive the work in five phases: P1 data correctness, P2 quick UI wins, P3 data, P4 structure and the standards of the sibling app accounts (theme with system mode, palettes, i18n with English keys, navbar, cards, hover values, URL state), P5 later features

---

## 6. Glossary

- **CIK**: Central Index Key, the 10-digit id of an SEC filer
- **XBRL**: eXtensible Business Reporting Language
- **companyfacts**: the SEC endpoint with every tagged fact of a company
- **10-K, 10-Q**: US annual and quarterly reports; **20-F, 40-F**: foreign annual reports; **6-K**: foreign interim reports
- **us-gaap, ifrs-full**: the main taxonomies of the facts

---

## 7. References

- [SEC EDGAR API documentation](https://www.sec.gov/edgar/sec-api-documentation)
- [README](../README.md), [docs index](README.md)
