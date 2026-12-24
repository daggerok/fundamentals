#!/usr/bin/env python3
# =============================================================================
# Fundamentals — build-time SEC static cache (options-desk coverage-first)
# -----------------------------------------------------------------------------
# Same-origin files for GitHub Pages (copied to dist/data via ncp):
#   data/fundamentals/company_tickers.json     SEC ticker map (search)
#   data/fundamentals/{TICKER}.json            companyfacts for CACHE mode, with the industry (SIC code and
#                                              description) of the company's SEC submissions record
#   data/fundamentals/index.json               manifest: files (ticker list), count, names
#                                 (no per-ticker timestamps / no `generated` —
#                                 freshness uses filesystem mtime; git only sees
#                                 real content changes)
#
# RUN:
#   uv run python scripts/fundamentals-data.py
#   MAX_FETCHES=100 uv run python scripts/fundamentals-data.py
#   uv run python scripts/fundamentals-data.py -l 3     # same as MAX_FETCHES=3; -h prints the help
#   TICKERS="AAPL MSFT" uv run python scripts/fundamentals-data.py   # explicit only
#   UNIVERSE_SIZE=500 SKIP_FRESH_HOURS=0 MAX_FETCHES=50 uv run python scripts/fundamentals-data.py
#
# QUEUE (when TICKERS not set) — options-desk style:
#   1) MISSING symbols from company_tickers (coverage-first)
#   2) then STALE cached files (oldest first refresh)
#   Fresh files are skipped. MAX_FETCHES caps successful NEW writes per run.
#
# ENV:
#   TICKERS / TICKER       optional explicit list (space/comma)
#   MAX_FETCHES            max successful companyfacts writes this run (default 40)
#   UNIVERSE_SIZE          max symbols from company_tickers to consider (default 0 = all)
#   REQUEST_SLEEP          seconds between SEC calls (default 0.25)
#   SKIP_FRESH_HOURS       skip re-fetch if file younger than N hours (default 24)
#   MAX_RETRIES            HTTP retries per request (default 3)
#   SEC_USER_AGENT         "Name email@example.com"
#   MIN_FACTS_BYTES        reject tiny/useless payloads (default 5000)
# =============================================================================

from __future__ import annotations

import os
import re
import sys

FLAGS_HELP = """Flags (each one sets its env var, a flag beats the env var):
  -h, --help            this help
  -l N, --limit N       for tests: at most N companies per run (MAX_FETCHES=N)
  no -p: SEC requests run one at a time (REQUEST_SLEEP)"""


def cli_flags(argv):
    """Pure: -l N, --limit N, --limit=N, -lN -> MAX_FETCHES; -h, --help, help -> help.
    Returns (env, help, error); every other argument is ignored."""
    env = {}
    show_help = False
    i = 0
    while i < len(argv):
        arg = argv[i]
        i += 1
        if arg in ("-h", "--help", "help"):
            show_help = True
            continue
        m = re.match(r"^(?:-l(.*)|--limit(?:=(.*))?)$", arg)
        if not m:
            continue
        if arg.startswith("-l"):
            inline = m.group(1)
        else:
            inline = m.group(2)
        if inline:
            value = inline
        elif arg.startswith("--limit") and inline is None and i < len(argv):
            value = argv[i]
            i += 1
        elif arg == "-l" and i < len(argv):
            value = argv[i]
            i += 1
        else:
            value = ""
        if not re.match(r"^[1-9][0-9]*$", value):
            return env, show_help, f"-l needs a positive number, got '{value}'"
        env["MAX_FETCHES"] = value
    return env, show_help, None


def apply_cli_flags(argv):
    env, show_help, error = cli_flags(argv)
    if error:
        print(f"update-data: {error}", file=sys.stderr)
        sys.exit(2)
    os.environ.update(env)
    if show_help:
        header = open(__file__, encoding="utf-8").read().split("# ENV:\n", 1)[1].split("# ====", 1)[0]
        lines = [ln[2:] if ln.startswith("# ") else ln.lstrip("#") for ln in header.splitlines()]
        print("ENV:\n" + "\n".join(lines).rstrip() + "\n\n" + FLAGS_HELP)
        sys.exit(0)


apply_cli_flags(sys.argv[1:])

import json  # noqa: E402
import time  # noqa: E402
from datetime import datetime, timezone  # noqa: E402
from pathlib import Path  # noqa: E402

ROOT =Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "data" / "fundamentals"
INDEX_PATH = DATA_DIR / "index.json"
TICKERS_PATH = DATA_DIR / "company_tickers.json"

DEFAULT_UA = "Maksim Kostromin daggerok@gmail.com"
UA = os.environ.get("SEC_USER_AGENT", DEFAULT_UA).strip() or DEFAULT_UA
SEC_TICKERS_URL = "https://www.sec.gov/files/company_tickers.json"
SEC_FACTS_URL = "https://data.sec.gov/api/xbrl/companyfacts/CIK{cik}.json"
# The company's filing record: only its SIC code and description are kept (the industry statements of the dashboard)
SEC_SUBMISSIONS_URL = "https://data.sec.gov/submissions/CIK{cik}.json"

