#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import {
	chmodSync,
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
import { dirname, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";

// Port of cursor/plugins scripts/generate-pstack-harness-trees.mjs. Downloads upstream's pstack/ and its Claude Code tree
// into a temporary directory, lays this repository's src/ over pstack/, and generates the Pi tree from the result.
//   node scripts/generate-pstack-harness-trees.mjs [--ref <commit|branch>]   generate from main, or from --ref
//   node scripts/generate-pstack-harness-trees.mjs --check [--ref ...]       fail if harness/ differs from what the
//                                                                            commit in package.json generates
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const MANIFEST = join(ROOT, "package.json");
const manifest = JSON.parse(readFileSync(MANIFEST, "utf8"));
const { values } = parseArgs({ options: { check: { type: "boolean" }, ref: { type: "string" } } });
const GITHUB = "https://github.com/cursor/plugins";
const UPSTREAM_TREE = "harness/pstack/claude-code";

const SOURCE = mkdtempSync(join(tmpdir(), "cursor-plugins-"));
process.on("exit", () => rmSync(SOURCE, { recursive: true, force: true }));
const git = (...args) => execFileSync("git", ["-C", SOURCE, ...args], { encoding: "utf8" }).trim();
git("init", "-q");
git("remote", "add", "origin", GITHUB);
git("sparse-checkout", "set", "--no-cone", "/pstack/", `/${UPSTREAM_TREE}/`);
git("fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", values.ref ?? (values.check ? manifest.upstream.commit : "main"));
git("checkout", "-q", "FETCH_HEAD");
const COMMIT = git("rev-parse", "HEAD");
const PSTACK = join(SOURCE, "pstack");

// src/ holds this repository's files, laid out as in pstack/: the Pi adapter and four skills kept from the retired
// cursor-team-kit plugin. They go beside upstream's files and never replace one.
const SRC = join(ROOT, "src");
const OURS = [];
(function overlay(dir) {
	for (const name of readdirSync(dir)) {
		const path = join(dir, name);
		if (statSync(path).isDirectory()) {
			overlay(path);
			continue;
		}
		const target = join(PSTACK, relative(SRC, path));
		if (existsSync(target)) throw new Error(`Upstream pstack/ now has ${relative(SRC, path)}, which src/ also has`);
		mkdirSync(dirname(target), { recursive: true });
		cpSync(path, target);
		OURS.push(relative(SRC, path));
	}
})(SRC);

const OUT = join(ROOT, "harness");
const TREE = "pi";
const ADAPTER = "docs/harness/pi.md";
const UPSTREAM_ADAPTER = "docs/harness/claude-code.md";
const GUIDE = "docs/guide";
const COMMAND = "node scripts/generate-pstack-harness-trees.mjs";
const LINK = /\]\(([^)\s]+)\)/g;
const UPSTREAM_NOTICE =
	`In Claude Code, read [the Claude Code adapter](../../${UPSTREAM_ADAPTER}) once per session before you follow this skill. ` +
	"It maps the Cursor names in pstack skills to Claude Code.";
