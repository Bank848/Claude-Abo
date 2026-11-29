[English](README.md) | [ภาษาไทย](README.th.md) | [简体中文](README.zh-Hans.md) | [日本語](README.ja.md) | [Español](README.es.md) | **한국어** | [Português (Brasil)](README.pt-BR.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | [Русский](README.ru.md)
<!-- abo:source-hash:85fc3af269b7 -->

# Claude-Abo

**입력하기 전에 내 Claude Code 설정이 얼마나 차지하는지 확인하세요.**

CLAUDE.md, 스킬 설명, 에이전트 설명은 세션마다 컨텍스트를 차지합니다. 명령 하나로 그 비용을 토큰으로 추정하고, 먼저 줄일 항목을 알려 주며, 안전 체크리스트를 출력합니다. Node 22 이상이 필요하고 따로 설치할 것은 없습니다. 추정값은 실측값이 아닙니다. 값을 맞추는 데 사용한 설정 3개에서는 합계가 `/context`와 3~6% 이내였고, 다른 설정에서는 확인하지 않았습니다([방법](docs/audit-method.md#calibration)).

저장소에는 스킬 68개도 포함되어 있으며 각각 출처와 라이선스가 적혀 있고, 8개는 링크로 연결합니다. `/adopt`는 먼저 물어본 다음 고른 항목만 복사합니다. 아직 테스트 날짜가 있는 스킬은 없습니다. 한 사람의 설정이므로 읽어 본 뒤 자신에게 맞게 바꾸세요.

`npx github:Bank848/Claude-Abo audit`  ·  [사이트](https://bank848.github.io/Claude-Abo/)  ·  [카탈로그](https://bank848.github.io/Claude-Abo/#catalog)

[![CI](https://github.com/Bank848/Claude-Abo/actions/workflows/ci.yml/badge.svg)](https://github.com/Bank848/Claude-Abo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
<!-- gen:skills-count-badge:start -->[![Skills](https://img.shields.io/badge/skills-68%20bundled-brightgreen)](#global-configskills)<!-- gen:skills-count-badge:end -->

<p align="center"><img src="assets/audit-demo.gif" alt="claude-abo audit" width="820"/></p>

## Claude가 고르니, 직접 고르지 않아도 됩니다

Claude는 각 스킬의 한 줄 `description`을 읽고, 요청과 맞는 설명을 가진 스킬을 불러옵니다. 그 줄은 언제 쓰는지 적은 트리거로 쓰세요.

- **프롬프트(예시):** "이 프로젝트의 출시 글을 써 줘."
- **맞는 스킬:** `english-writing-anti-ai-tell`, 설명은 "Use when drafting English-language text for the user (chat, email, essays, reports)..."
- **이유:** 출시 글은 독자를 위해 쓰는 영어 텍스트이고, 설명이 가리키는 상황이 바로 그것입니다.

이것은 측정이 아니라 예시입니다. 설명이 작업과 맞는 것이 Claude가 매칭하는 근거이지만, 설명만으로 스킬이 작동한다는 증거는 아닙니다. audit은 너무 길거나 너무 짧아 매칭하기 어려운 설명을 표시합니다.

## 감사가 확인하는 것

전체 점검 목록과 한계는 [docs/audit-method.md](docs/audit-method.md)(영어)를 보세요.

## 템플릿 사용하기

저장소를 클론하고 Claude Code에서 열어 `/adopt`를 실행하세요. 직접 하려면 [가이드](docs/guide.md)(영어)를 보세요.

## Skills

전체 목록은 [사이트 카탈로그](https://bank848.github.io/Claude-Abo/#catalog)에 있습니다.

## 라이선스와 크레딧

이 저장소의 자체 콘텐츠는 MIT입니다: [LICENSE](LICENSE). 다른 사람의 skills 크레딧은 [ATTRIBUTION.md](ATTRIBUTION.md)와 [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)에 있습니다.

## 주의: 한 사람의 설정입니다

이 저장소는 Windows를 쓰는 태국어 사용자의 작업 방식에서 나와서 태국어와 PowerShell의 흔적이 남아 있습니다. 쓸 만한 부분만 가져가 자신에게 맞게 고치세요.
