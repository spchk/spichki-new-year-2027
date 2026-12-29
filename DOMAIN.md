# Домен 2027.spchk.ru

Целевой адрес игры: **https://2027.spchk.ru/**.

Статус на 29.12.2026: DNS настроен, CNAME указывает на GitHub Pages. Включаю custom domain и жду HTTPS-сертификат.

## DNS

В зоне `spchk.ru` (NS Beget) создана подзона `2027` и в её редакторе — запись:

| Тип | Имя | Значение |
|---|---|---|
| CNAME | `2027` | `spchk.github.io.` |

Существующий wildcard `*.spchk.ru → 217.26.31.26` остаётся и не мешает: точная подзона его перекрывает.
A-, MX-, TXT-записи `spchk.ru` не менялись.

Проверка:

```bash
dig +short CNAME 2027.spchk.ru     # spchk.github.io.
dig +short 2027.spchk.ru           # 185.199.108–111.153
```

## Что уже в репозитории

- `CNAME` в корне — `2027.spchk.ru`.
- Canonical, `og:url`, `og:image`, `twitter:image`, sitemap и robots — на `https://2027.spchk.ru/`.
- GitHub Pages: ветка `main`, корень репозитория.

## Дальше (на стороне GitHub и проверки)

1. Custom domain `2027.spchk.ru` в GitHub Pages.
2. Дождаться выпуска HTTPS-сертификата; включить `Enforce HTTPS`.
3. Проверить 200 по HTTPS, 301 с HTTP, 301 со старого `spchk.github.io`-адреса,
   все ассеты, canonical, OG-теги, мобильные и десктопные разрешения, консоль и игру.

Справка GitHub: <https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site>
