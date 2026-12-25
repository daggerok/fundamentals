# fundamentals

A dashboard of the reports of public companies from the free SEC EDGAR API: statements, charts, a verdict on the quality of the business and a comparison of companies, in English and Russian. A static app, live at https://daggerok.github.io/fundamentals/

<a id="toc"></a>

- [Contents](#english)
  - [How to use](#how-to-use)
  - [Features](#features)
  - [Getting started](#getting-started)
  - [Developer notes](#developer-notes)
  - [License](#license)
- [Оглавление](#russian)
  - [Как пользоваться](#kak-polzovatsya)
  - [Возможности](#vozmozhnosti)
  - [Запуск для разработки](#zapusk)
  - [Заметки для разработчика](#zametki-razrabotchika)
  - [Лицензия](#licenziya)

---

<a id="english"></a>

<a id="how-to-use"></a>
## How to use

1. Open https://daggerok.github.io/fundamentals/
2. Type a ticker or a company name in the search box and pick the company
3. Choose the period in the navbar (Annual, Quarters, TTM) and the view (charts or table)
4. Read the line colour as the verdict of the chart: green is good, yellow so-so, red weak; the stars next to the verdict chip sum up all charts
5. Click the verdict chip to open the Overview: five areas and their main charts
6. Press 📖 in the navbar for the Guide: how it all works and a reference of all metrics with formulas and verdict bounds, with search

[back to contents](#toc)

<a id="features"></a>
## Features

**Search and navigation**
- Search by ticker or company name with suggestions and keyboard selection
- Annual, Quarters and TTM period switch; a foreign filer gets its 6-K reports under Quarters
- Charts or Table view of every section
- The address keeps the company, period, view and compared companies: a link opens the same page
- Browser Back returns to the previous company
- The last company opens at once from a saved copy, then a newer published file replaces it
- Clear messages when a ticker is unknown, has no data or the proxy does not answer, with Retry
- Phone toolbar: a menu button folds the icon row

**Company header**
- Company name, ticker, CIK, fiscal year end, currency and industry
- Data chip: published cache or live, the newest filing it comes from and when it was fetched
- Link to the company's filings on SEC EDGAR
- Stocks chip: scores and valuation in the Stocks app, in a new tab or in a window over the page
- Compare button: opens Compare with this company
- Verdict chip and stars for the whole company
- A notice above the sections and in Overview when the newest period ended over 18 months ago

**Statement sections**
- Income Statement, Cash Flow, Balance Sheet and Per Share & Other, each with statement rows and computed ratios (margins, growth, CAGR, coverage, cash conversion, net debt, DSO, DIO, DPO, dilution)
- Banks, insurers and REITs get their own rows (interest income, premiums, FFO and similar)
- Rows the company does not report are listed under the section

**Charts**
- One chart per metric in a one to four column grid
- Line colour by verdict (good, so-so, weak) or by section
- Level lines for the current value in the line colour and for the min and max in grey, with exact values on the Y axis, also in Compare
- A verdict mark on each chart and stars on each section
- Big view of any chart in a full-screen window, with its own period switch
- Hover a row name for its formula, an ⓘ jumps to the Guide entry

**Tables**
- Hover or click a number for its source: concept, period, form, filing date and a link to the filing
- TTM column and FY columns on the quarterly view
- Copy a section to the clipboard for a spreadsheet or save it as CSV
- Big view of a table; print view with the newest twelve periods

**Overview (verdict panel)**
- Company verdict from five weighted areas: growth, profitability, cash flow, balance, shareholders
- The lead charts of each area with the reason for each verdict and a jump to the chart on the page

**Compare**
- Up to four companies side by side, each in its own colour
- Values or Indexed growth (first shared period = 100), as charts or tables, for any statement section

**Guide**
- Full-screen guide: how it works and a reference of every metric with formula and verdict bounds
- Search in English and Russian

**Settings**
- Theme (light, dark, system) and language (English, Russian)
- Three colour palettes
- Chart colour: by verdict or by section
- Scrollbar sides and how long they stay after a scroll
- Content fades out softly under the navbar, above the footer and at the edges of tables, panels and windows
- Text size of tables and charts
- Data source: published cache or live SEC through the proxy
- Prefer USD currency
- Proxy addresses with status, reset to defaults and Retry; the start command on a local host
- Reset of the view, or with Full ticked of everything the app keeps in the browser

**Debug**
- Status, company, source, period, primary currency
- Used and available reporting taxonomies, report forms and currencies
- Data connection status and the log of recent activity

**Data and embedding**
- Published cache of SEC companyfacts, refreshed every workday evening by a workflow
- A report SEC companyfacts has no numbers of is read from its own XBRL file
- Embed mode for an iframe: company sections only, with theme, language, period and view from the address; the page around it hears its height and a missing-data message

[back to contents](#toc)

<a id="getting-started"></a>
## Getting started

```bash
git clone https://github.com/daggerok/fundamentals && cd fundamentals
bun install -E
bun run serve          # the app on http://localhost:1234 and the SEC proxies on 8011 and 8012
bun test
bun run build          # the site into dist/
```

- Stack: Bun, Parcel, React, TypeScript and Tailwind CSS 4: pure rules with tests in `src/app`, components in `src/ui`; the data script is Python and runs with `uv`
- Parts of `serve`: `bun run serve:app` starts only the app, `bun run serve:proxy` only the proxies
- Other commands: `bun run build-github-pages`, `bun run data:fetch` (the cache, needs `uv`), `bun run verdicts:report`, `bun run gaps:report`
- Deploy: a push to `master` publishes the site to GitHub Pages

[back to contents](#toc)

<a id="developer-notes"></a>
## Developer notes

- Data: CACHE mode reads `data/fundamentals/{TICKER}.json` next to the app (the default on Pages), LIVE mode takes SEC companyfacts through the proxy (the default on localhost)
- Cache: `bun run data:fetch -- -l 3` takes at most 3 companies (the same as `MAX_FETCHES=3`), `TICKERS="AAPL MSFT"` names them, `-h` prints all settings
- What the scheduled run takes: the list `data/All.txt` and every company already published (`INCLUDE_PUBLISHED=1`), all of them again (`SKIP_FRESH_HOURS=0`)
- Guards: a file that became more than 10% smaller is not overwritten (`MIN_SIZE_RATIO=0` overwrites it on purpose); a run where more than 10% of the companies failed ends with an error; any 403 from SEC stops the run and nothing is committed
- Updating: the workflow Update SEC data runs on workdays at 22:37 New York time and by hand; its commit is `chore(data): update data`, Pages is published again only when the data changed
- Verdict: the rules are in `src/app/verdict-rules.ts`, `verdict.ts` and `scorecard.ts`; it is the quality of the business by its reports, not the price of the stock and not advice
- Local proxy: `scripts/fundamentals-local-proxy.ts` listens on 127.0.0.1 (8011 for www.sec.gov, 8012 for data.sec.gov) and sets the User-Agent SEC asks for
- Proxy for Pages: `scripts/fundamentals-cloudflare-proxy.js` is pasted into the Cloudflare dashboard by hand, its address goes into the data settings of the app
- Link: `?t=TICKER&p=Y|Q&v=C|T&c=AAPL,MSFT`
- Embed: `?t=NFLX&embed=1&theme=dark&lang=ru`, `head=0` leaves the company header out; the page around it gets `postMessage` `fundamentals:height` and `fundamentals:missing`
- Report of the gaps: `bun run gaps:report` prints to the console, there is no file; the test `src/data-gaps.test.ts` runs it over the whole cache

[back to contents](#toc)

<a id="license"></a>
## License

MIT, see [LICENSE](LICENSE)

[back to contents](#toc)

---

<a id="russian"></a>

Дашборд по отчётам публичных компаний из бесплатного API SEC EDGAR: отчётность, графики, оценка качества бизнеса и сравнение компаний, на английском и русском. Статичное приложение, открыто на https://daggerok.github.io/fundamentals/

<a id="kak-polzovatsya"></a>
## Как пользоваться

1. Открой https://daggerok.github.io/fundamentals/
2. Набери тикер или название компании в поле поиска и выбери компанию
3. Выбери период в навбаре (Годовые, Кварталы, TTM) и вид (графики или таблица)
4. Цвет линии это оценка графика: зелёный хорошо, жёлтый средне, красный слабо; звёзды рядом с чипом оценки - итог по всем графикам
5. Нажми на чип оценки, чтобы открыть Обзор: пять областей и их главные графики
6. Нажми 📖 в навбаре, чтобы открыть Гайд: как всё устроено и справочник всех метрик с формулами и границами оценки, с поиском

[к оглавлению](#toc)

<a id="vozmozhnosti"></a>
## Возможности

**Поиск и навигация**
- Поиск по тикеру или названию компании с подсказками и выбором с клавиатуры
- Переключатель периода Годовые, Кварталы, TTM; у иностранной компании под Кварталами её отчёты 6-K
- Вид Графики или Таблица для каждого раздела
- Адрес хранит компанию, период, вид и сравниваемые компании: ссылка открывает ту же страницу
- Кнопка браузера «Назад» возвращает к предыдущей компании
- Последняя компания открывается сразу из сохранённой копии, затем её заменяет более новый опубликованный файл
- Понятные сообщения, когда тикера нет, данных нет или прокси не отвечает, с кнопкой «Повтор»
- Панель телефона: кнопка меню сворачивает ряд значков

**Шапка компании**
- Название, тикер, CIK, конец финансового года, валюта и отрасль
- Чип данных: опубликованный кэш или живые данные, новейший отчёт и время загрузки
- Ссылка на отчёты компании на SEC EDGAR
- Чип Stocks: баллы и оценка стоимости в приложении Stocks, в новой вкладке или в окне поверх страницы
- Кнопка Сравнить: открывает Сравнение с этой компанией
- Чип оценки и звёзды для всей компании
- Предупреждение над разделами и в Обзоре, если самый новый период закончился больше 18 месяцев назад

**Разделы отчётности**
- Отчёт о прибылях и убытках, Денежный поток, Баланс, На акцию и прочее: строки отчётов и расчётные показатели (маржи, рост, CAGR, покрытие, конверсия в деньги, чистый долг, DSO, DIO, DPO, размытие)
- У банков, страховщиков и REIT свои строки (процентный доход, премии, FFO и подобные)
- Строки, которые компания не сдаёт, перечислены под разделом

**Графики**
- Один график на метрику в сетке из одной-четырёх колонок
- Цвет линии по оценке (хорошо, средне, слабо) или по разделу
- Горизонтальные линии текущего значения цветом графика, минимума и максимума серым, с точными значениями на оси Y, и в Сравнении тоже
- Значок оценки у каждого графика и звёзды у каждого раздела
- Большой вид любого графика в окне на весь экран со своим переключателем периода
- Наведи на название строки - увидишь формулу, значок ⓘ ведёт к записи в Гайде

**Таблицы**
- Наведи или кликни на число - увидишь источник: концепт, период, форму, дату подачи и ссылку на отчёт
- Столбец TTM и столбцы FY на квартальном виде
- Копирование раздела в буфер для таблицы или сохранение в CSV
- Большой вид таблицы; печать с последними двенадцатью периодами

**Обзор (панель оценки)**
- Оценка компании по пяти областям с весами: рост, прибыльность, денежный поток, баланс, акционеры
- Главные графики области с причиной каждой оценки и переходом к графику на странице

**Сравнение**
- До четырёх компаний рядом, у каждой свой цвет
- Значения или Индексированный рост (первый общий период = 100), графики или таблицы, для любого раздела

**Гайд**
- Гайд на весь экран: как всё устроено и справочник всех метрик с формулой и границами оценки
- Поиск по-английски и по-русски

**Настройки**
- Тема (светлая, тёмная, системная) и язык (английский, русский)
- Три цветовые палитры
- Цвет графиков: по оценке или по разделу
- Стороны полос прокрутки и сколько секунд они видны после прокрутки
- Содержимое мягко исчезает под навбаром, над футером и у краёв таблиц, панелей и окон
- Размер текста таблиц и графиков
- Источник данных: опубликованный кэш или живой SEC через прокси
- Предпочитать валюту USD
- Адреса прокси со статусом, сброс к умолчанию и «Повтор»; команда запуска на локальном хосте
- Сброс вида, а с отмеченным «Полный» - всего, что приложение хранит в браузере

**Отладка**
- Статус, компания, источник, период, основная валюта
- Использованные и доступные таксономии, формы отчётов и валюты
- Статус подключения к данным и журнал последних действий

**Данные и встраивание**
- Опубликованный кэш SEC companyfacts, обновляется по рабочим вечерам workflow
- Отчёт, чисел которого нет в SEC companyfacts, читается из его собственного файла XBRL
- Режим embed для iframe: только разделы компании, тема, язык, период и вид из адреса; страница вокруг получает высоту и сообщение об отсутствии данных

[к оглавлению](#toc)

<a id="zapusk"></a>
## Запуск для разработки

```bash
git clone https://github.com/daggerok/fundamentals && cd fundamentals
bun install -E
bun run serve          # приложение на http://localhost:1234 и прокси SEC на 8011 и 8012
bun test
bun run build          # сайт в dist/
```

- Стек: Bun, Parcel, React, TypeScript и Tailwind CSS 4: чистые правила с тестами в `src/app`, компоненты в `src/ui`; скрипт данных на Python, запускается через `uv`
- Части `serve`: `bun run serve:app` запускает только приложение, `bun run serve:proxy` только прокси
- Другие команды: `bun run build-github-pages`, `bun run data:fetch` (кэш, нужен `uv`), `bun run verdicts:report`, `bun run gaps:report`
- Публикация: push в `master` выкладывает сайт на GitHub Pages

[к оглавлению](#toc)

<a id="zametki-razrabotchika"></a>
## Заметки для разработчика

- Данные: режим CACHE читает `data/fundamentals/{TICKER}.json` рядом с приложением (по умолчанию на Pages), режим LIVE берёт companyfacts SEC через прокси (по умолчанию на localhost)
- Кэш: `bun run data:fetch -- -l 3` берёт не больше 3 компаний (то же, что `MAX_FETCHES=3`), `TICKERS="AAPL MSFT"` их называет, `-h` печатает все настройки
- Что берёт запуск по расписанию: список `data/All.txt` и все уже опубликованные компании (`INCLUDE_PUBLISHED=1`), каждый раз все заново (`SKIP_FRESH_HOURS=0`)
- Защита: файл, ставший меньше больше чем на 10%, не перезаписывается (`MIN_SIZE_RATIO=0` перезаписывает намеренно); запуск, где не получилось больше 10% компаний, заканчивается ошибкой; любой 403 от SEC останавливает запуск, и ничего не коммитится
- Обновление: workflow Update SEC data работает по будням в 22:37 по Нью-Йорку и вручную; его коммит называется `chore(data): update data`, Pages публикуется заново, только если данные изменились
- Оценка: правила в `src/app/verdict-rules.ts`, `verdict.ts` и `scorecard.ts`; это качество бизнеса по отчётам, не цена акции и не совет
- Локальный прокси: `scripts/fundamentals-local-proxy.ts` слушает 127.0.0.1 (8011 для www.sec.gov, 8012 для data.sec.gov) и ставит User-Agent, который требует SEC
- Прокси для Pages: `scripts/fundamentals-cloudflare-proxy.js` вставляется в панель Cloudflare вручную, его адрес вводится в настройках данных приложения
- Ссылка: `?t=TICKER&p=Y|Q&v=C|T&c=AAPL,MSFT`
- Встраивание: `?t=NFLX&embed=1&theme=dark&lang=ru`, `head=0` убирает шапку компании; странице вокруг приходят `postMessage` `fundamentals:height` и `fundamentals:missing`
- Отчёт о пропусках: `bun run gaps:report` печатает в консоль, файла нет; тест `src/data-gaps.test.ts` прогоняет его по всему кэшу

[к оглавлению](#toc)

<a id="licenziya"></a>
## Лицензия

MIT, см. [LICENSE](LICENSE)

[к оглавлению](#toc)
