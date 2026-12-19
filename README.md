# Craft Lab

[English](./README.en.md)

Craft Lab 是本地优先的 **Agent 时代设计上下文与研究工作台**，不与 Figma、pen.dev 或 Origami Studio 竞争。原型前拆解界面、对齐方案，把参考图、设计规范和批注交给 Agent 或设计工具，交付后再提取可复用的规则并诊断上线界面。

工作台本体可独立构建，内置通用 Starter Showcase。自己的研究案例可保存在独立的私有数据仓。 [Craft Lab 官网](https://craftlab.conteman.com)

## 核心能力

- **画廊与快速指南**。按案例类型、状态和待处理批注筛选，用 `/` 搜索项目，按 `?` 查看快捷键与可复制的 Agent CLI 命令。
- **统一的多页无限画布**。把活界面画板、参考图、便签和分组放在同一画布上，支持参考图叠加、透明度和差值混合。导入 PNG、JPEG 或 WebP 时按体积与尺寸自动进行 WebP 压缩，开发服务器按内容去重。
- **三类批注锚点**。可定位到标本 DOM、参考图像素或画布自由坐标，并在收件箱跨页定位。开发服务器通过 `/_live/`、`/_local/` 提供同源预览，支持批注 iframe 中的 DOM。
- **设计系统抽屉**。按 `D` 查看 `tokens.json` 的字体、色彩、字号、圆角、间距和设计原则。
- **文件优先**。开发服务器将画布和批注写回案例文件。通过环境菜单的「另存画布文档」导出 `canvas.json`，用「打开 / 恢复画布文档」载入。

静态构建可查看打包后的标本、参考图和批注，并在浏览器本地使用画布。导入案例、写回研究目录和同源 Live 代理由 `pnpm dev` 提供。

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

打开 `http://127.0.0.1:4330`，选择「加载示例案例」打开内置示例，或选择「新建空白项目」开始自己的研究。也可通过 `pnpm study:init-demo` 导入示例。

```bash
# 例：只使用本体里的 ./studies
CRAFT_LAB_STUDIES_DIR=./studies pnpm dev
```

提交前在仓库根目录运行 `pnpm typecheck && pnpm build`。两项都通过才算检查完成。

## 官网与在线演示（Website & Live Demo）

[craftlab.conteman.com](https://craftlab.conteman.com) 提供产品介绍和内置 Starter Showcase 在线演示。

- `pnpm site:dev`：在 `http://127.0.0.1:4331` 开发官网。
- `pnpm site:build`：将官网和零后端演示构建到 `website/dist/`，演示地址为 `/demo/#/study/starter-showcase`。构建只打包内置示例。
- `pnpm site:preview`：在 `http://127.0.0.1:4331` 预览完整产物。可将 `website/dist/` 部署到 Cloudflare Pages 或使用 `website/wrangler.jsonc` 配置 Workers Static Assets。

## CLI

命令从本体仓库根目录执行。加 `--json` 的命令输出可供程序读取的 JSON。

| 命令 | 作用 |
| --- | --- |
| `pnpm study:context` | 列出案例、类型、状态和待处理批注数 |
| `pnpm study:context <slug> [--json]` | 导出该案例的 manifest、标注、批注、设计系统和截图路径；并展开 `references` 指向的标杆 |
| `pnpm study:inbox [--json]` | 列出全部 `pending` 批注 |
| `pnpm study:init-demo [--force]` | 导入内置示例。已有同名案例时跳过，显式加 `--force` 会用内置版本替换 |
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
examples/             内置的 Starter Showcase
studies/              研究目录的最后回退位置
```

单个案例的文件布局、字段和必填约束见 [docs/study-spec.md](./docs/study-spec.md)。

## 文档

- [架构](./docs/architecture.md)：双仓解析、虚拟模块、同源代理与写回 API
- [案例规范](./docs/study-spec.md)：`manifest.json` 与配套文件
- [设计系统](./docs/design-system.md)：工作台现有视觉的审计，以及目标 Token 契约
- [贡献指南](./CONTRIBUTING.md)：本地开发与提交约定
- [变更记录](./CHANGELOG.md)

界面首次按浏览器语言选择简体中文或英文。手动切换后，选择保存在 `localStorage` 的 `craft-lab-locale` 键中。

## 许可

工作台本体和内置示例采用 [MIT 许可证](./LICENSE)。独立研究数据遵循其各自的授权条款。
