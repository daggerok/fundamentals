# SEC-прокси

Нужны для режима LIVE (живые данные SEC). Режим CACHE (опубликованный кэш) прокси не использует

## Два Bun-прокси (по умолчанию)

```bash
bun install -E && bun serve:proxy
```

Команда запускает оба прокси с обязательным SEC `User-Agent`, слушают только `127.0.0.1`:

| Порт | Host | Пример URL |
|------|------|------------|
| **8011** | `www.sec.gov` | `http://localhost:8011/proxy/files/company_tickers.json` |
| **8012** | `data.sec.gov` | `http://localhost:8012/proxy/api/xbrl/companyfacts/CIK0000320193.json` |

Для интерфейса отдельно: `bun serve:app` (Parcel, http://localhost:1234). Приложение само пробует кандидатов `http://localhost:{8011,8010,8080,3000,8012}/proxy`

## Один прокси

```bash
bun ./scripts/fundamentals-local-proxy.ts          # MODE=both, port 8012
bun run serve:app
```

`scripts/fundamentals-local-proxy.ts` принимает и runtime-пути (`/proxy/...`), и прямые (`/api/...`, `/files/...`), и выставляет обязательный `User-Agent` для SEC.

Можно эмулировать два порта runtime:

```bash
MODE=www  PORT=8011 bun ./scripts/fundamentals-local-proxy.ts &
MODE=data PORT=8012 bun ./scripts/fundamentals-local-proxy.ts &
```

## Cloudflare Worker (для GitHub Pages)

`scripts/fundamentals-cloudflare-proxy.js` - SEC-релей с CORS и User-Agent, вставляется в панель Cloudflare вручную: изменение в git не работает, пока его не выложили заново

Воркер отдаёт только `company_tickers.json` и `companyfacts/CIK##########.json` и только для origin `https://daggerok.github.io` (форк меняет `ALLOW_ORIGIN`). Адрес воркера вводится в Настройки -> Данные; приложение понимает и общий базовый адрес
