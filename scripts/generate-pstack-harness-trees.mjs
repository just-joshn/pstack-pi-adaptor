#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, posix, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const GITHUB = "https://github.com/cursor/plugins";
// Download pstack/ from cursor/plugins main to a temporary directory.
const DOWNLOAD = mkdtempSync(join(tmpdir(), "pstack-"));
process.on("exit", () => rmSync(DOWNLOAD, { recursive: true, force: true }));
const archive = await fetch("https://codeload.github.com/cursor/plugins/tar.gz/refs/heads/main");
if (!archive.ok) throw new Error(`Downloading cursor/plugins main failed: HTTP ${archive.status}`);
execFileSync("tar", ["-xzf", "-", "-C", DOWNLOAD, "--strip-components", "1", "plugins-main/pstack"], {
  input: Buffer.from(await archive.arrayBuffer()),
});
const PSTACK = join(DOWNLOAD, "pstack");
const SKILLS = join(PSTACK, "skills");
const OUT = join(ROOT, "harness", "pstack");
const TREE = "pi";
// The Pi tree files this repository writes by hand: the Pi adapter and the skills kept from cursor-team-kit.
// The generator adds them to the download, so they go through the same checks, and never rewrites them.
const HAND_WRITTEN = ["docs/harness/pi.md", "skills/control-cli", "skills/control-ui", "skills/deslop", "skills/verify-this"];
const handWritten = HAND_WRITTEN.flatMap((path) => {
  const full = join(OUT, TREE, path);
  return statSync(full).isDirectory() ? walk(full).map((file) => relative(join(OUT, TREE), file)) : [path];
});
for (const path of handWritten) {
  const target = join(PSTACK, path);
  if (existsSync(target)) throw new Error(`pstack/${path} exists upstream and in harness/pstack/${TREE}/`);
  mkdirSync(dirname(target), { recursive: true });
  cpSync(join(OUT, TREE, path), target);
}
const ADAPTER = "docs/harness/pi.md";
const GUIDE = "docs/guide";
const COMMAND = "node scripts/generate-pstack-harness-trees.mjs";
const PACKAGE = "git:github.com/just-joshn/pstack-pi-adaptor";
const REPOSITORY = "https://github.com/just-joshn/pstack-pi-adaptor";
// Upstream writes Claude Code's install and setup notes into these pstack/ passages, because Claude Code installs its
// tree. This repository cannot edit pstack/, so the Pi tree carries Pi's notes in their place.
const HOST_TEXT = [
  {
    path: "README.md",
    claude: /^in claude code:\n[\s\S]*?^claude code installs a generated copy[^\n]*\n/m,
    pi: `in pi:

\`\`\`bash
pi install ${PACKAGE}
\`\`\`

to update pstack, run \`pi update ${PACKAGE}\`.

pi runs a skill as \`/skill:<name>\`, so \`/poteto-mode\` is \`/skill:poteto-mode\`. the [pi adapter](./docs/harness/pi.md) maps every other cursor name. in pi, \`/skill:setup-pstack\` writes your model choices to \`~/.pi/agent/pstack-models.md\`, and a step that needs a cursor-only feature, such as bugbot or automations, is skipped with a one-line note.

pi installs a generated copy of pstack, including this readme and the guide, from [\`harness/pstack/pi/\`](${REPOSITORY}/tree/main/harness/pstack/pi) in [pstack-pi-adaptor](${REPOSITORY}). after you change its hand-written files or its generator, run \`${COMMAND}\` from its root and commit the result. ci fails while the generated copy is out of date.
`,
  },
  {
    path: "docs/guide/01-setup.md",
    claude: /^In Claude Code, run [^\n]*\n/m,
    pi: `In Pi, run \`pi install ${PACKAGE}\`. Pi runs a skill as \`/skill:<name>\`, so each command in this guide is \`/skill:<name>\` there, such as \`/skill:setup-pstack\`, which writes its model rule to \`~/.pi/agent/pstack-models.md\`. The [Pi adapter](../harness/pi.md) covers the other differences.\n`,
  },
  {
    path: "skills/poteto-help/SKILL.md",
    claude: /^pstack is built for Cursor, and it also installs in Claude Code [^\n]*\n/m,
    pi: `pstack is built for Cursor, and it also installs in Pi with \`pi install ${PACKAGE}\`. There, each command runs as \`/skill:<name>\`, such as \`/skill:poteto-mode\`. The [Pi adapter](../../docs/harness/pi.md) maps the Cursor names, and a step that needs a Cursor-only feature, such as Bugbot or Automations, is skipped with a one-line note.\n`,
  },
];
const LINK = /\]\(([^)\s]+)\)/g;
const README = `# pstack harness tree

This folder is generated from \`pstack/skills\`, \`pstack/agents\`, \`pstack/${GUIDE}\`, \`pstack/README.md\`, \`pstack/LICENSE\`, and \`pstack/plugin.json\` in [cursor/plugins](${GITHUB}/tree/main/pstack). This repository writes ${new Intl.ListFormat("en").format(HAND_WRITTEN.map((path) => `\`${TREE}/${path}\``))} by hand. Do not edit the other files by hand.

