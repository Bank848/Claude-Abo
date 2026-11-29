[English](README.md) | [ภาษาไทย](README.th.md) | [简体中文](README.zh-Hans.md) | **日本語** | [Español](README.es.md) | [한국어](README.ko.md) | [Português (Brasil)](README.pt-BR.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | [Русский](README.ru.md)
<!-- abo:source-hash:85fc3af269b7 -->

# Claude-Abo

**入力を始める前に、あなたの Claude Code 設定が消費する量を確認できます。**

CLAUDE.md、スキルの説明、エージェントの説明は、毎回のセッションでコンテキストを消費します。コマンド 1 つで、そのコストをトークン数で見積もり、最初に削る候補を挙げ、安全チェックリストを表示します。Node 22 以降が必要で、インストールするものはありません。見積もりは実測ではありません。調整に使った 3 つの設定では合計が `/context` との差 3〜6% に収まりましたが、他の設定では確認していません（[方法](docs/audit-method.md#calibration)）。

リポジトリには 68 個のスキルも同梱されていて、それぞれに出典とライセンスが記載されています。ほかに 8 個へのリンクがあります。`/adopt` は先に確認してから、選んだものだけをコピーします。テスト日が付いたスキルはまだありません。これは 1 人の設定なので、読んでから自分に合わせて調整してください。

`npx github:Bank848/Claude-Abo audit`  ·  [サイト](https://bank848.github.io/Claude-Abo/)  ·  [カタログ](https://bank848.github.io/Claude-Abo/#catalog)

[![CI](https://github.com/Bank848/Claude-Abo/actions/workflows/ci.yml/badge.svg)](https://github.com/Bank848/Claude-Abo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
<!-- gen:skills-count-badge:start -->[![Skills](https://img.shields.io/badge/skills-68%20bundled-brightgreen)](#global-configskills)<!-- gen:skills-count-badge:end -->

<p align="center"><img src="assets/audit-demo.gif" alt="claude-abo audit" width="820"/></p>

## Claude が選ぶので、選ばなくて済む

Claude は各スキルの 1 行の `description` を読み、依頼に合う説明を持つスキルを読み込みます。この行は、いつ使うかを書いたトリガーとして書いてください。

- **プロンプト（例）:** 「このプロジェクトの公開告知の文章を書いて」
- **合致するスキル:** `english-writing-anti-ai-tell`。説明は "Use when drafting English-language text for the user (chat, email, essays, reports)..."
- **理由:** 告知文は読者に向けた英文であり、説明が指している場面そのものだからです。

これは計測ではなく例示です。説明がタスクに合っていることが、Claude が照合する根拠ですが、説明だけでスキルが起動することの証明にはなりません。audit は、長すぎる説明や短すぎて照合できない説明を警告します。

## 監査で調べること

チェック項目と制限は [docs/audit-method.md](docs/audit-method.md)(英語)を参照してください。

## テンプレートの使い方

リポジトリをクローンし、Claude Code で開いて `/adopt` を実行します。手作業で行う場合は[ガイド](docs/guide.md)(英語)を参照してください。

## Skills

全一覧は[サイトのカタログ](https://bank848.github.io/Claude-Abo/#catalog)にあります。

## ライセンスとクレジット

このリポジトリ自体の内容は MIT です([LICENSE](LICENSE))。他の人の skills のクレジットは [ATTRIBUTION.md](ATTRIBUTION.md) と [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) にあります。

## 注意: これは一人の設定です

このリポジトリは、Windows を使うタイ語ユーザーの作業環境から生まれたため、タイ語や PowerShell の跡が残っています。使えるところだけ取り入れ、自分向けに調整してください。