MAX_FETCHES = int(os.environ.get("MAX_FETCHES", "40"))
MAX_RETRIES = int(os.environ.get("MAX_RETRIES", "3"))
REQUEST_SLEEP = float(os.environ.get("REQUEST_SLEEP", os.environ.get("REQUEST_SLEEP_MINUTES", "0.25")))
# If someone still passes REQUEST_SLEEP_MINUTES=1 meaning seconds, keep seconds.
# If they pass a large value thinking minutes, clamp is not applied — document as seconds.
SKIP_FRESH_HOURS = float(os.environ.get("SKIP_FRESH_HOURS", "24"))
UNIVERSE_SIZE = int(os.environ.get("UNIVERSE_SIZE", "0"))  # 0 = entire company_tickers map
MIN_FACTS_BYTES = int(os.environ.get("MIN_FACTS_BYTES", "5000"))
# A cut down SEC answer passes MIN_FACTS_BYTES: over the whole history no refetched file shrank by even 1%.
# MIN_SIZE_RATIO: keep the cached file when the new one is smaller than this share of it (0 writes it, for a
# deliberate trim). MAX_FAILED_SHARE: fail the run when more than this share of the requested companies failed
MIN_SIZE_RATIO = float(os.environ.get("MIN_SIZE_RATIO", "0.9"))
MAX_FAILED_SHARE = float(os.environ.get("MAX_FAILED_SHARE", "0.1"))
# Concepts the dashboard reads (src/concepts.ts `CON`, `PART_CON`, `FILL_CON` and `REVENUE_FILL_BY_TICKER`) plus the alias
# candidates (alias_candidates): everything else is dropped from the static files.
# Keep in sync: src/concepts-parity.test.ts fails when the two lists differ.
KEEP_CONCEPTS = frozenset("""
AccountsPayableCurrent AccountsReceivableNet AccountsReceivableNetCurrent AdjustedWeightedAverageShares
AmortisationExpense AmortizationOfIntangibleAssets Assets AssetsCurrent
AvailableForSaleSecuritiesDebtSecuritiesCurrent BasicEarningsLossPerShare BenefitsLossesAndExpenses
CashAndCashEquivalents CashAndCashEquivalentsAtCarryingValue CashCashEquivalentsAndShortTermInvestments
CashFlowsFromUsedInOperatingActivities CashGeneratedFromOperatingActivities CommercialPaper
CommonStockSharesOutstanding CostOfGoodsAndServicesSold CostOfGoodsSold CostOfRevenue CostOfSales
CreditLossExpenseReversal CurrentAssets CurrentLiabilities CurrentTradeReceivables DebtCurrent
DebtLongtermAndShorttermCombinedAmount Deposits Depreciation DepreciationAmortizationAndAccretionNet
DepreciationAmortizationAndOther DepreciationAndAmortisationExpense DepreciationAndAmortization
DepreciationDepletionAndAmortization DepreciationExpense DilutedEarningsLossPerShare DividendsPaid
DividendsPaidClassifiedAsFinancingActivities EarningsPerShareBasic EarningsPerShareBasicAndDiluted
EarningsPerShareDiluted Equity EquityAttributableToOwnersOfParent
FinancingReceivableExcludingAccruedInterestAfterAllowanceForCreditLoss GainLossOnDispositionOfAssets
GainLossOnSaleOfProperties GainLossOnSaleOfPropertyPlantEquipment GainLossOnSaleOfRealEstateInvestmentProperty
GainsLossesOnSalesOfInvestmentRealEstate Goodwill GrossInvestmentIncomeOperating GrossProfit
IncurredClaimsPropertyCasualtyAndLiability IntangibleAssetsNetExcludingGoodwill IntangibleAssetsOtherThanGoodwill
InterestAndDebtExpense InterestExpense InterestExpenseDebt InterestExpenseNonoperating InterestExpenseOperating
InterestIncomeExpenseNet Inventories InventoryNet InvestmentBankingRevenue Liabilities LiabilitiesCurrent LineOfCredit
LoansAndLeasesReceivableNetOfDeferredIncome LoansAndLeasesReceivableNetReportedAmount LongTermDebt
LongTermDebtAndCapitalLeaseObligations LongTermDebtAndCapitalLeaseObligationsCurrent LongTermDebtCurrent
LongTermDebtNoncurrent LongtermBorrowings MarketableSecuritiesCurrent NetCashFlowsFromUsedInOperatingActivities
NetCashProvidedByUsedInOperatingActivities NetCashProvidedByUsedInOperatingActivitiesContinuingOperations
NetIncomeLoss NetIncomeLossAttributableToNoncontrollingInterest NetIncomeLossAvailableToCommonStockholdersBasic
NetInvestmentIncome NoninterestExpense NoninterestIncome NotesPayable OperatingIncome OperatingIncomeLoss
OperatingProfitLoss PaymentsForCapitalImprovements PaymentsForRepurchaseOfCommonStock PaymentsForRepurchaseOfEquity
PaymentsOfDividends PaymentsOfDividendsCommonStock PaymentsToAcquireOtherPropertyPlantAndEquipment
PaymentsToAcquireOwnEquity PaymentsToAcquireProductiveAssets PaymentsToAcquirePropertyPlantAndEquipment
PolicyholderBenefitsAndClaimsIncurredHealthCare PolicyholderBenefitsAndClaimsIncurredNet PremiumsEarnedNet ProfitLoss
ProfitLossFromOperatingActivities PropertyPlantAndEquipment PropertyPlantAndEquipmentNet
ProvisionForLoanAndLeaseLosses ProvisionForLoanLeaseAndOtherLosses ProvisionForLoanLossesExpensed
PurchaseOfPropertyPlantAndEquipment PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities
RealEstateAccumulatedDepreciationDepreciationExpense RealEstateInvestmentPropertyNet RealEstateRevenueNet
RegulatedAndUnregulatedOperatingRevenue ResearchAndDevelopmentExpense
ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost Revenue
RevenueFromContractWithCustomerExcludingAssessedTax RevenueFromContractWithCustomerIncludingAssessedTax
RevenueFromContractsWithCustomers RevenueMineralSales Revenues RevenuesNetOfInterestExpense
SECScheduleIIIRealEstateAccumulatedDepreciationDepreciationExpense Sales SalesRevenueGoodsNet SalesRevenueNet
SecuredDebt SellingGeneralAndAdministrativeExpense SeniorNotes ShareBasedCompensation ShortTermBorrowings
ShortTermInvestments ShorttermBorrowings StockholdersEquity
StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest TradeAndOtherCurrentPayables
TradeAndOtherCurrentPayablesToTradeSuppliers TradeAndOtherCurrentReceivables UnsecuredDebt
WeightedAverageNumberOfDilutedSharesOutstanding WeightedAverageNumberOfShareOutstandingBasicAndDiluted
WeightedAverageShares
""".split())
KEEP_FORMS = frozenset({"10-K", "10-Q", "20-F", "40-F", "6-K"})  # the forms data-utils.ts reads (annual, quarterly, interim); /A amendments kept too
# Every concept of a CON row (src/concepts.ts ALIAS_BASE_CONCEPTS): what candidate concepts are compared with
ALIAS_BASE_CONCEPTS = frozenset("""
AccountsPayableCurrent AccountsReceivableNet AccountsReceivableNetCurrent AdjustedWeightedAverageShares
AmortisationExpense Assets AssetsCurrent BasicEarningsLossPerShare CashAndCashEquivalents
CashAndCashEquivalentsAtCarryingValue CashCashEquivalentsAndShortTermInvestments
CashFlowsFromUsedInOperatingActivities CashGeneratedFromOperatingActivities CommercialPaper
CommonStockSharesOutstanding CostOfGoodsAndServicesSold CostOfGoodsSold CostOfRevenue CostOfSales CurrentAssets
CurrentLiabilities CurrentTradeReceivables DebtCurrent Depreciation DepreciationAmortizationAndAccretionNet
DepreciationAmortizationAndOther DepreciationAndAmortisationExpense DepreciationAndAmortization
DepreciationDepletionAndAmortization DepreciationExpense DilutedEarningsLossPerShare DividendsPaid
DividendsPaidClassifiedAsFinancingActivities EarningsPerShareBasic EarningsPerShareBasicAndDiluted
EarningsPerShareDiluted Equity EquityAttributableToOwnersOfParent Goodwill GrossProfit
IntangibleAssetsNetExcludingGoodwill IntangibleAssetsOtherThanGoodwill Inventories InventoryNet Liabilities
LiabilitiesCurrent LongTermDebt LongTermDebtAndCapitalLeaseObligations LongTermDebtAndCapitalLeaseObligationsCurrent
LongTermDebtCurrent LongTermDebtNoncurrent LongtermBorrowings NetCashFlowsFromUsedInOperatingActivities
NetCashProvidedByUsedInOperatingActivities NetCashProvidedByUsedInOperatingActivitiesContinuingOperations
NetIncomeLoss NetIncomeLossAvailableToCommonStockholdersBasic OperatingIncome OperatingIncomeLoss OperatingProfitLoss
PaymentsForCapitalImprovements PaymentsForRepurchaseOfCommonStock PaymentsForRepurchaseOfEquity PaymentsOfDividends
PaymentsOfDividendsCommonStock PaymentsToAcquireOtherPropertyPlantAndEquipment PaymentsToAcquireOwnEquity
PaymentsToAcquireProductiveAssets PaymentsToAcquirePropertyPlantAndEquipment ProfitLoss
ProfitLossFromOperatingActivities PropertyPlantAndEquipment PropertyPlantAndEquipmentNet
PurchaseOfPropertyPlantAndEquipment PurchaseOfPropertyPlantAndEquipmentClassifiedAsInvestingActivities
ResearchAndDevelopmentExpense ResearchAndDevelopmentExpenseExcludingAcquiredInProcessCost Revenue
RevenueFromContractWithCustomerExcludingAssessedTax RevenueFromContractWithCustomerIncludingAssessedTax Revenues
RevenuesNetOfInterestExpense Sales SalesRevenueGoodsNet SalesRevenueNet SellingGeneralAndAdministrativeExpense
ShortTermBorrowings ShorttermBorrowings StockholdersEquity
StockholdersEquityIncludingPortionAttributableToNoncontrollingInterest TradeAndOtherCurrentPayables
TradeAndOtherCurrentPayablesToTradeSuppliers TradeAndOtherCurrentReceivables
WeightedAverageNumberOfDilutedSharesOutstanding WeightedAverageNumberOfShareOutstandingBasicAndDiluted
WeightedAverageShares
""".split())
ALIAS_MIN_PERIODS = 3


