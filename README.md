# fundamentals

Дашборд фундаментальных данных публичных компаний США по бесплатному API SEC EDGAR: отчёты, графики, оценка качества бизнеса, сравнение компаний. Статическое приложение (React, TypeScript, Tailwind 4, Parcel), живёт на https://daggerok.github.io/fundamentals/

<!-- toc -->
<a id="toc"></a>

**Оглавление**

- [Как пользоваться](#kak-polzovatsya)
- [Features](#features)
- [Возможности](#vozmozhnosti)
- [Быстрый старт](#bystryy-start)
- [Что нужно знать разработчику](#chto-nuzhno-znat-razrabotchiku)
- [License](#license)
<!-- /toc -->

<a id="kak-polzovatsya"></a>
## Как пользоваться

1. Набери тикер или название компании в поле поиска
2. Выбери период в навбаре (Годовые, Кварталы, TTM) и вид (Графики или Таблица)
3. Цвет линии - оценка графика: зелёный хорошо, жёлтый средне, красный слабо; звёзды рядом с чипом оценки - итог по всем графикам
4. Клик по чипу оценки открывает Обзор: пять областей и их главные графики
5. 📖 в навбаре открывает Гайд: как всё устроено и справочник всех метрик с формулами и границами оценки, с поиском

[к оглавлению](#toc)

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
- Reset view, or Full reset of everything the app keeps in the browser

**Debug**
- Status, company, source, period, primary currency
- Used and available reporting taxonomies, report forms and currencies
- Data connection status and the log of recent activity

**Data and embedding**
- Published cache of SEC companyfacts, refreshed every workday evening by a workflow
- A report SEC companyfacts has no numbers of is read from its own XBRL file
- Embed mode for an iframe: company sections only, with theme, language, period and view from the address; the page around it hears its height and a missing-data message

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
- Понятные сообщения, когда тикера нет, данных нет или прокси не отвечает, с кнопкой Retry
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
- Income Statement, Cash Flow, Balance Sheet и Per Share & Other: строки отчётов и расчётные показатели (маржи, рост, CAGR, покрытие, конверсия в деньги, чистый долг, DSO, DIO, DPO, размытие)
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
- Адреса прокси со статусом, сброс к умолчанию и Retry; команда запуска на локальном хосте
- Сброс вида или полный сброс всего, что приложение хранит в браузере

**Debug**
- Статус, компания, источник, период, основная валюта
- Использованные и доступные таксономии, формы отчётов и валюты
- Статус подключения к данным и журнал последних действий

**Данные и встраивание**
- Опубликованный кэш SEC companyfacts, обновляется по рабочим вечерам workflow
- Отчёт, чисел которого нет в SEC companyfacts, читается из его собственного файла XBRL
- Режим embed для iframe: только разделы компании, тема, язык, период и вид из адреса; страница вокруг получает высоту и сообщение об отсутствии данных

[к оглавлению](#toc)

<a id="bystryy-start"></a>
## Быстрый старт

```bash
git clone git@github.com:daggerok/fundamentals.git
cd fundamentals
bun install -E
bun serve:proxy        # SEC-прокси для режима LIVE (8011 и 8012)
bun serve:app          # http://localhost:1234
bun test
bun run build
```

Остальные команды: `bun run all` (прокси и Parcel вместе), `bun run build-github-pages`, `bun run data:fetch` (кэш, нужен uv), `bun run verdicts:report`, `bun run gaps:report`

[к оглавлению](#toc)

<a id="chto-nuzhno-znat-razrabotchiku"></a>
## Что нужно знать разработчику

- Данные: режим CACHE читает `data/fundamentals/{TICKER}.json` рядом с приложением (по умолчанию на Pages), режим LIVE берёт companyfacts SEC через прокси (по умолчанию на localhost)
- Кэш: `scripts/fundamentals-data.py` (переменные `TICKERS`, `MAX_FETCHES`, `SKIP_FRESH_HOURS`, `SEC_USER_AGENT`); ежедневный запуск берёт `data/All.txt` и все уже опубликованные компании (`INCLUDE_PUBLISHED=1`); файл, ставший меньше на 10% с лишним, не перезаписывается (`MIN_SIZE_RATIO=0` перезаписывает намеренно); запуск без коммита падает, если не получилось больше 10% компаний; любой 403 от SEC останавливает запуск без коммита; `bun run data:fetch -- -l 3` берёт не больше 3 компаний (то же, что `MAX_FETCHES=3`), `-h` печатает справку
- Обновление: workflow Update SEC data по рабочим дням в 22:37 по Нью-Йорку и вручную; коммит называется `chore(data): update data`, Pages публикуется заново только если данные изменились
- Оценка: правила в `src/app/verdict-rules.ts`, `verdict.ts` и `scorecard.ts`; это качество бизнеса по отчётам, не цена акции и не совет
- Прокси: `scripts/fundamentals-local-proxy.ts` слушает 127.0.0.1 (8011 для www.sec.gov, 8012 для data.sec.gov) и ставит нужный User-Agent; `scripts/fundamentals-cloudflare-proxy.js` для Pages вставляется в панель Cloudflare вручную, адрес вводится в Настройки -> Данные
- Ссылка: `?t=TICKER&p=Y|Q&v=C|T&c=AAPL,MSFT`; embed: `?t=NFLX&embed=1&theme=dark&lang=ru`, странице вокруг приходят `postMessage` `fundamentals:height` и `fundamentals:missing`
- Отчёт о пропусках `bun run gaps:report` печатает в консоль, файла нет; тест `src/data-gaps.test.ts` прогоняет его по всему кэшу

[к оглавлению](#toc)

<a id="license"></a>
## License

MIT

[к оглавлению](#toc)
