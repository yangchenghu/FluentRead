<div align="center">

<img src="./assets/brand/icon-512.png" alt="FluentRead" width="96" />

# FluentRead

**Closer languages. A bigger world.**

An open-source browser extension for full-page webpage translation.

[Install](#installation) · [简体中文](./misc/README_ZH.md) · [GPL-3.0](./LICENSE)

</div>

This fork keeps one job: translate the webpage in front of you. It shows bilingual or translation-only full-page text, keeps translating new posts on dynamic pages such as X/Twitter, and uses the free Google and Microsoft translation endpoints.

## Features

| Feature | Description |
| --- | --- |
| Full-page translation | Bilingual or translation-only reading, with restore-original. |
| Dynamic pages | Incremental translation for infinite scroll, including X/Twitter. |
| Free engines | Google Translate and Microsoft Translator. |
| Compact popup | Master switch, target language, engine, display mode, and Translate / Restore. |
| Shortcuts | One hotkey (default `Alt+T`) and a right-click “Translate this page” item. |

## Installation

Build locally and load the unpacked extension:

```sh
nvm install
corepack pnpm install --frozen-lockfile
corepack pnpm build
```

Then open Chrome → Extensions → Load unpacked → `.output/chrome-mv3`.

1. Open the popup and pick a target language.
2. Choose Google or Microsoft.
3. Click **Translate this page**, press `Alt+T`, or use the page context menu.

## Local development

Use the Node.js version in `.nvmrc`. Run pnpm through Corepack to match `package.json`.

```sh
nvm install
corepack pnpm install --frozen-lockfile
corepack pnpm dev
```

- `corepack pnpm compile` type-checks.
- `corepack pnpm test` runs the remaining tests.
- `corepack pnpm zip` packages the Chrome extension.

[Extension code](./src/) · [Architecture](./docs/architecture.md) · [Tests](./tests/)
