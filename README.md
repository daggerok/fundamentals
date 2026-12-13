# fundamentals

SEC EDGAR Financial Fundamentals Dashboard - React + TypeScript + Tailwind CSS v4 (Parcel build) + GitHub Pages.

> **RU:** Дашборд фундаментальных данных публичных компаний США на базе бесплатного API SEC EDGAR. Статическое приложение: React + TypeScript + Tailwind v4, сборка Parcel, деплой на GitHub Pages.

## Как пользоваться

1. Открой https://daggerok.github.io/fundamentals/ и набери тикер или название компании в поле поиска
2. Выбери период в навбаре (Годовые, Кварталы, TTM) и вид (Графики или Таблица)
3. Цвет линии - оценка графика: зелёный хорошо, жёлтый средне, красный слабо; звёзды рядом с чипом оценки - итог по всем графикам
4. Клик по чипу оценки открывает Обзор: пять областей и их главные графики
5. 📖 в навбаре открывает Гайд: как всё устроено и справочник всех метрик с формулами и границами оценки, с поиском

## 📚 Документация

| Документ | Описание |
|----------|----------|
| [REQUIREMENTS.en.md](docs/REQUIREMENTS.en.md) | Требования к текущему приложению (EN) |
| [REQUIREMENTS.ru.md](docs/REQUIREMENTS.ru.md) | Требования к текущему приложению (RU) |
| [findings.en.md](docs/findings.en.md) | История: обзор прототипа 2026-07-13 и состояние его находок (EN) |
| [findings.ru.md](docs/findings.ru.md) | История: обзор прототипа 2026-07-13 и состояние его находок (RU) |
| [Оценка: хорошо, средне, слабо](#оценка-хорошо-средне-слабо--verdicts) | Как читать цвет графиков и Обзор, как считается оценка |
| [docs/README.md](docs/README.md) | Навигация по документации |

---

## Ссылка на компанию / Link to a company

Адрес страницы хранит компанию, период и вид, например https://daggerok.github.io/fundamentals/?t=JPM&p=Q&v=T

- `t`: тикер; `p`: `Y` годы, `Q` кварталы (у иностранной компании её свежие отчёты 6-K); `v`: `C` графики, `T` таблица
- Такую ссылку можно сохранить или отправить: она откроет ту же компанию в том же виде
- «Назад» в браузере возвращает к предыдущей компании; Сброс в Настройках очищает адрес

## Встраивание / Embed mode

Графики компании внутри другого приложения (вкладка Overview тикера в Stocks) через iframe:
https://daggerok.github.io/fundamentals/?t=NFLX&embed=1&theme=dark&lang=ru

- `embed=1`: только компания и её разделы, без навбара, поиска, настроек и футера; данные только из опубликованного кэша
- `theme=dark|light`, `lang=en|ru`: тема и язык только этой страницы, сохранённый выбор не меняется; `p` и `v` как выше, по умолчанию годовые графики
- Фон с первого кадра: тёмная тема `#020617`, светлая `#f1f5f9`
- Странице вокруг приходят сообщения `postMessage`: `{ type: 'fundamentals:height', ticker, height }` при каждом изменении высоты (выставьте её iframe, внутри он не прокручивается) и один раз `{ type: 'fundamentals:missing', ticker }`, если у тикера нет опубликованных данных (спрячьте блок)

---

## Быстрый старт / Quick start

Runtime-compatible dual SEC proxy + app:

```bash
git clone https://github.com/daggerok/fundamentals.git
cd fundamentals

# оба SEC-прокси / both SEC proxies
bun install -E && bun serve:proxy
```

Для локального UI запусти `bun serve:app` в другом терминале.
Открой: **http://localhost:1234** (Parcel)  
Прокси (как в runtime):

| Порт | Host | Пример URL |
|------|------|------------|
| **8011** | `www.sec.gov` | `http://localhost:8011/proxy/files/company_tickers.json` |
| **8012** | `data.sec.gov` | `http://localhost:8012/proxy/api/xbrl/companyfacts/CIK0000320193.json` |

`bun serve:proxy` поднимает **оба** Bun SEC-прокси с корректным `User-Agent`; `bun serve:app` отдельно запускает Parcel.

---

## Прокси (обязательно для live SEC data)

### Вариант A - dual Bun SEC proxy (runtime-compatible) ✅ default

```bash
bun install -E && bun serve:proxy
```

Команда запускает оба прокси с обязательным SEC `User-Agent`: `www.sec.gov` на `8011` и `data.sec.gov` на `8012`. Для локального UI отдельно выполни `bun serve:app`.

Приложение само **пробивает** кандидатов `http://localhost:{8011,8010,8080,3000,8012}/proxy` (логика как в runtime).

### Вариант B - один современный Bun-прокси (User-Agent + оба хоста)

```bash
# Терминал 1
bun ./scripts/fundamentals-local-proxy.ts          # MODE=both, port 8012

# Терминал 2
bun run serve:app
```

`scripts/fundamentals-local-proxy.ts` принимает и runtime-пути (`/proxy/...`), и прямые (`/api/...`, `/files/...`), и выставляет обязательный `User-Agent` для SEC.

Можно эмулировать два порта runtime:

```bash
MODE=www  PORT=8011 bun ./scripts/fundamentals-local-proxy.ts &
MODE=data PORT=8012 bun ./scripts/fundamentals-local-proxy.ts &
```

### Вариант C - Cloudflare Worker (hosted GitHub Pages)

Смотри `scripts/fundamentals-cloudflare-proxy.js` - SEC-релей с CORS + User-Agent.  
Воркер отдаёт только `company_tickers.json` и `companyfacts/CIK##########.json` и только для origin `https://daggerok.github.io` (форк меняет `ALLOW_ORIGIN`). Локальный Bun-прокси слушает только `127.0.0.1`.  
В UI (Settings ⚙) укажи base URL воркера; app также умеет unified base.

---

## Сборка

```bash
bun run build
bun run build-github-pages   # public-url=/fundamentals/
```

На GitHub Pages тикеры берутся из статического `data/fundamentals/company_tickers.json` (workflow `update-data.yml`). Company facts по-прежнему требуют прокси / Worker.

---

## Команды

```bash
bun install -E
bun serve:proxy            # оба Bun SEC-прокси (8011 + 8012)
bun serve:app              # только Parcel
bun ./scripts/fundamentals-local-proxy.ts # unified Bun proxy
bun run all                # fundamentals-local-proxy.ts + Parcel
bun start / bun ps / bun logs / bun restart / bun stop / bun kill
bun run build
bun run build-github-pages
```

---

## Структура / Layout

```
fundamentals/
├── src/
│   ├── index.html, index.css
│   ├── main.tsx                 # entry: moves the earlier keys, draws ui/App
│   ├── app/                     # pure rules + tests: process, prefs, load-error, sec-client, chart-scale, section-data, table-fit, scroll-end, focus, overlay, travel
│   ├── ui/                      # components: App, TickerSearch, Dashboard, Card, Zoom, SectionCard, MetricTable, MetricChart, ChartGrid, SlidePanel, SettingsPanel, DebugPanel, MobileMenu, format.ts
│   ├── build/imports.test.ts    # source scan: no name imported twice
│   ├── data-utils.ts            # periods, currencies, metric extraction
│   ├── concepts.ts              # XBRL concepts per metric
│   ├── request-guard.ts         # latest search wins
│   ├── render-app.tsx           # test kit of the happy-dom render tests (*.test.tsx)
│   └── *.test.ts(x)
├── scripts/
│   ├── fundamentals-local-proxy.ts       # Bun SEC proxy, 127.0.0.1:8011 (www) and :8012 (data)
│   ├── fundamentals-cloudflare-proxy.js  # hosted SEC proxy (deployed by hand)
│   └── fundamentals-data.py              # pre-fetch of tickers and companyfacts (uv)
├── data/fundamentals/
│   ├── company_tickers.json     # static ticker list for GitHub Pages
│   ├── index.json               # list of cached companies
│   └── {TICKER}.json            # cached companyfacts (CACHE mode)
├── docs/                        # REQUIREMENTS (current), findings (history)
├── .github/workflows/
│   ├── ci.yaml                  # bun test, tsc, build, build-github-pages, npm-check-updates
│   ├── dependency-updates.yml   # manual dependency upgrade
│   ├── github-pages.yml
│   └── update-data.yml          # SEC data refresh: workdays 22:37 New York and by hand
└── package.json
```

---

## Полезные ссылки

- GitHub Pages: https://daggerok.github.io/fundamentals/
- [fundamentals-runtime](https://github.com/daggerok/fundamentals-runtime) - предыдущая Babel/HTML версия (источник dual-proxy UX)
- [options-desk](https://github.com/daggerok/options-desk) - архитектурный baseline
- [SEC EDGAR API](https://www.sec.gov/edgar/sec-api-documentation)

---

## Dependency updates (как в csv)

- **CI** job `npm-check-updates` - на каждый push/PR проверяет, что `bunx npm-check-updates -u` + install + build проходят (без коммита).
- **Ручной апгрейд и push**: Actions -> **Dependency Updates** -> Run workflow (ветка, commit message). Обновляет `package.json` / `bun.lock`, билдит, коммитит и пушит, затем триггерит GitHub Pages.

---

## UI

UI mirrors [fundamentals-runtime](https://github.com/daggerok/fundamentals-runtime) (search bar header, dual proxy dots, console, colored section cards, ⊞/◔, scale slider, full metric set). **Difference:** English and Russian, one flag button shows the language in use and switches to the other.

A company header above the sections names the company, ticker, CIK, fiscal year end, currency, the data source (CACHE or LIVE) with the cache file's date, and links to its EDGAR filings. The Stocks chip opens the company's scores and valuation (Piotroski, Altman, ROIC, DCF, multiples) on the investments site in a new tab, ⤢ beside it opens the Stocks app in a window in the page's theme and language; a company Stocks does not have (one HEAD request for its file there answers 404) gets no chip. Hover any number of a table for its source: concept, period, form, filed date and the filing on sec.gov (derived values say how they are built); a click pins the tooltip, Esc closes it.


---

## Оценка: хорошо, средне, слабо / Verdicts

Как читать:

- Линия графика цвета палитры - хорошо (✓), жёлтая - средне (≈), красная - слабо (!), серая - без оценки (затраты, строки баланса). Значок рядом с числом повторяет оценку без цвета, подсказка на нём говорит почему и на какую дату
- Чип в шапке компании: оценка и проблемные области, клик открывает панель Обзор: пять областей, графики выбранной области с причинами, «Показать на странице» ведёт к графику
- Звёзды рядом со словом оценки: `★★★★ 18.5/26 (71%)` - в шапке компании и в Обзоре за все графики, в заголовке каждого раздела и у каждой области за свои (как считаются - ниже)
- Настройки -> Цвет графиков: «По оценке» (по умолчанию) или «По секции», как было раньше

Это качество бизнеса по отчётам SEC, а не цена акции: оценки стоимости в данных нет (её показывает Stocks). Не инвестиционный совет.

### Как считается оценка строки

Одна оценка на строку, какой бы период ни показывал график: по TTM на последний квартал, если он доходит до последнего финансового года, иначе по последнему году. Поэтому годовой график может заканчиваться другим числом, чем в подсказке: подсказка называет дату оценки. Строка, которую компания не сдаёт больше 450 дней, оценки не получает.

| Что | Хорошо | Слабо | Правило |
|-----|--------|-------|---------|
| Выручка, прибыль, EPS, FCF (суммы) | рост за год от +5% и за 3 года не ниже 0 | выручка: за год -5% и хуже или падение и за год, и за 3 года; прибыль: убыток или -15% за год при падении за 3 года | иначе средне; убыток меньше прошлогоднего - средне, выход в прибыль - хорошо |
| Рост выручки г/г, CAGR 3 и 5 лет | от 5% (г/г), от 7% (CAGR) | ниже 0% (г/г), ниже 2% (CAGR) | по уровню |
| Валовая маржа | не ниже своей медианы за 5 лет больше чем на 1 п. | ниже медианы больше чем на 3 п. | против своей истории |
| Операционная маржа | от 15% | ниже 5% | на 3 п. ниже своей медианы за 5 лет - на ступень ниже |
| Чистая маржа | от 10% | ниже 3% | то же |
| Маржа FCF | от 10% | ниже 0% | |
| ROE, ROA | от 15%, от 7% | ниже 8%, ниже 3% | |
| Долг/капитал | до 0.5 | выше 1.5 | |
| Чистый долг/EBITDA | до 1.5x, чистые деньги - хорошо | выше 3x | EBITDA ниже нуля при долге - слабо |
| Покрытие процентов | от 8x | ниже 3x, ниже 1.5x - сразу | |
| Текущая ликвидность | от 1.2 | ниже 0.8 | |
| Конверсия в деньги (OCF к прибыли) | от 1.0 за 3 года | ниже 0.7 | суммы за 3 года |
| Выплаты к FCF | до 90% за 3 года | выше 120% | выплаты без FCF - слабо |
| DSO, DIO (дни) | не выше своей медианы за 3 года больше чем на 5% | больше чем на 20% | против своей истории |
| Размытие акций | до +0.5% за год | выше +3% | |

Слабо по уровню ставится, только если и год назад было слабо (кроме жёстких порогов: убыток, покрытие процентов ниже 1.5x).

Свои правила отраслей:

- Торговля, авиалинии, стройка, автопроизводители (по SIC): операционная маржа хорошо от 5%, слабо ниже 2%; чистая от 3% и ниже 1%
- Банки: ROA от 1% (слабо ниже 0.5%), ROE от 12% (ниже 8%), коэффициент эффективности до 60% (выше 70%), кредиты к депозитам до 90% (выше 100%)
- Страховщики: ROE от 12%, коэффициент убытков против своей истории
- REIT: оценка по FFO вместо прибыли, долг/капитал до 1, чистый долг/EBITDA до 4.5x (слабо выше 6x), покрытие от 4x
- Коммунальные: долг как у REIT, ROE от 10%, ROA от 3%; FCF и ликвидность без оценки (отрицательный FCF у них по устройству)

### Как считается оценка компании

Пять областей, каждая по 2-3 главным строкам (для отрасли свои):

| Область | Вес | Строки (промышленная компания) |
|---------|-----|-------------------------------|
| Рост | 25 | выручка, EPS разводнённая, FCF на акцию |
| Прибыльность | 30 | операционная и чистая маржа, ROE |
| Денежный поток | 20 | конверсия в деньги, маржа FCF, FCF после SBC |
| Баланс | 20 | чистый долг/EBITDA, покрытие процентов, текущая ликвидность |
| Акционеры | 5 | размытие, выплаты к FCF |

- Баллы: хорошо 2, средне 1, слабо 0; строки без оценки не считаются. Среднее от 1.5 - хорошо, от 0.9 - средне, ниже - слабо
- Жёсткий порог в строке (убыток, покрытие ниже 1.5x) держит область не выше «средне»
- Компания: взвешенное среднее областей; одна слабая область держит её не выше «средне», две слабые (или слабые баланс и денежный поток вместе) - слабо
- Меньше 3 оценённых областей - без оценки

### Звёзды и n/all

Как в индикаторе Oh my Value для TradingView: сильный график - 1 балл, средний - половина, слабый - 0, график без оценки не считается. `18.5/26 (71%)` - баллы из числа оценённых графиков и процент. Звёзд от 1 до 5, шаг 20%: больше 80% - пять, больше 60% - четыре, больше 40% - три, больше 20% - две, иначе одна. Цвет бейджа как в Stocks: от 70% зелёный, ниже 40% красный, между ними жёлтый. Итог компании - сумма разделов на странице (только графики с данными в выбранном периоде). Подсказка на бейдже говорит, сколько графиков сильных, средних и слабых. Правило: `starScore` в `src/app/scorecard.ts`

Распределение по всем компаниям кэша: [docs/verdict-distribution.md](docs/verdict-distribution.md) (`bun run verdicts:report`). Правила: `src/app/verdict-rules.ts`, `src/app/verdict.ts`, `src/app/scorecard.ts`

Отчёт о пропусках данных по всему кэшу: [docs/data-gaps.md](docs/data-gaps.md) (`bun run gaps:report`; workflow Update SEC data обновляет его вместе с данными). / Data gaps over the whole cache: docs/data-gaps.md (`bun run gaps:report`); the Update SEC data workflow refreshes it with the data.

---

## Data pre-fetch (Python / uv)

Same pattern as [options-desk](https://github.com/daggerok/options-desk):

```bash
# requires uv (https://docs.astral.sh/uv/)
uv run python scripts/fundamentals-data.py

SEC blocks generic User-Agents (HTTP 403). The script defaults to a descriptive
contact UA. On any 403 it stops and exits 1, so the "Update SEC data" workflow
commits nothing (no partial refresh). Override if needed:

```bash
SEC_USER_AGENT="Your Name you@example.com" uv run python scripts/fundamentals-data.py
```

# or:
bun run data:fetch
```

Writes `data/fundamentals/company_tickers.json` + `data/fundamentals/index.json`.  
GitHub Action **Update SEC data** runs this every workday at 22:37 New York time, after the last Stocks round (owner 2026-12-06, plan data-update-rounds), and by hand (`workflow_dispatch`), via `astral-sh/setup-uv`.

The data schedule of the workflow: one late evening minute (22:37 New York) computed for this repo from measured run times (`.claude/tools/etfs/etf-std/schedule.ts --print fundamentals` in the agentic workspace), so the data apps that read SEC start one after another instead of all at once. `scripts/slot-guard.ts` lets one successful run serve a slot (from one planned start to the next, read from the workflow's own cron line: 22:37 of one workday until 22:37 of the next, Friday's until Monday): a late or second automatic start (the schedule, or a dispatch with `advanced` `{"starter":"..."}`) ends green in seconds, a manual run always runs. The data commit is the shared `scripts/data-commit.ts`: a run whose values did not change commits nothing, every data commit is `chore(data): update data`, and 10 or more data commits in a row at the tip of `master` become one commit (`--force-with-lease`, the files stay the same and no other commit is rewritten; repository variable `SQUASH_AFTER`, `0` = never). Both files are shared blocks of the workspace tools, never edited here. GitHub Pages redeploys after a data run only when that run committed something.

- Gaps of a row are filled from listed aliases (`FILL_CON`) and from aliases the filings prove: the same number under two tags in 3 periods, never two numbers in one filing
  (RU: пропуски строки заполняются из списка алиасов `FILL_CON` и из алиасов, которые доказывают сами отчёты: одно число под двумя тегами в 3 периодах, и никогда два числа в одном отчёте)
- The tooltip of a cell names the concept it comes from
  (RU: подсказка ячейки называет концепт, из которого взято значение)
- The cache keeps those candidate concepts next to the ones the app reads by name
  (RU: кэш хранит эти концепты-кандидаты рядом с теми, что приложение читает по имени)
- Candidate concepts give values only; a filing's period, year ends and split basis come from the kept concepts
  (RU: концепты-кандидаты дают только значения; период отчёта, концы лет и база сплита берутся из хранимых концептов)

---

## Static CACHE (options-desk pattern)

Pre-fetch SEC companyfacts into `data/fundamentals/{TICKER}.json`, then `postbuild` copies `data/` -> `dist/data/` for GitHub Pages.

```bash
# coverage-first: download MISSING tickers from company_tickers.json (then refresh stale)
MAX_FETCHES=50 uv run python scripts/fundamentals-data.py

# or only specific symbols
TICKERS="AAPL MSFT NVDA" uv run python scripts/fundamentals-data.py

# force re-fetch even if "fresh"
SKIP_FRESH_HOURS=0 MAX_FETCHES=10 TICKERS="AAPL" uv run python scripts/fundamentals-data.py

bun run build   # ncp -> dist/data/
```

Predecessor CIKs: a ticker that moved to a new CIK in a reorganization (`PREDECESSOR_CIKS` in `scripts/fundamentals-data.py`, today only XOM -> old CIK 34088) also gets the old CIK's companyfacts merged into its cache file: every filing's rows are kept (a filing listed under both CIKs once), so the old 10-Qs keep their own quarters, and the dashboard shows the newest filing of a period like it does for one CIK. LIVE mode still reads only the current CIK.

`MAX_FETCHES` only caps **successful writes this run**. Re-run to continue covering the ~9k SEC ticker map (missing first). Fresh files (`SKIP_FRESH_HOURS`, default 24h) are skipped automatically.


In the app **Settings -> Data source**:
- **CACHE** (default on GitHub Pages): load app-relative `./data/fundamentals/{TICKER}.json`. The browser resolves this to `/fundamentals/data/TSM.json` on this project's Pages deployment and `/data/TSM.json` on localhost.
- **LIVE** (default on localhost): resolve ticker -> CIK with `company_tickers.json`, then fetch SEC companyfacts via the data proxy.

SEC companyfacts payloads are keyed by CIK and do **not** guarantee a `symbol` field. The app keeps the searched ticker from `company_tickers.json`; the pre-fetch script adds `symbol` and `ticker` only to the local cache wrapper, and the company's industry (`sic`, `sicDescription`) from its SEC submissions record (`data.sec.gov/submissions/CIK##########.json`, one more request per ticker). LIVE mode has no industry: the Cloudflare worker relays only the ticker map and companyfacts.

The period is one switch, **Annual | Quarters | TTM** (letters `Y Q TTM` on a phone). A foreign company with no 10-Q gets its recent `6-K` data under Quarters (at least 4 periods, the newest within 18 months of its newest fact; TSM's 6-K data in SEC ends 2021, SHEL, BP, TTE, AEM and BNS run to 2025-26). An option that does not apply stays in view, switched off, and its tooltip says why: Quarters and TTM without 10-Q reports or recent 6-K data, TTM over 6-K periods (half-years do not add up to twelve months), TTM in the table (it has its own TTM column), in Compare and for a balance (a point in time). When the chosen period is one the company has not got, the page draws Annual and the switch marks it; the choice is kept and comes back with the next company that has it. The navbar sets the page; the same switch in a chart's big view gives that one chart its own period, Annual on a quarterly page included, marked on its tile until the navbar is changed again (kept across reloads, cleared by Reset in Settings). Behind it:
- **Y** - annual `10-K`, `20-F`, and `40-F` reports.
- **Q** - quarterly `10-Q` reports with a Q4 column per fiscal year (the Q4 the 10-K reports, else the year minus the nine months to date, both as first filed, dotted underneath with a tooltip; balances at the year end; a Q4 EPS only as Q4 net income over Q4 weighted shares), FY columns in the table, tinted as totals like the TTM column (sum of the last 4 quarters) at the newest end. ROE and ROA are TTM net income over the average balance of the year and say `(TTM)`, ROE is `n/m` when equity is <= 0 at either end; margins stay per quarter in the table. Charts draw quarters only, by default as a smooth TTM line (the last 4 quarters at each quarter; margins as TTM over TTM revenue, EPS only where all 4 quarters have one, balances and YoY rows as they are); Quarters and TTM are two options of the period switch above.
- **Q of a 6-K filer** - foreign interim `6-K` reports, labeled from their actual period (`H1`, `9M`, or date range) rather than pretending they are discrete quarters.

In **Y** mode ROE and ROA divide by the average of the opening and closing balance and say `(avg)`; the first year stays empty. Beside the statements every section shows the core metrics: revenue and net income YoY and CAGR 3Y and 5Y, EBITDA, interest coverage, SBC, FCF margin, cash conversion, FCF minus SBC, payout / FCF, net debt (after cash and short-term investments), net debt / EBITDA, DSO, DIO, DPO, diluted shares and dilution. Hover a row name for its formula, an `n/m` cell for the reason. For banks, brokers and insurers (net premiums earned of at least half of revenue) the industrial ratios are `n/m`. Valuation, scores and DCF live in Stocks: the Stocks chip of the company header opens them.

The **Dividends** section brings reported cash dividends together with dividend-only FCF and earnings payout, reported per-share dividend tags when present, dividend cash-paid growth, and funding/debt context. Some rows intentionally repeat figures from other sections. The static cache updater also keeps dividend/distribution XBRL concepts. SEC CompanyFacts does not provide a complete payment calendar or stock-price history, so the app does not claim an actual dividend yield or a continuous 10/25/50-year payment streak. Dividend payout ratios are derived from available reports; REITs use approximate FFO payout, while industrial FCF payout is not meaningful for banks and insurers. See [the implementation plan](docs/dividends-plan.ru.md).

Metric extraction searches every returned taxonomy, including `us-gaap`, `ifrs-full`, and custom taxonomies. **Prefer USD currency** in Settings is off by default: the app uses the detected issuer currency, while enabling it selects SEC-provided USD units for each recognized metric when that same metric has USD data. No FX conversion is performed. Non-USD chart names show the selected currency, such as `Revenue (TWD)` or `Revenue (non-USD)`; USD titles remain unchanged. Only unavailable metrics are omitted.

Debug distinguishes response-wide **Available currencies** from metric-level **Used currencies**. For example, ASML's response contains a few USD facts for derivatives, commitments, and option exercise prices, but its recognized revenue and statement metrics are EUR-only, so enabling USD preference does not change those EUR charts.

GitHub Action **Update SEC data** grows the cache on each manual run (`MAX_FETCHES` per run); no schedule since 2026-11-14, refresh locally or dispatch it by hand.