def _kept_form(row) -> bool:
    return isinstance(row, dict) and str(row.get("form", "")).replace("/A", "") in KEEP_FORMS


def _fact_rows(facts: dict):
    """(concept, unit, row) of every kept-form fact with a nonzero number and an end date."""
    for concepts in facts.values():
        if not isinstance(concepts, dict):
            continue
        for concept, fact in concepts.items():
            units = fact.get("units") if isinstance(fact, dict) and isinstance(fact.get("units"), dict) else {}
            for unit, rows in units.items():
                if not isinstance(rows, list):
                    continue
                for row in rows:
                    val = row.get("val") if _kept_form(row) else None
                    if isinstance(val, bool) or not isinstance(val, (int, float)) or val == 0 or not row.get("end"):
                        continue
                    yield concept, unit, row


def alias_candidates(facts: dict) -> frozenset:
    """Concepts outside KEEP_CONCEPTS that repeat, in at least ALIAS_MIN_PERIODS distinct period ends, the exact
    value a concept of a dashboard row (ALIAS_BASE_CONCEPTS) has for the same unit, start and end. The app proves
    its aliases among them (provenAliases in src/data-utils.ts): a filer that moves a line to another tag repeats
    the old numbers under the new one (NEE: RegulatedAndUnregulatedOperatingRevenue = Revenues in 2009-2012)."""
    base = set()
    for concept, unit, row in _fact_rows(facts):
        if concept in ALIAS_BASE_CONCEPTS:
            base.add((unit, row.get("start") or "", row["end"], row["val"]))
    ends: dict = {}
    for concept, unit, row in _fact_rows(facts):
        if concept not in KEEP_CONCEPTS and (unit, row.get("start") or "", row["end"], row["val"]) in base:
            ends.setdefault(concept, set()).add(row["end"])
    return frozenset(concept for concept, seen in ends.items() if len(seen) >= ALIAS_MIN_PERIODS)


