# FluentRead 开发规则

## 项目定位

- FluentRead 是主要开发目标：一款只做网页全文翻译的浏览器扩展。
- 保留全文双语/仅译文、动态页面增量翻译、免费 Google / 微软接口、极简 popup、一个快捷键和右键「翻译此页」。
- 上级工作区仅用于参考。需求未指名其他项目时，一律在本项目实现。

## 技术基线

- 保持现有技术栈：WXT 0.21、Vue 3、TypeScript 和 pnpm 12。当前锁文件实际使用 WXT 0.21.5。未经明确升级任务，不按新版文档擅自使用仅在更高版本存在的 API。
- 遵循 [架构设计](docs/architecture.md) 的单向模块边界：
  - `entrypoints/`：WXT 文件式入口，只绑定生命周期并组装 `src/app`。
  - `src/app/`：background/content/popup 的静态 composition root。
  - `src/features/`：全文翻译、页面通知和站点规则。
  - `src/core/`：翻译候选、快捷键、配置归一化等无浏览器副作用的纯算法。
  - `src/services/`：翻译、缓存、配置等跨 feature 编排。
  - `src/providers/` 与 `src/platform/`：Google / 微软适配和浏览器/存储/HTTP 边界。
  - `src/shared/` 与 `src/ui/`：无业务语义的小型工具和复用 UI/token。
- 已删除旧 `entrypoints/utils/` 兼容层；生产代码和测试必须直接使用 `src` 公共路径，不得重新创建入口工具目录或兼容壳。
- 新功能应复用现有配置、消息、翻译服务和挂载机制，避免另建一套并行状态或通信体系。
- 内容脚本运行在任意网页中。新增 DOM、样式和事件时使用 FluentRead 专属命名，避免污染宿主页面；卸载、关闭或页面离开时清理监听器、计时器、观察器、挂载节点和未完成请求。
- 浏览器 API 优先使用项目现有的 `browser`/webextension-polyfill 方式，并同时考虑 Chrome、Edge 和 Firefox 的行为差异。
- API 密钥、令牌和用户配置只能按现有本地存储方案处理，不写入日志、源码、测试夹具或提交内容。

## WXT 官方依据

- WXT 是 FluentRead 的浏览器扩展开发框架。涉及入口、manifest、构建、浏览器目标、内容脚本、后台脚本、扩展 UI、存储、消息通信或 WXT 配置时，优先查阅官方资料：
  - 官网与文档：<https://wxt.dev/>
  - WXT API 参考：<https://wxt.dev/api/reference/wxt/>
  - 官方示例：<https://wxt.dev/examples.html>
  - 安装与入门指南：<https://wxt.dev/guide/installation.html>
  - 官方源码：<https://github.com/wxt-dev/wxt>
- 官方文档和源码是 WXT 行为的权威依据；参考项目、博客、搜索结果和既有印象只能作为补充。
- 使用官方文档前先核对 FluentRead 锁定的 WXT 版本。若当前文档描述的是更高版本，应查对应版本的源码、类型定义或变更记录，不能假设 API 向下兼容。
- 遵循 WXT 的文件式入口和构建约定，优先使用 WXT 提供的 `defineBackground`、`defineContentScript`、配置、manifest 与跨浏览器构建能力，不重复搭建框架已经提供的基础设施。
- 新增入口或浏览器能力时，同时检查生成的 manifest、所需权限、Chrome/Edge/Firefox 差异，以及 MV2/MV3 生命周期差异。

## 实现原则

- `src/` 下每个 TypeScript、Vue、CSS 与 Markdown 文件必须从第一个字符开始书写中文长注释，明确 `@file` 路径、文件职责、主要内容和模块边界；职责变化时同步更新，不得复制空泛模板。
- 新增功能界面文案必须使用按功能拆分的模块化 JSON（`src/core/i18n/messages/<feature>/*.json`）配强类型封装。当前界面语言以 zh-CN 和 en-US 为主。
- 修复问题时处理根因，并覆盖翻译、恢复原文、重复触发、动态 DOM、页面卸载和失败重试等相关状态。
- 引入新的翻译服务时放入 `src/providers/translation/`，通过 provider registry 与 `src/services/translation` 接入；补齐配置可见性、错误处理和调用路径，不在 UI 组件中直接散落网络请求。
- 从参考项目借鉴功能时，将概念适配为 Vue/TypeScript 实现；不要引入 React 专用依赖或跨仓库运行时耦合。
- 控制改动范围，不顺手重写无关代码；除非任务需要，不升级依赖或改变构建工具。
- 优先用 `pnpm find:module -- <keyword>` 基于 `@file` 头快速定位模块，避免盲目全仓搜索；搜索限定当前任务 checkout 的相关子目录；文档先定位标题再读片段，避免重复读取其他 worktree、历史报告和构建产物。
- 用户可见行为变化同步更新相关文档；版本号和发布产物仅在用户明确要求发布时修改。
- 旧存储里未知键由 normalize 忽略；已删除的 `service` 回退到 `google`。

## 验证

- 日常开发循环：
  - `pnpm compile`：TypeScript / Vue 类型检查。
  - `pnpm test` / `pnpm test:for -- <paths>`：跑保留下来的测试或与改动相关的测试。
  - `pnpm build` / `pnpm build:firefox`：生成扩展产物；Chrome 生产包须小于 5 MB。
- 内容脚本、扩展页面与后台在导航/加载前开始采集运行时错误和告警；发现错误或告警须定位、修复并重跑相关用例。
- 真实浏览器层必须显式开启，使用临时 profile、第二屏可见但不抢焦点的正常尺寸窗口和 focus-safe helper；不得连接用户日常 profile、最小化窗口或调用 `bringToFront()`。
- 自动化按键名称使用标准 `Control`，不要使用 `CTRL`。