Pi installs \`${TREE}/\`. The tree leaves out the rest of \`pstack/\`, such as \`pstack/automations\`, \`pstack/assets\`, and \`pstack/docs/harness/claude-code.md\`. A relative link to a pstack file that the tree leaves out points at that file on GitHub \`main\` instead.

After editing a hand-written file, or to pick up pstack's latest \`main\`, run \`${COMMAND}\` from the repository root and commit the result.
`;

const TERMS = [
  { key: "`Task`", re: /`Task`|\bTask (tool|subagent|call)/ },
  { key: "`AskQuestion`", re: /AskQuestion/ },
  { key: "todolist", re: /\btodo ?list\b/i },
  { key: "generalPurpose", re: /generalPurpose/ },
  { key: "poteto-agent", re: /poteto-agent/ },
  { key: "comment-sicko", re: /comment-sicko/ },
  { key: "`readonly: true`", re: /readonly: (true|false)|readonly\/Ask/ },
  { key: "`environment: \"cloud\"`", re: /environment: "(cloud|local)"/ },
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
  { key: "Cursor-only features", re: /Bugbot|Cursor [Aa]utomation|cursor\.(sh|com)\/automations|[Cc]loud [Aa]gent|built-in PR tool/ },
];
const ROUTE_KEY = "Run another pstack skill";
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// The frontmatter fields Pi's skills docs list: the Agent Skills spec's fields and `disable-model-invocation`.
const FIELDS = ["name", "description", "license", "compatibility", "metadata", "allowed-tools", "disable-model-invocation"];

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (name === ".DS_Store" || name === "node_modules") return [];
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

// Remove the folders that removing stale files left empty.
function prune(dir) {
  for (const name of readdirSync(dir)) if (statSync(join(dir, name)).isDirectory()) prune(join(dir, name));
  if (readdirSync(dir).length === 0) rmSync(dir, { recursive: true });
}