def trim_facts(facts: dict) -> dict:
    """Keep only the concepts the dashboard reads, the alias candidates and the filing forms it reads; row fields are kept verbatim"""
    extra = alias_candidates(facts)
    out: dict = {}
    for taxonomy, concepts in facts.items():
        if not isinstance(concepts, dict):
            continue
        kept: dict = {}
        for concept, fact in concepts.items():
            if (concept not in KEEP_CONCEPTS and concept not in extra) or not isinstance(fact, dict):
                continue
            units_in = fact.get("units") if isinstance(fact.get("units"), dict) else {}
            units_out = {}
            for unit, rows in units_in.items():
                if not isinstance(rows, list):
                    continue
                kept_rows = [r for r in rows if isinstance(r, dict) and str(r.get("form", "")).replace("/A", "") in KEEP_FORMS]
                if kept_rows:
                    units_out[unit] = kept_rows
            if units_out:
                kept[concept] = {**fact, "units": units_out}
        if kept:
            out[taxonomy] = kept
    return out


# Hand-kept list: ticker -> older CIKs whose companyfacts hold the ticker's earlier history.
# A reorganization moves a ticker to a new CIK while SEC keeps the old filings under the old one.
# XOM: on ~2026-07-01 Exxon Mobil Corporation (CIK 34088) became a subsidiary of the new holding company
# ExxonMobil Holdings Corp (CIK 2115436); SEC's ticker map now points XOM to 2115436, which has one 10-Q,
# while every earlier 10-K and 10-Q stays under 34088.
PREDECESSOR_CIKS: dict[str, list[str]] = {
    "XOM": ["0000034088"],
}


def _row_key(row: dict) -> tuple[str, str, str, str]:
    """One fact of one filing: SEC lists a co-registrant filing under both CIKs with the same rows."""
    return (str(row.get("accn") or ""), str(row.get("start") or ""), str(row.get("end") or ""), repr(row.get("val")))


def _rows(units: dict, unit: str) -> list[dict]:
    rows = units.get(unit)
    return [r for r in rows if isinstance(r, dict)] if isinstance(rows, list) else []


def merge_facts(current: dict, predecessors: list[dict]) -> dict:
    """Merge predecessor companyfacts `facts` into the current record's `facts` (same shape, nothing trimmed).

    Every row of every record is kept; a predecessor row that a more current record also lists (same filing,
    start, end and value) is dropped. Several filings for one period stay side by side, as they do within one
    record: the dashboard keys periods by each filing's own dates and resolves restatements (newest filing wins).
    Keeping a whole record per period instead lost the old filings' own-period rows when the new CIK repeats
    them as comparatives (XOM 2025 Q2 and Q3 had no balance sheet).
    """
    sources = [current] + list(predecessors)
    out: dict = {}
    taxonomies = list(dict.fromkeys(t for src in sources for t in src if isinstance(src.get(t), dict)))
    for taxonomy in taxonomies:
        records = [src.get(taxonomy) if isinstance(src.get(taxonomy), dict) else {} for src in sources]
        merged_concepts: dict = {}
        for concept in dict.fromkeys(c for rec in records for c in rec):
            facts = [rec.get(concept) for rec in records]
            base = next((f for f in facts if isinstance(f, dict)), None)
            if base is None:
                continue
            units_per_record = [f.get("units") if isinstance(f, dict) and isinstance(f.get("units"), dict) else {} for f in facts]
            units_out: dict = {}
            for unit in dict.fromkeys(u for units in units_per_record for u in units):
                # A row belongs to the most current record that lists it (index 0 = current record).
                owner: dict[tuple[str, str, str, str], int] = {}
                for idx, units in enumerate(units_per_record):
                    for row in _rows(units, unit):
                        owner.setdefault(_row_key(row), idx)
                # Oldest history first: predecessor rows (last predecessor first), then the current record's rows.
                kept = [
                    row
                    for idx in reversed(range(len(sources)))
                    for row in _rows(units_per_record[idx], unit)
                    if owner[_row_key(row)] == idx
                ]
                if kept:
                    units_out[unit] = kept
            merged_concepts[concept] = {**base, "units": units_out}
        if merged_concepts:
            out[taxonomy] = merged_concepts
    return out


