import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { CRAFT_LAB_ROOT } from './lib/studies-dir.mjs';

const { name, version, description, homepage, license } = JSON.parse(readFileSync(path.join(CRAFT_LAB_ROOT, 'package.json'), 'utf8'));
const args = process.argv.slice(2);
if (args.length && (args.length !== 2 || args[0] !== '--tarball')) {
  console.error('Usage: node scripts/gen-packaging.mjs [--tarball <published npm tarball>]');
  process.exit(1);
}
const hash = args.length ? createHash('sha256').update(readFileSync(args[1])).digest('hex') : null;
const tarball = `https://registry.npmjs.org/${name}/-/${name}-${version}.tgz`;
const formula = `class CraftLab < Formula
  desc ${JSON.stringify(description)}
  homepage ${JSON.stringify(homepage)}
  url ${JSON.stringify(tarball)}
  ${hash ? `sha256 "${hash}"` : '# SHA-256 pending npm publication; regenerate with --tarball.'}
  license ${JSON.stringify(license)}

  depends_on "node@22"

  def install
    node = Formula["node@22"].opt_bin
    ENV.prepend_path "PATH", node
    system "npm", "install", *std_npm_args(ignore_scripts: false)
    inreplace libexec/"lib/node_modules/${name}/bin/craft-lab.mjs", "#!/usr/bin/env node", "#!#{node}/node"
    bin.install_symlink libexec/"bin/craft-lab"
  end

  test do
    assert_equal version.to_s, shell_output("#{bin}/craft-lab --version").strip
    system bin/"craft-lab", "init-demo", "--dir", testpath/"studies"
    assert_predicate testpath/"studies/starter-showcase/manifest.json", :exist?
  end
end
`;

const manifest = {
  version,
  description,
  homepage,
  license,
  depends: ['nodejs-lts'],
  url: tarball,
  ...(hash ? { hash } : { '##': 'SHA-256 pending npm publication; regenerate with --tarball.' }),
  extract_dir: 'package',
  pre_install: [
    'npm.cmd install --omit=dev --no-package-lock --prefix "$dir"',
    'if ($LASTEXITCODE -ne 0) { throw "Craft Lab npm dependencies failed to install" }',
    `Set-Content -Path "$dir\\craft-lab.cmd" -Encoding ASCII -Value '@echo off', 'node "%~dp0bin\\craft-lab.mjs" %*'`,
  ],
  bin: 'craft-lab.cmd',
  checkver: { url: `https://registry.npmjs.org/${name}/latest`, jsonpath: '$.version' },
  autoupdate: { url: `https://registry.npmjs.org/${name}/-/${name}-$version.tgz` },
};

for (const [relative, contents] of [
  ['homebrew/craft-lab.rb', formula],
  ['scoop/craft-lab.json', JSON.stringify(manifest, null, 2) + '\n'],
]) {
  const file = path.join(CRAFT_LAB_ROOT, 'packaging', relative);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, contents);
  console.log(`Generated packaging/${relative} (${version})`);
}
