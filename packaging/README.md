# Craft Lab release packaging

The Homebrew formula and Scoop manifest are generated from `package.json`.
Both use the immutable npm tarball for the specified version.

## Release checklist

1. Run `pnpm typecheck`, `pnpm build`, `pnpm site:build`, and `npm pack --dry-run`. Verify the tarball contains the CLI, Vite configuration, runtime sources and bundled example.
2. After review, remove `"private": true` from `package.json`, then publish to npm with `npm publish --access public`. Verify `npx craft-lab@latest --version` and a GitHub release tagged `v<version>`.
3. Download the published tarball using `npm pack craft-lab@<version>` (outside the checkout). Run `pnpm pkg:manifests --tarball /path/to/craft-lab-<version>.tgz` to embed its SHA-256 in both manifests. `pnpm pkg:manifests` without a tarball generates pre-publication templates with the checksum pending. Use the checksummed versions for distribution.
4. Copy `homebrew/craft-lab.rb` to `Formula/craft-lab.rb` in `ConteMan/homebrew-tap`. Run `brew audit --strict craft-lab`, `brew install --build-from-source craft-lab`, and `brew test craft-lab`. The formula uses Node 22 and enables npm lifecycle scripts for native runtime dependencies such as esbuild.
5. Copy `scoop/craft-lab.json` to `bucket/craft-lab.json` in `ConteMan/scoop-bucket`. On Windows, test `scoop install craft-lab`, `craft-lab --version`, and `craft-lab init-demo --dir <temp-dir>` before publishing the bucket update. The manifest installs runtime dependencies using the `nodejs-lts` npm and uses a command shim.

## Install after publication

```sh
npm install -g craft-lab
brew tap ConteMan/tap
brew install craft-lab
scoop bucket add craft-lab https://github.com/ConteMan/scoop-bucket
scoop install craft-lab
```