FORCE_TICKERS_REFRESH = os.environ.get("FORCE_TICKERS_REFRESH", "").lower() in (
    "1", "true", "yes", "on",
)

# Priority seed: fetched first among MISSING (not a hard queue limit)
PRIORITY_TICKERS = [
    "AAPL", "MSFT", "NVDA", "AMZN", "META", "GOOGL", "GOOG", "TSLA", "BRK-B",
    "JPM", "V", "UNH", "XOM", "JNJ", "WMT", "MA", "PG", "HD", "CVX", "MRK",
    "ABBV", "PEP", "KO", "AVGO", "COST", "LLY", "ADBE", "CRM", "CSCO", "ACN",
    "MCD", "NFLX", "AMD", "INTC", "ORCL", "TXN", "QCOM", "IBM", "INTU", "AMAT",
]


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _now_iso() -> str:
    return _now().isoformat()


# Console columns (owner 2026-12-14), without brackets (owner 2026-12-15), the same as the ETF brands, Stocks and gex print
# them, so the workspace scripts/update-data.sh shows every repo in one layout: the repo column padded to 14
# (Northern-Trust, the longest hub updater) and one space, the progress `n/N` and one space, the ticker (7), the status
# (10), then the text: `fundamentals      7/448  META   ok        META.json (722409 B) SIC 7370`. Presentation only.
REPO_COLUMN = "fundamentals".ljust(14) + " "


def _tag(word: str) -> str:
    return f"[ {word.ljust(9)} ]"


def _progress(i: int, n: int) -> str:
    """`[    7/448  ]`: i right-aligned to 4, n left-aligned to 4, so the slash is always in the same column."""
    return _tag(f"{str(i).rjust(4)}/{str(n).ljust(4)}".ljust(9))


def _output_columns(line: str) -> str:
    """Every line has the same columns after the repo column, printed without brackets (owner 2026-12-15): the progress
    `n/N` (n right-aligned to 4, N left-aligned to 4, so the slash keeps its column; blank when the line has none) and one
    space, TICKER (7), status (10), then the text. The 13-wide tags (`[    7/448  ]`, `[ done      ]`) lose their
    brackets only here: a word tag is a status and moves into the status column, a line without a tag gets blank columns.
    Same rules as outputColumns of the ETF brands (etf-std output-block.ts) and repo_column of the hub."""
    tag = re.match(r"\[[^\]]*\]", line)
    if tag and len(tag.group(0)) == 13:
        inner = tag.group(0)[1:-1].strip()
        rest = re.sub(r"^ ", "", line[13:])
        count = re.fullmatch(r"(\d+)/(\d+)", inner)
        if count:
            return f"{count.group(1).rjust(4)}/{count.group(2).ljust(4)} {rest}"
        return " " * 10 + (" " * 7 + inner.ljust(10) if inner else "") + rest
    return " " * 27 + line


def _log(msg: str) -> None:
    print("\n".join(REPO_COLUMN + _output_columns(line) if line else REPO_COLUMN.rstrip() for line in str(msg).split("\n")), flush=True)


def _note(tag: str, msg: str) -> None:
    _log(f"{_tag(tag)} {msg}")


def _item(i: int, n: int, sym: str, status: str, detail: str = "") -> None:
    _log(f"{_progress(i, n)} {sym.ljust(6)} {status.ljust(9)}{' ' + detail if detail else ''}".rstrip())


def _headers() -> dict[str, str]:
    return {
        "User-Agent": UA,
        "Accept": "application/json,text/plain,*/*",
        "Accept-Encoding": "gzip, deflate",
        "Accept-Language": "en-US,en;q=0.9",
        "Connection": "keep-alive",
    }


def _session():
    import requests
    s = requests.Session()
    s.headers.update(_headers())
    return s


class SecForbidden(RuntimeError):
    """SEC answered 403: every further request would be refused too, so the run stops and main() returns 1."""


def _get_json(session, url: str) -> dict:
    last: Exception | None = None
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            r = session.get(url, timeout=90)
            if r.status_code == 403:
                raise SecForbidden(
                    "SEC 403 Forbidden — descriptive User-Agent with contact email required.\n"
                    f'  SEC_USER_AGENT="Your Name you@example.com" uv run python scripts/fundamentals-data.py\n'
                    f"Current UA: {UA!r}"
                )
            if r.status_code == 404:
                raise FileNotFoundError(f"404 {url}")
            r.raise_for_status()
            return r.json()
        except (FileNotFoundError, SecForbidden):
            raise
        except Exception as e:
            last = e
            _note("warn", f"attempt {attempt}/{MAX_RETRIES}: {e}")
            if attempt < MAX_RETRIES:
                time.sleep(1.0 * attempt)
    assert last is not None
    raise last


