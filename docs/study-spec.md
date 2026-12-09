# 案例目录规范

一个案例是研究目录下的一层子目录。研究目录的解析见 [architecture.md](./architecture.md)。本文的类型以 `src/types.ts` 为准，文件是否被加载以 `vite.config.ts` 的 `craftLabStudiesPlugin` 为准，脚手架默认值以 `scripts/study-new.mjs` 为准。

虚拟模块不做 JSON Schema 校验。下表「必填」表示 TypeScript 接口要求该字段；文件缺失时的回退写在各节开头。多出来的 JSON 字段会保留在导入结果里，但类型未声明的字段（例如 CLI 写入的 `resolvedAt`）没有对应的界面类型。

目录名必须匹配 `/^[a-z0-9][a-z0-9-]*$/` 才会被 Vite 收进 `virtual:craft-lab-studies`。没有 `manifest.json` 的目录会被跳过。

```text
<studies-root>/<slug>/
  manifest.json          被发现所必需
  callouts.json          可缺省，加载为 []
  annotations.json       可缺省，加载为 []
  tokens.json            可缺省，加载为 undefined
  shots/                 运行时由开发服务器读取，不打进虚拟模块
  specimen/index.tsx     可缺省；缺省时 default 组件为 () => null
  design/                study:new 会创建；*.pen 只由 study:context 列举
```

`study:new` 不创建 `tokens.json`。

## `manifest.json`

加载后成为 `LoadedStudy.manifest`，类型为 `StudyManifest`。`PATCH /api/studies/:slug/manifest` 可改其中一部分字段，并总是把 `updatedAt` 写成当天 `YYYY-MM-DD`。

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `slug` | `string` | 是 | 案例标识。舞台用它拼 API 与代理路径。 |
| `kind` | `'study' \| 'upgrade'` | 否 | 缺省时 `Gallery`、`SpecimenStage` 与 `study:context` 按 `'study'` 处理。决定 `getPresetsForKind` 使用哪一组状态预设。 |
| `title` | `string` | 是 | 画廊与舞台标题。 |
| `subtitle` | `string` | 是 | 画廊卡片摘要。 |
| `category` | `string` | 是 | `kind` 不是 `upgrade` 时，画廊卡片右上角显示该字符串。`upgrade` 卡片改显示「项目升级」。 |
| `platform` | `string` | 是 | 接口要求。当前组件不读取。 |
| `status` | `string`（`StudyStatus`） | 是 | 自由字符串。预设与遗留映射见下方。 |
| `statusColor` | `string` | 否 | `PATCH` 会写入。当前 `src/` 不读取。 |
| `version` | `string` | 否 | 有值时画廊卡片在状态徽章旁显示。`study:context` 清单也会显示。`SpecimenStage` 不读取。 |
| `sourceRepo` | `string` | 否 | 相对 `process.cwd()` 解析，供 `GET /_local/<slug>/` 使用。有值时画廊卡片显示该字符串。 |
| `liveUrl` | `string` | 否 | 案例级实时地址。视图自己的 `liveUrl` 优先于它，见舞台逻辑。 |
| `references` | `string[]` | 否 | 其他案例的 slug。`study:context` 用它们读取标杆的 `tokens.json` 与 `callouts.json`。 |
| `iterations` | `IterationEntry[]` | 否 | 当前组件与 CLI 人类简报都不单独渲染。 |
| `tags` | `string[]` | 是 | 画廊卡片最多显示前 4 个，并加上 `#` 前缀。 |
| `updatedAt` | `string` | 是 | 画廊展示，并作为 `getAllStudies()` 的降序键。`PATCH` 写成 `YYYY-MM-DD`。 |
| `defaultWidth` | `number` | 否 | 舞台初始宽度。缺省时组件使用 `1100`。 |
| `defaultTheme` | `'light' \| 'dark'` | 否 | 舞台初始主题。缺省时组件使用 `'dark'`。 |
| `designFile` | `string` | 否 | `POST /api/open-local` 的 `relativePath`。缺省时用 slug。相对研究目录解析。 |
| `views` | `StudyViewDef[]` | 是 | 至少一个视图才能在界面里切换；类型本身不要求非空。 |
| `tokens` | `TokenControlDef[]` | 否 | 舞台「调参」滑杆。这不是 `tokens.json`。 |

