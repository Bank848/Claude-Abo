[English](README.md) | [ภาษาไทย](README.th.md) | [简体中文](README.zh-Hans.md) | [日本語](README.ja.md) | [Español](README.es.md) | [한국어](README.ko.md) | **Português (Brasil)** | [Français](README.fr.md) | [Deutsch](README.de.md) | [Русский](README.ru.md)
<!-- abo:source-hash:85fc3af269b7 -->

# Claude-Abo

**Veja quanto a sua configuração do Claude Code custa antes de digitar qualquer coisa.**

Seu CLAUDE.md e as descrições das suas skills e dos seus agentes ocupam contexto em toda sessão. Um comando estima esse custo em tokens, lista o que cortar primeiro e mostra um checklist de segurança. Precisa do Node 22 ou mais recente, sem nada para instalar. A estimativa não é uma medição: os totais ficaram a 3 a 6% do `/context` nas três configurações usadas para ajustá-la, e ela não foi verificada em nenhuma outra ([método](docs/audit-method.md#calibration)).

O repositório também inclui 68 skills, cada uma listada com origem e licença, e tem links para mais 8. O `/adopt` pergunta antes e depois copia só as partes que você escolher. Nenhuma skill tem data de teste ainda. É a configuração de uma única pessoa, então leia e adapte.

`npx github:Bank848/Claude-Abo audit`  ·  [Site](https://bank848.github.io/Claude-Abo/)  ·  [Catálogo](https://bank848.github.io/Claude-Abo/#catalog)

[![CI](https://github.com/Bank848/Claude-Abo/actions/workflows/ci.yml/badge.svg)](https://github.com/Bank848/Claude-Abo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
<!-- gen:skills-count-badge:start -->[![Skills](https://img.shields.io/badge/skills-68%20bundled-brightgreen)](#global-configskills)<!-- gen:skills-count-badge:end -->

<p align="center"><img src="assets/audit-demo.gif" alt="claude-abo audit" width="820"/></p>

## O Claude escolhe, você não

O Claude lê a `description` de uma linha de cada skill e carrega a skill cuja descrição combina com o seu pedido. Escreva essa linha como um gatilho: diga quando usar a skill.

- **Prompt (ilustrativo):** "Escreva o post de lançamento deste projeto."
- **Skill que combina:** `english-writing-anti-ai-tell`, descrita como "Use when drafting English-language text for the user (chat, email, essays, reports)..."
- **Por quê:** o post é texto em inglês escrito para leitores, que é o que a descrição nomeia.

Isto é uma ilustração, não uma medição. A descrição combina com a tarefa, e esse encaixe é o que o Claude usa para escolher; não prova que só a descrição aciona a skill. A auditoria sinaliza descrições longas ou curtas demais para casar.

## O que a auditoria verifica

A lista completa e os limites estão em [docs/audit-method.md](docs/audit-method.md) (em inglês).

## Usar o modelo

Clone o repositório, abra no Claude Code e execute `/adopt`. Para fazer manualmente, veja o [guia](docs/guide.md) (em inglês).

## Skills

A lista completa está no [catálogo do site](https://bank848.github.io/Claude-Abo/#catalog).

## Licença e créditos

O conteúdo próprio deste repositório é MIT: veja [LICENSE](LICENSE). Os créditos das skills de terceiros estão em [ATTRIBUTION.md](ATTRIBUTION.md) e [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md).

## Aviso: é a configuração de uma pessoa

Este repositório vem do fluxo de trabalho de um usuário tailandês no Windows, e isso aparece no tailandês e no PowerShell. Use o que servir e adapte ao seu caso.
