# pstack for Pi

This repository ports [cursor/plugins](https://github.com/cursor/plugins)' Claude Code adaptor for pstack to [Pi](https://pi.dev). It builds the Pi tree the way upstream builds the Claude Code tree, and it adds no code to Pi. It also builds a Pi tree for `cursor-team-kit`, the plugin that pstack's README says to install alongside pstack for `deslop`, `control-cli`, and `control-ui`.

## Install

Use Pi 1.10.0 with Node 22.19.0 or newer. Install the repository:

```sh
pi install git:github.com/just-joshn/pstack-pi-adaptor
```

The repository installs both trees. To install from a checkout, install either tree on its own:

```sh
pi install ./harness/pstack/pi
pi install ./harness/cursor-team-kit/pi
```

If Pi is already open, run `/reload`. Start with `/skill:poteto-mode` or `/skill:poteto-help`. Run `/skill:setup-pstack` to choose worker models. The [Pi adapter](harness/pstack/pi/docs/harness/pi.md) maps the Cursor names in pstack skills to Pi.

## How the port lines up

| Claude Code adaptor in cursor/plugins | Pi adaptor in this repository |
| --- | --- |
| `.claude-plugin/marketplace.json` points at `harness/pstack/claude-code` | `package.json` `pi.skills` points at `harness/pstack/pi/skills` and `harness/cursor-team-kit/pi/skills` |
| `harness/pstack/claude-code/.claude-plugin/plugin.json`, a copy of `pstack/plugin.json` | `harness/pstack/pi/package.json`, a copy of `pstack/plugin.json` |
| `harness/pstack/claude-code/plugin.json` | `harness/pstack/pi/plugin.json` |
| `README.md`, `LICENSE`, `agents/`, `docs/guide/`, and `skills/` from `pstack/` | The same files from `pstack/` |
| The adapter line in 23 skills | The same line in the same 23 skills, with Pi in place of Claude Code |
| Claude Code install and setup passages in `README.md`, `docs/guide/01-setup.md`, and `skills/poteto-help/SKILL.md` | Pi install and setup passages in the same three places |
| `pstack/docs/harness/claude-code.md` | [`pstack/docs/harness/pi.md`](pstack/docs/harness/pi.md), beside the copied `claude-code.md`, with the same sections and Cursor rows |
| `harness/pstack/README.md` | `harness/pstack/README.md` |
| No Claude Code tree for `cursor-team-kit` | `harness/cursor-team-kit/pi/`, built by the same rules as the pstack tree, with `.cursor-plugin/plugin.json` as its manifest. Upstream's rule puts the adapter line in none of its 18 skills at `c6a1d764`. |
| `pstack/` and `cursor-team-kit/` | [`pstack/`](pstack/) and [`cursor-team-kit/`](cursor-team-kit/), copied by [`scripts/sync-upstream.mjs`](scripts/sync-upstream.mjs) |
| `scripts/generate-pstack-harness-trees.mjs` | [`scripts/generate-pstack-harness-trees.mjs`](scripts/generate-pstack-harness-trees.mjs) |
| `scripts/validate-plugins.mjs` | [`scripts/validate-plugins.mjs`](scripts/validate-plugins.mjs) |
| `.github/workflows/validate-plugins.yml` | [`.github/workflows/validate-plugins.yml`](.github/workflows/validate-plugins.yml) |

`pstack/` and `cursor-team-kit/` are copies of the same folders in cursor/plugins. The `upstream` field in `package.json` records the commit they came from, and lists the files in them that belong to this repository: only `pstack/docs/harness/pi.md`. The generator reads `pstack/`, as upstream's does, and `cursor-team-kit/`. A sync, or `node scripts/sync-upstream.mjs --check`, also compares the generated pstack tree with upstream's Claude Code tree at that commit, without storing that tree. The comparison fails if the trees differ in anything other than the host's name, the adapter, the three install and setup passages, and links to the Claude Code adapter. The generator also fails if the Pi adapter's headings and Cursor rows differ from the Claude Code adapter's.

## Update from upstream

Copy `pstack/` and `cursor-team-kit/` from a newer cursor/plugins commit and regenerate the Pi trees. The sync keeps `pstack/docs/harness/pi.md`.

```sh
node scripts/sync-upstream.mjs main
```

Pass a full commit SHA in place of `main` to pin a specific commit. Review the diff to `pstack/`, `cursor-team-kit/`, and `harness/` together, then commit them.

## Change the Pi tree

Do not edit `harness/pstack/`, or any file in `pstack/` and `cursor-team-kit/` other than `pstack/docs/harness/pi.md`, by hand. Edit `pstack/docs/harness/pi.md` or the generator, then regenerate and check:

```sh
npm ci --ignore-scripts
npm run generate
npm run validate
npm run check
npm test
node scripts/sync-upstream.mjs --check
```

`npm run generate` and `node scripts/generate-pstack-harness-trees.mjs --check` work offline. `node scripts/sync-upstream.mjs --check` fetches the pinned commit to confirm that `pstack/` and `cursor-team-kit/` are unchanged and that the tree still matches upstream's Claude Code tree.