`StudyViewDef`：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | 是 | 传给标本的 `view`，并与 callout 的 `views`、批注的 `view` 对应。 |
| `label` | `string` | 是 | 舞台上的视图名。 |
| `liveUrl` | `string` | 否 | 该视图使用 live/local 挂载，而不是渲染 `specimen/index.tsx`。 |

舞台选择实时地址的顺序：当前视图的 `liveUrl`；若当前 `view === 'live'`，则回退到 manifest 的 `liveUrl`。`http:` / `https:` 改写到 `/_live/<slug>`，`file:` 改写到 `/_local/<slug>/<文件名>`。

`IterationEntry` 三项都必填：`version`、`date`、`summary`，均为 `string`。

`TokenControlDef`：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `key` | `string` | 是 | 进入标本 `tokens` 记录的键。 |
| `label` | `string` | 是 | 滑杆标签。 |
| `min` | `number` | 是 | 最小值。 |
| `max` | `number` | 是 | 最大值。 |
| `step` | `number` | 是 | 步长。 |
| `defaultValue` | `number` | 是 | 初始值。标本收到的是 `number`。 |
| `unit` | `string` | 否 | 显示在数值旁，不参与计算。 |

`kind: "study"` 的状态预设值：`拆解中`、`复刻中`、`已沉淀`、`已归档`。`kind: "upgrade"` 的预设值：`现状诊断`、`方案推演`、`迭代中`、`待验收`、`已合入`。其他字符串可以保存。遗留值只识别 `deconstructing` → `拆解中`、`replicating` → `复刻中`、`distilled` → `已沉淀`。

最小示例：

```json
{
  "slug": "rex",
  "title": "Rex",
  "subtitle": "桌面端交互与视觉拆解",
  "category": "工具",
  "platform": "macOS",
  "status": "拆解中",
  "tags": ["desktop"],
  "updatedAt": "2026-12-09",
  "views": [{ "id": "main", "label": "主界面" }]
}
```

`study:new` 还会写入 `kind`、`defaultWidth: 1120`、`defaultTheme: "light"`、`designFile: "<slug>/design"`，以及两个滑杆 `sidebarWidth`（180–280，步长 4，默认 220，单位 `px`）和 `borderOpacity`（0.04–0.24，步长 0.02，默认 0.08，单位空字符串）。upgrade 另写 `version: "v0.1"`、`status: "现状诊断"`，并在传入 `--live-url` 时把 `views` 写成 `live` 与 `v2-draft` 两项，且带一条 `iterations`。这些是脚手架默认值，不是类型默认值。

## `callouts.json`

文件内容是 `CalloutItem[]`。缺文件时 `callouts` 为 `[]`。`GET /api/studies/:slug/callouts` 返回 `{ callouts }`。`PATCH /api/studies/:slug/callouts/:id` 只能改 `title`、`note`、`placement`、`layer`、`layerLabel`。

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | 是 | 修补与悬停定位用。 |
| `layer` | `string` | 是 | 舞台图层筛选键。自由字符串，不是枚举。 |
| `layerLabel` | `string` | 否 | 图层的显示名。缺省时界面可回退到 `layer`。 |
| `views` | `string[]` | 否 | 限定出现在哪些 `view`。缺省或空数组表示所有视图。 |
| `selector` | `string` | 是 | 在标本 DOM 上查询的 CSS 选择器。 |
| `title` | `string` | 是 | 标注标题。 |
| `note` | `string` | 是 | 标注正文。 |
| `placement` | `'top' \| 'bottom' \| 'left' \| 'right'` | 否 | 说明卡片相对目标的边。`CalloutOverlay` 在缺省时使用 `'bottom'`。 |
| `accent` | `string` | 否 | CSS 颜色。缺省时 `CalloutOverlay` 与 `SpecDocDrawer` 使用 `#E11D48`。 |