function file(path) {
  return { bytes: readFileSync(path), executable: (statSync(path).mode & 0o111) !== 0 };
}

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
const problems = [];
const users = new Map();
for (const [skill, { usesCursorNames, wrap }] of classes) {
  if (usesCursorNames.size > 0 && !wrap) problems.push(`skills/${skill}/SKILL.md uses Cursor names but has no H1`);
  for (const key of usesCursorNames) users.set(key, [...(users.get(key) ?? []), skill]);
  // Pi runs a skill as `/skill:<name>` from its frontmatter `name`, while pstack's skills link each other by folder and
  // tell the user to type `/<folder>`, so the two must match. The Agent Skills spec limits both to SKILL_NAME.
  const frontmatter = readFileSync(join(SKILLS, skill, "SKILL.md"), "utf8").match(/^---\n([\s\S]*?)\n---/)?.[1] ?? "";
  const name = frontmatter.match(/^name:(.*)$/m)?.[1].trim().replace(/^(["'])(.*)\1$/, "$2");
  if (name !== skill) problems.push(`skills/${skill}/SKILL.md has name ${JSON.stringify(name ?? "")}, not its folder name ${skill}`);
  if (!SKILL_NAME.test(skill) || skill.length > 64) problems.push(`skills/${skill} is not lowercase words joined by hyphens, at most 64 characters`);
  // Pi skips a skill with no description and limits descriptions to 1024 characters.
  const description = frontmatter.match(/^description:(.*)$/m)?.[1].trim().replace(/^(["'])(.*)\1$/, "$2");
  if (!description) problems.push(`skills/${skill}/SKILL.md has no description, so Pi would not load it`);
  else if (description.length > 1024) problems.push(`skills/${skill}/SKILL.md has a description over 1024 characters`);
  // Pi registers every directory under skills/ that holds a SKILL.md, so a nested one would become a second skill.
  for (const path of walk(join(SKILLS, skill))) {
    if (path.endsWith("SKILL.md") && path !== join(SKILLS, skill, "SKILL.md"))
      problems.push(`${relative(PSTACK, path)} would load in Pi as its own skill`);
  }
}
// Pi also accepts loose Markdown files in skills/ as skills.
for (const name of readdirSync(SKILLS)) {
  if (statSync(join(SKILLS, name)).isFile() && name.endsWith(".md")) problems.push(`skills/${name} would load in Pi as a skill`);
}
const adapter = readFileSync(join(PSTACK, ADAPTER), "utf8");
for (const [key, using] of users) {
  if (!adapter.includes(key)) problems.push(`Pi adapter has no row for ${key}, used by ${using.join(", ")}`);
}
for (const problem of problems) console.log(`FAIL ${problem}`);
if (problems.length > 0) process.exit(1);

// The pstack-relative path that a relative link in `from` points at, if that path exists.
function resolve(from, href) {
  const target = href.replace(/[#?].*/, "");
  if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) return undefined;
  const path = posix.join(posix.dirname(from), target).replace(/\/$/, "");
  return existsSync(join(PSTACK, path)) ? path : undefined;
}

function has(files, path) {
  return files.has(path) || [...files.keys()].some((key) => key.startsWith(`${path}/`));
}

function render() {
  // Skills read the adapter, the guide, and the README at runtime, so Pi never fetches them.
  const copies = [
    ...walk(SKILLS),
    ...walk(join(PSTACK, "agents")),
    ...walk(join(PSTACK, GUIDE)),
    join(PSTACK, ADAPTER),
    join(PSTACK, "README.md"),
  ];
  const files = new Map(copies.map((path) => [relative(PSTACK, path), file(path)]));
  for (const { path, claude, pi } of HOST_TEXT) {
    const text = files.get(path).bytes.toString("utf8");
    if (text.match(new RegExp(claude.source, "gm"))?.length !== 1) throw new Error(`pstack/${path} no longer has one Claude Code passage matching ${claude}`);
    files.get(path).bytes = Buffer.from(text.replace(claude, pi));
  }
  const line =
    `In Pi, read [the Pi adapter](../../${ADAPTER}) once per session before you follow this skill. ` +
    "It maps the Cursor names in pstack skills to Pi.";
  // Pi ignores frontmatter keys outside FIELDS, such as Cursor's `icon`, `color`, and `paths`, so Pi's skills leave them out.
  const keepFields = (frontmatter) =>
    frontmatter
      .split(/^(?=[^\s-])/m)
      .filter((entry) => FIELDS.includes(entry.match(/^[^:]*/)[0]))
      .join("");
  for (const [skill, { wrap }] of classes) {
    const path = `skills/${skill}/SKILL.md`;
    let text = files.get(path).bytes.toString("utf8");
    text = text.replace(/^---\n([\s\S]*?\n)---\n/, (_, frontmatter) => `---\n${keepFields(frontmatter)}---\n`);
    if (wrap) text = text.replace(/^(# .*)\n+/m, `$1\n\n${line}\n\n`);
    files.get(path).bytes = Buffer.from(text);
  }
  files.set("LICENSE", file(join(PSTACK, "LICENSE")));
  // Claude Code reads plugin.json's format from .claude-plugin/plugin.json, so upstream copies plugin.json there. Pi reads
  // an npm package.json with a `pi` field, so derive one from plugin.json that points Pi at skills/.
  files.set("plugin.json", file(join(PSTACK, "plugin.json")));
  const { name, version, description, author, homepage, repository, license, keywords } = JSON.parse(
    readFileSync(join(PSTACK, "plugin.json"), "utf8"),
  );
  const pkg = { name, version, description, author, homepage, repository, license, keywords: [...keywords, "pi-package"], pi: { skills: ["./skills"] } };
  files.set("package.json", { bytes: Buffer.from(`${JSON.stringify(pkg, null, 2)}\n`), executable: false });
  for (const [path, entry] of files) {
    if (!path.endsWith(".md")) continue;
    const text = entry.bytes.toString("utf8").replace(LINK, (link, href) => {
      const target = resolve(path, href);
      if (!target || target.split("/")[0] === ".." || has(files, target)) return link;
      const kind = statSync(join(PSTACK, target)).isDirectory() ? "tree" : "blob";
      return `](${GITHUB}/${kind}/main/pstack/${target}${href.slice(href.search(/[#?]|$/))})`;
    });
    entry.bytes = Buffer.from(text);
  }
  return files;
}

// Pi installs only the tree, so a relative link that works from pstack/ has to work inside the tree too.
// Links to pstack files that the tree leaves out already point at GitHub, so a failure here is a link that leaves pstack/.
const files = render();
const rendered = new Map([["README.md", { bytes: Buffer.from(README), executable: false }]]);
const failures = [];
for (const [path, entry] of files) {
  rendered.set(`${TREE}/${path}`, entry);
  if (!path.endsWith(".md")) continue;
  for (const [, href] of entry.bytes.toString("utf8").matchAll(LINK)) {
    const target = resolve(path, href);
    if (target && !has(files, target)) failures.push(`harness/pstack/${TREE}/${path} links to ${href}, which is not in the tree`);
  }
}
for (const path of handWritten) {
  if (!files.get(path).bytes.equals(readFileSync(join(OUT, TREE, path))))
    failures.push(`harness/pstack/${TREE}/${path} is written by hand, but the generator would change it. Make the change by hand.`);
}
for (const failure of failures) console.log(`FAIL ${failure}`);
if (failures.length > 0) process.exit(1);

if (process.argv.includes("--check")) {
  const onDisk = new Map(existsSync(OUT) ? walk(OUT).map((path) => [relative(OUT, path), file(path)]) : []);
  const drifted = [...new Set([...rendered.keys(), ...onDisk.keys()])].sort().filter((path) => {
    const [want, have] = [rendered.get(path), onDisk.get(path)];
    return !want || !have || !want.bytes.equals(have.bytes) || want.executable !== have.executable;
  });
  for (const path of drifted.slice(0, 20)) console.log(`harness/pstack/${path}`);
  if (drifted.length > 0) {
    console.log(`harness/pstack is out of date. Run \`${COMMAND}\` and commit the result.`);
    process.exit(1);
  }
  console.log("harness/pstack is up to date.");
} else {
  const kept = new Set(handWritten.map((path) => `${TREE}/${path}`));
  for (const path of walk(OUT)) if (!rendered.has(relative(OUT, path))) rmSync(path);
  prune(OUT);
  for (const [path, { bytes, executable }] of rendered) {
    if (kept.has(path)) continue;
    mkdirSync(dirname(join(OUT, path)), { recursive: true });
    writeFileSync(join(OUT, path), bytes);
    chmodSync(join(OUT, path), executable ? 0o755 : 0o644);
  }
  const wrapped = [...classes.values()].filter(({ wrap }) => wrap).length;
  console.log(`${skills.length} skills, ${wrapped} SKILL.md files with the adapter line`);
}
