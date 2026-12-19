class CraftLab < Formula
  desc "A local-first design context and research workbench for people and AI agents."
  homepage "https://craftlab.conteman.com"
  url "https://registry.npmjs.org/craft-lab/-/craft-lab-0.21.0.tgz"
  # SHA-256 pending npm publication; regenerate with --tarball.
  license "MIT"

  depends_on "node@22"

  def install
    node = Formula["node@22"].opt_bin
    ENV.prepend_path "PATH", node
    system "npm", "install", *std_npm_args(ignore_scripts: false)
    inreplace libexec/"lib/node_modules/craft-lab/bin/craft-lab.mjs", "#!/usr/bin/env node", "#!#{node}/node"
    bin.install_symlink libexec/"bin/craft-lab"
  end

  test do
    assert_equal version.to_s, shell_output("#{bin}/craft-lab --version").strip
    system bin/"craft-lab", "init-demo", "--dir", testpath/"studies"
    assert_predicate testpath/"studies/starter-showcase/manifest.json", :exist?
  end
end
