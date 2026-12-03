// main.tsx — fundamentals-runtime UI parity + EN/RU i18n
// Data/proxy logic matches fundamentals-runtime; language is the intentional delta.

// first: it moves what was stored under the earlier sec-* names, before the modules below read their settings
import './app/migrate-boot';
import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
} from 'react';
import { createRoot } from 'react-dom/client';
import { hasUsableFacts, normalizeFacts, staticDataUrl, type ReportingInfo } from './data-utils';
import { latestOnly } from './request-guard';
import { Banner } from './ui/Banner';
import { ProxyHelp } from './ui/ProxyHelp';
import {
  DATA_CANDIDATES,
  DEFAULT_DATA_PROXY,
  DEFAULT_WWW_PROXY,
  ProbeFailed,
  UNIFIED,
  WWW_CANDIDATES,
  loadStaticFacts,
  probe,
  type Company,
} from './app/sec-client';
import { trackKeys } from './app/focus';
import { DebugBody } from './ui/DebugPanel';
import { Pill, type PillOption } from './ui/Pill';
import { emptyReason, hasInterimReports, splitByData } from './app/section-data';
import { compact, formatValue, metricTitle, rowUnit, sectionCurrency } from './ui/format';
import { chartScale, xLabelIndexes } from './app/chart-scale';
import { TTM_KEY, chartPoints } from './app/quarters';
import { hasValues, proc, type MetricSource } from './app/process';
import {
  LANG_KEY,
  PALETTE_KEY,
  PROXY_DATA_KEY,
  PROXY_WWW_KEY,
  THEME_KEY,
  loadPrefs,
  readKey,
  saveKey,
  savePrefs,
  scaleToSlider,
  sliderToScale,
  type DataSource,
  type Mode,
  type View,
} from './app/prefs';
import { LAST, cacheGet, cacheSet } from './app/cache';
import { SettingsResets } from './ui/SettingsResets';
import { SEC, TTM_RATIOS } from './app/statements';
import { findTicker, stepIndex, suggestions } from './app/suggest';
import { SettingsBody } from './ui/SettingsPanel';
import { SlidePanel } from './ui/SlidePanel';
import { TableBox } from './ui/TableBox';
import { MenuToggle, Slot, Traveler } from './ui/MobileMenu';
import { PHONE_QUERY, useMedia } from './ui/useMedia';
import { edgarUrl, isLocalHost, loadErrorKind, shouldProbeLocal, type LoadFailure } from './app/load-error';
import { fiscalYearEnd } from './app/provenance';
import { CompanyHeader } from './ui/CompanyHeader';
import type { CellInfo } from './ui/ProvenanceTip';
import { CellTipHost, type CellTipApi } from './ui/CellTipHost';

export type Language = 'en' | 'ru';

/**
 * Shared color palettes across daggerok apps (fundamentals + options-desk).
 * Each product keeps its native default; the other palette is selectable so a
 * future merge ships with both UIs already consistent.
 *  - fundamentals → Emerald Ledger (emerald accents, slate-950 dark surface)
 *  - options-desk → Indigo Desk     (indigo accents, slate-900 dark surface)
 */
type ColorThemeId = 'fundamentals' | 'options-desk';
const DEFAULT_COLOR_THEME: ColorThemeId = 'fundamentals';

export type AccentPalette = {
  btn: string;
  pillActive: string;
  focusBorder: string;
  accentInput: string;
  textDark: string;
  textLight: string;
  textSoftDark: string;
  textSoftLight: string;
  chipActiveDark: string;
  chipActiveLight: string;
  monoBlockDark: string;
  monoBlockLight: string;
  statusOk: string;
  dotOnDark: string;
  dotOnLight: string;
  sun: string;
};

const ACCENT: Record<ColorThemeId, AccentPalette> = {
  fundamentals: {
    btn: 'bg-emerald-500 hover:bg-emerald-400',
    pillActive: 'bg-emerald-500 text-white shadow-sm',
    focusBorder: 'focus:border-emerald-500',
    accentInput: 'accent-emerald-500',
    textDark: 'text-emerald-400',
    textLight: 'text-emerald-700',
    textSoftDark: 'text-emerald-300',
    textSoftLight: 'text-emerald-700',
    chipActiveDark: 'bg-slate-700 text-emerald-400',
    chipActiveLight: 'bg-slate-200 text-emerald-700',
    monoBlockDark: 'bg-slate-900 text-emerald-300',
    monoBlockLight: 'bg-slate-50 text-emerald-700',
    statusOk: 'text-emerald-500',
    dotOnDark: 'bg-emerald-500',
    dotOnLight: 'bg-emerald-600',
    sun: 'text-yellow-400',
  },
  'options-desk': {
    btn: 'bg-indigo-600 hover:bg-indigo-500',
    pillActive: 'bg-indigo-600 text-white shadow-sm',
    focusBorder: 'focus:border-indigo-500',
    accentInput: 'accent-indigo-600',
    textDark: 'text-indigo-400',
    textLight: 'text-indigo-700',
    textSoftDark: 'text-indigo-300',
    textSoftLight: 'text-indigo-700',
    chipActiveDark: 'bg-slate-700 text-indigo-400',
    chipActiveLight: 'bg-slate-200 text-indigo-700',
    monoBlockDark: 'bg-slate-900 text-indigo-300',
    monoBlockLight: 'bg-slate-50 text-indigo-700',
    statusOk: 'text-indigo-500',
    dotOnDark: 'bg-indigo-500',
    dotOnLight: 'bg-indigo-600',
    sun: 'text-yellow-400',
  },
};

/** Dark surface differs slightly between product palettes (merge-ready). */
const SURFACE = {
  fundamentals: { darkBg: '#020617', lightBg: '#f8fafc', darkFg: '#f1f5f9', lightFg: '#0f172a' },
  'options-desk': { darkBg: '#0f172a', lightBg: '#f8fafc', darkFg: '#e2e8f0', lightFg: '#0f172a' },
} as const;

function normalizeColorTheme(v: unknown): ColorThemeId {
  return v === 'options-desk' ? 'options-desk' : DEFAULT_COLOR_THEME;
}


