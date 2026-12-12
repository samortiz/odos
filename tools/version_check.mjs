// Warns, after a build, when the game has changed since its version number was set: such a build
// must not be published (docs/architecture.md, Releases and save migrations). It only warns; the
// build stands. Run by npm after `npm run build` (postbuild).
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
/** What goes into a build. */
const GAME = ["src", "public", "index.html"];

const git = (...args) =>
  execFileSync("git", args, { cwd: ROOT, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], maxBuffer: 1 << 26 }).trim();
const tryGit = (...args) => {
  try { return git(...args); } catch { return ""; }
};

/** The commit this version was released at: its tag, or else the commit that set the number.
 *  Empty when the number was changed and is not committed yet (a new version). */
function releasedAt(version) {
  const tag = tryGit("rev-parse", "--verify", "--quiet", `refs/tags/v${version}^{commit}`);
  if (tag) return tag;
  if (JSON.parse(git("show", "HEAD:./package.json")).version !== version) return "";
  return git("log", "-1", "--format=%H", "-G", '^  "version":', "--", "package.json");
}

try {
  const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
  const base = releasedAt(version);
  const changed = base && (git("diff", "--name-only", base, "--", ...GAME)
    || git("ls-files", "--others", "--exclude-standard", "--", ...GAME));
  if (changed) {
    const [major, minor, patch] = version.split(".").map(Number);
    const text = `
WARNING: the game has changed since version ${version} was set, but the version number has not.
Don't publish this build: players' saves may be lost.

To bump the version number, run one of these, then build again:
  npm version patch --no-git-tag-version   # ${major}.${minor}.${patch + 1}
  npm version minor --no-git-tag-version   # ${major}.${minor + 1}.0
  npm version major --no-git-tag-version   # ${major + 1}.0.0

Before publishing, write the save migration if one is needed:
docs/architecture.md, "Releases and save migrations".
`;
    console.warn(process.stderr.isTTY ? `\x1b[33m${text}\x1b[0m` : text);
  }
} catch (err) {
  console.warn(`Could not check the version number against git: ${err.message}`);
}