最小示例：

```json
[
  {
    "id": "rex-shell",
    "layer": "shell",
    "selector": "[data-callout='shell-sidebar']",
    "title": "侧边栏骨架",
    "note": "记录宽度与描边。"
  }
]
```

`study:new` 的初始标注还带 `layerLabel: "窗口外壳"`、`views`（等于第一个视图 id）、`placement: "right"`、`accent: "#E11D48"`。选择器对应标本里的 `data-callout="shell-sidebar"`。

## `annotations.json`

文件内容是 `AnnotationItem[]`。缺文件时 `initialAnnotations` 为 `[]`。画廊的待处理计数读的是虚拟模块里的这份初始数组；舞台进入后会用 `GET /api/studies/:slug/annotations` 覆盖本地状态。

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `id` | `string` | 是 | `POST` 由服务端生成，格式见架构文档。 |
| `view` | `string` | 是 | 所属视图 id。`POST` 缺省为 `"main"`。 |
| `selector` | `string` | 是 | 目标选择器。`POST` 缺省为 `""`。 |
| `targetLabel` | `string` | 否 | 人类可读目标名。`POST` 缺省为 `""`。 |
| `xPct` | `number` | 是 | 相对横坐标，`POST` 缺省 `0.5`。 |
| `yPct` | `number` | 是 | 相对纵坐标，`POST` 缺省 `0.5`。 |
| `docX` | `number` | 否 | 仅请求体带该键时写入。 |
| `docY` | `number` | 否 | 同上。 |
| `elXPct` | `number` | 否 | 同上。 |
| `elYPct` | `number` | 否 | 同上。 |
| `scrollY` | `number` | 否 | 同上。 |
| `tag` | `'tweak' \| 'adopt' \| 'question' \| 'pattern'` | 是 | `POST` 缺省 `"tweak"`。界面文案：调整、采纳、疑问、沉淀模式。 |
| `note` | `string` | 是 | `POST` 在 trim 后为空则 `400`。 |
| `status` | `'pending' \| 'resolved'` | 是 | `POST` 固定写成 `"pending"`。 |
| `resolution` | `string` | 否 | 处理结论。`POST` 写成 `""`。 |
| `createdAt` | `string` | 是 | `POST` 写 ISO 时间。 |
| `updatedAt` | `string` | 否 | `POST` 与 `PATCH` 会写 ISO 时间。 |

`study:resolve` 还会写入 `resolvedAt`。该字段不在 `AnnotationItem` 中。

最小示例：

```json
[
  {
    "id": "ann_example",
    "view": "main",
    "selector": "[data-callout='shell-sidebar']",
    "xPct": 0.5,
    "yPct": 0.3,
    "tag": "tweak",
    "note": "侧边栏再收窄一档。",
    "status": "pending",
    "createdAt": "2026-12-09T00:00:00.000Z"
  }
]
```

`study:new` 写入的文件体是空数组 `[]`。

## `tokens.json`

存在时整体作为 `LoadedStudy.designSystem`，类型为 `StudyDesignSystem`。`SpecDocDrawer` 在「设计系统」页渲染它。所有字段都可选；文件可以是 `{}`。这与 manifest 里的 `tokens` 滑杆无关。

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `source` | `string` | 否 | 接口有此字段。当前抽屉不渲染它。 |
| `notes` | `string` | 否 | 页顶说明。 |
| `fonts` | `{ ui: string; mono: string }` | 否 | 存在时两键都会显示为 UI Sans 与 Monospace。 |
| `colors` | `DesignColorToken[]` | 否 | 空数组不渲染该节。 |
| `typography` | `DesignTypeToken[]` | 否 | 同上。 |
| `radii` | `DesignRadiusToken[]` | 否 | 同上。`value` 直接当作 CSS `border-radius`。 |
| `spacing` | `DesignSpacingToken[]` | 否 | 同上。条宽用 `px` 数值。 |
| `principles` | `string[]` | 否 | 原则列表。`study:context` 的标杆摘要会读它。 |

