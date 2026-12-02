<div align="center">

<img src="../assets/brand/icon-512.png" alt="流畅阅读" width="96" />

# 流畅阅读

**让语言更近，让世界更大。**

一款只做网页全文翻译的开源浏览器扩展。

[安装](#安装) · [English](../README.md) · [GPL-3.0](../LICENSE)

</div>

这个 fork 只保留一件事：把当前网页翻译成你能看懂的语言。支持双语对照或仅译文，会跟进 X/Twitter 这类动态页面的新增内容，并使用免费的 Google / 微软翻译接口。

## 主要功能

| 功能 | 说明 |
| --- | --- |
| 全文翻译 | 双语对照或仅译文，可恢复原文。 |
| 动态页面 | 无限滚动增量翻译，包括 X/Twitter。 |
| 免费引擎 | Google 翻译和微软翻译。 |
| 工具栏点击 | 点击扩展图标翻译或恢复当前页。 |
| 设置 | 右键图标 → 设置，可改目标语言、引擎、显示方式和专有名词。 |
| 快捷入口 | 一个快捷键（默认 `Alt+T`）和页面右键「翻译此页」。 |

## 安装

本地构建后加载未打包扩展：

```sh
nvm install
corepack pnpm install --frozen-lockfile
corepack pnpm build
```

然后打开 Chrome → 扩展程序 → 加载已解压的扩展程序 → `.output/chrome-mv3`。

1. 右键工具栏图标 → **设置**，选择目标语言和 Google 或微软。
2. 点击工具栏图标翻译当前页，再点一次恢复原文。
3. 也可以按 `Alt+T`，或使用页面右键菜单。

## 本地开发

使用 `.nvmrc` 中的 Node.js 版本。通过 Corepack 运行 pnpm，以匹配 `package.json`。

```sh
nvm install
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

- `corepack pnpm compile` 做类型检查。
- `corepack pnpm test` 跑保留下来的测试。
- `corepack pnpm zip` 打包 Chrome 扩展。

[扩展代码](../src/) · [架构](../docs/architecture.md) · [测试](../tests/)