def load_company_tickers(session) -> dict:
    if (
        not FORCE_TICKERS_REFRESH
        and TICKERS_PATH.exists()
        and TICKERS_PATH.stat().st_size > 10_000
    ):
        try:
            data = json.loads(TICKERS_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict) and len(data) >= 50:
                _note("tickers", f"using existing {TICKERS_PATH} ({len(data)} entries)")
                return data
        except Exception:
            pass
    _note("tickers", f"fetching {SEC_TICKERS_URL}")
    data = _get_json(session, SEC_TICKERS_URL)
    if not isinstance(data, dict):
        raise TypeError(f"unexpected company_tickers type {type(data)}")
    TICKERS_PATH.write_text(json.dumps(data, separators=(",", ":")), encoding="utf-8")
    _note("tickers", f"wrote {TICKERS_PATH} ({len(data)} entries)")
    return data


def ticker_index(company_tickers: dict) -> dict[str, dict]:
    """TICKER -> {cik, title}. SEC order is roughly larger/more active first."""
    out: dict[str, dict] = {}
    for row in company_tickers.values():
        if not isinstance(row, dict):
            continue
        t = str(row.get("ticker") or "").upper().strip()
        if not t:
            continue
        cik = str(row.get("cik_str") or row.get("cik") or "").strip()
        if not cik:
            continue
        # first wins (keep SEC order / first occurrence)
        if t in out:
            continue
        out[t] = {
            "cik": cik.zfill(10),
            "title": row.get("title") or t,
            "cik_str": row.get("cik_str", cik),
        }
    return out


def parse_tickers_env() -> list[str] | None:
    raw = (os.environ.get("TICKERS") or os.environ.get("TICKER") or "").replace(",", " ").strip()
    if not raw:
        return None
    return [s.upper().strip() for s in raw.split() if s.strip()]


def cached_symbols() -> set[str]:
    return {
        p.stem
        for p in DATA_DIR.glob("*.json")
        if p.name not in ("index.json", "company_tickers.json")
    }


def is_fresh(path: Path) -> bool:
    if not path.exists() or path.stat().st_size < MIN_FACTS_BYTES:
        return False
    age_h = (_now().timestamp() - path.stat().st_mtime) / 3600.0
    return age_h < SKIP_FRESH_HOURS


def file_mtime(path: Path) -> float:
    try:
        return path.stat().st_mtime
    except OSError:
        return 0.0


def with_published(queue: list[str]) -> list[str]:
    """queue plus every published company it does not name (BRK.B and BRK-B are one company)."""
    named = {s.replace(".", "-") for s in queue}
    return queue + sorted(s for s in cached_symbols() if s.replace(".", "-") not in named)


def build_work_queue(tmap: dict[str, dict]) -> tuple[list[str], int, int, int]:
    """
    Coverage-first queue (options-desk style):
      missing (priority seed first, then rest of universe) + stale (oldest first).
    Returns (queue, n_missing, n_stale, n_fresh).
    """
    existing = cached_symbols()
    universe = list(tmap.keys())
    if UNIVERSE_SIZE > 0:
        universe = universe[:UNIVERSE_SIZE]

    missing = [s for s in universe if s not in existing]
    # Priority seed first among missing
    prio = [s for s in PRIORITY_TICKERS if s in set(missing)]
    rest_missing = [s for s in missing if s not in set(prio)]
    missing_ordered = prio + rest_missing

    stale: list[tuple[float, str]] = []
    fresh = 0
    for s in existing:
        path = DATA_DIR / f"{s}.json"
        if is_fresh(path):
            fresh += 1
        else:
            stale.append((file_mtime(path), s))
    stale.sort(key=lambda x: x[0])  # oldest first
    stale_syms = [s for _, s in stale]

    queue = missing_ordered + stale_syms
    _note(
        "queue",
        f"universe={len(universe)} missing={len(missing_ordered)} "
        f"(priority={len(prio)}) stale={len(stale_syms)} fresh_skipped={fresh} "
        f"total_queued={len(queue)} MAX_FETCHES={MAX_FETCHES}"
    )
    if not missing_ordered and stale_syms:
        _note("queue", "coverage complete for current universe — refreshing oldest caches")
    return queue, len(missing_ordered), len(stale_syms), fresh


def _facts_of(raw: dict) -> dict:
    return raw.get("facts") if isinstance(raw.get("facts"), dict) else raw


INDUSTRY_KEYS = ("sic", "sicDescription")


def industry_of(submissions: dict) -> dict:
    """The SIC code and its description of a submissions record, each only when SEC fills it ("6021",
    "NATIONAL COMMERCIAL BANKS"); an empty dict when neither is there."""
    out: dict = {}
    if not isinstance(submissions, dict):
        return out
    for key in INDUSTRY_KEYS:
        value = str(submissions.get(key) or "").strip()
        if value:
            out[key] = value
    return out


def cached_industry(path: Path) -> dict:
    """The industry an earlier run stored in the cache file, so a failed submissions request does not drop it."""
    try:
        return industry_of(json.loads(path.read_text(encoding="utf-8")))
    except (OSError, ValueError):
        return {}


def fetch_industry(session, cik: str, path: Path) -> dict:
    """The industry of one company from its submissions record. No record (404): none. A 403 stops the run like
    every other SEC request (SecForbidden goes up). Any other failure keeps what the cache file already has."""
    try:
        return industry_of(_get_json(session, SEC_SUBMISSIONS_URL.format(cik=cik)))
    except SecForbidden:
        raise
    except FileNotFoundError:
        return {}
    except Exception as e:
        _note("warn", f"industry of CIK{cik}: {e}; keeping the cached one")
        return cached_industry(path)