const NOTICE = UPSTREAM_NOTICE.replaceAll("Claude Code", "Pi").replace(UPSTREAM_ADAPTER, ADAPTER);
const PACKAGE = "git:github.com/just-joshn/pstack-pi-adaptor";
const INSTALL = `pi install ${PACKAGE}`;
const REPOSITORY = "https://github.com/just-joshn/pstack-pi-adaptor";
// Upstream writes Claude Code's install and setup notes into these shared passages. The Pi tree carries Pi's in their place.
const HOST_TEXT = [
	{
		path: "README.md",
		claude: /^in claude code:\n[\s\S]*?^claude code installs a generated copy[^\n]*\n/m,
		pi: `in pi:

\`\`\`bash
${INSTALL}
\`\`\`

to update pstack, run \`pi update ${PACKAGE}\`.

pi runs a skill as \`/skill:<name>\`, so \`/poteto-mode\` is \`/skill:poteto-mode\`. the [pi adapter](./${ADAPTER}) maps every other cursor name. in pi, \`/skill:setup-pstack\` writes your model choices to \`~/.pi/agent/pstack-models.md\`, and a step that needs a cursor-only feature, such as bugbot or automations, is skipped with a one-line note.

pi installs a generated copy of pstack, including this readme and the guide, from [\`harness/pstack/pi/\`](${REPOSITORY}/tree/main/harness/pstack/pi) in [pstack-pi-adaptor](${REPOSITORY}). to change the pi copy, edit that repository's \`src/\` or generator, run \`${COMMAND}\` from its root, and commit the result. ci fails while the generated copy is out of date.
`,
	},
	{
		path: `${GUIDE}/01-setup.md`,
		claude: /^In Claude Code, run [^\n]*\n/m,
		pi: `In Pi, run \`${INSTALL}\`. Pi runs a skill as \`/skill:<name>\`, so each command in this guide is \`/skill:<name>\` there, such as \`/skill:setup-pstack\`, which writes its model rule to \`~/.pi/agent/pstack-models.md\`. The [Pi adapter](../harness/pi.md) covers the other differences.\n`,
	},
	{
		path: "skills/poteto-help/SKILL.md",
		claude: /^pstack is built for Cursor, and it also installs in Claude Code [^\n]*\n/m,
		pi: `pstack is built for Cursor, and it also installs in Pi with \`${INSTALL}\`. There, each command runs as \`/skill:<name>\`, such as \`/skill:poteto-mode\`. The [Pi adapter](../../${ADAPTER}) maps the Cursor names, and a step that needs a Cursor-only feature, such as Bugbot or Automations, is skipped with a one-line note.\n`,
	},
];

function hostText(path, text) {
	for (const passage of HOST_TEXT.filter((passage) => passage.path === path)) {
		if (text.match(new RegExp(passage.claude.source, "gm"))?.length !== 1)
			throw new Error(`${path}: expected one Claude Code passage matching ${passage.claude}`);
		text = text.replace(passage.claude, passage.pi);
	}
	return text;
}

const README = (plugin, uses, notes) => `# ${plugin} harness tree

This folder is generated from \`${plugin}/\`, downloaded from [cursor/plugins@${COMMIT.slice(0, 7)}](${GITHUB}/tree/${COMMIT}/${plugin}), with this repository's \`src/\` laid over it. It uses ${uses}. Do not edit it by hand.

Pi installs \`${TREE}/\`. ${notes} A relative link to a ${plugin} file that the tree leaves out points at that file on GitHub at that commit instead.

Run \`${COMMAND}\` from the repository root after editing \`src/\`, or to pick up upstream's latest \`main\`, and commit the result.
`;

// Each plugin's tree: what it copies, where its manifest is, and the host passages it replaces.
const PLUGINS = [
	{
		name: "pstack",
		copies: ["skills", "agents", GUIDE, ADAPTER, "README.md"],
		manifest: "plugin.json",
		hostText: HOST_TEXT,
		readme: README(
			"pstack",
			`\`pstack/skills\`, \`pstack/agents\`, \`pstack/${GUIDE}\`, \`pstack/${ADAPTER}\`, \`pstack/README.md\`, \`pstack/LICENSE\`, and \`pstack/plugin.json\``,
			`The tree leaves out the rest of upstream's \`pstack/\`, such as \`pstack/automations\`, \`pstack/assets\`, and \`pstack/${UPSTREAM_ADAPTER}\`. Its \`control-cli\`, \`control-ui\`, \`deslop\`, and \`verify-this\` skills come from this repository's \`src/skills/\`, kept from the retired cursor-team-kit plugin.`,
		),
	},
];

