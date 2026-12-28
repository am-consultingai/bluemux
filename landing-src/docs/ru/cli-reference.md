---
title: CLI reference
description: Каждая подкоманда и флаг бинарей bluemux и pmux.
eyebrow: Справочник
permalink: /ru/docs/cli-reference/index.html
---
{% from "docs/callouts.njk" import callout %}

`bluemux` поставляется с двумя способами использования бинаря: как стартер сервера (`bluemux` / `bluemux start`) и как обёртка над HTTP API (`bluemux <subcommand>`), которая разговаривает с работающим сервером. Короткий алиас `pmux` идентичен.

## Две роли, один бинарь

| Форма | Что делает |
|---|---|
| `bluemux` | Запускает сервер. То же, что `bluemux start`. |
| `bluemux <subcommand>` | Разговаривает с CLI HTTP API работающего сервера. |
| `pmux ...` | Алиас для `bluemux ...`. |

Диспетчер в `bin/bluemux.js` отделяет первый аргумент: известные подкоманды идут в `bin/cli.js`, всё остальное (или ничего) запускает сервер.

## Запуск сервера

```bash
bluemux              # по умолчанию
bluemux start        # то же, явно
PORT=9000 bluemux    # кастомный порт
HOST=all bluemux     # привязка везде
```

Полный набор env — в [Порты и переменные окружения](/bluemux/ru/docs/ports-env-vars/).

Сервер печатает свои привязанные URL, режим и статус аутентификации:

```
  ⚡ bluemux  v0.x.x
  ➜  Available on:
       http://127.0.0.1:28022
       http://192.168.1.42:28022
  ➜  Mode:   production
  ➜  Auth:   configured
```

Если `28022` уже занят, сервер завершается с ошибкой.

## Подкоманды

Все подкоманды, кроме `service`, требуют работающего сервера. Они читают порт из `~/.bluemux/port` и токен авторизации из `~/.bluemux/cli-token`, оба пишутся автоматически на старте сервера.

| Команда | Назначение |
|---|---|
| `bluemux workspaces` | Список рабочих пространств |
| `bluemux tab list [-w WS]` | Список вкладок (опционально в рамках рабочего пространства) |
| `bluemux tab create -w WS [-n NAME] [-t TYPE]` | Создать новую вкладку |
| `bluemux tab send -w WS TAB_ID CONTENT...` | Отправить ввод во вкладку |
| `bluemux tab status -w WS TAB_ID` | Посмотреть статус вкладки |
| `bluemux tab result -w WS TAB_ID` | Снять текущее содержимое панели вкладки |
| `bluemux tab close -w WS TAB_ID` | Закрыть вкладку |
| `bluemux tab browser ...` | Управлять вкладкой `web-browser` (только в Electron) |
| `bluemux api-guide` | Распечатать полный HTTP API |
| `bluemux service install \| uninstall \| status` | [Запускать bluemux вместе с компьютером](/bluemux/ru/docs/installation/#автозапуск-при-загрузке) (Linux с systemd, WSL) |
| `bluemux help` | Показать использование |

Вывод — JSON, если не указано иное. `--workspace` и `-w` взаимозаменяемы.

### Типы панелей `tab create`

Флаг `-t` / `--type` выбирает тип панели. Допустимые значения:

| Значение | Панель |
|---|---|
| `terminal` | Обычный шелл |
| `claude-code` | Вкладка терминала с уже запущенным `claude` |
| `codex-cli` | Вкладка Codex |
| `agent-sessions` | Список недавних сессий Claude и Codex |
| `web-browser` | Встроенный браузер (только в Electron) |
| `diff` | Панель Git diff |

Без `-t` получаете обычный терминал.

### Подкоманды `tab browser`

Работают только когда тип панели вкладки — `web-browser`, и только в macOS Electron-приложении: иначе мост возвращает 503.

| Подкоманда | Что возвращает |
|---|---|
| `bluemux tab browser url -w WS TAB_ID` | Текущий URL + заголовок страницы |
| `bluemux tab browser screenshot -w WS TAB_ID [-o FILE] [--full]` | PNG. С `-o` сохраняет на диск; без — возвращает base64. `--full` снимает всю страницу. |
| `bluemux tab browser console -w WS TAB_ID [--since MS] [--level LEVEL]` | Недавние записи консоли (кольцевой буфер, 500 записей) |
| `bluemux tab browser network -w WS TAB_ID [--since MS] [--method M] [--url SUBSTR] [--status CODE] [--request ID]` | Недавние сетевые записи; `--request ID` достаёт одно тело |
| `bluemux tab browser eval -w WS TAB_ID EXPR` | Вычислить JS-выражение и сериализовать результат |

## Примеры

```bash
# Найти своё рабочее пространство
bluemux workspaces

# Запустить Claude в новой вкладке рабочего пространства ws-MMKl07
bluemux tab create -w ws-MMKl07 -t claude-code -n "refactor auth"

# Отправить в неё промпт (TAB_ID берётся из `tab list`)
bluemux tab send -w ws-MMKl07 tb-abc "Refactor src/lib/auth.ts to remove the cookie path"

# Смотреть состояние
bluemux tab status -w ws-MMKl07 tb-abc

# Снимок панели
bluemux tab result -w ws-MMKl07 tb-abc

# Скриншот вкладки веб-браузера полной страницей
bluemux tab browser screenshot -w ws-MMKl07 tb-xyz -o page.png --full
```

## Аутентификация

Каждая подкоманда отправляет `x-pmux-token: $(cat ~/.bluemux/cli-token)` и проверяется на сервере через `timingSafeEqual`. Файл `~/.bluemux/cli-token` создаётся при первом старте сервера через `randomBytes(32)` и сохраняется с режимом `0600`.

Если нужно вызвать CLI из другого шелла или скрипта, который не видит `~/.bluemux/`, задайте env-переменные:

| Переменная | По умолчанию | Эффект |
|---|---|---|
| `PMUX_PORT` | содержимое `~/.bluemux/port` | Порт, к которому обращается CLI |
| `PMUX_TOKEN` | содержимое `~/.bluemux/cli-token` | Bearer-токен, отправляемый как `x-pmux-token` |

```bash
PMUX_PORT=28022 PMUX_TOKEN=$(cat ~/.bluemux/cli-token) bluemux workspaces
```

{% call callout('warning') %}
CLI-токен даёт полный доступ к серверу. Обращайтесь с ним как с паролем. Не вставляйте в чат, не коммитьте, не выставляйте как build env-переменную. Ротируйте, удалив `~/.bluemux/cli-token` и перезапустив сервер.
{% endcall %}

## update-notifier

`bluemux` проверяет npm на новую версию при каждом запуске (через `update-notifier`) и печатает баннер, если есть. Отключается через `NO_UPDATE_NOTIFIER=1` или любым из [стандартных opt-out'ов update-notifier](https://github.com/yeoman/update-notifier#user-settings).

## Полный HTTP API

`bluemux api-guide` печатает полный HTTP API для каждого эндпоинта `/api/cli/*`, включая тела запросов и формы ответов — пригодится, когда хочется управлять bluemux напрямую через `curl` или другой рантайм.

## Что дальше

- **[Порты и переменные окружения](/bluemux/ru/docs/ports-env-vars/)** — `PMUX_PORT` / `PMUX_TOKEN` в более широком контексте env.
- **[Архитектура](/bluemux/ru/docs/architecture/)** — что именно слушает CLI.
- **[Поиск проблем](/bluemux/ru/docs/troubleshooting/)** — когда CLI говорит «is the server running?».