const translations: Record<Language, Record<string, string>> = {
  en: {
    'search.placeholder': 'Ticker or company name…',
    'search.load': 'Load data',
    'proxy.retry': '↻ Retry',
    'error.retry': 'Retry',
    'load.unknown-ticker': '{sym} is not in the SEC list of companies.',
    'load.not-cached': '{sym} is not in the published cache of this site.',
    'load.edgar': 'Its filings on SEC EDGAR',
    'load.cacheMiss': '{sym} is not in the static cache.',
    'load.proxy-down': 'The SEC proxy is not reachable.',
    'load.sec-refused': 'SEC refused the request (403 or 429). Wait a minute and retry.',
    'load.no-facts': 'SEC has no usable financial data for {sym}.',
    'load.no-list': 'The list of tickers could not be loaded.',
    'load.other': 'Loading failed: {detail}',
    'load.debug': 'The details are in Debug.',
    'no.data': 'Enter a ticker (AAPL, MSFT, NVDA…)',
    'empty.no-interim': 'No interim (6-K) reports for this company: its annual and quarterly reports are under Y and Q.',
    'empty.no-data': 'The company reports none of these metrics in this mode.',
    'missing': 'No data',
    'tip.noInterim': 'No interim (6-K) reports for this company',
    'console.toggle': 'Open debug panel',
    'metric': 'Metric',
    'unit.millions': '{cur}, millions',
    'section.income': '📊 Income Statement',
    'section.cash': '💰 Cash Flow',
    'section.balance': '🏦 Balance Sheet',
    'section.pershare': '📈 Per Share & Other',
    'tip.theme': 'Theme: light / dark',
    'tip.lang': 'Language',
    'tip.settings': 'Settings',
    'tip.view': 'Charts / table',
    'tip.mode': 'Annual / quarterly / interim reports',
    'tip.search': 'Search ticker',
    'tip.load': 'Load company data',
    'tip.proxy': 'Proxy status (www / data)',
    'proxy.indicatorsDisabled': 'disabled in CACHE mode',
    'tip.proxyToggle': 'Open debug panel',
    'settings.title': 'Settings',
    'settings.display': 'Display',
    'settings.data': 'Data & proxy',
    'settings.debug': 'Debug',
    'settings.theme': 'Theme',
    'settings.colorTheme': 'Color palette',
    'settings.colorTheme.hint': 'Shared with Options Desk for a consistent merge-ready UI.',
    'colorTheme.fundamentals': 'Emerald Ledger',
    'colorTheme.options-desk': 'Indigo Desk',
    'settings.lang': 'Language',
    'settings.view': 'View',
    'settings.mode': 'Period',
    'settings.source': 'Data source',
    'settings.preferUsd': 'Prefer USD currency',
    'settings.preferUsd.hint': 'Use SEC-provided USD for each metric when available; otherwise use the issuer currency. No FX conversion.',
    'source.cache': 'CACHE',
    'source.live': 'LIVE',
    'source.cache.hint': 'Same-origin ./data/fundamentals/{TICKER}.json (pre-fetched for GitHub Pages)',
    'source.live.hint': 'Live SEC EDGAR via local proxy',
    'tip.source': 'CACHE (static) / LIVE (proxy)',
    'settings.scale': 'Text scale',
    'settings.console': 'Debug panel',
    'settings.proxyWww': 'www.sec.gov proxy',
    'settings.proxyWwwUrl': 'www proxy base URL',
    'settings.proxyDataUrl': 'data proxy base URL',
    'settings.proxyReset': 'Reset proxy URLs to defaults',
    'settings.proxyData': 'data.sec.gov proxy',
    'settings.clearCache': 'Clear cached company',
    'reset.reset': 'Reset',
    'reset.full': 'Full',
    'reset.viewTip': 'Ticker, period, view, text size, data source, theme, palette and language back to their defaults; the proxy URLs and the cached company stay',
    'reset.fullTip': 'Everything this app keeps in this browser: the choices, the proxy URLs and the cached company',
    'reset.fullSwitchTip': 'Ticked: Reset also forgets the proxy URLs and the cached company',
    'proxy.actual': 'Start both SEC proxies with one command:',
    'debug.title': 'Debug',
    'debug.overview': 'Overview',
    'debug.reporting': 'Reporting',
    'debug.connection': 'Data connection',
    'debug.activity': 'Recent activity',
    'debug.status': 'Status',
    'debug.company': 'Company',
    'debug.source': 'Source',
    'debug.period': 'Period',
    'debug.primaryCurrency': 'Primary currency',
    'debug.preferUsd': 'Prefer USD',
    'debug.currencyScope': 'Available currencies are response-wide; currency preference is applied separately to each recognized metric.',
    'debug.taxonomies': 'Taxonomies',
    'debug.reports': 'Reports',
    'debug.currencies': 'Currencies',
    'debug.used': 'Used',
    'debug.available': 'Available',
    'debug.ready': 'Ready',
    'debug.loading': 'Loading',
    'debug.idle': 'Idle',
    'debug.none': 'No activity yet',
    'cache.restored': 'Restored from cache',
    'settings.close': 'Close',
    'menu.show': 'Show the buttons',
    'menu.hide': 'Hide the buttons',
    'view.charts': 'Charts',
    'view.table': 'Table',
    'mode.annual': 'Annual',
    'mode.quarterly': 'Quarterly',
    'mode.interim': 'Interim (6-K)',
    'theme.dark': 'Dark',
    'theme.light': 'Light',
    'on': 'On',
    'off': 'Off',
    'm.revenue': 'Revenue',
    'm.costOfRevenue': 'Cost of Revenue',
    'm.grossProfit': 'Gross Profit',
    'm.rnd': 'R&D Expense',
    'm.sga': 'SG&A Expense',
    'm.operatingIncome': 'Operating Income',
    'm.netIncome': 'Net Income',
    'm.epsDiluted': 'EPS diluted',
    'm.epsBasic': 'EPS basic',
    'warn.otherTag': 'Another revenue tag of the same filing',
    'warn.belowNetIncome': 'Revenue is below net income: it may be a part of the total (fee revenue of a bank) or net income holds a one-time gain. Margins and revenue per share are hidden',
    'warn.belowGrossProfit': 'Revenue is below gross profit, so it is a part of the total. Margins and revenue per share are hidden',
    'nm': 'n/m',
    'nm.negativeEquity': 'Not meaningful: equity is zero or negative',
    'nm.shareCount': 'Not meaningful: the tagged share count does not match net income / EPS (a scale error or another share basis)',
    'nm.negativeBase': 'Not meaningful: the value a year earlier is zero or negative',
    'nm.cagrSign': 'Not meaningful: the first or the last value is zero or negative',
    'nm.negativeIncome': 'Not meaningful: net income is zero or negative',
    'nm.negativeFcf': 'Not meaningful: free cash flow is zero or negative',
    'nm.negativeEbitda': 'Not meaningful: EBITDA is zero or negative',
    'nm.noInterest': 'Not meaningful: interest expense is zero or negative',
    'nm.negativeRevenue': 'Not meaningful: revenue is zero or negative',
    'nm.negativeCost': 'Not meaningful: cost of revenue is zero or negative',
    'nm.shareScale': 'Not meaningful: one share count is more than 20 times the other, a scale error (one year tagged in thousands)',
    'nm.bank': 'Not meaningful for a bank or a broker (the company reports noninterest income): interest is its business, deposits fund it, it has no inventory or trade receivables',
    'nm.insurer': 'Not meaningful for an insurer (the company reports net premiums earned): premiums and the investments that back its reserves are its business, not trade working capital or a cost of debt',
    'derived.fyMinus9m': 'derived: FY minus 9 months',
    'derived.perShare': 'derived: Q4 net income / Q4 weighted shares',
    'co.fye': 'FY end',
    'co.fye.tip': 'Fiscal year end; the newest one in the data:',
    'co.currency': 'Currency',
    'co.source': 'Data',
    'co.source.cache': 'The published cache of SEC companyfacts (data/fundamentals)',
    'co.source.live': 'Live from SEC companyfacts through the proxy',
    'co.updated': 'Cache',
    'co.fetched': 'Fetched',
    'co.filings': 'filings',
    'co.filings.tip': 'The company filings on SEC EDGAR',
    'prov.kind': 'Value',
    'prov.reported': 'reported',
    'prov.derived': 'Derived',
    'prov.concept': 'Concept',
    'prov.period': 'Period',
    'prov.form': 'Form',
    'prov.filed': 'filed',
    'prov.accn': 'Accession',
    'prov.filings': 'Filings',
    'prov.formula': 'computed from the rows of this column',
    'ttm': 'TTM',
    'ttm.tip': 'Trailing twelve months: the sum of the last 4 quarters',
    'ttm.ratio': 'Net income of the last 4 quarters over the average of the opening and closing balance',
    'm.grossMargin': 'Gross Margin',
    'm.netMargin': 'Net Margin',
    'm.opMargin': 'Operating Margin',
    'm.ocf': 'Operating CF',
    'm.capex': 'CapEx',
    'm.depreciation': 'D&A',
    'm.dividendsPaid': 'Dividends Paid',
    'm.shareRepurchase': 'Share Buybacks',
    'm.fcf': 'Free Cash Flow',
    'm.assets': 'Total Assets',
    'm.currentAssets': 'Current Assets',
    'm.cash': 'Cash & Equiv.',
    'm.receivables': 'Receivables',
    'm.inventory': 'Inventory',
    'm.ppe': 'PP&E',
    'm.goodwill': 'Goodwill',
    'm.intangibles': 'Intangibles',
    'm.liabilities': 'Total Liabilities',
    'm.currentLiabilities': 'Current Liabilities',
    'm.payables': 'Accounts Payable',
    'm.shortTermDebt': 'Short-term Debt',
    'm.longTermDebt': 'Long-term Debt',
    'm.equity': 'Equity',
    'm.roe': 'ROE',
    'm.roa': 'ROA',
    'm.debtToEquity': 'Debt/Equity',
    'm.currentRatio': 'Current Ratio',
    'm.sharesOut': 'Shares Outstanding',
    'm.revenuePerShare': 'Revenue/Share',
    'm.fcfPerShare': 'FCF/Share',
    'm.interestExpense': 'Interest Expense',
    'm.revenueGrowth': 'Revenue YoY',
    'm.netIncomeGrowth': 'Net Income YoY',
    'm.revenueCagr3': 'Revenue CAGR 3Y',
    'm.revenueCagr5': 'Revenue CAGR 5Y',
    'm.netIncomeCagr3': 'Net Income CAGR 3Y',
    'm.netIncomeCagr5': 'Net Income CAGR 5Y',
    'm.ebitda': 'EBITDA',
    'm.interestCoverage': 'Interest Coverage',
    'm.sbc': 'Stock-based Comp.',
    'm.fcfMargin': 'FCF Margin',
    'm.cashConversion': 'Cash Conversion',
    'm.fcfAfterSbc': 'FCF minus SBC',
    'm.payoutFcf': 'Payout / FCF',
    'm.netDebt': 'Net Debt',
    'm.netDebtToEbitda': 'Net Debt/EBITDA',
    'm.dso': 'DSO, days',
    'm.dio': 'DIO, days',
    'm.dpo': 'DPO, days',
    'm.dilutedShares': 'Diluted Shares (weighted)',
    'm.dilution': 'Share Dilution YoY',
    'avg': 'avg',
    'tip.roe.Y': 'Net income / the average of the opening and closing equity (opening = the previous fiscal year end); empty for the first year',
    'tip.roa.Y': 'Net income / the average of the opening and closing total assets (opening = the previous fiscal year end); empty for the first year',
    'tip.interestExpense': 'Interest expense as the company tags it (InterestExpense; a year without it: InterestExpenseNonoperating, InterestAndDebtExpense or InterestExpenseDebt)',
    'tip.revenueGrowth': 'Revenue / revenue of the same period a year earlier - 1; quarterly mode: a quarter against the same quarter, TTM against the 12 months a year earlier',
    'tip.netIncomeGrowth': 'Net income / net income of the same period a year earlier - 1; quarterly mode: a quarter against the same quarter, TTM against the 12 months a year earlier',
    'tip.revenueCagr3': 'Compound annual growth: (revenue / revenue 3 years earlier)^(1/3) - 1; quarterly mode: on the 12 months to the column (TTM)',
    'tip.revenueCagr5': 'Compound annual growth: (revenue / revenue 5 years earlier)^(1/5) - 1; quarterly mode: on the 12 months to the column (TTM)',
    'tip.netIncomeCagr3': 'Compound annual growth: (net income / net income 3 years earlier)^(1/3) - 1; quarterly mode: on the 12 months to the column (TTM)',
    'tip.netIncomeCagr5': 'Compound annual growth: (net income / net income 5 years earlier)^(1/5) - 1; quarterly mode: on the 12 months to the column (TTM)',
    'tip.ebitda': 'EBITDA = operating income + D&A',
    'tip.interestCoverage': 'Operating income / interest expense',
    'tip.sbc': 'Share-based compensation, added back in the cash flow statement (ShareBasedCompensation)',
    'tip.fcfMargin': 'Free cash flow / revenue; FCF = operating CF - CapEx',
    'tip.cashConversion': 'Operating CF / net income',
    'tip.fcfAfterSbc': 'Operating CF - CapEx - share-based compensation',
    'tip.payoutFcf': '(Dividends + buybacks) / free cash flow; a missing one counts as 0',
    'tip.netDebt': 'Total debt - cash and equivalents - short-term investments (ShortTermInvestments, else MarketableSecuritiesCurrent, else AvailableForSaleSecuritiesDebtSecuritiesCurrent; already inside the cash line of a company that reports cash and short-term investments as one line)',
    'tip.netDebtToEbitda': 'Net debt / EBITDA (operating income + D&A); quarterly mode: net debt at the column over EBITDA of the 12 months to it (TTM). Below zero: more cash than debt',
    'tip.dso': 'Days sales outstanding = receivables / revenue x 365 (closing balance); quarterly mode: revenue of the 12 months to the column (TTM)',
    'tip.dio': 'Days inventory outstanding = inventory / cost of revenue x 365 (closing balance); quarterly mode: cost of the 12 months to the column (TTM)',
    'tip.dpo': 'Days payables outstanding = accounts payable / cost of revenue x 365 (closing balance); quarterly mode: cost of the 12 months to the column (TTM)',
    'tip.dilutedShares': 'Weighted average diluted share count of the period',
    'tip.dilution': 'Diluted weighted shares / the same a year earlier - 1 (a quarter against the same quarter); above zero: dilution, below: buybacks shrink the count',
  },
  ru: {
    'search.placeholder': 'Тикер или название компании…',
    'search.load': 'Загрузить',
    'proxy.retry': '↻ Повтор',
    'error.retry': 'Повтор',
    'load.unknown-ticker': '{sym} нет в списке компаний SEC.',
    'load.not-cached': '{sym} нет в опубликованном кэше этого сайта.',
    'load.edgar': 'Отчёты компании на SEC EDGAR',
    'load.cacheMiss': '{sym} нет в статическом кэше.',
    'load.proxy-down': 'SEC-прокси недоступен.',
    'load.sec-refused': 'SEC отклонил запрос (403 или 429). Подождите минуту и повторите.',
    'load.no-facts': 'У SEC нет пригодных финансовых данных для {sym}.',
    'load.no-list': 'Не удалось загрузить список тикеров.',
    'load.other': 'Ошибка загрузки: {detail}',
    'load.debug': 'Подробности в панели отладки.',
    'no.data': 'Введите тикер (AAPL, MSFT, NVDA…)',
    'empty.no-interim': 'У компании нет промежуточных отчётов (6-K): её годовые и квартальные отчёты в режимах Y и Q.',
    'empty.no-data': 'Ни одной метрики этого раздела в этом режиме компания не отчитывает.',
    'missing': 'Нет данных',
    'tip.noInterim': 'У компании нет промежуточных отчётов (6-K)',
    'console.toggle': 'Открыть панель отладки',
    'metric': 'Метрика',
    'unit.millions': '{cur}, млн',
    'section.income': '📊 Отчёт о прибылях и убытках',
    'section.cash': '💰 Денежный поток',
    'section.balance': '🏦 Баланс',
    'section.pershare': '📈 На акцию и прочее',
    'tip.theme': 'Тема: светлая / тёмная',
    'tip.lang': 'Язык',
    'tip.settings': 'Настройки',
    'tip.view': 'Графики / таблица',
    'tip.mode': 'Годовой / квартальный / промежуточный отчёт',
    'tip.search': 'Поиск тикера',
    'tip.load': 'Загрузить данные компании',
    'tip.proxy': 'Статус прокси (www / data)',
    'proxy.indicatorsDisabled': 'отключены в режиме CACHE',
    'tip.proxyToggle': 'Открыть панель отладки',
    'settings.title': 'Настройки',
    'settings.display': 'Отображение',
    'settings.data': 'Данные и прокси',
    'settings.debug': 'Отладка',
    'settings.theme': 'Тема',
    'settings.colorTheme': 'Цветовая палитра',
    'settings.colorTheme.hint': 'Общая с Options Desk — единый UI при будущем слиянии.',
    'colorTheme.fundamentals': 'Изумрудный Ledger',
    'colorTheme.options-desk': 'Индиго Desk',
    'settings.lang': 'Язык',
    'settings.view': 'Вид',
    'settings.mode': 'Период',
    'settings.source': 'Источник данных',
    'settings.preferUsd': 'Предпочитать валюту USD',
    'settings.preferUsd.hint': 'Использовать предоставленные SEC значения в USD для каждой метрики, когда они доступны; иначе использовать валюту эмитента. Без FX-конвертации.',
    'source.cache': 'CACHE',
    'source.live': 'LIVE',
    'source.cache.hint': 'Same-origin ./data/fundamentals/{TICKER}.json (префетч для GitHub Pages)',
    'source.live.hint': 'Live SEC EDGAR через локальный прокси',
    'tip.source': 'CACHE (статика) / LIVE (прокси)',
    'settings.scale': 'Масштаб текста',
    'settings.console': 'Панель отладки',
    'settings.proxyWww': 'Прокси www.sec.gov',
    'settings.proxyWwwUrl': 'URL прокси www',
    'settings.proxyDataUrl': 'URL прокси data',
    'settings.proxyReset': 'Сбросить URL прокси',
    'settings.proxyData': 'Прокси data.sec.gov',
    'settings.clearCache': 'Очистить кэш компании',
    'reset.reset': 'Сброс',
    'reset.full': 'Полный',
    'reset.viewTip': 'Тикер, период, вид, размер текста, источник данных, тема, палитра и язык по умолчанию; URL прокси и сохранённая компания остаются',
    'reset.fullTip': 'Всё, что приложение хранит в этом браузере: выбор, URL прокси и сохранённую компанию',
    'reset.fullSwitchTip': 'С галочкой Сброс забывает и URL прокси, и сохранённую компанию',
    'proxy.actual': 'Запустите оба SEC-прокси одной командой:',
    'debug.title': 'Отладка',
    'debug.overview': 'Обзор',
    'debug.reporting': 'Отчётность',
    'debug.connection': 'Подключение к данным',
    'debug.activity': 'Последние события',
    'debug.status': 'Статус',
    'debug.company': 'Компания',
    'debug.source': 'Источник',
    'debug.period': 'Период',
    'debug.primaryCurrency': 'Основная валюта',
    'debug.preferUsd': 'Предпочитать USD',
    'debug.currencyScope': 'Доступные валюты указаны для всего ответа; предпочтение валюты применяется отдельно к каждой распознанной метрике.',
    'debug.taxonomies': 'Таксономии',
    'debug.reports': 'Отчёты',
    'debug.currencies': 'Валюты',
    'debug.used': 'Использовано',
    'debug.available': 'Доступно',
    'debug.ready': 'Готово',
    'debug.loading': 'Загрузка',
    'debug.idle': 'Ожидание',
    'debug.none': 'Событий пока нет',
    'cache.restored': 'Восстановлено из кэша',
    'settings.close': 'Закрыть',
    'menu.show': 'Показать кнопки',
    'menu.hide': 'Скрыть кнопки',
    'view.charts': 'Графики',
    'view.table': 'Таблица',
    'mode.annual': 'Годовой',
    'mode.quarterly': 'Квартальный',
    'mode.interim': 'Промежуточный (6-K)',
    'theme.dark': 'Тёмная',
    'theme.light': 'Светлая',
    'on': 'Вкл',
    'off': 'Выкл',
    'm.revenue': 'Выручка',
    'm.costOfRevenue': 'Себестоимость',
    'm.grossProfit': 'Валовая прибыль',
    'm.rnd': 'R&D расходы',
    'm.sga': 'SG&A расходы',
    'm.operatingIncome': 'Операционная прибыль',
    'm.netIncome': 'Чистая прибыль',
    'm.epsDiluted': 'EPS разводнённая',
    'm.epsBasic': 'EPS базовая',
    'warn.otherTag': 'Другой тег выручки в том же отчёте',
    'warn.belowNetIncome': 'Выручка меньше чистой прибыли: это может быть часть итога (комиссионная выручка банка) или в прибыли разовый доход. Маржи и выручка на акцию скрыты',
    'warn.belowGrossProfit': 'Выручка меньше валовой прибыли, значит это часть итога. Маржи и выручка на акцию скрыты',
    'nm': 'н/з',
    'nm.negativeEquity': 'Не имеет смысла: капитал нулевой или отрицательный',
    'nm.shareCount': 'Не имеет смысла: число акций в отчёте не сходится с чистой прибылью / EPS (ошибка масштаба или другая база акций)',
    'nm.negativeBase': 'Не имеет смысла: значение год назад нулевое или отрицательное',
    'nm.cagrSign': 'Не имеет смысла: первое или последнее значение нулевое или отрицательное',
    'nm.negativeIncome': 'Не имеет смысла: чистая прибыль нулевая или отрицательная',
    'nm.negativeFcf': 'Не имеет смысла: свободный денежный поток нулевой или отрицательный',
    'nm.negativeEbitda': 'Не имеет смысла: EBITDA нулевая или отрицательная',
    'nm.noInterest': 'Не имеет смысла: процентные расходы нулевые или отрицательные',
    'nm.negativeRevenue': 'Не имеет смысла: выручка нулевая или отрицательная',
    'nm.negativeCost': 'Не имеет смысла: себестоимость нулевая или отрицательная',
    'nm.shareScale': 'Не имеет смысла: одно число акций больше другого в 20 с лишним раз, ошибка масштаба (один год в тысячах)',
    'nm.bank': 'Не имеет смысла для банка или брокера (компания отчитывает непроцентный доход): проценты - его бизнес, его финансируют депозиты, у него нет запасов и торговой дебиторки',
    'nm.insurer': 'Не имеет смысла для страховщика (компания отчитывает заработанные чистые премии): премии и инвестиции под резервы - его бизнес, а не торговый оборотный капитал или стоимость долга',
    'derived.fyMinus9m': 'расчёт: год минус 9 месяцев',
    'derived.perShare': 'расчёт: чистая прибыль Q4 / средневзвешенное число акций Q4',
    'co.fye': 'Конец FY',
    'co.fye.tip': 'Конец финансового года; последний в данных:',
    'co.currency': 'Валюта',
    'co.source': 'Данные',
    'co.source.cache': 'Опубликованный кэш SEC companyfacts (data/fundamentals)',
    'co.source.live': 'Напрямую из SEC companyfacts через прокси',
    'co.updated': 'Кэш',
    'co.fetched': 'Загружено',
    'co.filings': 'отчёты',
    'co.filings.tip': 'Отчёты компании в SEC EDGAR',
    'prov.kind': 'Значение',
    'prov.reported': 'из отчёта',
    'prov.derived': 'Расчёт',
    'prov.concept': 'Концепт',
    'prov.period': 'Период',
    'prov.form': 'Форма',
    'prov.filed': 'подана',
    'prov.accn': 'Номер',
    'prov.filings': 'Отчёты',
    'prov.formula': 'рассчитано из строк этого столбца',
    'ttm': 'TTM',
    'ttm.tip': 'Последние двенадцать месяцев: сумма 4 последних кварталов',
    'ttm.ratio': 'Чистая прибыль 4 последних кварталов к среднему балансу на начало и конец периода',
    'm.grossMargin': 'Валовая маржа',
    'm.netMargin': 'Чистая маржа',
    'm.opMargin': 'Операционная маржа',
    'm.ocf': 'Операционный CF',
    'm.capex': 'CapEx',
    'm.depreciation': 'Амортизация',
    'm.dividendsPaid': 'Дивиденды',
    'm.shareRepurchase': 'Обратный выкуп',
    'm.fcf': 'Свободный CF',
    'm.assets': 'Активы',
    'm.currentAssets': 'Оборотные активы',
    'm.cash': 'Денежные средства',
    'm.receivables': 'Дебиторка',
    'm.inventory': 'Запасы',
    'm.ppe': 'Основные средства',
    'm.goodwill': 'Гудвилл',
    'm.intangibles': 'НМА',
    'm.liabilities': 'Обязательства',
    'm.currentLiabilities': 'Краткосрочные об-ва',
    'm.payables': 'Кредиторка',
    'm.shortTermDebt': 'Краткосрочный долг',
    'm.longTermDebt': 'Долгосрочный долг',
    'm.equity': 'Капитал',
    'm.roe': 'ROE',
    'm.roa': 'ROA',
    'm.debtToEquity': 'Долг/Капитал',
    'm.currentRatio': 'Текущая ликвидность',
    'm.sharesOut': 'Акции в обращении',
    'm.revenuePerShare': 'Выручка/акция',
    'm.fcfPerShare': 'FCF/акция',
    'm.interestExpense': 'Процентные расходы',
    'm.revenueGrowth': 'Выручка г/г',
    'm.netIncomeGrowth': 'Чистая прибыль г/г',
    'm.revenueCagr3': 'Выручка CAGR 3 г.',
    'm.revenueCagr5': 'Выручка CAGR 5 л.',
    'm.netIncomeCagr3': 'Чистая прибыль CAGR 3 г.',
    'm.netIncomeCagr5': 'Чистая прибыль CAGR 5 л.',
    'm.ebitda': 'EBITDA',
    'm.interestCoverage': 'Покрытие процентов',
    'm.sbc': 'Оплата акциями (SBC)',
    'm.fcfMargin': 'Маржа FCF',
    'm.cashConversion': 'Конверсия в кэш',
    'm.fcfAfterSbc': 'FCF минус SBC',
    'm.payoutFcf': 'Выплаты / FCF',
    'm.netDebt': 'Чистый долг',
    'm.netDebtToEbitda': 'Чистый долг/EBITDA',
    'm.dso': 'DSO, дни',
    'm.dio': 'DIO, дни',
    'm.dpo': 'DPO, дни',
    'm.dilutedShares': 'Акции разводн. (средневзв.)',
    'm.dilution': 'Размытие акций г/г',
    'avg': 'сред.',
    'tip.roe.Y': 'Чистая прибыль / среднее капитала на начало и конец года (начало = конец прошлого финансового года); у первого года пусто',
    'tip.roa.Y': 'Чистая прибыль / среднее активов на начало и конец года (начало = конец прошлого финансового года); у первого года пусто',
    'tip.interestExpense': 'Процентные расходы, как их отмечает компания (InterestExpense; в году без него: InterestExpenseNonoperating, InterestAndDebtExpense или InterestExpenseDebt)',
    'tip.revenueGrowth': 'Выручка / выручка того же периода год назад - 1; квартальный режим: квартал к тому же кварталу, TTM к 12 месяцам год назад',
    'tip.netIncomeGrowth': 'Чистая прибыль / чистая прибыль того же периода год назад - 1; квартальный режим: квартал к тому же кварталу, TTM к 12 месяцам год назад',
    'tip.revenueCagr3': 'Среднегодовой рост: (выручка / выручка 3 года назад)^(1/3) - 1; квартальный режим: по 12 месяцам до столбца (TTM)',
    'tip.revenueCagr5': 'Среднегодовой рост: (выручка / выручка 5 лет назад)^(1/5) - 1; квартальный режим: по 12 месяцам до столбца (TTM)',
    'tip.netIncomeCagr3': 'Среднегодовой рост: (чистая прибыль / чистая прибыль 3 года назад)^(1/3) - 1; квартальный режим: по 12 месяцам до столбца (TTM)',
    'tip.netIncomeCagr5': 'Среднегодовой рост: (чистая прибыль / чистая прибыль 5 лет назад)^(1/5) - 1; квартальный режим: по 12 месяцам до столбца (TTM)',
    'tip.ebitda': 'EBITDA = операционная прибыль + амортизация',
    'tip.interestCoverage': 'Операционная прибыль / процентные расходы',
    'tip.sbc': 'Оплата труда акциями, добавляется обратно в отчёте о движении денежных средств (ShareBasedCompensation)',
    'tip.fcfMargin': 'Свободный денежный поток / выручка; FCF = операционный CF - CapEx',
    'tip.cashConversion': 'Операционный CF / чистая прибыль',
    'tip.fcfAfterSbc': 'Операционный CF - CapEx - оплата акциями',
    'tip.payoutFcf': '(Дивиденды + обратный выкуп) / свободный денежный поток; отсутствующее считается 0',
    'tip.netDebt': 'Весь долг - денежные средства и эквиваленты - краткосрочные инвестиции (ShortTermInvestments, иначе MarketableSecuritiesCurrent, иначе AvailableForSaleSecuritiesDebtSecuritiesCurrent; у компаний, которые отчитывают деньги и краткосрочные инвестиции одной строкой, они уже в строке денег)',
    'tip.netDebtToEbitda': 'Чистый долг / EBITDA (операционная прибыль + амортизация); квартальный режим: чистый долг на дату столбца к EBITDA за 12 месяцев до неё (TTM). Ниже нуля: денег больше, чем долга',
    'tip.dso': 'Срок оборота дебиторки = дебиторка / выручка x 365 (на конец периода); квартальный режим: выручка за 12 месяцев до столбца (TTM)',
    'tip.dio': 'Срок оборота запасов = запасы / себестоимость x 365 (на конец периода); квартальный режим: себестоимость за 12 месяцев до столбца (TTM)',
    'tip.dpo': 'Срок оборота кредиторки = кредиторка / себестоимость x 365 (на конец периода); квартальный режим: себестоимость за 12 месяцев до столбца (TTM)',
    'tip.dilutedShares': 'Средневзвешенное число разводнённых акций за период',
    'tip.dilution': 'Разводнённые средневзвешенные акции / то же год назад - 1 (квартал к тому же кварталу); выше нуля: размытие, ниже: выкуп сокращает число акций',
  },
};

