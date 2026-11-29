[English](README.md) | [ภาษาไทย](README.th.md) | **简体中文** | [日本語](README.ja.md) | [Español](README.es.md) | [한국어](README.ko.md) | [Português (Brasil)](README.pt-BR.md) | [Français](README.fr.md) | [Deutsch](README.de.md) | [Русский](README.ru.md)
<!-- abo:source-hash:85fc3af269b7 -->

# Claude-Abo

**在开始输入之前，先看看你的 Claude Code 配置占用多少上下文。**

CLAUDE.md、技能描述和代理描述在每次会话中都会占用上下文。一条命令即可按 token 估算这部分开销，列出应当先删掉什么，并输出一份安全检查清单。需要 Node 22 或更高版本，无需安装任何东西。这是估算而不是实测：在用于调校的三套配置上，总数与 `/context` 相差在 3% 到 6% 之内，尚未在其他配置上验证过（[方法](docs/audit-method.md#calibration)）。

仓库还内置 68 个技能，每个都标明来源和许可证，另外链接了 8 个。`/adopt` 会先询问，然后只复制你选中的部分。目前还没有任何技能带有测试日期。这是一个人的个人配置，请先阅读，再按自己的需要调整。

`npx github:Bank848/Claude-Abo audit`  ·  [网站](https://bank848.github.io/Claude-Abo/)  ·  [目录](https://bank848.github.io/Claude-Abo/#catalog)

[![CI](https://github.com/Bank848/Claude-Abo/actions/workflows/ci.yml/badge.svg)](https://github.com/Bank848/Claude-Abo/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
<!-- gen:skills-count-badge:start -->[![Skills](https://img.shields.io/badge/skills-68%20bundled-brightgreen)](#global-configskills)<!-- gen:skills-count-badge:end -->

<p align="center"><img src="assets/audit-demo.gif" alt="claude-abo audit" width="820"/></p>

## Claude 自己挑，你不用选

Claude 会读取每个技能的一行 `description`，并加载描述与你的请求相符的技能。请把这一行写成触发条件：说明何时使用该技能。

- **提示（示例）：** “为这个项目写发布帖。”
- **匹配的技能：** `english-writing-anti-ai-tell`，其描述为 "Use when drafting English-language text for the user (chat, email, essays, reports)..."
- **原因：** 发布帖是写给读者的英文文本，正是该描述所指的场景。

这是示意，不是实测。描述与任务相符，Claude 正是依据这种相符来匹配；但这不能证明仅凭描述就会触发该技能。审计会标出过长或过短、难以匹配的描述。

## 审计检查什么

完整检查清单与局限见 [docs/audit-method.md](docs/audit-method.md)(英文)。

## 使用模板

克隆仓库,在 Claude Code 中打开并运行 `/adopt`。想手动操作请看[指南](docs/guide.md)(英文)。

## Skills

完整列表见[网站目录](https://bank848.github.io/Claude-Abo/#catalog)。

## 许可证与致谢

本仓库自有内容采用 MIT,见 [LICENSE](LICENSE)。第三方 skills 的致谢见 [ATTRIBUTION.md](ATTRIBUTION.md) 和 [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md)。

## 说明:这是一个人的配置

本仓库来自一位泰语用户在 Windows 上的工作流,因此带有泰语和 PowerShell 的痕迹。只取对你有用的部分,并按自己的情况调整。
