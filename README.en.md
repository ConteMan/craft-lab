# Craft Lab

[简体中文](./README.md)

Craft Lab is a local-first **design context and research workbench for the agent era**. It complements Figma, pen.dev, and Origami Studio. Tear down interfaces and align on a direction before prototyping, hand references and annotations to agents or design tools, then extract reusable patterns and diagnose the shipped interface.

The workbench builds on its own and ships with a generic Starter Showcase. You can keep your own studies in a separate private repository. [Craft Lab website](https://craftlab.conteman.com)

## Capabilities

- **Gallery and Quick Guide.** Filter by study kind, status, or pending annotations. Press `/` to search and `?` for shortcuts and copyable agent CLI commands.
- **One infinite, multi-page canvas.** Arrange live artboards, reference images, notes, and groups. Overlay references with adjustable opacity or difference blending. PNG, JPEG, and WebP imports can be optimized to WebP, and the dev server deduplicates images by content.
- **Three annotation anchors.** Pin to specimen DOM, reference image pixels, or free canvas coordinates. The inbox can locate annotations across pages. Same-origin previews at `/_live/` and `/_local/` also support DOM pins inside iframes.
- **Design System drawer.** Press `D` to see fonts, colors, type, radii, spacing, and design principles from `tokens.json`.
- **File-first documents.** The dev server writes canvas and annotation edits back to study files. Use Save Canvas Document and Open / Restore Canvas Document in the Environment menu to carry `canvas.json` between setups.

The static build displays bundled specimens, reference images, and annotations and supports local canvas interaction. Study imports, writeback to the studies directory, and same-origin live proxies run under `pnpm dev`.

## Two repositories

```text
craft-lab                              craft-lab-studies
┌──────────────────────────┐           ┌────────────────────────────┐
│ Workbench UI · Vite      │  reads    │ <slug>/manifest.json       │
│ Dev proxy and write API  │ ────────► │ callouts / annotations     │
│ scripts/ CLI             │           │ tokens.json · shots/       │
└──────────────────────────┘           │ specimen/ · canvas.json    │
                                       └────────────────────────────┘
```

Vite and the CLI resolve the studies directory in the same order. Vite anchors on the process working directory. The CLI anchors on the workbench repository root. Started from that root, they select the same directory.

1. `CRAFT_LAB_STUDIES_DIR`, when set. A relative path resolves against that anchor.
2. `../craft-lab-studies` next to the anchor, when that directory exists.
3. `./studies` under the anchor. This repository ignores `studies/*` and keeps `studies/.gitkeep`.

Loading, proxy, and API behavior are specified in [docs/architecture.md](./docs/architecture.md).

## Quick start

Use Node.js 22 and the pnpm version named by `packageManager` in `package.json`.

```bash
pnpm install --frozen-lockfile
pnpm dev
```

Open `http://127.0.0.1:4330` and choose **Load Starter Showcase** to explore the bundled example or **Create New Study** to start your own. You can also import the starter with `pnpm study:init-demo`.

```bash
# Example: use only ./studies inside this repository
CRAFT_LAB_STUDIES_DIR=./studies pnpm dev
```

Before committing, run `pnpm typecheck && pnpm build` from the repository root. Both commands have to succeed.

## Website & Live Demo

[craftlab.conteman.com](https://craftlab.conteman.com) presents Craft Lab and the bundled Starter Showcase live demo.

- `pnpm site:dev`: develop the website at `http://127.0.0.1:4331`.
- `pnpm site:build`: build the website and zero-backend demo into `website/dist/`, with the demo at `/demo/#/study/starter-showcase`. Only the bundled study is included.
- `pnpm site:preview`: preview the complete output at `http://127.0.0.1:4331`. Deploy `website/dist/` to Cloudflare Pages or use `website/wrangler.jsonc` for Workers Static Assets.

## CLI

Run these from the workbench root. Commands that accept `--json` print JSON for other programs.

| Command | What it does |
| --- | --- |
| `pnpm study:context` | List studies, kind, status, and pending annotation counts |
| `pnpm study:context <slug> [--json]` | Export that study's manifest, callouts, annotations, design system, and screenshot paths, and expand studies named in `references` |
| `pnpm study:inbox [--json]` | List every `pending` annotation |
| `pnpm study:init-demo [--force]` | Import the bundled starter. An existing copy is skipped unless `--force` replaces it with the bundled version |
| `pnpm study:new <slug> ["title"] [--kind=study\|upgrade] [--repo=../app] [--live-url=http://127.0.0.1:5173] [--ref=rex]` | Create the study directory and starter files. `slug` must match `/^[a-z0-9][a-z0-9-]*$/` |
| `pnpm study:resolve <slug> <annotationId> "<resolution>"` | Mark that annotation `resolved` and store the resolution text |
| `pnpm study:audit [--json] [--prune-unused]` | Report study and screenshot sizes, large files, external design attachments, and unreferenced shots. Read-only unless `--prune-unused` is set |

`study:new` exits when the slug already exists. It does not overwrite a study.
Review the report before pruning: shots kept for later use may have no references yet.

Set `VITE_ASSET_BASE_URL=https://assets.example.com` at build time to serve canvas images and thumbnails from a remote `/study-shots/` endpoint. `canvas.json` still stores logical paths.

## Layout

```text
src/                  Workbench UI and the message catalog (src/lib/i18n.tsx)
scripts/              study:* CLI and studies-directory resolution
docs/                 Architecture, study spec, and design-system contract
examples/             Bundled Starter Showcase
studies/              Last-resort studies directory
```

Per-study files, fields, and required values are in [docs/study-spec.md](./docs/study-spec.md).

## Documentation

- [Architecture](./docs/architecture.md): repository resolution, the virtual module, same-origin proxy, and write API
- [Study spec](./docs/study-spec.md): `manifest.json` and the files beside it
- [Design system](./docs/design-system.md): audit of the current workbench visuals, and the target token contract
- [Contributing](./CONTRIBUTING.md): local development and commit conventions
- [Changelog](./CHANGELOG.md)

The first visit uses Simplified Chinese or English based on the browser language. A manual choice is saved in `localStorage` under `craft-lab-locale`.

The documents linked above are written in Chinese.

## License

The workbench and bundled example are available under the [MIT License](./LICENSE). Separately maintained study data follows its own license terms.