const TERMS = [
	{ key: "`Task`", re: /`Task`|\bTask (tool|subagent|call)/ },
	{ key: "`AskQuestion`", re: /AskQuestion/ },
	{ key: "todolist", re: /\btodo ?list\b/i },
	{ key: "generalPurpose", re: /generalPurpose/ },
	{ key: "poteto-agent", re: /poteto-agent/ },
	{ key: "comment-sicko", re: /comment-sicko/ },
	{ key: "`readonly: true`", re: /readonly: (true|false)|readonly\/Ask/ },
	{ key: '`environment: "cloud"`', re: /environment: "(cloud|local)"/ },
	{ key: "cloud_base_branch", re: /cloud_base_branch/ },
	{ key: "`run_in_background: true`", re: /run_in_background/ },
	{ key: "`resume`", re: /`resume`/ },
	{ key: "`file_attachments`", re: /file_attachments/ },
	{ key: "claude-", re: /\bclaude-[a-z]+-\d/ },
	{ key: "grok-", re: /\bgrok-\d/ },
	{ key: "gpt-", re: /\bgpt-\d/ },
	{ key: "inherit-parent", re: /inherit-parent/ },
	{ key: "pstack-models.mdc", re: /pstack-models\.mdc/ },
	{ key: ".cursor/skills/", re: /\.cursor\/skills/ },
	{ key: "~/.cursor/plugins/", re: /\.cursor\/plugins|\.cursor-plugin/ },
	{ key: ".cursor/rules/", re: /\.cursor\/rules|always-applied rule/ },
	{ key: "agent-transcripts", re: /agent-transcripts|\.cursor\/projects/ },
	{
		key: "Cursor-only features",
		re: /Bugbot|Cursor [Aa]utomation|cursor\.(sh|com)\/automations|[Cc]loud [Aa]gent|built-in PR tool/,
	},
];
const ROUTE_KEY = "Run another pstack skill";
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const adapter = readFileSync(join(PSTACK, ADAPTER), "utf8");
const upstreamAdapter = readFileSync(join(PSTACK, UPSTREAM_ADAPTER), "utf8");

function walk(dir) {
	return readdirSync(dir).flatMap((name) => {
		if (name === ".DS_Store" || name === "node_modules") return [];
		const path = join(dir, name);
		return statSync(path).isDirectory() ? walk(path) : [path];
	});
}

function file(path) {
	return { bytes: readFileSync(path), executable: (statSync(path).mode & 0o111) !== 0 };
}

function has(files, path) {
	return files.has(path) || [...files.keys()].some((key) => key.startsWith(`${path}/`));
}

