# Changelog

本文件记录 Craft Lab 的主要变更，采用 [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) 格式和[语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### Added

- GitHub Actions 在 `main` 推送和拉取请求上检查类型与构建，使用本体的 `./studies` 目录。
- 贡献指南说明双仓开发流程、提交规范和提交前检查。
- 案例列表页脚显示工作台版本和构建提交的短 SHA。

## [0.1.0] - 2026-12-09

### Added

- 双仓加载器支持独立的私有案例数据仓库和本体的 `./studies` 目录。
- Live 和 Local 同源代理分别加载运行中的项目和本地静态页面。
- 案例工作台提供交互、拆解、批注、对照和调参五种模式。
- CLI 支持创建案例、查看案例上下文、列出待处理批注和标记批注已解决。
