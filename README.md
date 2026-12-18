# Craft Lab

[English](./README.en.md)

Craft Lab 是本地优先的活界面工作台，用来拆解外部桌面端或 Web 产品，并对自有项目做视觉与交互诊断。研究案例以文件存放，人和 AI Agent 用同一套 CLI 读取上下文、留下批注、再把结论写回。

工作台本体与研究数据分仓。本体可以单独构建；案例数据默认放在旁边的私有仓库，不随本体提交。

## 核心能力

- **画廊**：按外部拆解 / 项目升级和状态筛选案例，并汇总待处理批注。
- **五种舞台模式**：交互（`1`）、拆解（`2`）、批注（`3`）、对照（`4`）、调参（`5`）。快捷键 `D` 打开标注文档与设计系统，`F` 自适应画布，`⌘+` / `⌘-` / `⌘0` 缩放。
- **同源预览**：开发服务器把运行中的产品或本地静态页挂到 `/_live/`、`/_local/`，批注可以命中 iframe 里的 DOM。
- **文件即协议**：`manifest.json`、`callouts.json`、`annotations.json`、`tokens.json` 是案例的权威数据。开发服务器用原子写入把界面修改写回这些文件。
- **设计系统抽屉**：`tokens.json` 里的字体、颜色、字号、圆角、间距和原则会渲染成可复制的规范表。

静态构建不包含开发期写回 API 和同源代理。批注、改状态、对照截图和 Live 预览需要 `pnpm dev`。

## 双仓架构

```text
craft-lab                              craft-lab-studies
┌──────────────────────────┐           ┌────────────────────────────┐
│ 工作台 UI · Vite 插件    │  读取     │ <slug>/manifest.json       │
│ 开发期代理与写回 API     │ ────────► │ callouts / annotations     │
│ scripts/ CLI             │           │ tokens.json · shots/       │
└──────────────────────────┘           │ specimen/ · canvas.json    │
                                       └────────────────────────────┘
```

启动 Vite 或 CLI 时，研究目录按下面的顺序解析。Vite 以进程工作目录为锚点，CLI 以本体仓库根目录为锚点。从仓库根目录启动时，两者指向同一位置。

1. 环境变量 `CRAFT_LAB_STUDIES_DIR`（相对路径相对各自锚点解析）。
2. 锚点旁边的 `../craft-lab-studies`（目录存在时）。
3. 锚点下的 `./studies`。本体仓库忽略 `studies/*`，只保留 `studies/.gitkeep`。

更完整的加载、代理和 API 行为见 [docs/architecture.md](./docs/architecture.md)。

## 快速开始

需要 Node.js 22，以及 `package.json` 里 `packageManager` 指定的 pnpm。

```bash
pnpm install --frozen-lockfile
pnpm dev
```

浏览器打开 `http://127.0.0.1:4330`。没有旁边的数据仓库时，画廊为空。把私有案例检出到 `../craft-lab-studies`，或设置 `CRAFT_LAB_STUDIES_DIR`，再刷新。

```bash
# 例：只使用本体里的 ./studies
CRAFT_LAB_STUDIES_DIR=./studies pnpm dev
```

提交前在仓库根目录运行 `pnpm typecheck && pnpm build`。两项都通过才算检查完成。

## CLI

命令从本体仓库根目录执行。加 `--json` 的命令输出可供程序读取的 JSON。

| 命令 | 作用 |
| --- | --- |
| `pnpm study:context` | 列出案例、类型、状态和待处理批注数 |
| `pnpm study:context <slug> [--json]` | 导出该案例的 manifest、标注、批注、设计系统和截图路径；并展开 `references` 指向的标杆 |
| `pnpm study:inbox [--json]` | 列出全部 `pending` 批注 |
| `pnpm study:new <slug> ["标题"] [--kind=study\|upgrade] [--repo=../app] [--live-url=http://127.0.0.1:5173] [--ref=rex]` | 创建案例目录和骨架文件。`slug` 须匹配 `/^[a-z0-9][a-z0-9-]*$/` |
| `pnpm study:resolve <slug> <annotationId> "<处理结果>"` | 把该批注标为 `resolved` 并写入处理说明 |
| `pnpm study:audit [--json] [--prune-unused]` | 统计案例及截图体积、大文件、外部设计附件和未引用截图。默认只读，显式加 `--prune-unused` 才删除未引用截图 |

`study:new` 在目标 slug 已存在时会退出，不会覆盖已有案例。
清理前请先审阅只读报告：尚未放入画布、也未被案例文件引用的备选截图同样会被列为未引用。

构建时可设置 `VITE_ASSET_BASE_URL=https://assets.example.com`，将画布参考图和截图缩略图的 `/study-shots/` 路径指向远程素材服务。`canvas.json` 始终保存原逻辑路径。

## 目录

```text
src/                  工作台界面与词典（src/lib/i18n.tsx）
scripts/              study:* CLI 与研究目录解析
docs/                 架构、案例规范、设计系统契约
studies/              研究目录的最后回退位置
```

单个案例的文件布局、字段和必填约束见 [docs/study-spec.md](./docs/study-spec.md)。

## 文档

- [架构](./docs/architecture.md)：双仓解析、虚拟模块、同源代理与写回 API
- [案例规范](./docs/study-spec.md)：`manifest.json` 与配套文件
- [设计系统](./docs/design-system.md)：工作台现有视觉的审计，以及目标 Token 契约
- [贡献指南](./CONTRIBUTING.md)：本地开发与提交约定
- [变更记录](./CHANGELOG.md)

界面文案的中英词典在 `src/lib/i18n.tsx`。默认语言为 `zh-CN`，选择保存在 `localStorage` 键 `craft-lab-locale`。

## 许可

仓库目前为私有，根目录没有 `LICENSE` 文件。未另作授权时，不要把本体或研究数据重新分发。
