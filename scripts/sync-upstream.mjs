#!/usr/bin/env node

// Copy only pstack/ and cursor-team-kit/ from cursor/plugins at one commit, then regenerate the Pi tree.
// package.json's `upstream` records the repository, the commit, the copied folders, and this repository's own files
// inside them, which a sync keeps.
//   node scripts/sync-upstream.mjs [<commit>|main]   update pstack/, cursor-team-kit/, and harness/
//   node scripts/sync-upstream.mjs --check           fail if any of them is out of date
import { execFileSync, spawnSync } from "node:child_process";
import {
	cpSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST = join(ROOT, "package.json");
const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
const { repository, paths, ours } = manifest.upstream;
const check = process.argv.includes("--check");
const ref = check ? manifest.upstream.commit : (process.argv[2] ?? "main");

const clone = mkdtempSync(join(tmpdir(), "cursor-plugins-"));
process.on("exit", () => rmSync(clone, { recursive: true, force: true }));
const git = (...args) => execFileSync("git", ["-C", clone, ...args], { encoding: "utf8" }).trim();
git("init", "-q");
git("remote", "add", "origin", repository);
// The Claude Code tree is checked out so the generator can compare against it. It is never copied.
git("sparse-checkout", "set", "--no-cone", ...paths.map((path) => `/${path}/`), "/harness/pstack/claude-code/");
git("fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", ref);
git("checkout", "-q", "FETCH_HEAD");
const commit = git("rev-parse", "HEAD");

const clash = ours.filter((path) => existsSync(join(clone, path)));
if (clash.length > 0) throw new Error(`Upstream now has ${clash.join(", ")}, which this repository owns`);

function files(root, path) {
	const walk = (file) =>
		statSync(file).isDirectory() ? readdirSync(file).flatMap((name) => walk(join(file, name))) : [file];
	const dir = join(root, path);
	if (!existsSync(dir)) return new Map();
	return new Map(
		walk(dir)
			.map((file) => relative(root, file))
			.filter((file) => !ours.includes(file))
			.map((file) => [
				file,
				{ bytes: readFileSync(join(root, file)), mode: statSync(join(root, file)).mode & 0o111 },
			]),
	);
}

if (check) {
	const drift = paths.flatMap((path) => {
		const [want, have] = [files(clone, path), files(ROOT, path)];
		return [...new Set([...want.keys(), ...have.keys()])].filter((file) => {
			const [a, b] = [want.get(file), have.get(file)];
			return !a || !b || !a.bytes.equals(b.bytes) || a.mode !== b.mode;
		});
	});
	for (const file of drift.slice(0, 20)) console.log(file);
	if (drift.length > 0) {
		console.log(
			`${paths.join(" or ")} differs from ${repository} at ${commit}. Run \`node scripts/sync-upstream.mjs ${commit}\`.`,
		);
		process.exit(1);
	}
	console.log(`${paths.join(" and ")} match ${repository} at ${commit}.`);
	generate("--check");
} else {
	const kept = new Map(ours.map((path) => [path, readFileSync(join(ROOT, path))]));
	for (const path of paths) {
		rmSync(join(ROOT, path), { recursive: true, force: true });
		cpSync(join(clone, path), join(ROOT, path), { recursive: true });
	}
	for (const [path, bytes] of kept) {
		mkdirSync(dirname(join(ROOT, path)), { recursive: true });
		writeFileSync(join(ROOT, path), bytes);
	}
	manifest.upstream.commit = commit;
	writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, "\t")}\n`);
	generate();
	console.log(`Copied ${paths.join(" and ")} from ${repository} at ${commit}.`);
}

// Regenerate, or check, against upstream's Claude Code tree, which the generator alone cannot see.
function generate(...args) {
	const generator = join(ROOT, "scripts", "generate-pstack-harness-trees.mjs");
	const tree = join(clone, "harness/pstack/claude-code");
	const { status } = spawnSync(process.execPath, [generator, ...args, "--upstream-tree", tree], { stdio: "inherit" });
	if (status !== 0) process.exit(status ?? 1);
}
