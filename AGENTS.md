# AGENTS.md — Craft Lab 多 Agent 协作协议

`Craft Lab`（仓库标识 `craft-lab`）是一个本地优先、文件即协议的**外部产品拆解 + 自有项目视觉升级**工作台（全局 Skill 同步位于 `~/.agents/skills/craft-lab/SKILL.md`）。

## 目录结构

每个案例独立存放在 `studies/<slug>/`：

```text
studies/<slug>/
├── manifest.json       # 元信息（kind: study|upgrade, status, version, sourceRepo, liveUrl, references, views, tokens）
├── shots/              # 原软件或现状截图（供「对照」模式并排/叠加使用）
├── canvas.json        # 原生画布文档，存储逻辑素材路径
├── specimen/
│   └── index.tsx       # 可交互复刻或改版草案（导出默认 React 组件）
├── callouts.json       # 空间拆解/诊断标注（虚线框 + 引导线 + 文档视图同步）
├── annotations.json    # 用户在活界面留下的批注（含 pending / resolved）
└── tokens.json         # 标准化设计系统（fonts / colors / typography / radii / spacing / principles）
```

## 常用 CLI 命令

- `pnpm dev`：启动本地工作台（`http://127.0.0.1:4330`）。
- `pnpm lab:context [slug] [--json]`：输出全库列表或单个案例的完整上下文（自动展开 `references` 引用标杆的规范）。
- `pnpm lab:inbox [--json]`：输出所有 `pending` 批注清单。
- `pnpm lab:resolve <slug> <annotationId> "<处理结果>"`：原子化将某条批注标为 `resolved`。
- `pnpm lab:new <slug> ["标题"] [--kind=study|upgrade] [--repo=../my-app] [--live-url=...] [--ref=starter-showcase]`：新建拆解或导入升级项目。
- `pnpm lab:audit [--json] [--prune-unused]`：默认只读审计素材体积、外部附件及未引用截图，显式加 `--prune-unused` 才删除未引用截图。
- `pnpm typecheck` / `pnpm build`：校验类型与构建。

## 原则与约束

统一使用「页面（Page）」指切换器里的逻辑分页，「画布（Canvas）」指每个页面的无限点阵工作区，「画板（Artboard）」指画布上的单个界面框架。

1. **标注不横穿页面**：`callouts.json` 的 `placement` 应选择离目标 DOM 最近的边（`top / bottom / left / right`），工作台会自动做同侧防重叠排布。
2. **状态开放不写死**：`status` 支持预设（拆解流：`拆解中 / 复刻中 / 已沉淀 / 已归档`；升级流：`现状诊断 / 方案推演 / 迭代中 / 待验收 / 已合入`）以及任意自定义文本。
3. **跨仓库边界**：未经用户明确要求，处理 `craft-lab` 批注时**不要自动修改 `sourceRepo` 指向的外部业务仓库**。
4. **素材路径**：可用 `VITE_ASSET_BASE_URL` 指向远程截图服务，画布文档始终保存 `/study-shots/<slug>/<filename>` 等逻辑路径；`.pen` / Figma 转换由外部 Agent 通过 MCP 完成。
5. **共享 UI 控件纪律**：工作台全站（画廊、舞台、弹窗）的下拉选择统一使用 `SelectField` / `CanvasPopover`（禁止使用原生 `<select>`），纯图标按钮统一使用 `CanvasTooltip`（禁止使用原生 `title`）。