def write_ticker_cache(symbol: str, meta: dict, raw: dict, industry: dict | None = None) -> Path:
    path = DATA_DIR / f"{symbol}.json"
    facts = trim_facts(_facts_of(raw))
    payload = {
        "symbol": symbol,
        "ticker": symbol,
        "cik": meta["cik"],
        "title": meta.get("title") or raw.get("entityName") or symbol,
        "updated": _now_iso(),
        "source": "sec-companyfacts",
        "entityName": raw.get("entityName"),
        **industry_of(industry or {}),
        "facts": facts,
    }
    text = json.dumps(payload, separators=(",", ":"))
    if len(text.encode("utf-8")) < MIN_FACTS_BYTES:
        raise ValueError(
            f"payload too small ({len(text)} B < MIN_FACTS_BYTES={MIN_FACTS_BYTES}); "
            "likely empty/non-operating entity"
        )
    # Keep every usable SEC taxonomy. Most issuers use us-gaap or ifrs-full,
    # but valid companyfacts may also contain other/custom taxonomies.
    fobj = payload.get("facts") or {}
    usable = isinstance(fobj, dict) and any(
        isinstance(taxonomy, dict)
        and any(
            isinstance(fact, dict)
            and isinstance(fact.get("units"), dict)
            and any(isinstance(rows, list) and rows for rows in fact["units"].values())
            for fact in taxonomy.values()
        )
        for taxonomy in fobj.values()
    )
    if not usable:
        present = list(fobj.keys())[:12] if isinstance(fobj, dict) else []
        raise ValueError(f"no usable companyfacts taxonomies (present: {present})")
    # Write only on a real change: a refetch of unchanged SEC data keeps the file (and its `updated`),
    # so a daily refresh commits only the tickers that got new filings.
    if path.exists():
        size, old_size = len(text.encode("utf-8")), path.stat().st_size
        if size < old_size * MIN_SIZE_RATIO:
            raise ValueError(
                f"payload shrank from {old_size} B to {size} B (< MIN_SIZE_RATIO={MIN_SIZE_RATIO}); "
                "kept the cached file"
            )
        try:
            old = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError):
            old = None
        if isinstance(old, dict) and {**old, "updated": None} == {**payload, "updated": None}:
            os.utime(path)  # same content: mark it fresh for the local mtime check
            return path
    path.write_text(text, encoding="utf-8")
    return path


def _normalize_files_list(raw) -> list[str]:
    """Accept legacy {TICKER: updatedISO} maps or plain ticker lists."""
    if isinstance(raw, dict):
        return sorted(str(k) for k in raw.keys() if k and k != "company_tickers.json")
    if isinstance(raw, list):
        return sorted({str(x) for x in raw if x and str(x) != "company_tickers.json"})
    return []


def rebuild_index(names: dict[str, str]) -> bool:
    """Rewrite data/fundamentals/index.json only when the ticker set / names / skiplist change.

    Shape (no timestamps): { files: [TICKER, ...], count, names, no_options? }.
    Freshness for the fetcher uses filesystem mtime (see is_fresh / file_mtime),
    so we deliberately do NOT store per-ticker `updated` or a global `generated`
    stamp — those only churned git commits when no data content changed.
    Returns True if the file was written.
    """
    tickers: list[str] = []
    for p in sorted(DATA_DIR.glob("*.json")):
        if p.name in ("index.json", "company_tickers.json"):
            continue
        tickers.append(p.stem)
        try:
            doc = json.loads(p.read_text(encoding="utf-8"))
            if doc.get("title"):
                names[p.stem] = doc["title"]
        except Exception:
            pass

    prev: dict = {}
    prev_no_options: dict = {}
    if INDEX_PATH.exists():
        try:
            prev = json.loads(INDEX_PATH.read_text(encoding="utf-8"))
            if not isinstance(prev, dict):
                prev = {}
            prev_no_options = prev.get("no_options") or {}
            for k, v in (prev.get("names") or {}).items():
                names.setdefault(k, v)
        except Exception:
            prev = {}

    files = sorted(tickers)
    names_sorted = dict(sorted(names.items()))
    index = {
        "files": files,
        "count": len(files),
        "names": names_sorted,
        "no_options": prev_no_options,
    }

    prev_normalized = {
        "files": _normalize_files_list(prev.get("files")),
        "count": len(_normalize_files_list(prev.get("files"))),
        "names": dict(sorted((prev.get("names") or {}).items())) if isinstance(prev.get("names"), dict) else {},
        "no_options": prev_no_options if isinstance(prev_no_options, dict) else {},
    }
    # Also rewrite once when migrating off legacy timestamp fields.
    legacy = "generated" in prev or isinstance(prev.get("files"), dict)
    if prev_normalized == index and not legacy:
        _note("index", f"unchanged ({len(files)} ticker caches) — skip rewrite")
        return False

    INDEX_PATH.write_text(json.dumps(index, indent=2) + "\n", encoding="utf-8")
    _note("index", f"wrote {INDEX_PATH} ({index['count']} ticker caches)")
    return True


