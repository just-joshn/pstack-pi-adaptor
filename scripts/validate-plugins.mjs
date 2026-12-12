#!/usr/bin/env node

// Port of cursor/plugins scripts/validate-plugins.mjs. The root package.json's `pi` field is this repository's
// marketplace: Pi installs a git source from the repository root, so the root points Pi at the plugin tree's skills.
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const loadJSON = (path) => JSON.parse(readFileSync(path, "utf-8"));
let errors = 0;

function fail(message) {
	console.error(`ERROR: ${message}`);
	errors++;
}

// 1. Validate the marketplace
const marketplace = loadJSON(resolve(root, "package.json")).pi ?? {};
const unexpected = Object.keys(marketplace).filter((key) => key !== "skills");
if (unexpected.length > 0) fail(`package.json: pi lists ${unexpected.join(", ")}, but a plugin tree ships only skills`);
const sources = (marketplace.skills ?? []).map((path) => posix.dirname(path));
if (sources.length === 0) fail("package.json: pi.skills lists no plugin tree");

// 2. Validate each plugin
for (const source of sources) {
	const pluginDir = resolve(root, source);
	if (!existsSync(pluginDir)) {
		fail(`Plugin "${source}": source directory does not exist`);
		continue;
	}
	if (!existsSync(resolve(pluginDir, "skills")) || !statSync(resolve(pluginDir, "skills")).isDirectory()) {
		fail(`Plugin "${source}": missing skills/`);
	}
	const manifestPath = resolve(pluginDir, "package.json");
	if (!existsSync(manifestPath)) {
		fail(`Plugin "${source}": missing package.json`);
		continue;
	}
	const manifest = loadJSON(manifestPath);
	if (typeof manifest.name !== "string" || manifest.name === "") fail(`Plugin "${source}": package.json has no name`);
	// Pi loads a package's resources from its package.json `pi` field, as Claude Code loads .claude-plugin/plugin.json.
	if (JSON.stringify(manifest.pi) !== JSON.stringify({ skills: ["./skills"] }))
		fail(`Plugin "${source}": package.json's pi field should be { "skills": ["./skills"] }`);

	const versions = ["package.json", "plugin.json"]
		.map((path) => resolve(pluginDir, path))
		.filter((path) => existsSync(path))
		.map((path) => ({ path, name: loadJSON(path).name, version: loadJSON(path).version }));
	if (new Set(versions.map(({ name }) => name)).size > 1 || new Set(versions.map(({ version }) => version)).size > 1) {
		fail(`Plugin "${source}": manifest names or versions differ:`);
		for (const { path, name, version } of versions)
			console.error(`  ${path.slice(root.length + 1)}: ${name} ${version}`);
	}
}

// 3. Report results
if (errors > 0) {
	console.error(`\nValidation failed with ${errors} error(s).`);
	process.exit(1);
}
console.log("All plugins validated successfully.");
