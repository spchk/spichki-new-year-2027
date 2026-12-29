# Домен ng.spchk.ru

Целевой адрес игры: **https://ng.spchk.ru/**.

## Текущая картина DNS (29.12.2026)

- NS домена `spchk.ru`: Beget (`ns1.beget.com`, `ns2.beget.com`, …).
- В зоне есть wildcard `*.spchk.ru → 217.26.31.26`. Поэтому `ng.spchk.ru` сейчас тоже
  получает A-ответ `217.26.31.26` и попадает на чужой Caddy; HTTPS отвечает
  `tlsv1 alert internal error`.
- Нужна **явная CNAME-запись** для `ng`: она перекроет wildcard именно для этого имени.

## Что сделать в Beget (одна запись)

Открыть управление DNS домена `spchk.ru` и добавить:

| Поле | Значение |
|---|---|
| Тип записи | `CNAME` |
| Имя / хост | `ng` (в некоторых формах — `ng.spchk.ru.`) |
| Значение / цель | `spchk.github.io.` |
| TTL | `300` (если доступно) или `3600` |

Важно:

- В значении нет имени репозитория и пути — только `spchk.github.io`.
- Если для `ng` уже есть **явная** A / AAAA / CNAME-запись — удалить её перед добавлением CNAME.
- Существующий wildcard `*.spchk.ru → 217.26.31.26` **не трогать**: точечная запись `ng` имеет приоритет над wildcard.
- `spchk.ru` (apex), NS, MX, TXT (включая SPF/DKIM) не менять.
- A-записи GitHub Pages для этого имени не нужны: для поддомена используется только CNAME.

## Проверка после сохранения

Через 5–15 минут (иногда дольше, TTL 300 помогает ускорить обновление):

```bash
dig +short CNAME ng.spchk.ru
# ожидаем: spchk.github.io.

dig +short ng.spchk.ru
# ожидаем адреса GitHub Pages: 185.199.108–111.153 (или цепочку CNAME до них)
```

Пока запись не прописана, ничего в GitHub Pages не переключаю, чтобы не сломать
рабочую ссылку на `spchk.github.io`.

## Что делаю я после вашего «готово»

1. Ставлю `ng.spchk.ru` в GitHub Pages → Custom domain (через API / настройки репозитория).
2. Жду, пока GitHub увидит CNAME и выпустит HTTPS-сертификат.
3. Включаю `Enforce HTTPS`, проверяю 301 с `http://` и со старого адреса GitHub Pages.
4. Прогоняю все ассеты, canonical, OG-теги, мобильные и десктопные разрешения,
   консоль и игровые сценарии уже на `https://ng.spchk.ru/`.

Справка GitHub: <https://docs.github.com/en/pages/configuring-a-custom-domain-for-your-github-pages-site/managing-a-custom-domain-for-your-github-pages-site>
