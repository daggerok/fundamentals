# Разработка

## Команды

```bash
bun install -E
bun serve:proxy                 # оба Bun SEC-прокси (8011 + 8012), см. proxies.md
bun serve:app                   # Parcel на http://localhost:1234
bun run all                     # прокси и Parcel вместе
bun test
bunx -p typescript@5.9.3 tsc -p tsconfig.json --noEmit --jsx react
bun run build
bun run build-github-pages      # public-url=/fundamentals/
```

Отчёты по кэшу: `bun run verdicts:report` ([verdict-distribution.md](verdict-distribution.md)), `bun run gaps:report` ([data-gaps.md](data-gaps.md)), `bun run values:snapshot` и `bun run values:diff` (сравнение значений до и после правки)

## Структура

```
src/
  main.tsx             вход: переносит старые ключи, рисует ui/App
  app/                 чистые правила и их тесты (период, оценка, сравнение, настройки, i18n, ...)
  ui/                  компоненты: App, TickerSearch, Dashboard, SectionCard, MetricChart, MetricTable, ...
  build/               проверки исходников и postbuild
  data-utils.ts        периоды, валюты, извлечение метрик
  concepts.ts          XBRL-концепты каждой метрики
scripts/
  fundamentals-local-proxy.ts       Bun SEC-прокси
  fundamentals-cloudflare-proxy.js  SEC-прокси для Pages (выкладывается вручную)
  fundamentals-data.py              загрузка кэша (uv)
data/fundamentals/                  company_tickers.json, index.json, {TICKER}.json
docs/                               эта документация
```

## CI

- `ci.yaml` (на pull request): `bun run test`, tsc, проверки `fundamentals-data.py` и Worker-скрипта, сборка и сборка для Pages, задание npm-check-updates (проверяет, что `bunx npm-check-updates -u`, установка и сборка проходят, без коммита)
- `github-pages.yml`: сборка и публикация на GitHub Pages
- `update-data.yml`: обновление данных SEC, см. [data.md](data.md)
- `dependency-updates.yml`: ручное обновление зависимостей: Actions -> Dependency Updates -> Run workflow (ветка, сообщение коммита); обновляет `package.json` и `bun.lock`, собирает, коммитит и пушит
