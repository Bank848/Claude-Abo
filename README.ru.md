[English](README.md) | [ภาษาไทย](README.th.md) | [简体中文](README.zh-Hans.md) | [日本語](README.ja.md) | [Español](README.es.md) | [한국어](README.ko.md) | [Português (Brasil)](README.pt-BR.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | **Русский**
<!-- abo:source-hash:85fc3af269b7 -->

# Claude-Abo

**Узнайте, сколько стоит ваша настройка Claude Code, ещё до того, как начнёте печатать.**

CLAUDE.md, описания навыков и описания агентов занимают контекст в каждой сессии. Одна команда оценивает этот расход в токенах, перечисляет, что убрать в первую очередь, и выводит чек-лист безопасности. Нужен Node 22 или новее, устанавливать ничего не требуется. Это оценка, а не измерение: на трёх настройках, по которым она подбиралась, итог отличался от `/context` на 3–6%, а на других она не проверялась ([метод](docs/audit-method.md#calibration)).

В репозитории также есть 68 навыков, у каждого указаны источник и лицензия, и ссылки ещё на 8. `/adopt` сначала спрашивает, а затем копирует только выбранные вами части. Даты проверки пока нет ни у одного навыка. Это настройка одного человека, поэтому прочитайте её и адаптируйте под себя.

`npx github:Bank848/Claude-Abo audit`  ·  [Сайт](https://bank848.github.io/Claude-Abo/)  ·  [Каталог](https://bank848.github.io/Claude-Abo/#catalog)

[![CI](https://github.com/Bank848/Claude-Abo/actions/workflows/ci.yml/badge.svg)](https://github.com/Bank848/Claude-Abo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
<!-- gen:skills-count-badge:start -->[![Skills](https://img.shields.io/badge/skills-68%20bundled-brightgreen)](#global-configskills)<!-- gen:skills-count-badge:end -->

<p align="center"><img src="assets/audit-demo.gif" alt="claude-abo audit" width="820"/></p>

## Выбирает Claude, а не вы

Claude читает однострочное `description` каждого навыка и загружает тот, чьё описание подходит под ваш запрос. Пишите эту строку как триггер: укажите, когда применять навык.

- **Запрос (для иллюстрации):** «Напиши пост о запуске этого проекта».
- **Подходящий навык:** `english-writing-anti-ai-tell`, описание: "Use when drafting English-language text for the user (chat, email, essays, reports)..."
- **Почему:** пост — это английский текст для читателей, именно это названо в описании.

Это иллюстрация, а не измерение. Описание подходит задаче, и именно по такому совпадению Claude выбирает навык; это не доказывает, что навык запускается одним описанием. Аудит помечает описания, слишком длинные или слишком короткие для сопоставления.

## Что проверяет аудит

Полный список и ограничения описаны в [docs/audit-method.md](docs/audit-method.md) (на английском).

## Как пользоваться шаблоном

Клонируйте репозиторий, откройте его в Claude Code и выполните `/adopt`. Для ручной настройки см. [руководство](docs/guide.md) (на английском).

## Skills

Полный список находится в [каталоге на сайте](https://bank848.github.io/Claude-Abo/#catalog).

## Лицензия и благодарности

Собственное содержимое репозитория распространяется по MIT: см. [LICENSE](LICENSE). Благодарности авторам чужих skills находятся в [ATTRIBUTION.md](ATTRIBUTION.md) и [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## Оговорка: это настройка одного человека

Репозиторий вырос из рабочего процесса тайскоязычного пользователя Windows, поэтому в нём остались тайский язык и PowerShell. Берите нужное и адаптируйте под себя.
