# Craft Lab

[简体中文](./README.md)

Craft Lab is a local-first workbench for tearing down desktop and web products and for diagnosing visual and interaction changes in your own projects. Studies live as files. People and AI agents share one CLI to read context, leave annotations, and write resolutions back.

The workbench and the study data are separate repositories. The workbench builds on its own. Study data stays in a private repository beside it and is not committed with the workbench.

## Capabilities

- **Gallery.** Filter studies by teardown vs. upgrade and by status, and see how many annotations are still pending.
- **Five stage modes.** Interact (`1`), Spec (`2`), Annotate (`3`), Compare (`4`), and Bench (`5`). `D` opens callout notes and the design system, `F` fits the canvas, and `⌘+` / `⌘-` / `⌘0` zoom.
- **Same-origin preview.** The dev server mounts a running app or a local static page at `/_live/` and `/_local/`, so annotations can hit DOM inside the iframe.
- **Files as the protocol.** `manifest.json`, `callouts.json`, `annotations.json`, and `tokens.json` are the study record. The dev server writes UI edits back with an atomic replace.
- **Design-system drawer.** Fonts, colors, type, radii, spacing, and principles in `tokens.json` render as a sheet you can copy from.

The static build does not include the dev-server write API or the same-origin proxies. Annotations, status changes, screenshot compare, and live preview need `pnpm dev`.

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

Open `http://127.0.0.1:4330`. The gallery is empty until a studies directory is available. Check the private studies repo out at `../craft-lab-studies`, or set `CRAFT_LAB_STUDIES_DIR`, then reload.

```bash
# Example: use only ./studies inside this repository
CRAFT_LAB_STUDIES_DIR=./studies pnpm dev
```

Before committing, run `pnpm typecheck && pnpm build` from the repository root. Both commands have to succeed.

## CLI

Run these from the workbench root. Commands that accept `--json` print JSON for other programs.

| Command | What it does |
| --- | --- |
| `pnpm study:context` | List studies, kind, status, and pending annotation counts |
| `pnpm study:context <slug> [--json]` | Export that study's manifest, callouts, annotations, design system, and screenshot paths, and expand studies named in `references` |
| `pnpm study:inbox [--json]` | List every `pending` annotation |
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
studies/              Last-resort studies directory
```

Per-study files, fields, and required values are in [docs/study-spec.md](./docs/study-spec.md).

## Documentation

- [Architecture](./docs/architecture.md): repository resolution, the virtual module, same-origin proxy, and write API
- [Study spec](./docs/study-spec.md): `manifest.json` and the files beside it
- [Design system](./docs/design-system.md): audit of the current workbench visuals, and the target token contract
- [Contributing](./CONTRIBUTING.md): local development and commit conventions
- [Changelog](./CHANGELOG.md)

UI copy lives in `src/lib/i18n.tsx`. The default locale is `zh-CN`. The choice is stored in `localStorage` under `craft-lab-locale`.

The documents linked above are written in Chinese.

## License

The repository is private and has no `LICENSE` file. Do not redistribute the workbench or the study data unless a separate grant says you can.