function t(key: string, lang: Language): string {
  return translations[lang]?.[key] || translations.en[key] || key;
}

/** UI metric/chart names (not from SEC API). */
function metricLabel(key: string, fallback: string, lang: Language): string {
  return t(`m.${key}`, lang) || fallback || key;
}

/** Row names after the metric name: Q mode return ratios are on the trailing twelve months, Y mode ones on average balances (F6). */
function rowLabel(key: string, fallback: string, mode: Mode, lang: Language): string {
  const name = metricLabel(key, fallback, lang);
  if (!TTM_RATIOS.has(key)) return name;
  if (mode === 'Q') return `${name} (${t('ttm', lang)})`;
  if (mode === 'Y') return `${name} (${t('avg', lang)})`;
  return name;
}
/** The formula of a row, its tooltip: `tip.<key>.<mode>` first, then `tip.<key>`; Q mode return ratios say TTM. */
function rowTip(key: string, mode: Mode, lang: Language): string | undefined {
  if (mode === 'Q' && TTM_RATIOS.has(key)) return t('ttm.ratio', lang);
  const own = [`tip.${key}.${mode}`, `tip.${key}`].find((tipKey) => translations.en[tipKey]);
  return own ? t(own, lang) : undefined;
}

const TC: Record<
  string,
  { dark: { line: string; fill: string; text: string }; light: { line: string; fill: string; text: string } }
