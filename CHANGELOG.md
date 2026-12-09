# Changelog

本文件记录 Craft Lab 的主要变更，采用 [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) 格式和[语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

## [0.2.0] - 2026-12-09

### Added

- **品牌标识**：定稿 B1 规范版 Logo（64×64u 网格、45° 单轴共线、`+1.5u/-1.5u` 光学补偿、真实 `<mask>` 透明镂空），保留 `design/brand/logo.pen` 可编辑母版，落地 `public/favicon.svg` 与 `BrandLogo` 组件。
- **设计系统与外壳主题**：落地 `src/styles/tokens.css`（`--cl-*` 语义变量）与 `src/lib/theme.tsx`，支持工作台外壳「跟随系统 / 浅色 / 深色」三态切换，且与画布内 specimen / iframe 主题彻底隔离。
- **中英双语界面**：新增零依赖 `src/lib/i18n.tsx`（148+ 类型安全词条）与 `LocaleToggle`，画廊、工作台、批注收件箱与文档抽屉全面支持 `zh-CN / en` 实时切换。
- **文档与工程门禁**：补齐双语 `README.md` / `README.en.md`、`docs/architecture.md`、`docs/study-spec.md`、`docs/design-system.md`、`CONTRIBUTING.md`、GitHub Actions CI（`.github/workflows/ci.yml`）与构建版本页脚注入。

### Fixed

- 修复 `scripts/study-context.mjs` 在 `--json` 或指定 slug 模式下引用未声明 `ROOT_DIR` 的问题。

## [0.1.0] - 2026-12-09

### Added

- 双仓加载器支持独立的私有案例数据仓库和本体的 `./studies` 目录。
- Live 和 Local 同源代理分别加载运行中的项目和本地静态页面。
- 案例工作台提供交互、拆解、批注、对照和调参五种模式。
- CLI 支持创建案例、查看案例上下文、列出待处理批注和标记批注已解决。
