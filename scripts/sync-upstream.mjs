#!/usr/bin/env node

// Vendor only pstack/ and cursor-team-kit/ from cursor/plugins at one commit, then regenerate the Pi tree.
//   node scripts/sync-upstream.mjs [<commit>|main]   update upstream/ and harness/
//   node scripts/sync-upstream.mjs --check           fail if upstream/ or harness/ is out of date
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const SOURCE = join(ROOT, "upstream", "source.json");
const source = JSON.parse(readFileSync(SOURCE, "utf8"));
const check = process.argv.includes("--check");
const ref = check ? source.commit : (process.argv[2] ?? "main");

const clone = mkdtempSync(join(tmpdir(), "cursor-plugins-"));
process.on("exit", () => rmSync(clone, { recursive: true, force: true }));
const git = (...args) => execFileSync("git", ["-C", clone, ...args], { encoding: "utf8" }).trim();
git("init", "-q");
git("remote", "add", "origin", source.repository);
// The Claude Code tree is checked out so the generator can compare against it. It is never vendored.
git("sparse-checkout", "set", "--no-cone", ...source.paths.map((path) => `/${path}/`), "/harness/pstack/claude-code/");
git("fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", ref);
git("checkout", "-q", "FETCH_HEAD");
const commit = git("rev-parse", "HEAD");

function files(dir) {
	const walk = (path) =>
		statSync(path).isDirectory() ? readdirSync(path).flatMap((name) => walk(join(path, name))) : [path];
	return new Map(
		walk(dir).map((path) => [relative(dir, path), { bytes: readFileSync(path), mode: statSync(path).mode & 0o111 }]),
	);
}

if (check) {
	const drift = source.paths.flatMap((path) => {
		const [want, have] = [
			files(join(clone, path)),
			existsSync(join(ROOT, "upstream", path)) ? files(join(ROOT, "upstream", path)) : new Map(),
		];
		return [...new Set([...want.keys(), ...have.keys()])]
			.filter((name) => {
				const [a, b] = [want.get(name), have.get(name)];
				return !a || !b || !a.bytes.equals(b.bytes) || a.mode !== b.mode;
			})
			.map((name) => `upstream/${path}/${name}`);
	});
	for (const path of drift.slice(0, 20)) console.log(path);
	if (drift.length > 0) {
		console.log(
			`upstream/ differs from ${source.repository} at ${commit}. Run \`node scripts/sync-upstream.mjs ${commit}\`.`,
		);
		process.exit(1);
	}
	console.log(`upstream/ matches ${source.repository} at ${commit}.`);
	generate("--check");
} else {
	for (const path of source.paths) {
		rmSync(join(ROOT, "upstream", path), { recursive: true, force: true });
		cpSync(join(clone, path), join(ROOT, "upstream", path), { recursive: true });
	}
	writeFileSync(SOURCE, `${JSON.stringify({ ...source, commit }, null, "\t")}\n`);
	generate();
	console.log(`Vendored ${source.paths.join(" and ")} from ${source.repository} at ${commit}.`);
}

// Regenerate, or check, against upstream's Claude Code tree, which the generator alone cannot see.
function generate(...args) {
	const generator = join(ROOT, "scripts", "generate-pstack-harness-trees.mjs");
	const tree = join(clone, "harness/pstack/claude-code");
	const { status } = spawnSync(process.execPath, [generator, ...args, "--upstream-tree", tree], { stdio: "inherit" });
	if (status !== 0) process.exit(status ?? 1);
}