> = {
  emerald: {
    dark: { line: '#34d399', fill: 'rgba(52,211,153,0.15)', text: 'text-emerald-400' },
    light: { line: '#059669', fill: 'rgba(5,150,105,0.12)', text: 'text-emerald-700' },
  },
  blue: {
    dark: { line: '#60a5fa', fill: 'rgba(96,165,250,0.15)', text: 'text-blue-400' },
    light: { line: '#2563eb', fill: 'rgba(37,99,235,0.12)', text: 'text-blue-700' },
  },
  purple: {
    dark: { line: '#c084fc', fill: 'rgba(192,132,252,0.15)', text: 'text-purple-400' },
    light: { line: '#7c3aed', fill: 'rgba(124,58,237,0.12)', text: 'text-purple-700' },
  },
  amber: {
    dark: { line: '#fbbf24', fill: 'rgba(251,191,36,0.15)', text: 'text-amber-400' },
    light: { line: '#d97706', fill: 'rgba(217,119,6,0.12)', text: 'text-amber-700' },
  },
};

/** the browser's localStorage, or none in a blocked or private window */
const storage = (): Storage | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

/** Text of a ratio cell that has no number because the ratio is not meaningful there; the tooltip says why. */
function NotMeaningfulMark({ reason, lang }: { reason: string; lang: Language }) {
  const why = t(`nm.${reason}`, lang);
  return (
    <span className="cursor-help underline decoration-dotted" title={why} aria-label={why}>
      {t('nm', lang)}
    </span>
  );
}

/** Mark of a cell no filing reports for its own period (a Q4 as the year minus nine months, a Q4 EPS); the tooltip says how. */
function DerivedMark({ kind, lang }: { kind: string; lang: Language }) {
  const how = t(`derived.${kind}`, lang);
  return (
    <span className="absolute left-0.5 top-0 cursor-help text-[10px] opacity-60" title={how} aria-label={how} data-derived={kind}>
      {kind === 'perShare' ? '÷' : 'Δ'}
    </span>
  );
}

/** Warning mark of a revenue cell: the value may not be the total (F1, F2), the tooltip says why. */
function RevenueWarn({ warn, unit, source, lang }: { warn: any; unit: string; source?: MetricSource; lang: Language }) {
  const lines = [
    ...(warn.check ? [t(`warn.${warn.check}`, lang)] : []),
    ...warn.otherTags.map((tag: any) => `${t('warn.otherTag', lang)}: ${tag.concept} = ${formatValue(tag.val, unit)} ${rowUnit(unit, source?.currency, null)}`),
  ];
  return (
    <span
      className="absolute right-0.5 top-0 cursor-help text-[10px] text-amber-500"
      title={lines.join('\n')}
      aria-label={lines.join('. ')}
    >
      ⚠
    </span>
  );
}

const MiniChart = ({
  data,
  color,
  unit,
  label,
  tip,
  source,
  dark,
  scale,
  lang,
}: {
  data: any[];
  color: { line: string; fill: string };
  unit: string;
  label: string;
  /** the formula of the metric, the title of the chart's name */
  tip?: string;
  source?: MetricSource;
  dark: boolean;
  scale: number;
  lang: Language;
}) => {
  const valid = data.filter((d) => d.value != null);
  const cRef = useRef<HTMLDivElement>(null);
  const [cW, setCW] = useState(400);
  useEffect(() => {
    if (!cRef.current) return;
    const ro = new ResizeObserver((e) => {
      for (const en of e) setCW(en.contentRect.width);
    });
    ro.observe(cRef.current);
    setCW(cRef.current.clientWidth);
    return () => ro.disconnect();
  }, []);
  if (valid.length === 0) return null;
  if (valid.length === 1) {
    const point = valid[0];
    return (
      <div
        ref={cRef}
        className={`rounded-lg p-4 border text-center ${dark ? 'bg-slate-900/50 border-slate-700/30' : 'bg-white/60 border-slate-200'}`}
      >
        <div
          className={`font-medium ${dark ? 'text-slate-400' : 'text-slate-600'} ${tip ? 'cursor-help' : ''}`}
          style={{ fontSize: Math.round(12 * scale) }}
          title={tip}
        >
          {label}
        </div>
        <div className="mt-3 num font-bold" style={{ color: color.line, fontSize: Math.round(20 * scale) }}>
          {formatValue(point.value, unit)}
          <span className={`ml-1 text-xs font-normal ${dark ? 'text-slate-500' : 'text-slate-500'}`}>
            {rowUnit(unit, source?.currency, null)}
          </span>
        </div>
        <div className={`mt-1 text-xs ${dark ? 'text-slate-500' : 'text-slate-500'}`}>
          {point.label}
        </div>
      </div>
    );
  }
  // the value axis and the period labels (app/chart-scale.ts, ui/format.ts compact): ticks on 1, 2, 5 steps from zero,
  // the unit in every label ($400B, 12.5%, 1.8x), 11 px text in the card's own colour at 0.6 opacity like accounts
  // LineChart, horizontal period labels counted back from the newest (U21, U23)
  const FS = 11;
  const charW = FS * 0.62;
  const sc = chartScale(valid.map((d) => d.value));
  const top = Math.max(Math.abs(sc.min), Math.abs(sc.max));
  const yLabels = sc.ticks.map((v) => ({ v, text: compact(v, unit, source?.currency, top) }));
  const labelW = Math.max(...valid.map((d) => String(d.label).length)) * charW;
  const W = Math.max(280, cW - 24);
  const PAD = {
    t: 10,
    r: Math.ceil(labelW / 2) + 2,
    b: 24,
    l: Math.ceil(Math.max(...yLabels.map((l) => l.text.length)) * charW) + 8,
  };
  const H = Math.max(140, Math.min(200, W * 0.4));
  const cw = W - PAD.l - PAD.r,
    ch = H - PAD.t - PAD.b;
  const xp = (i: number) => PAD.l + (i / (valid.length - 1)) * cw;
  const yp = (v: number) => PAD.t + ch - ((v - sc.min) / (sc.max - sc.min)) * ch;
  const pts = valid.map((d, i) => `${xp(i)},${yp(d.value)}`).join(' ');
  // the area is filled toward zero, so a loss lies under the zero line instead of looking like a smaller profit
  const y0 = yp(0);
  const area = `${xp(0)},${y0} ${pts} ${xp(valid.length - 1)},${y0}`;
  const xLabels = xLabelIndexes(valid.length, cw, labelW);
  return (
    <div
      ref={cRef}
      className={`rounded-lg p-3 border ${dark ? 'bg-slate-900/50 border-slate-700/30' : 'bg-white/60 border-slate-200'}`}
      data-chart={label}
    >
      <div
        className={`mb-1 font-medium text-center ${dark ? 'text-slate-400' : 'text-slate-600'} ${tip ? 'cursor-help' : ''}`}
        style={{ fontSize: Math.round(12 * scale) }}
        title={tip}
      >
        {label}
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full">
        {yLabels.map((tick) => (
          <g key={tick.v}>
            {tick.v !== 0 && (
              <line x1={PAD.l} y1={yp(tick.v)} x2={W - PAD.r} y2={yp(tick.v)} stroke="currentColor" strokeOpacity="0.15" strokeDasharray="4 4" />
            )}
            <text x={PAD.l - 6} y={yp(tick.v) + 4} textAnchor="end" fill="currentColor" fillOpacity="0.6" fontSize={FS} data-tick>
              {tick.text}
            </text>
          </g>
        ))}
        <polygon points={area} fill={color.fill} />
        {/* zero: the floor of an all-positive chart, a line across the middle when the values change sign */}
        <line x1={PAD.l} y1={y0} x2={W - PAD.r} y2={y0} stroke="currentColor" strokeOpacity={sc.zero ? 0.6 : 0.3} data-zero={sc.zero ? 'inside' : 'floor'} />
        <polyline points={pts} fill="none" stroke={color.line} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {/* a derived point (Q4 as the year minus nine months) is hollow and says so on hover */}
        {valid.map((d, i) =>
          d.derived ? (
            <circle key={i} cx={xp(i)} cy={yp(d.value)} r="3" fill="none" pointerEvents="all" stroke={color.line} strokeWidth="1.5" data-derived={d.derived}>
              <title>{`${d.label}: ${t(`derived.${d.derived}`, lang)}`}</title>
            </circle>
          ) : (
            <circle key={i} cx={xp(i)} cy={yp(d.value)} r="3" fill={color.line} />
          ),
        )}
        {xLabels.map((i) => (
          <text key={`x-${i}`} x={xp(i)} y={H - 6} textAnchor="middle" fill="currentColor" fillOpacity="0.6" fontSize={FS} data-period>
            {valid[i].label}
          </text>
        ))}
      </svg>
    </div>
  );
};