// The headings and Cursor column of an adapter, with the host's name removed.
function outline(text, host) {
	return text
		.split("\n")
		.filter((line) => /^#+ /.test(line) || (/^\| /.test(line) && !/^\| -/.test(line)))
		.map((line) => (line.startsWith("#") ? line : line.split(" | ")[0]).replaceAll(host, "<host>"));
}

const problems = [];
// The Pi adapter maps exactly the Cursor names that the Claude Code adapter maps, in the same sections and order.
const [want, have] = [outline(upstreamAdapter, "Claude Code"), outline(adapter, "Pi")];
for (let i = 0; i < Math.max(want.length, have.length); i++) {
	if (want[i] !== have[i]) {
		problems.push(
			`Pi adapter line ${JSON.stringify(have[i])} should be ${JSON.stringify(want[i])}, as in claude-code.md`,
		);
		break;
	}
}

function build(plugin) {
	const source = PSTACK;
	const SKILLS = join(source, "skills");
	const skills = readdirSync(SKILLS).filter((name) => existsSync(join(SKILLS, name, "SKILL.md")));

	function classify(skill) {
		const dir = join(SKILLS, skill);
		const others = skills.filter((name) => name !== skill).join("|");
		const route = new RegExp(`the \\*\\*(?<bold>${others})\\*\\* skill|\`/(?<command>${others})\``, "g");
		const linksToSkill = (line, name) => line.includes(`(../${name}/`);
		const namesBareSkill = (line) =>
			[...line.matchAll(route)].some(({ groups }) => !linksToSkill(line, groups.bold ?? groups.command));
		const usesCursorNames = new Set();
		for (const path of walk(dir).filter((path) => path.endsWith(".md"))) {
			const text = readFileSync(path, "utf8");
			for (const term of TERMS) if (term.re.test(text)) usesCursorNames.add(term.key);
			if (text.split("\n").some(namesBareSkill)) usesCursorNames.add(ROUTE_KEY);
		}
		const text = readFileSync(join(dir, "SKILL.md"), "utf8");
		const wrap = usesCursorNames.size > 0 && /^# /m.test(text);
		return { usesCursorNames, wrap };
	}

	const classes = new Map(skills.map((skill) => [skill, classify(skill)]));
	const users = new Map();
	for (const [skill, { usesCursorNames, wrap }] of classes) {
		const at = `${plugin.name}/skills/${skill}`;
		if (usesCursorNames.size > 0 && !wrap) problems.push(`${at}/SKILL.md uses Cursor names but has no H1`);
		for (const key of usesCursorNames) users.set(key, [...(users.get(key) ?? []), skill]);
		// Pi lists a skill by its frontmatter `name` and runs it as `/skill:<name>`. The Agent Skills spec limits both to SKILL_NAME.
		const frontmatter =
			readFileSync(join(SKILLS, skill, "SKILL.md"), "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
		const name = frontmatter
			.match(/^name:(.*)$/m)?.[1]
			.trim()
			.replace(/^(["'])(.*)\1$/, "$2");
		if (name !== skill)
			problems.push(`${at}/SKILL.md has name ${JSON.stringify(name ?? "")}, not its folder name ${skill}`);
		if (!SKILL_NAME.test(skill) || skill.length > 64)
			problems.push(`${at} is not lowercase words joined by hyphens, at most 64 characters`);
	}
	for (const [key, using] of users) {
		if (!adapter.includes(key))
			problems.push(`Pi adapter has no row for ${key}, used by ${plugin.name}'s ${using.join(", ")}`);
	}

	// The plugin-relative path that a relative link in `from` points at, if that path exists.
	function resolve(from, href) {
		const target = href.replace(/[#?].*/, "");
		if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) return undefined;
		const path = posix.join(posix.dirname(from), target).replace(/\/$/, "");
		return existsSync(join(source, path)) ? path : undefined;
	}

	// Skills read the adapter, the guide, and the README at runtime, so Pi never fetches them.
	const files = new Map(
		plugin.copies.flatMap((path) => {
			const from = join(path === ADAPTER ? PSTACK : source, path);
			return (statSync(from).isDirectory() ? walk(from) : [from]).map((full) => [
				relative(path === ADAPTER ? PSTACK : source, full),
				file(full),
			]);
		}),
	);
	if (!files.has(ADAPTER)) files.set(ADAPTER, file(join(PSTACK, ADAPTER)));
	for (const { path } of plugin.hostText)
		files.get(path).bytes = Buffer.from(hostText(path, files.get(path).bytes.toString("utf8")));
	for (const [skill, { wrap }] of classes) {
		const path = `skills/${skill}/SKILL.md`;
		const text = files.get(path).bytes.toString("utf8");
		if (wrap) files.get(path).bytes = Buffer.from(text.replace(/^(# .*)\n+/m, `$1\n\n${NOTICE}\n\n`));
	}
	files.set("LICENSE", file(join(source, "LICENSE")));
	for (const manifest of ["plugin.json", "package.json"]) files.set(manifest, file(join(source, plugin.manifest)));
	for (const [path, entry] of files) {
		if (!path.endsWith(".md")) continue;
		const text = entry.bytes.toString("utf8").replace(LINK, (link, href) => {
			const target = resolve(path, href);
			if (!target || target.split("/")[0] === ".." || has(files, target)) return link;
			const kind = statSync(join(source, target)).isDirectory() ? "tree" : "blob";
			return `](${GITHUB}/${kind}/${COMMIT}/${plugin.name}/${target}${href.slice(href.search(/[#?]|$/))})`;
		});
		entry.bytes = Buffer.from(text);
	}

	// Pi installs only the tree, so a relative link that works from the plugin has to work inside the tree too.
	// Links to plugin files that the tree leaves out already point at GitHub, so a failure here is a link that leaves the plugin.
	for (const [path, entry] of files) {
		if (!path.endsWith(".md")) continue;
		for (const [, href] of entry.bytes.toString("utf8").matchAll(LINK)) {
			const target = resolve(path, href);
			if (target && !has(files, target))
				problems.push(`harness/${plugin.name}/${TREE}/${path} links to ${href}, which is not in the tree`);
		}
	}
	return { files, skills, wrapped: [...classes.values()].filter(({ wrap }) => wrap).length };
}

const trees = new Map(PLUGINS.map((plugin) => [plugin.name, build(plugin)]));
for (const problem of problems) console.log(`FAIL ${problem}`);
if (problems.length > 0) process.exit(1);

const rendered = new Map();
for (const plugin of PLUGINS) {
	rendered.set(`${plugin.name}/README.md`, { bytes: Buffer.from(plugin.readme), executable: false });
	for (const [path, entry] of trees.get(plugin.name).files) rendered.set(`${plugin.name}/${TREE}/${path}`, entry);
}

// Apart from the adapter, the pstack Pi tree is upstream's Claude Code tree with the host's name changed. Its manifest and
// adapter take the Claude Code ones' places, and links to the Claude Code adapter, which the Pi tree leaves out, point at GitHub.
{
	const files = trees.get("pstack").files;
	const HOST_PATHS = { ".claude-plugin/plugin.json": "package.json", [UPSTREAM_ADAPTER]: ADAPTER };
	const upstream = new Map(
		walk(join(SOURCE, UPSTREAM_TREE)).map((path) => {
			const name = relative(join(SOURCE, UPSTREAM_TREE), path);
			return [HOST_PATHS[name] ?? name, { name, ...file(path) }];
		}),
	);
	// Upstream links omitted files to `main`. This tree links them to COMMIT, which is what `main` was when it was pinned.
	const pinned = (text) =>
		text
			.replaceAll(`${GITHUB}/blob/${COMMIT}/`, `${GITHUB}/blob/main/`)
			.replaceAll(`${GITHUB}/tree/${COMMIT}/`, `${GITHUB}/tree/main/`);
	function port(path, text) {
		return hostText(path, text)
			.replace(UPSTREAM_NOTICE, NOTICE)
			.replace(LINK, (link, href) => {
				if (posix.join(posix.dirname(path), href.replace(/[#?].*/, "")) !== UPSTREAM_ADAPTER) return link;
				return `](${GITHUB}/blob/main/pstack/${UPSTREAM_ADAPTER}${href.slice(href.search(/[#?]|$/))})`;
			});
	}
	const unported = [...new Set([...upstream.keys(), ...files.keys()])].sort().filter((path) => {
		if (OURS.includes(path)) return false;
		const [want, have] = [upstream.get(path), files.get(path)];
		if (!want || !have || want.executable !== have.executable) return true;
		if (path === ADAPTER) return false;
		if (!path.endsWith(".md")) return !want.bytes.equals(have.bytes);
		return port(path, want.bytes.toString("utf8")) !== pinned(have.bytes.toString("utf8"));
	});
	for (const path of unported)
		console.log(
			`FAIL harness/pstack/${TREE}/${path} differs from ${UPSTREAM_TREE}/${upstream.get(path)?.name ?? path}`,
		);
	if (unported.length > 0) process.exit(1);
}

if (values.check) {
	const onDisk = new Map(existsSync(OUT) ? walk(OUT).map((path) => [relative(OUT, path), file(path)]) : []);
	const drifted = [...new Set([...rendered.keys(), ...onDisk.keys()])].sort().filter((path) => {
		const [want, have] = [rendered.get(path), onDisk.get(path)];
		return !want || !have || !want.bytes.equals(have.bytes) || want.executable !== have.executable;
	});
	for (const path of drifted.slice(0, 20)) console.log(`harness/${path}`);
	if (drifted.length > 0) {
		console.log(`harness/ is out of date. Run \`${COMMAND}\` and commit the result.`);
		process.exit(1);
	}
	console.log("harness/ is up to date.");
} else {
	rmSync(OUT, { recursive: true, force: true });
	for (const [path, { bytes, executable }] of rendered) {
		mkdirSync(dirname(join(OUT, path)), { recursive: true });
		writeFileSync(join(OUT, path), bytes);
		chmodSync(join(OUT, path), executable ? 0o755 : 0o644);
	}
	manifest.upstream = { repository: GITHUB, commit: COMMIT };
	writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, "\t")}\n`);
	for (const [name, { skills, wrapped }] of trees)
		console.log(`${name}: ${skills.length} skills, ${wrapped} SKILL.md files with the adapter line`);
}
