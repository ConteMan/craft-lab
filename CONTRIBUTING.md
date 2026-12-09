# 贡献指南

## 仓库结构

- `craft-lab` 存放工作台前端、同源代理、批注 API 和 CLI。
- `craft-lab-studies` 是私有数据仓库，存放研究案例、截图、设计稿和批注。有权限时可将它检出到本体仓库旁边。

工作台和 CLI 优先读取 `CRAFT_LAB_STUDIES_DIR` 指定的目录，其次查找 `../craft-lab-studies`，最后使用本体的 `./studies`。本体 CI 使用 `./studies`。

## 本地开发

使用 Node.js 22 和 `package.json` 中 `packageManager` 指定的 pnpm 版本。

```bash
pnpm install --frozen-lockfile
pnpm dev
```

打开 `http://127.0.0.1:4330`。用 `pnpm study:context` 查看已加载案例，用 `pnpm study:inbox` 查看待处理批注。

## 提交改动

提交前必须运行 `pnpm typecheck && pnpm build`，并确认两项检查均通过。

提交标题遵循 [Conventional Commits](https://www.conventionalcommits.org/zh-hans/v1.0.0/) 格式 `type(scope): description`。`scope` 可省略。新增功能用 `feat`，修复用 `fix`，文档改动用 `docs`，CI 改动用 `ci`。
