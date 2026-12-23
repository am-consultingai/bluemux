---
title: Установка
description: Варианты установки — npx, глобально, нативное macOS-приложение или из исходников.
eyebrow: Начало работы
permalink: /ru/docs/installation/index.html
---
{% from "docs/callouts.njk" import callout %}

Если в [Быстром старте](/bluemux/ru/docs/quickstart/) вам хватило `npx bluemux@latest`, читать дальше не нужно. Эта страница — для тех, кому нужна постоянная установка, десктопное приложение или запуск из исходников.

## Требования

- **macOS 13+ или Linux** — Windows не поддерживается. WSL2 обычно работает, но в нашу матрицу тестов не входит.
- **[Node.js](https://nodejs.org) 20 или новее** — проверьте через `node -v`.
- **[tmux](https://github.com/tmux/tmux)** — любой релиз 3.0+.

## Способы установки

### npx (без установки)

```bash
npx bluemux@latest
```

При первом запуске bluemux загружается и кешируется в `~/.npm/_npx/`. Подходит, если хотите попробовать или запустить разово на удалённой машине. Каждый запуск использует последнюю опубликованную версию.

### Глобальная установка

```bash
npm install -g bluemux
bluemux
```

pnpm и yarn работают так же (`pnpm add -g bluemux` / `yarn global add bluemux`). Последующие запуски быстрее, потому что не нужно ничего разрешать. Обновление — `npm update -g bluemux`.

Бинарник также доступен под коротким именем `pmux`.

### Нативное macOS-приложение

Скачайте последний `.dmg` из [Releases](https://github.com/am-consultingai/bluemux/releases/latest) — есть сборки для Apple Silicon и Intel. Авто-обновление встроено.

Приложение содержит Node, tmux и сервер bluemux, плюс добавляет:

- Иконку в меню-баре со статусом сервера
- Нативные уведомления (отдельно от Web Push)
- Автозапуск при входе в систему (переключатель в **Настройки → Общие**)

### Запуск из исходников

```bash
git clone https://github.com/am-consultingai/bluemux.git
cd bluemux
pnpm install
pnpm start
```

Для разработки (горячая перезагрузка):

```bash
pnpm dev
```

## Порт и переменные окружения

bluemux слушает на **28022** (web + ssh, шутки ради). Перенастраивается через `PORT`:

```bash
PORT=9000 bluemux
```

Логирование управляется через `LOG_LEVEL` (по умолчанию `info`) и `LOG_LEVELS` для переопределений по модулям:

```bash
LOG_LEVEL=debug bluemux
# debug только для модуля Claude hook
LOG_LEVELS=hooks=debug bluemux
# несколько модулей сразу
LOG_LEVELS=hooks=debug,status=warn bluemux
```

Доступные уровни: `trace` · `debug` · `info` · `warn` · `error` · `fatal`. Модули, не указанные в `LOG_LEVELS`, наследуют `LOG_LEVEL`.

Полный список — в [Порты и переменные окружения](/bluemux/ru/docs/ports-env-vars/).

## Автозапуск при загрузке

{% call callout('tip', 'Самый простой вариант') %}
Если вы используете macOS-приложение, включите **Настройки → Общие → Запускать при входе**. Никаких скриптов писать не нужно.
{% endcall %}

При CLI-установке оберните в launchd (macOS) или systemd (Linux). Минимальная systemd-юнит:

```ini
# ~/.config/systemd/user/bluemux.service
[Unit]
Description=bluemux

[Service]
ExecStart=/usr/local/bin/bluemux
Restart=on-failure

[Install]
WantedBy=default.target
```

```bash
systemctl --user enable --now bluemux
```

## Обновление

| Способ | Команда |
|---|---|
| npx | автоматически (свежая версия при каждом запуске) |
| Глобальный npm | `npm update -g bluemux` |
| macOS-приложение | автоматически (обновляется при запуске) |
| Из исходников | `git pull && pnpm install && pnpm start` |

## Удаление

```bash
npm uninstall -g bluemux          # или pnpm remove -g / yarn global remove
rm -rf ~/.bluemux                 # удаляет настройки и данные сессий
```

Нативное приложение перетаскивается в Корзину обычным образом. Подробнее о том, что хранится в `~/.bluemux/`, — в [Каталоге данных](/bluemux/ru/docs/data-directory/).
