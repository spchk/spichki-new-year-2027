# Домен 2027.spchk.ru

**Игра:** <https://2027.spchk.ru/>  
Статус на 29.12.2026: домен подключён, HTTPS работает, `Enforce HTTPS` включён.

## DNS

В зоне `spchk.ru` (NS Beget) создана подзона `2027` и в её редакторе — запись:

| Тип | Имя | Значение |
|---|---|---|
| CNAME | `2027` | `spchk.github.io.` |

```bash
dig +short CNAME 2027.spchk.ru     # spchk.github.io.
dig +short 2027.spchk.ru           # 185.199.108–111.153
```

Существующий wildcard `*.spchk.ru → 217.26.31.26` не мешает: точная подзона его перекрывает.
A-, MX-, TXT-записи `spchk.ru` не менялись.

## GitHub Pages

- Custom domain: `2027.spchk.ru`.
- `CNAME` в корне репозитория — `2027.spchk.ru`.
- Источник: ветка `main`, корень.
- Let’s Encrypt-сертификат: выпущен 29.12.2026, действует до 29.03.2027,
  SAN: `2027.spchk.ru`.
- `Enforce HTTPS`: включён.

Проверенные переходы:

| URL | Ответ |
|---|---|
| `https://2027.spchk.ru/` | 200 |
| `http://2027.spchk.ru/` | 301 → `https://2027.spchk.ru/` |
| `https://spchk.github.io/spichki-new-year-2027/` | 301 → `https://2027.spchk.ru/` |

Canonical, `og:url`, `og:image`, `twitter:image`, `sitemap.xml` и `robots.txt` указывают на `https://2027.spchk.ru/`.

## Финальная проверка на домене

- 13 разрешений от 320×568 до 2560×1440: без горизонтального скролла и обрезанного текста.
- 0 ошибок консоли, 0 неуспешных запросов, все 6 шрифтов загружены.
- 0 нарушений axe; ручная проверка цветовых пар — ОК.
- Внешние ссылки `spchk.ru` и GitHub — 200; все якоря `#machine` и `#rules` существуют.
- `/robots.txt`, `/sitemap.xml`, `/assets/og.jpg`, `/assets/favicon.svg`, `/game.js`, `/styles.css` — 200 с правильными MIME-типами.
- Игровой сценарий на домене: старт, поимка, клавиатура, пауза — работают.
- Ответ GitHub Pages сжимается gzip, без внешних запросов после загрузки.

Справка GitHub: <https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site>