def resolve_meta(tmap: dict[str, dict], sym: str) -> tuple[str, dict] | None:
    meta = tmap.get(sym)
    if meta:
        return sym, meta
    alt = sym.replace(".", "-") if "." in sym else sym.replace("-", ".")
    meta = tmap.get(alt)
    if meta:
        return alt, meta
    return None


def main() -> int:
    try:
        import requests  # noqa: F401
    except ImportError:
        _note("error", "requests required — uv run python scripts/fundamentals-data.py")
        return 1

    DATA_DIR.mkdir(parents=True, exist_ok=True)
    session = _session()
    company_tickers = load_company_tickers(session)
    tmap = ticker_index(company_tickers)
    _note("tickers", f"map size: {len(tmap)}")

    override = parse_tickers_env()
    if override:
        queue = override
        n_missing = n_stale = n_fresh = 0
        _note("queue", f"{len(queue)} from TICKERS env (explicit; ignores coverage queue)")
        if os.environ.get("INCLUDE_PUBLISHED") == "1":
            queue = with_published(queue)
            _note("queue", f"{len(queue) - len(override)} published companies added")
    else:
        queue, n_missing, n_stale, n_fresh = build_work_queue(tmap)

    names: dict[str, str] = {}
    # errors: a request or a write that should have worked; `failed` also counts symbols SEC never had (ETFs)
    fetched = skipped = failed = errors = with_sic = 0
    aborted = False

    for i, sym in enumerate(queue, start=1):
        if fetched >= MAX_FETCHES:
            _note(
                "stop",
                f"reached MAX_FETCHES={MAX_FETCHES} successful writes "
                f"(queue remaining={len(queue) - i + 1}; re-run to continue coverage)"
            )
            break

        resolved = resolve_meta(tmap, sym)
        if not resolved:
            _item(i, len(queue), sym, "skipped", "not in company_tickers")
            failed += 1
            continue
        sym, meta = resolved
        path = DATA_DIR / f"{sym}.json"

        # Explicit TICKERS still honor freshness unless SKIP_FRESH_HOURS=0
        if is_fresh(path):
            _item(i, len(queue), sym, "fresh", f"skip (<{SKIP_FRESH_HOURS}h)")
            skipped += 1
            names[sym] = meta.get("title") or sym
            continue

        cik = meta["cik"]
        url = SEC_FACTS_URL.format(cik=cik)
        phase = "coverage" if not path.exists() else "refresh"
        _item(i, len(queue), sym, "fetch", f"{phase} CIK{cik} (writes={fetched}/{MAX_FETCHES})")
        try:
            if REQUEST_SLEEP > 0:
                time.sleep(REQUEST_SLEEP)
            raw = _get_json(session, url)
            for old_cik in PREDECESSOR_CIKS.get(sym, []):
                _item(i, len(queue), sym, "fetch", f"predecessor CIK{old_cik}")
                if REQUEST_SLEEP > 0:
                    time.sleep(REQUEST_SLEEP)
                old = _get_json(session, SEC_FACTS_URL.format(cik=old_cik))
                raw = {**raw, "facts": merge_facts(_facts_of(raw), [_facts_of(old)])}
            # the industry of the current CIK (a predecessor's record says the same business)
            if REQUEST_SLEEP > 0:
                time.sleep(REQUEST_SLEEP)
            industry = fetch_industry(session, cik, path)
            out = write_ticker_cache(sym, meta, raw, industry)
            fetched += 1
            names[sym] = meta.get("title") or raw.get("entityName") or sym
            with_sic += 1 if industry.get("sic") else 0
            sic = f"SIC {industry['sic']}" if industry.get("sic") else "no SIC"
            _item(i, len(queue), sym, "ok", f"{out.name} ({out.stat().st_size} B) {sic}")
        except FileNotFoundError:
            _item(i, len(queue), sym, "no-facts", "404")
            failed += 1
            errors += 1 if path.exists() else 0
        except SecForbidden as e:
            _item(i, len(queue), sym, "abort", str(e))
            failed += 1
            aborted = True
            break
        except Exception as e:
            _item(i, len(queue), sym, "error", str(e))
            failed += 1
            errors += 1

    # Keep names for fresh-skipped files too
    for s in cached_symbols():
        if s not in names:
            try:
                doc = json.loads((DATA_DIR / f"{s}.json").read_text(encoding="utf-8"))
                names[s] = doc.get("title") or s
            except Exception:
                names[s] = s

    rebuild_index(names)
    _note(
        "done",
        f"fetched={fetched} with_sic={with_sic} skipped_fresh={skipped} failed={failed} "
        f"cached_total={len(cached_symbols())} map={len(tmap)}"
    )
    if not override and n_missing:
        still_missing = n_missing - fetched  # rough
        if still_missing > 0 and fetched >= MAX_FETCHES:
            _note(
                "hint",
                f"coverage incomplete — re-run with MAX_FETCHES={MAX_FETCHES} "
                f"(or higher) to continue downloading missing tickers"
            )
    if aborted:
        # Any 403 fails the run, even after some tickers were written: the "Update SEC data" workflow then
        # skips its commit step, so a partial refresh never lands in git.
        _note("failed", f"SEC 403 after {fetched} write(s); exit 1 so the workflow commits nothing")
        return 1
    if fetched == 0 and failed:
        _note("failed", "nothing fetched")
        return 1
    if errors > MAX_FAILED_SHARE * (fetched + errors):
        _note("failed", f"{errors} of {fetched + errors} companies failed; exit 1 so the workflow commits nothing")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
