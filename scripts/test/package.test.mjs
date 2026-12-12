import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { after, before, test } from "node:test";
import { promisify } from "node:util";
import { provider, reply } from "./provider.mjs";

const execAsync = promisify(execFile);

// Pi reads piped stdin into the first prompt, so close it.
function exec(...args) {
	const command = execAsync(...args);
	command.child.stdin.end();
	return command;
}
const root = resolve(import.meta.dirname, "../..");
const tree = join(root, "harness/pstack/pi");
const teamKit = join(root, "harness/cursor-team-kit/pi");
const piPackage = join(root, "node_modules/@earendil-works/pi-coding-agent");
const pi = join(piPackage, JSON.parse(await readFile(join(piPackage, "package.json"), "utf8")).bin.pi);
const model = ["--offline", "--model", "fixture/parent", "--no-session"];
const skillsIn = async (dir) => (await readdir(join(dir, "skills"))).map((name) => `skill:${name}`);
const [pstackSkills, teamKitSkills] = [await skillsIn(tree), await skillsIn(teamKit)];
const temps = [];
let endpoint;

async function install(source) {
	const temp = await mkdtemp(join(tmpdir(), "pstack-install-"));
	temps.push(temp);
	const agent = join(temp, "agent");
	const env = { PATH: process.env.PATH, HOME: temp, PI_CODING_AGENT_DIR: agent };
	await mkdir(agent);
	await writeFile(
		join(agent, "models.json"),
		JSON.stringify({
			providers: {
				fixture: {
					api: "openai-completions",
					apiKey: "fixture",
					baseUrl: endpoint.baseUrl,
					models: [{ id: "parent" }],
				},
			},
		}),
	);
	const path = typeof source === "function" ? await source(temp) : source;
	assert.match((await exec(process.execPath, [pi, "install", path], { cwd: temp, env })).stdout, /Installed/);
	return { cwd: temp, env };
}

async function commands({ cwd, env }) {
	const child = spawn(process.execPath, [pi, "--mode", "rpc", ...model], { cwd, env });
	child.stdin.write(`${JSON.stringify({ type: "get_commands", id: "1" })}\n`);
	for await (const line of createInterface({ input: child.stdout })) {
		const event = JSON.parse(line);
		if (event.type !== "response" || event.id !== "1") continue;
		child.stdin.end();
		await once(child, "close");
		return event.data.commands;
	}
}

async function invoke({ cwd, env }, skill) {
	await exec(process.execPath, [pi, "--print", ...model, `/skill:${skill} INVOKED`], { cwd, env });
	return endpoint.requests.at(-1).user;
}

async function listed(installed) {
	return (await commands(installed))
		.filter(({ source }) => source === "skill")
		.map(({ name }) => name)
		.sort();
}

async function checkPstack(installed) {
	const user = await invoke(installed, "poteto-mode");
	assert.match(
		user,
		/# Poteto mode\n\nIn Pi, read \[the Pi adapter\]\(\.\.\/\.\.\/docs\/harness\/pi\.md\)[\s\S]*INVOKED/,
	);
	const location = user.match(/<skill name="poteto-mode" location="([^"]+)">/)[1];
	const adapter = await readFile(resolve(dirname(location), "../../docs/harness/pi.md"), "utf8");
	assert.match(adapter, /^# pstack in Pi\n/);
	const readme = await readFile(resolve(dirname(location), "../../README.md"), "utf8");
	assert.match(readme, /^in pi:\n\n```bash\npi install git:github\.com\/just-joshn\/pstack-pi-adaptor\n```$/m);
	assert.doesNotMatch(readme, /in claude code:/);
	for (const path of ["agents/poteto-agent.md", "agents/comment-sicko.md", "docs/guide/README.md", "README.md"]) {
		assert.ok(existsSync(resolve(dirname(location), "../..", path)), path);
	}
}

async function checkTeamKit(installed) {
	const user = await invoke(installed, "deslop");
	assert.match(user, /# Remove AI code slop[\s\S]*INVOKED/);
	const location = user.match(/<skill name="deslop" location="([^"]+)">/)[1];
	assert.match(location, /harness\/cursor-team-kit\/pi\/skills\/deslop\/SKILL\.md$/);
	for (const path of ["docs/harness/pi.md", "agents/ci-watcher.md", "README.md"]) {
		assert.ok(existsSync(resolve(dirname(location), "../..", path)), path);
	}
}

before(async () => {
	endpoint = await provider((record, res) => reply(res, record.body.model, "FIXTURE_OK"));
});

after(async () => {
	await endpoint.close();
	assert.deepEqual(endpoint.errors, []);
	for (const temp of temps) await rm(temp, { recursive: true, force: true });
});

test("Pi installs the pstack tree on its own", async () => {
	const installed = await install(tree);
	assert.deepEqual(await listed(installed), [...pstackSkills].sort());
	await checkPstack(installed);
});

test("Pi installs the cursor-team-kit tree on its own", async () => {
	const installed = await install(teamKit);
	assert.deepEqual(await listed(installed), [...teamKitSkills].sort());
	await checkTeamKit(installed);
});

test("Pi installs the repository package, which points at both trees", async () => {
	const npm = process.env.npm_execpath;
	assert.ok(npm && isAbsolute(npm), "Run npm test so npm_execpath points to the npm CLI.");
	const installed = await install(async (temp) => {
		const args = [npm, "pack", "--json", "--ignore-scripts", "--pack-destination", temp];
		const [{ filename }] = JSON.parse((await exec(process.execPath, args, { cwd: root })).stdout);
		await exec("tar", ["-xzf", join(temp, filename), "-C", temp]);
		return join(temp, "package");
	});
	assert.deepEqual(await listed(installed), [...pstackSkills, ...teamKitSkills].sort());
	await checkPstack(installed);
	await checkTeamKit(installed);
});
