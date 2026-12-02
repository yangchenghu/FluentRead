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
| Toolbar click | Click the extension icon to translate or restore the current page. |
| Settings | Right-click the icon → Settings for target language, engine, display mode, and proper nouns. |
| Shortcuts | One hotkey (default `Alt+T`) and a page context-menu “Translate this page” item. |

## Installation

Build locally and load the unpacked extension:

```sh
nvm install
corepack pnpm install --frozen-lockfile
corepack pnpm build
```

Then open Chrome → Extensions → Load unpacked → `.output/chrome-mv3`.

1. Right-click the toolbar icon → **Settings**, then pick a target language and Google or Microsoft.
2. Click the toolbar icon to translate the current page; click again to restore.
3. You can also press `Alt+T` or use the page context menu.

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