`DesignColorToken` 必填 `name`、`light`、`usage`，可选 `dark`。`DesignTypeToken` 必填 `name`、`font`、`size`、`weight`、`lineHeight`、`sample`、`usage`。`DesignRadiusToken` 必填 `name`、`value`、`usage`。`DesignSpacingToken` 必填 `name`、`value`、`px`（`number`）、`usage`。

最小示例：

```json
{
  "fonts": { "ui": "Inter", "mono": "ui-monospace" },
  "colors": [
    { "name": "canvas", "light": "#FAFAFA", "dark": "#111214", "usage": "窗口底" }
  ],
  "principles": ["分割线用透明度，不用实色块。"]
}
```

## `shots/`

开发服务器 `GET /api/studies/:slug/shots` 接受的扩展名是 `.png`、`.jpg`、`.jpeg`、`.webp`、`.gif`（大小写不敏感），按文件名排序。每项的 `url` 指向 `GET /study-shots/<slug>/<filename>`。直接读取时 `.gif` 的 MIME 是 `application/octet-stream`。`study:context` 用同一组图片扩展名列举绝对路径。

对照模式使用这些 URL。截图不参与虚拟模块。

## `specimen/index.tsx`

路径固定为 `<slug>/specimen/index.tsx`。虚拟模块对它做动态 `import()`，并要求模块有 `default` 导出，类型为 `ComponentType<SpecimenProps>`。缺文件时加载函数返回 `{ default: () => null }`。

`vite.config.ts` 将 `@craft-lab/types` 别名到本体的 `src/types.ts`。标本从该别名做类型导入。裸模块说明符解析到本体依赖，见架构文档。

`SpecimenProps`：

| 字段 | 类型 | 必填 | 说明 |
| --- | --- | --- | --- |
| `view` | `string` | 是 | 当前 `StudyViewDef.id`。 |
| `theme` | `'light' \| 'dark'` | 是 | 舞台主题开关，与工作台未来的 `--cl-*` 变量不是同一套主题。 |
| `tokens` | `Record<string, number \| string>` | 是 | 由 manifest `tokens` 滑杆组成。键是 `TokenControlDef.key`。 |
| `windowFocused` | `boolean` | 是 | 舞台「聚焦态 / 失焦态」开关。 |

舞台只在当前视图没有 `liveUrl`（且不满足案例级 `live` 回退）时渲染这个组件，并把四个 prop 传入。实时视图渲染 iframe，不渲染标本。

最小示例：

```tsx
import type { SpecimenProps } from '@craft-lab/types';

export default function RexSpecimen({ view, theme, tokens, windowFocused }: SpecimenProps) {
  return (
    <div data-callout="shell-sidebar">
      {view} {theme} {String(windowFocused)} {String(tokens.sidebarWidth ?? '')}
    </div>
  );
}
```

`data-callout` 的值应与 `callouts.json` 的 `selector` 一致。`study:new` 生成的模板只解构 `theme` 与 `tokens`，默认导出名为把 slug 各段首字母大写后加上 `Specimen`，并内联了一套标本自己的背景色。那套颜色属于案例，不属于工作台 Token。

## `design/`

`study:new` 创建空目录，并把 `designFile` 设为 `<slug>/design`。`study:context` 在该目录列举 `*.pen`。工作台通过 `POST /api/open-local` 用 macOS `open` 打开 `designFile`。`.pen` 文件不是虚拟模块的一部分，也没有 TypeScript 类型。
