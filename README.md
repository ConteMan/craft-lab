# Craft Lab

[简体中文](./README.zh-CN.md)

Craft Lab is a local-first **design context and research workbench for the agent era**. It complements Figma, pen.dev, and Origami Studio. Tear down interfaces and align on a direction before prototyping, hand references and annotations to agents or design tools, then extract reusable patterns and diagnose the shipped interface.

The workbench builds on its own and ships with a generic Starter Showcase. You can keep your own studies in a separate private repository. [Craft Lab website](https://craftlab.conteman.com)

## Capabilities

- **Gallery and Quick Guide.** Filter by study kind, status, or pending annotations. Press `/` to search and `?` for shortcuts and copyable agent CLI commands.
- **An infinite canvas on each page.** Arrange live artboards, reference images, notes, and groups. In the page switcher, drag a handle or focus a page item and press Alt/Option + ↑ or ↓ to reorder it. Overlay references with adjustable opacity or difference blending. PNG, JPEG, and WebP imports can be optimized to WebP, and the dev server deduplicates images by content.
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

Run `craft-lab` from any directory. It chooses the studies directory in this order:

1. `--dir <path>`.
2. `CRAFT_LAB_STUDIES_DIR`, when set.
3. `./studies` in the calling directory when outside the package root.
4. From the package root, `../craft-lab-studies` if present, then `./studies`.

Relative CLI paths resolve against the calling directory. Existing repository commands `pnpm dev` and `pnpm lab:*` retain their original resolution rules.

Loading, proxy, and API behavior are specified in [docs/architecture.md](./docs/architecture.md).

## Quick start

Requires Node.js 22 or later. Install from [npm](https://www.npmjs.com/package/craft-lab) and run from any project directory:

```bash
npm install -g craft-lab
craft-lab init-demo
craft-lab
```

Or launch directly without installing globally via `npx craft-lab`. See [packaging/README.md](./packaging/README.md) for Homebrew on macOS and Scoop on Windows.

For source development, use the pnpm version named by `packageManager` in `package.json`.

```bash
pnpm install --frozen-lockfile
pnpm lab:demo
pnpm dev
```

Open `http://127.0.0.1:4330` to explore the bundled example or create your own study from the gallery.

```bash
# Example: use only ./studies inside this repository
CRAFT_LAB_STUDIES_DIR=./studies pnpm dev
```

Before committing, run `pnpm typecheck && pnpm build` from the repository root. Both commands have to succeed.

## Website & Live Demo

The [Craft Lab website](https://craftlab.conteman.com) hosts the [Live Demo](https://craftlab.conteman.com/demo/#/study/starter-showcase) and [Changelog](https://craftlab.conteman.com/changelog).

- `pnpm site:dev`: develop the website at `http://127.0.0.1:4331`.
- `pnpm site:build` builds the website, changelog, and bilingual static demo into `website/dist/`.
- `pnpm site:preview`: preview the complete output at `http://127.0.0.1:4331`.
- `pnpm site:deploy`: build and deploy `website/dist/` to Cloudflare Workers Static Assets using `cloudflare.config.ts`.

## CLI

From the repository root, run `pnpm lab:context <slug> --json` to read a study, `pnpm lab:inbox --json` to list pending annotations, and `pnpm lab:audit` to audit assets.

Use `craft-lab --dir ./examples patterns stable-timer-position --json` to compare Pulse and Parallel with links to their sources. `craft-lab --dir ./examples context starter-showcase --doc --json` includes the teardown and archived evidence. Edit `teardown.md` in your editor and use the local workbench to review text and screenshots. See the [research and review flow](docs/research-flow.md).

The portable CLI runs from any working directory. Use `craft-lab` after installation or `node bin/craft-lab.mjs` with the path to your source checkout. Pass `--dir <path>` to choose a studies directory.

| Command | What it does |
| --- | --- |
| `craft-lab dev [--port 4330] [--host 127.0.0.1]` | Start the workbench, also the default command |
| `craft-lab context` | List studies, kind, status, and pending annotation counts |
| `craft-lab context <slug> [--json]` | Export that study's manifest, callouts, annotations, design system, and screenshot paths, and expand studies named in `references` |
| `craft-lab inbox [--json]` | List every `pending` annotation |
| `craft-lab init-demo [--force]` | Import the bundled starter. An existing copy is skipped unless `--force` replaces it with the bundled version |
| `craft-lab new <slug> ["title"] [--kind=study\|upgrade] [--repo=../my-app] [--live-url=http://127.0.0.1:5173] [--ref=starter-showcase]` | Create the study directory and starter files. `slug` must match `/^[a-z0-9][a-z0-9-]*$/` |
| `craft-lab resolve <slug> <annotationId> "<resolution>"` | Mark that annotation `resolved` and store the resolution text |
| `craft-lab audit [--json] [--prune-unused]` | Report study and screenshot sizes, large files, external design attachments, and unreferenced shots. Read-only unless `--prune-unused` is set |
| `craft-lab upgrade [--check]` | Upgrade through the detected install channel or check the latest version only |

`craft-lab new` exits when the slug already exists. It does not overwrite a study.
Review the report before pruning: shots kept for later use may have no references yet.

Startup checks for updates in the background with a 24-hour cache. The terminal and gallery version pill show the command for your channel. `craft-lab upgrade --check` refreshes the result. Git and npx channels print the upgrade command. Set `CRAFT_LAB_NO_UPDATE_CHECK=1` to disable checks (PowerShell: `$env:CRAFT_LAB_NO_UPDATE_CHECK='1'`).

Set `VITE_ASSET_BASE_URL=https://assets.example.com` at build time to serve canvas images and thumbnails from a remote `/study-shots/` endpoint. `canvas.json` still stores logical paths.

## Layout

```text
src/                  Workbench UI and the message catalog (src/lib/i18n.tsx)
scripts/              lab:* CLI and studies-directory resolution
docs/                 Architecture, study spec, and design-system contract
examples/             English and Simplified Chinese starter examples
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

The workbench and bundled examples are available under the [MIT License](./LICENSE). Separately maintained study data follows its own license terms.
