---
title: Установка
description: Варианты установки — npx, глобально, нативное macOS-приложение или из исходников.
eyebrow: Начало работы
permalink: /ru/docs/installation/index.html
---
{% from "docs/callouts.njk" import callout %}

Если в [Быстром старте](/bluemux/ru/docs/quickstart/) вам хватило `git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh`, читать дальше не нужно. Эта страница — для тех, кому нужна постоянная установка, десктопное приложение или запуск из исходников.

## Требования

- **macOS 13+ или Linux** — Windows не поддерживается. WSL2 обычно работает, но в нашу матрицу тестов не входит.
- **[Node.js](https://nodejs.org) 20 или новее** — проверьте через `node -v`.
- **[tmux](https://github.com/tmux/tmux)** — любой релиз 3.0+.

## Способы установки

### npx (без установки)

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

При первом запуске bluemux загружается и кешируется в `~/.npm/_npx/`. Подходит, если хотите попробовать или запустить разово на удалённой машине. Каждый запуск использует последнюю опубликованную версию.

### Глобальная установка

```bash
git clone https://github.com/am-consultingai/bluemux.git ~/bluemux && ~/bluemux/setup.sh
```

pnpm и yarn работают так же (`pnpm add -g bluemux` / `yarn global add bluemux`). Последующие запуски быстрее, потому что не нужно ничего разрешать. Обновление — `cd ~/bluemux && git pull && ./setup.sh`.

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

В Linux с systemd и в WSL достаточно одной команды. Нужна глобальная установка, `npx` не подойдёт. В копии репозитория сначала выполните `pnpm build` и используйте `node bin/bluemux.js` вместо `bluemux`:

```bash
bluemux service install
```

После этого bluemux запускается вместе с компьютером и продолжает работать после выхода из системы. `PORT` и `HOST` сохраняются, если они заданы при запуске команды. При перезапуске или остановке службы ваши терминалы продолжают работать.

В WSL команда также кладёт небольшой скрипт `bluemux-<distribution>.vbs` в папку автозагрузки Windows. Он открывает WSL в фоне при входе в Windows, потому что WSL сама не запускается и не остаётся открытой.

| Команда | Что делает |
|---|---|
| `bluemux service status` | Показывает, установлена ли служба и работает ли она |
| `bluemux service uninstall` | Отменяет установку; терминалы и данные остаются |
| `systemctl --user restart bluemux` | Перезапускает bluemux |

После обновления bluemux или перехода на другую версию Node.js снова выполните `bluemux service install`. Команда перезапустит bluemux и оставит сохранённые `PORT` и `HOST`. После `wsl --shutdown` откройте скрипт в папке автозагрузки или заново войдите в Windows.

В macOS без приложения оберните `bluemux` в launchd.

## Обновление

| Способ | Команда |
|---|---|
| npx | автоматически (свежая версия при каждом запуске) |
| Глобальный npm | `cd ~/bluemux && git pull && ./setup.sh` |
| macOS-приложение | автоматически (обновляется при запуске) |
| Из исходников | `git pull && pnpm install && pnpm start` |

## Удаление

```bash
bluemux service uninstall         # если настроен автозапуск
npm uninstall -g bluemux          # или pnpm remove -g / yarn global remove
rm -rf ~/.bluemux                 # удаляет настройки и данные сессий
```

Нативное приложение перетаскивается в Корзину обычным образом. Подробнее о том, что хранится в `~/.bluemux/`, — в [Каталоге данных](/bluemux/ru/docs/data-directory/).