const REPO_URL = 'https://github.com/daggerok/fundamentals';
/** the page title without a company (index.html) */
const TITLE = 'SEC EDGAR Financial Dashboard';

/** the words of a failed load (app/load-error.ts kinds); the raw probe lines stay in Debug */
function loadErrorText(f: LoadFailure, lang: Language): string {
  const fill = (key: string) =>
    t(key, lang)
      .replace('{sym}', f.sym ?? '')
      .replace('{detail}', f.detail.split('\n')[0] ?? '');
  if (f.kind === 'proxy-down' && f.cacheMiss && f.sym) return `${fill('load.cacheMiss')} ${fill('load.proxy-down')}`;
  return fill(`load.${f.kind}`);
}

export function App() {
  // the saved choices (app/prefs.ts), read once per mount; the theme, palette, language and proxy URLs have their own keys
  const prefs = useMemo(() => loadPrefs(storage(), window.location), []);

  const [lang, setLangState] = useState<Language>(() => (readKey(storage(), LANG_KEY) === 'ru' ? 'ru' : 'en'));
  // the theme, palette, language and proxy URLs are stored when the visitor picks them, never on start, so a default
  // that changes later reaches everyone who never picked one
  const setLang = (next: Language) => {
    saveKey(storage(), LANG_KEY, next);
    setLangState(next);
  };
  const [ticker, setTicker] = useState(prefs.ticker || 'AAPL');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<LoadFailure | null>(null);
  /** the symbol of the search that failed last: Retry asks for it again (U9) */
  const [failed, setFailed] = useState<string | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  // The open panel (one at a time, like accounts): session UI only, closed after a reload
  const [panel, setPanel] = useState<'settings' | 'debug' | null>(null);
  const togglePanel = (which: 'settings' | 'debug') => setPanel((open) => (open === which ? null : which));
  // the phone toolbar: its buttons fold under ☰ (ui/MobileMenu.tsx), the theme button travels between two slots
  const phone = useMedia(PHONE_QUERY);
  const [menuOpen, setMenuOpen] = useState(false);
  const themeHome = useRef<HTMLSpanElement>(null);
  const themeAway = useRef<HTMLSpanElement>(null);
  const [company, setCompany] = useState<any>(null);
  /** the last company comes back from IndexedDB after the first paint (app/cache.ts); the empty text waits for it */
  const [restoring, setRestoring] = useState(true);
  /** the company restored from the cache: a search finds its CIK even before the ticker list arrives */
  const restored = useRef<Company | null>(null);
  /** the company on screen was just read from the cache: it is not written back */
  const fromCache = useRef(false);
  const [tickers, setTickers] = useState<any>(null);
  const [tkL, setTkL] = useState(false);
  const [wwwOk, setWwwOk] = useState(false);
  const [dataOk, setDataOk] = useState(false);
  // Configured proxy bases (editable in Settings; persisted)
  const [wwwProxyUrl, setWwwProxyState] = useState(() => readKey(storage(), PROXY_WWW_KEY) || DEFAULT_WWW_PROXY);
  const [dataProxyUrl, setDataProxyState] = useState(() => readKey(storage(), PROXY_DATA_KEY) || DEFAULT_DATA_PROXY);
  const setWwwProxyUrl = (url: string) => {
    saveKey(storage(), PROXY_WWW_KEY, url);
    setWwwProxyState(url);
  };
  const setDataProxyUrl = (url: string) => {
    saveKey(storage(), PROXY_DATA_KEY, url);
    setDataProxyState(url);
  };
  /** the visitor set a proxy URL of their own: a hosted page in CACHE mode may then ask it too (U10) */
  const proxyUrlSet = wwwProxyUrl !== DEFAULT_WWW_PROXY || dataProxyUrl !== DEFAULT_DATA_PROXY;
  /** only a local host can run the proxies, so only there the proxy command is shown */
  const local = isLocalHost(window.location.hostname);
  // Last successfully probed bases (may equal configured, or a fallback candidate)
  const [wwwBase, setWwwBase] = useState<string | null>(null);
  const [dataBase, setDataBase] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>(prefs.mode);
  const [dataSource, setDataSource] = useState<DataSource>(prefs.dataSource);
  const [preferUsd, setPreferUsd] = useState<boolean>(prefs.preferUsd);
  const [view, setView] = useState<View>(prefs.view);
  // dark unless light was picked (the light, dark and system modes come with the theme PR)
  const [dark, setDarkState] = useState(() => readKey(storage(), THEME_KEY) !== 'light');
  const setDark = (next: boolean) => {
    saveKey(storage(), THEME_KEY, next ? 'dark' : 'light');
    setDarkState(next);
  };
  // fundamentals-palette holds green or indigo, the names of the palette PR; until then they draw Emerald Ledger or Indigo Desk
  const [colorTheme, setColorThemeState] = useState<ColorThemeId>(() => (readKey(storage(), PALETTE_KEY) === 'indigo' ? 'options-desk' : 'fundamentals'));
  const setColorTheme = (id: ColorThemeId) => {
    saveKey(storage(), PALETTE_KEY, id === 'options-desk' ? 'indigo' : 'green');
    setColorThemeState(id);
  };
  const [factsCache, setFactsCache] = useState<any>(null);
  const [sug, setSug] = useState<any[]>([]);
  const [showSug, setShowSug] = useState(false);
  const [selIdx, setSelIdx] = useState(-1);
  const [scale, setScale] = useState(prefs.scale);
  const scaleSlider = scaleToSlider(scale);
  const setScaleSlider = (v: number) => setScale(sliderToScale(v));
  const iRef = useRef<HTMLInputElement>(null);
  const loadBtnRef = useRef<HTMLButtonElement>(null);
  const sRef = useRef<HTMLDivElement>(null);

  // Processed dashboard data is derived, computed once per facts, mode and currency preference.
  const pd = useMemo(
    () => (factsCache ? proc(normalizeFacts(factsCache), mode, preferUsd, company?.ticker) : null),
    [factsCache, mode, preferUsd, company?.ticker],
  );
  const reporting: ReportingInfo | null = pd?.reporting ?? null;
  const searchGuard = useMemo(() => latestOnly(), []);
  // the newest fiscal year end of the company header (U4)
  const fye = useMemo(() => (factsCache ? fiscalYearEnd(normalizeFacts(factsCache)) : null), [factsCache]);
  useEffect(() => {
    document.title = company?.ticker ? `${company.ticker} - ${company.title || company.ticker} - fundamentals` : TITLE;
  }, [company?.ticker, company?.title]);

  // The provenance tooltip of a table cell (F16): one element for the page (ui/CellTipHost.tsx), the sections hand it
  // their mouse events, so a hover never re-renders the tables
  const tipApi = useRef<CellTipApi>(null);

  const log = useCallback((msg: string) => {
    console.log(msg);
    setLogs((p) => [...p.slice(-29), msg]);
  }, []);

  // the last company from IndexedDB (app/cache.ts): a search that began meanwhile wins over it
  useEffect(() => {
    const current = searchGuard.begin();
    cacheGet(LAST)
      .then((text) => {
        if (!current()) return;
        let cached: any = null;
        try {
          cached = JSON.parse(text || 'null');
        } catch {
          // a broken entry is no cache
        }
        if (cached?.facts && cached?.company) {
          const comp: Company = cached.company;
          restored.current = comp;
          fromCache.current = true;
          setCompany(comp);
          setFactsCache(normalizeFacts(cached.facts));
          setTicker(comp.ticker || prefs.ticker);
          setDataOk(true);
          log(`✅ Restored ${comp.ticker} (cache)`);
        }
      })
      .finally(() => setRestoring(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // every change of the choices is saved at once (no beforeunload: the stored record is always current)
  useEffect(() => {
    savePrefs(storage(), { ticker, mode, view, scale, dataSource, preferUsd });
  }, [ticker, mode, view, scale, dataSource, preferUsd]);

  // the company on screen goes to IndexedDB for the next visit; localStorage stays free of the facts (U28)
  useEffect(() => {
    if (!company || !factsCache) return;
    if (fromCache.current) {
      fromCache.current = false;
      return;
    }
    void cacheSet(LAST, JSON.stringify({ facts: factsCache, company }));
  }, [company, factsCache]);

  useEffect(() => {
    // screen readers and the browser's hyphenation and translation read the page language here (U26)
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const surface = SURFACE[colorTheme];
    document.documentElement.classList.toggle('dark', dark);
    document.documentElement.dataset.palette = colorTheme;
    document.documentElement.style.backgroundColor = dark ? surface.darkBg : surface.lightBg;
    document.documentElement.style.color = dark ? surface.darkFg : surface.lightFg;
    document.body.style.backgroundColor = dark ? surface.darkBg : surface.lightBg;
    document.body.style.color = dark ? surface.darkFg : surface.lightFg;
  }, [dark, colorTheme]);

  // After tickers load, enable load button focus if input already has a symbol
  useEffect(() => {
    if (!tickers) return;
    const has = !!(ticker || '').trim();
    if (has && document.activeElement === document.body) {
      loadBtnRef.current?.focus();
    }
  }, [tickers, ticker]);

  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (
        showSug &&
        sRef.current &&
        !sRef.current.contains(e.target as Node) &&
        iRef.current &&
        !iRef.current.contains(e.target as Node)
      )
        setShowSug(false);
    };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, [showSug]);

  const init = async () => {
    setTkL(true);
    setError(null);
    setLogs([]);
    log('Probing www.sec.gov proxy…');
    let probed = false;
    try {
      // Prefer static tickers on GitHub Pages
      let data: any = null;
      try {
        const r = await fetch(staticDataUrl('company_tickers.json', document.baseURI));
        if (r.ok) {
          data = await r.json();
          const n = data && typeof data === 'object' ? Object.keys(data).length : 0;
          if (n >= 50) {
            setTickers(data);
            setWwwOk(true);
            log(`✅ static tickers (${n})`);
            setTkL(false);
            return;
          }
          data = null;
        }
      } catch {}

      // a hosted page in CACHE mode does not ask the local proxies (U10)
      if (!shouldProbeLocal(window.location.hostname, dataSource, proxyUrlSet)) {
        throw new Error(`static ${staticDataUrl('company_tickers.json', document.baseURI)} not available`);
      }
      const cands = [
        ...new Set(
          [wwwProxyUrl, ...WWW_CANDIDATES, ...UNIFIED].filter(Boolean) as string[],
        ),
      ];
      probed = true;
      const { base, res } = await probe(cands, '/files/company_tickers.json');
      setWwwOk(true);
      setWwwBase(base);
      log(`✅ www proxy: ${base}`);
      data = await res.json();
      setTickers(data);
      log(`✅ ${Object.keys(data).length} tickers`);
    } catch (e: any) {
      log(`❌ ${e.message}`);
      const statuses = e instanceof ProbeFailed ? e.statuses : [];
      setError({
        kind: loadErrorKind({ list: true, listed: false, cacheMiss: true, probed, statuses }),
        sym: null,
        cik: null,
        cacheMiss: true,
        detail: e.message,
      });
      setWwwOk(false);
    } finally {
      setTkL(false);
    }
  };

  useEffect(() => {
    init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // On open: if ticker is non-empty, focus load button so Enter/Space runs search;
  // otherwise focus the input for typing.
  useEffect(() => {
    // wait until proxies/tickers init settles a tick
    const id = window.setTimeout(() => {
      const has = !!(ticker || '').trim();
      if (has) {
        loadBtnRef.current?.focus();
      } else {
        iRef.current?.focus();
      }
    }, 50);
    return () => window.clearTimeout(id);
    // only on first mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const search = async (sym: string) => {
    // Every await below is followed by `if (!current()) return`: a newer search owns the state.
    const current = searchGuard.begin();
    sym = (sym || '').trim().toUpperCase();
    // The loaded company stays on screen (dimmed) until the new one arrives, and stays after a failure (U8)
    setError(null);
    setFailed(null);
    if (!sym) return;
    // Allow refresh even while tickers still loading if we already know CIK from company/cache
    setLoading(true);
    setLogs([]);
    // what happened, for the words of the Banner (app/load-error.ts)
    let listed = true;
    let cacheMiss = false;
    let probed = false;
    let empty = false;
    let cik: string | null = null;
    try {
      let co: any = null;
      if (tickers) {
        co = findTicker(tickers, sym);
      }
      if (!co && company?.ticker === sym && company?.cik) {
        co = { ticker: company.ticker, title: company.title, cik_str: Number(company.cik) };
      }
      const saved = restored.current;
      if (!co && saved?.ticker === sym && saved?.cik) {
        co = {
          ticker: saved.ticker,
          title: saved.title,
          cik_str: Number(saved.cik),
        };
      }
      if (!co) {
        // CACHE may still have ./data/fundamentals/{TICKER}.json even if ticker map is stubby
        if (dataSource === 'cache') {
          const cachedFile = await loadStaticFacts(sym);
          if (!current()) return;
          if (cachedFile) {
            setDataOk(true);
            setWwwOk(true);
            setFactsCache(cachedFile.facts);
            setCompany(cachedFile.company);
            log(`${sym} → CIK ${cachedFile.company.cik}`);
            log(`✅ CACHE ./data/fundamentals/${sym}.json`);
            log('✅ Done');
            return;
          }
          cacheMiss = true;
        }
        listed = false;
        throw new Error(`"${sym}" not found`);
      }
      cik = String(co.cik_str ?? co.cik).padStart(10, '0');
      log(`${sym} → CIK ${cik}`);

      // --- CACHE mode: same-origin ./data/fundamentals/{TICKER}.json (options-desk pattern) ---
      if (dataSource === 'cache') {
        const cachedFile = await loadStaticFacts(sym);
        if (!current()) return;
        if (cachedFile) {
          setDataOk(true);
          setWwwOk(true);
          setFactsCache(cachedFile.facts);
          setCompany(cachedFile.company);
          log(`✅ CACHE ./data/fundamentals/${sym}.json`);
          log('✅ Done');
          return;
        }
        cacheMiss = true;
        // a hosted page stops here (U10); a local one falls through to the proxy
        if (!shouldProbeLocal(window.location.hostname, dataSource, proxyUrlSet)) {
          throw new Error(`CACHE miss ./data/fundamentals/${sym}.json`);
        }
        log(`CACHE miss ./data/fundamentals/${sym}.json — trying LIVE proxy`);
      }

      // --- LIVE mode: SEC via proxy ---
      const dataCands = [
        ...new Set(
          [dataProxyUrl, dataBase || '', ...DATA_CANDIDATES, ...UNIFIED].filter(
            Boolean,
          ) as string[],
        ),
      ];
      probed = true;
      const { base, res } = await probe(
        dataCands,
        `/api/xbrl/companyfacts/CIK${cik}.json`,
      );
      if (!current()) return;
      setDataOk(true);
      setDataBase(base);
      log(`✅ data proxy: ${base}`);
      if (wwwBase) log(`✅ www proxy: ${wwwBase}`);
      const raw = await res.json();
      if (!current()) return;
      const facts = normalizeFacts(raw);
      if (!hasUsableFacts(facts)) {
        empty = true;
        throw new Error('No usable fact taxonomies in companyfacts');
      }
      setFactsCache(facts);
      const comp: Company = { title: co.title || raw?.entityName, cik, ticker: sym, source: 'live', updated: new Date().toISOString() };
      setCompany(comp);
      log('✅ Done');
    } catch (e: any) {
      if (!current()) return;
      log(`❌ ${e.message}`);
      const statuses = e instanceof ProbeFailed ? e.statuses : [];
      setError({ kind: loadErrorKind({ listed, cacheMiss, probed, statuses, empty }), sym, cik, cacheMiss, detail: e.message });
      // the saved company is the one still on screen: a typo must not wipe it
      setFailed(sym);
    } finally {
      if (current()) setLoading(false);
    }
  };

  // Retry repeats what failed (U9): the last failed search, or the ticker list when that is what failed
  const retry = () => {
    if (tickers && failed) search(failed);
    else init();
  };

  const hIC = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value;
    setTicker(v);
    setSelIdx(-1);
    if (!tickers || !v.trim()) {
      setSug([]);
      setShowSug(false);
      return;
    }
    const list = suggestions(tickers, v);
    setSug(list);
    setShowSug(list.length > 0);
  };
  const hIF = () => {
    if (sug.length) setShowSug(true);
    // Select whole ticker so typing replaces it
    requestAnimationFrame(() => {
      try {
        iRef.current?.select();
      } catch {}
    });
  };
  const selS = (tk: string) => {
    setTicker(tk);
    setShowSug(false);
    setSug([]);
    search(tk);
  };
  const hKD = (e: React.KeyboardEvent) => {
    if (!showSug || !sug.length) {
      if (e.key === 'Enter') {
        setShowSug(false);
        search(ticker);
      }
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelIdx((i) => stepIndex(i, 'ArrowDown', sug.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelIdx((i) => stepIndex(i, 'ArrowUp', sug.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selIdx >= 0) selS(sug[selIdx].ticker);
      else {
        setShowSug(false);
        search(ticker);
      }
    } else if (e.key === 'Escape') setShowSug(false);
  };

  /** what the provenance tooltip of a table cell says (F16): the row key and the column index of the cell */
  const tipInfo = (key: string, col: number): CellInfo | null => {
    if (!pd) return null;
    for (const section of SEC) {
      const computed = (section.computed || []).find((c) => c.key === key);
      const m = computed || section.metrics.find((c) => c.key === key);
      if (!m) continue;
      const d = (computed ? pd.computedSeries : pd.metricSeries)[m.key]?.[col];
      if (!d) return null;
      const source = (computed ? pd.computedSource : pd.metricSource)[m.key];
      const unit = rowUnit(m.unit, source?.currency, null);
      const how = d.derived
        ? t(`derived.${d.derived}`, lang).replace(/^[^:]*:\s*/, '')
        : computed
          ? rowTip(m.key, mode, lang) || t('prov.formula', lang)
          : d.periodKey === TTM_KEY
            ? t('ttm.tip', lang)
            : undefined;
      return {
        title: `${rowLabel(m.key, m.label, mode, lang)}, ${d.periodKey === TTM_KEY ? t('ttm', lang) : pd.getLabel(d.periodKey)}`,
        value: d.nm ? t('nm', lang) : `${formatValue(d.value, m.unit)}${unit ? ` ${unit}` : ''}`,
        ...(d.nm ? { note: t(`nm.${d.nm}`, lang) } : {}),
        ...(how ? { how } : {}),
        ...(d.src ? { prov: d.src } : {}),
      };
    }
    return null;
  };

  const a = ACCENT[colorTheme];
  const bg =
    colorTheme === 'fundamentals'
      ? dark
        ? 'bg-slate-950/95 text-slate-100'
        : 'bg-white/95 text-slate-900'
      : dark
        ? 'bg-slate-900/95 text-slate-100'
        : 'bg-white/95 text-slate-900';
  const bdr = dark ? 'border-slate-800' : 'border-slate-200';
  const card = dark
    ? 'bg-slate-800 border-slate-600 text-slate-100'
    : 'bg-white border-slate-200 text-slate-900 shadow-sm';
  const inp = dark
    ? `bg-slate-800 border-slate-700 ${a.textDark}`
    : `bg-slate-50 border-slate-300 ${a.textLight}`;
  const mt = dark ? 'text-slate-400' : 'text-slate-500';
  const t1 = dark ? 'text-slate-100' : 'text-slate-800';
  const t2 = dark ? 'text-slate-300' : 'text-slate-600';
  const nc = dark ? 'text-red-400' : 'text-red-600';
  const sB = dark ? 'bg-slate-800' : 'bg-white';
  const hR = dark ? 'hover:bg-slate-700/20' : 'hover:bg-slate-50';
  const scCls = dark ? 'dark-scroll' : 'light-scroll';
  const sugBg = dark ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200 shadow-lg';
  const sugH = dark ? 'bg-slate-700' : 'bg-slate-100';
  const sugH2 = dark ? 'hover:bg-slate-700/50' : 'hover:bg-slate-50';
  const dotOn = dark ? a.dotOnDark : a.dotOnLight;
  const dotOff = dark ? 'bg-slate-600' : 'bg-slate-300';
  /** Proxy health is only meaningful in LIVE mode; CACHE mutes the indicators. */
  const proxyLive = dataSource === 'live';
  const proxyStatusCls = (ok: boolean) =>
    !proxyLive ? (dark ? 'text-slate-500' : 'text-slate-400') : ok ? a.statusOk : 'text-red-500';
  const proxyStatusLabel = (ok: boolean) =>
    !proxyLive ? '● n/a' : ok ? '● online' : '● offline';

  const tblFs = `${Math.round(14 * scale)}px`;
  const tblHFs = `${Math.round(11 * scale)}px`;
  const tblCellPy = `${Math.round(10 * scale)}px`;

  /** mode I needs 6-K reports: switched off with a tip for a company that has none (U12) */
  const interim = hasInterimReports(reporting?.availableForms);
  const modeOptions: PillOption[] = [
    { k: 'Y', l: 'Y' },
    { k: 'Q', l: 'Q' },
    { k: 'I', l: 'I', disabled: !interim, tip: interim ? undefined : t('tip.noInterim', lang) },
  ];
  const showCurrencyPreference = Boolean(pd?.primaryCurrency && pd.primaryCurrency !== 'USD');
  const debugStatus = loading || tkL
    ? t('debug.loading', lang)
    : error
      ? `Error: ${error.detail.split('\n')[0]}`
      : company && dataOk
        ? t('debug.ready', lang)
        : t('debug.idle', lang);

  const themeButton = (
    <button
      type="button"
      onClick={() => setDark(!dark)}
      title={t('tip.theme', lang)}
      aria-label={t('tip.theme', lang)}
      className="tb"
    >
      {dark ? '☀️' : '🌙'}
    </button>
  );

  return (
    <div className="flex min-h-screen flex-col">
      {/* the sticky box holds the toolbar and, under it, the panels; the blur stays on the toolbar alone, so the panels'
          halo blurs the page and not only the toolbar */}
      <div className="sticky top-0 z-50">
        <div className={`${bg} backdrop-blur-md border-b ${bdr}`}>
        <div className="px-4 xl:px-8">
          {/* a phone (U1): ☰, the search field with the load button and the theme button in one row, period and view right-
              aligned on the next, the other buttons folded under ☰ (accounts ui/MobileMenu.tsx); from sm up the buttons are in
              the first row, from lg up period and view too */}
          <div className="relative">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-2 py-3 sm:gap-3 lg:flex-nowrap">
            <MenuToggle open={menuOpen} onToggle={() => setMenuOpen((open) => !open)} label={t(menuOpen ? 'menu.hide' : 'menu.show', lang)} />

            {/* 3. Search input */}
            <div className="flex-1 min-w-0 relative" title={t('tip.search', lang)}>
              <input
                ref={iRef}
                type="text"
                value={ticker}
                onChange={hIC}
                onFocus={hIF}
                onClick={(e) => {
                  // Select all on click so a new symbol can be typed immediately
                  (e.target as HTMLInputElement).select();
                }}
                onKeyDown={hKD}
                placeholder={t('search.placeholder', lang)}
                title={t('tip.search', lang)}
                aria-label={t('tip.search', lang)}
                className={`w-full ${inp} border rounded-lg px-3 py-2 font-mono font-bold text-sm focus:outline-none ${a.focusBorder} transition-colors uppercase`}
                disabled={!tickers}
              />
              {showSug && sug.length > 0 && (
                <div
                  ref={sRef}
                  className={`absolute top-full left-0 right-0 mt-1 ${sugBg} border rounded-lg overflow-hidden z-50 max-w-xl`}
                >
                  {sug.map((s, i) => (
                    <button
                      key={s.ticker}
                      type="button"
                      onClick={() => selS(s.ticker)}
                      onMouseEnter={() => setSelIdx(i)}
                      className={`w-full text-left px-3 py-2 flex items-center gap-3 transition-colors ${
                        i === selIdx ? sugH : sugH2
                      }`}
                    >
                      <span
                        className={`font-mono font-bold text-sm w-14 flex-shrink-0 ${
                          dark ? a.textDark : a.textLight
                        }`}
                      >
                        {s.ticker}
                      </span>
                      <span className={`text-xs truncate ${t2}`}>{s.title}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* 4. Search / load */}
            <button
              ref={loadBtnRef}
              type="button"
              onClick={() => {
                setShowSug(false);
                iRef.current?.blur();
                search(ticker);
              }}
              disabled={loading || !tickers}
              title={t('tip.load', lang)}
              aria-label={t('tip.load', lang)}
              className={`flex-shrink-0 flex items-center ${a.btn} text-white font-bold px-3 sm:px-4 py-2 rounded-lg text-sm transition-all active:scale-95 disabled:opacity-40`}
            >
              {loading ? (
                <div className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
              ) : (
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                  strokeWidth={2.5}
                  stroke="currentColor"
                  className="w-4 h-4"
                  aria-hidden
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
                  />
                </svg>
              )}
            </button>

            {phone && <Slot slot={themeHome} />}

            {/* 5, 6. period and view: their own line below lg, at its right end (one row of everything left the search
                field 26 px wide at 640 px) */}
            <div className="flex items-center gap-2 sm:gap-3 max-lg:order-last max-lg:w-full max-lg:justify-end">
              {/* 5. Y / Q / I (annual / quarterly / foreign interim 6-K) */}
              <div title={t('tip.mode', lang)} className="flex-shrink-0">
                <Pill
                  value={mode}
                  options={modeOptions}
                  onChange={(k) => setMode(k as Mode)}
                  dark={dark}
                  accent={a}
                  title={t('tip.mode', lang)}
                />
              </div>

              {/* 6. Tables / charts */}
              <div title={t('tip.view', lang)} className="flex-shrink-0">
                <Pill
                  value={view}
                  options={[
                    { k: 'C', l: '◔' },
                    { k: 'T', l: '⊞' },
                  ]}
                  onChange={(k) => setView(k as View)}
                  dark={dark}
                  accent={a}
                  title={t('tip.view', lang)}
                />
              </div>

            </div>

            {/* the folded row of a phone; from sm up its wrappers leave no box and the buttons lie in this row (index.css .nav-fold) */}
            <div id="nav-buttons" className={`slide-wrap nav-fold ${menuOpen ? 'open' : ''}`} inert={phone && !menuOpen}><div className="slide-inner">
            <div className="flex w-full items-center justify-evenly gap-1 sm:contents">
              {/* 1. Debug: the panel slides down over the page (SlidePanel below the toolbar) */}
              <button
                type="button"
                onClick={() => togglePanel('debug')}
                title={t('tip.proxyToggle', lang)}
                aria-label={t('tip.proxyToggle', lang)}
                aria-expanded={panel === 'debug'}
                aria-controls="debug-wrap"
                className={`tb text-sm sm:-order-1 ${panel === 'debug' ? 'on' : ''}`}
              >
                ⌘
              </button>

              {/* 2. Proxy online indicators — LIVE: green/red health; CACHE: muted/disabled */}
              <div
                className="flex gap-1.5 flex-shrink-0 sm:-order-1"
                title={
                  dataSource === 'cache'
                    ? `${t('tip.proxy', lang)} (${t('source.cache', lang)} — ${t('proxy.indicatorsDisabled', lang)})`
                    : t('tip.proxy', lang)
                }
                aria-label={t('tip.proxy', lang)}
                data-proxy-indicators={dataSource === 'cache' ? 'disabled' : 'live'}
              >
                <div
                  className={`h-2.5 w-2.5 rounded-full ${
                    dataSource === 'cache'
                      ? 'bg-slate-400/50 dark:bg-slate-600/50'
                      : wwwOk
                        ? dotOn
                        : 'bg-red-500'
                  }`}
                />
                <div
                  className={`h-2.5 w-2.5 rounded-full ${
                    dataSource === 'cache'
                      ? 'bg-slate-400/50 dark:bg-slate-600/50'
                      : dataOk
                        ? dotOn
                        : tkL || loading
                          ? 'bg-yellow-400 animate-pulse'
                          : 'bg-red-500'
                  }`}
                />
              </div>

              {/* 6b. Data source CACHE/LIVE emoji log — sitting between tables/charts and themes */}
              <div title={t('tip.source', lang)} className="flex-shrink-0">
                <Pill
                  value={dataSource}
                  options={[
                    { k: 'cache', l: '💾' },
                    { k: 'live', l: '🌐' },
                  ]}
                  onChange={(k) => setDataSource(k as DataSource)}
                  dark={dark}
                  accent={a}
                  title={`${t('tip.source', lang)}: ${t(`source.${dataSource}.hint`, lang)}`}
                />
              </div>

              {/* 7. Theme: beside the search field on a phone, travels into this row with ☰ */}
              {phone ? <Slot slot={themeAway} /> : themeButton}

              {/* 8. i18n */}
              <div title={t('tip.lang', lang)} className="flex-shrink-0">
                <Pill
                  value={lang}
                  options={[
                    { k: 'en', l: '🇺🇸' },
                    { k: 'ru', l: '🇷🇺' },
                  ]}
                  onChange={(k) => setLang(k as Language)}
                  dark={dark}
                  accent={a}
                  title={t('tip.lang', lang)}
                />
              </div>

              {/* 9. Settings: the panel slides down over the page (SlidePanel below the toolbar) */}
              <button
                type="button"
                onClick={() => togglePanel('settings')}
                title={t('tip.settings', lang)}
                aria-label={t('tip.settings', lang)}
                aria-expanded={panel === 'settings'}
                aria-controls="settings-wrap"
                className={`tb ${panel === 'settings' ? 'on' : ''}`}
              >
                ⚙️
              </button>
            </div>
            </div></div>
          </div>
          {phone && <Traveler away={menuOpen} home={themeHome} target={themeAway}>{themeButton}</Traveler>}
          </div>

        </div>
        </div>
        {/* the panels lie over the page under the toolbar, one open at a time; the toolbar's button, ✕ and Escape close
            them, a press on the page does not (owner 2026-12-03) */}
        <SlidePanel
          id="settings-wrap"
          open={panel === 'settings'}
          title={t('settings.title', lang)}
          closeLabel={t('settings.close', lang)}
          onClose={() => setPanel(null)}
          tools={
            <SettingsResets
              words={{
                reset: t('reset.reset', lang),
                full: t('reset.full', lang),
                viewTip: t('reset.viewTip', lang),
                fullTip: t('reset.fullTip', lang),
                fullSwitchTip: t('reset.fullSwitchTip', lang),
              }}
            />
          }
        >
          <SettingsBody
            t={t}
            lang={lang}
            setLang={setLang}
            mt={mt}
            t1={t1}
            t2={t2}
            inp={inp}
            bdr={bdr}
            hR={hR}
            a={a}
            dark={dark}
            setDark={setDark}
            colorTheme={colorTheme}
            setColorTheme={(id) => setColorTheme(normalizeColorTheme(id))}
            view={view}
            setView={setView}
            mode={mode}
            setMode={setMode}
            modeOptions={modeOptions}
            dataSource={dataSource}
            setDataSource={setDataSource}
            showCurrencyPreference={showCurrencyPreference}
            preferUsd={preferUsd}
            setPreferUsd={setPreferUsd}
            scale={scale}
            scaleSlider={scaleSlider}
            setScaleSlider={setScaleSlider}
            proxyStatusCls={proxyStatusCls}
            proxyStatusLabel={proxyStatusLabel}
            wwwOk={wwwOk}
            dataOk={dataOk}
            wwwProxyUrl={wwwProxyUrl}
            setWwwProxyUrl={setWwwProxyUrl}
            dataProxyUrl={dataProxyUrl}
            setDataProxyUrl={setDataProxyUrl}
            wwwBase={wwwBase}
            dataBase={dataBase}
            company={company}
            local={local}
            onProxyRetry={() => {
              setWwwOk(false);
              setDataOk(false);
              init();
            }}
            onClearCache={() => {
              searchGuard.cancel();
              setLoading(false);
              restored.current = null;
              void cacheSet(LAST, null);
              setCompany(null);
              setFactsCache(null);
              setDataOk(false);
              log('cache cleared');
            }}
          />
        </SlidePanel>
        <SlidePanel id="debug-wrap" open={panel === 'debug'} title={t('debug.title', lang)} closeLabel={t('settings.close', lang)} onClose={() => setPanel(null)}>
          <DebugBody
            t={t}
            lang={lang}
            mt={mt}
            t1={t1}
            t2={t2}
            bdr={bdr}
            scCls={scCls}
            a={a}
            dark={dark}
            error={error}
            loading={loading}
            tkL={tkL}
            debugStatus={debugStatus}
            company={company}
            ticker={ticker}
            dataSource={dataSource}
            mode={mode}
            pd={pd}
            preferUsd={preferUsd}
            reporting={reporting}
            proxyStatusCls={proxyStatusCls}
            proxyStatusLabel={proxyStatusLabel}
            wwwOk={wwwOk}
            dataOk={dataOk}
            wwwBase={wwwBase}
            dataBase={dataBase}
            wwwProxyUrl={wwwProxyUrl}
            dataProxyUrl={dataProxyUrl}
            logs={logs}
          />
        </SlidePanel>
      </div>

      <div className="flex-1 px-4 xl:px-8 pt-6">
        {error && (
          <Banner>
            <div className="flex flex-col gap-2" data-load-error={error.kind}>
              <div className="flex items-start gap-2">
                <span className="flex-shrink-0">✕</span>
                <span className="flex-1 min-w-0 break-words">
                  {loadErrorText(error, lang)}{' '}
                  {error.kind === 'not-cached' && error.cik && (
                    <a href={edgarUrl(error.cik)} target="_blank" rel="noopener noreferrer" className="font-semibold underline">
                      {t('load.edgar', lang)}
                    </a>
                  )}
                  {error.kind !== 'not-cached' && error.kind !== 'unknown-ticker' && (
                    <span className="opacity-70">{t('load.debug', lang)}</span>
                  )}
                </span>
              </div>
              {error.kind === 'proxy-down' && local && (
                <div className="pl-5">
                  <ProxyHelp label={t('proxy.actual', lang)} codeClass={dark ? a.monoBlockDark : 'bg-rose-100 text-rose-800'} />
                </div>
              )}
              <div className="pl-5">
                <button type="button" onClick={retry} className="text-xs hover:underline font-semibold">
                  {t('error.retry', lang)}
                </button>
              </div>
            </div>
          </Banner>
        )}

        {company && pd && (
          // the company on screen stays while another loads or after it failed, dimmed (U8, U13)
          <div
            className={`space-y-6 animate-fade-in transition-opacity ${loading || error ? 'opacity-50' : ''}`}
            aria-busy={loading}
            onMouseOver={(e) => tipApi.current?.over(e)}
            onMouseOut={(e) => tipApi.current?.out(e)}
            onClick={(e) => tipApi.current?.click(e)}
          >
            <CompanyHeader
              company={company}
              fiscalYearEnd={fye}
              currency={pd.primaryCurrency}
              filingsUrl={edgarUrl(company.cik)}
              lang={lang}
              tr={(key) => t(key, lang)}
              dark={dark}
              card={card}
            />
            {SEC.map((section) => {
              const { metricSeries, computedSeries, metricSource, computedSource } = pd;
              const { shown: allM, missing } = splitByData(
                [
                  ...section.metrics.map((m) => ({
                    ...m,
                    series: metricSeries[m.key],
                    source: metricSource[m.key],
                  })),
                  ...(section.computed || []).map((c) => ({
                    ...c,
                    series: computedSeries[c.key],
                    source: computedSource[c.key],
                  })),
                ].map((m) => ({
                  ...m,
                  // Q mode return ratios are on the trailing twelve months, Y mode ones on average balances (F6): the name says so
                  label: rowLabel(m.key, m.label, mode, lang),
                  // the formula of the row (F15)
                  tip: rowTip(m.key, mode, lang),
                })),
                (m) => hasValues(m.series),
              );
              const clr = TC[section.color][dark ? 'dark' : 'light'];
              // the currency of the money rows of a table, said once in the head instead of in every row (U17); a chart says
              // its unit on its own axis ($400B)
              const headCurrency =
                view === 'T' ? sectionCurrency(allM.filter((m) => m.unit === '$M').map((m) => m.source?.currency)) : null;
              const header = (
                <div
                  className={`px-4 py-2.5 flex items-center justify-between gap-3 bg-gradient-to-r ${
                    dark ? section.hc : section.hcL
                  } border-b ${bdr}`}
                >
                  <div className="min-w-0 flex flex-col sm:flex-row sm:items-baseline sm:gap-2">
                    <h3
                      className={`font-semibold ${clr.text} min-w-0 truncate`}
                      style={{ fontSize: `${Math.round(16 * scale)}px` }}
                    >
                      {t(section.titleKey, lang) || section.title}
                    </h3>
                    {headCurrency && (
                      <span className={`text-xs ${mt} whitespace-nowrap`} data-section-unit>
                        {t('unit.millions', lang).replace('{cur}', headCurrency)}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0" title={t('settings.scale', lang)}>
                    <span className={`text-[10px] ${mt}`}>A</span>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={scaleSlider}
                      onChange={(e) => setScaleSlider(Number(e.target.value))}
                      className="scale-slider w-20"
                      title={`${t('settings.scale', lang)}: ${Math.round(scale * 100)}%`}
                      aria-label={t('settings.scale', lang)}
                    />
                    <span className={`text-xs font-bold ${mt}`}>A</span>
                  </div>
                </div>
              );

              // a section without data keeps its head and says why in one line (U12)
              if (!allM.length)
                return (
                  <div key={section.title} className={`${card} border rounded-xl overflow-hidden shadow-lg`} data-section-empty>
                    {header}
                    <p className={`px-4 py-3 text-sm ${mt}`}>{t(`empty.${emptyReason(mode, interim)}`, lang)}</p>
                  </div>
                );
              // the metrics of the section the company does not report, named once under it (U12)
              const missingLine = missing.length > 0 && (
                <p className={`px-4 py-2 text-xs ${mt} border-t ${bdr}`} data-missing-metrics>
                  {t('missing', lang)}: {missing.join(', ')}
                </p>
              );

              if (view === 'C')
                return (
                  <div key={section.title} className={`${card} border rounded-xl overflow-hidden shadow-lg`}>
                    {header}
                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-4">
                      {allM.map((m) => (
                        <MiniChart
                          key={m.key}
                          data={chartPoints(m.series, mode)}
                          color={clr}
                          unit={m.unit}
                          label={metricTitle(m.label, m.unit, m.source)}
                          tip={m.tip}
                          source={m.source}
                          dark={dark}
                          scale={scale}
                          lang={lang}
                        />
                      ))}
                    </div>
                    {missingLine}
                  </div>
                );

              // Table view (runtime)
              const pks = pd.periodKeys as any[];
              return (
                <div key={section.title} className={`${card} border rounded-xl overflow-hidden shadow-lg`}>
                  {header}
                  <TableBox columns={`${company.ticker}|${pks.join(',')}`} className={scCls}>
                    <table className="w-full text-sm" style={{ fontSize: tblFs }}>
                      <thead>
                        <tr className={dark ? 'bg-slate-900/40' : 'bg-slate-50'}>
                          <th
                            className={`text-left px-4 sticky left-0 z-10 ${sB} font-bold uppercase tracking-wide ${mt}`}
                            style={{ fontSize: tblHFs, paddingTop: tblCellPy, paddingBottom: tblCellPy }}
                          >
                            {t('metric', lang)}
                          </th>
                          {pks.map((pk: any, j: number) => (
                            <th
                              key={j}
                              className={`text-right px-3 font-bold uppercase tracking-wide ${mt} whitespace-nowrap ${pk === TTM_KEY ? 'cursor-help' : ''}`}
                              style={{ fontSize: tblHFs, paddingTop: tblCellPy, paddingBottom: tblCellPy }}
                              title={pk === TTM_KEY ? t('ttm.tip', lang) : undefined}
                              data-ttm={pk === TTM_KEY ? '' : undefined}
                            >
                              {pk === TTM_KEY ? t('ttm', lang) : pd.getLabel(pk)}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {allM.map((m) => (
                          <tr key={m.key} className={`border-t ${bdr} ${hR}`}>
                            <td
                              className={`px-4 font-medium ${t1} sticky left-0 z-10 ${sB} whitespace-nowrap ${m.tip ? 'cursor-help' : ''}`}
                              style={{ paddingTop: tblCellPy, paddingBottom: tblCellPy }}
                              title={m.tip}
                              data-tip={m.tip ? '' : undefined}
                            >
                              {m.label}
                              {rowUnit(m.unit, m.source?.currency, headCurrency) && (
                                <span className={`text-xs ${mt}`}> ({rowUnit(m.unit, m.source?.currency, headCurrency)})</span>
                              )}
                            </td>
                            {m.series.map((d: any, j: number) => (
                              <td
                                key={j}
                                className={`px-3 text-right num whitespace-nowrap ${d.warn || d.derived ? 'relative' : ''} ${
                                  d.value != null && d.value < 0 ? nc : t1
                                }`}
                                style={{ paddingTop: tblCellPy, paddingBottom: tblCellPy }}
                                // the provenance tooltip finds the cell by these (F16)
                                data-cell={d.value != null || d.nm ? m.key : undefined}
                                data-col={d.value != null || d.nm ? j : undefined}
                              >
                                {d.nm ? <NotMeaningfulMark reason={d.nm} lang={lang} /> : formatValue(d.value, m.unit)}
                                {d.warn && <RevenueWarn warn={d.warn} unit={m.unit} source={m.source} lang={lang} />}
                                {d.derived && d.value != null && <DerivedMark kind={d.derived} lang={lang} />}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </TableBox>
                  {missingLine}
                </div>
              );
            })}
          </div>
        )}

        {company && pd && (
          <CellTipHost api={tipApi} infoOf={tipInfo} cik={company.cik} tr={(key) => t(key, lang)} dark={dark} reset={`${company.ticker}|${mode}|${view}|${lang}|${preferUsd}`} />
        )}

        {!company && !loading && !restoring && tickers && (
          <div className={`text-center py-20 ${mt}`}>{t('no.data', lang)}</div>
        )}
      </div>
      <footer className={`flex h-4 xl:h-8 items-center justify-center px-4 xl:px-8 text-[10px] leading-none ${mt}`}>
        <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className={`transition-colors ${dark ? 'hover:text-slate-200' : 'hover:text-slate-600'}`}>
          daggerok &copy; {new Date().getFullYear()}
        </a>
      </footer>
    </div>
  );
}

const root = document.getElementById('root');
// the focus ring only while the keys walk the page (app/focus.ts); started here, never at import, so tests stay clean
if (root) trackKeys(document);
if (root) createRoot(root).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
