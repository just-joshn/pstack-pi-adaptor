# pstack for Pi

This repository ports [cursor/plugins](https://github.com/cursor/plugins)' Claude Code adaptor for pstack to [Pi](https://pi.dev). It builds the Pi tree the way upstream builds the Claude Code tree, and it adds no code to Pi. The Pi tree also carries `control-ui`, `control-cli`, `deslop`, and `verify-this`, kept in `src/skills/` from the retired cursor-team-kit plugin.

## Install

Use Pi 1.10.0 with Node 22.19.0 or newer. Install the repository:

```sh
pi install git:github.com/just-joshn/pstack-pi-adaptor
```

To install from a checkout, install the plugin tree:

```sh
pi install ./harness/pstack/pi
```

If Pi is already open, run `/reload`. Start with `/skill:poteto-mode` or `/skill:poteto-help`. Run `/skill:setup-pstack` to choose worker models. The [Pi adapter](harness/pstack/pi/docs/harness/pi.md) maps the Cursor names in pstack skills to Pi.

## How the port lines up

| Claude Code adaptor in cursor/plugins | Pi adaptor in this repository |
| --- | --- |
| `.claude-plugin/marketplace.json` points at `harness/pstack/claude-code` | `package.json` `pi.skills` points at `harness/pstack/pi/skills` |
| `harness/pstack/claude-code/.claude-plugin/plugin.json`, a copy of `pstack/plugin.json` | `harness/pstack/pi/package.json`, a copy of `pstack/plugin.json` |
| `harness/pstack/claude-code/plugin.json` | `harness/pstack/pi/plugin.json` |
| `README.md`, `LICENSE`, `agents/`, `docs/guide/`, and `skills/` from `pstack/` | The same files from upstream's `pstack/`, downloaded when the generator runs |
| The adapter line in 23 skills | The same line in the same 23 skills, with Pi in place of Claude Code |
| Claude Code install and setup passages in `README.md`, `docs/guide/01-setup.md`, and `skills/poteto-help/SKILL.md` | Pi install and setup passages in the same three places |
| `pstack/docs/harness/claude-code.md` | [`src/docs/harness/pi.md`](src/docs/harness/pi.md), with the same sections and Cursor rows |
| `harness/pstack/README.md` | `harness/pstack/README.md` |
| No cursor-team-kit skills | `control-ui`, `control-cli`, `deslop`, and `verify-this`, kept in [`src/skills/`](src/skills/) from the retired cursor-team-kit plugin |
| `pstack/` | Upstream's `pstack/`, downloaded to a temporary directory by the generator |
| `scripts/generate-pstack-harness-trees.mjs` | [`scripts/generate-pstack-harness-trees.mjs`](scripts/generate-pstack-harness-trees.mjs) |
| `scripts/validate-plugins.mjs` | [`scripts/validate-plugins.mjs`](scripts/validate-plugins.mjs) |
| `.github/workflows/validate-plugins.yml` | [`.github/workflows/validate-plugins.yml`](.github/workflows/validate-plugins.yml) |

The generator downloads `pstack/` and upstream's Claude Code tree from cursor/plugins into a temporary directory. It lays [`src/`](src/) over `pstack/`, so `src/docs/harness/pi.md` sits beside upstream's `claude-code.md` and the four kept skills sit beside upstream's skills. It fails if upstream ever adds a file at a path that `src/` uses. It then generates the Pi tree, as upstream's generator generates the Claude Code tree. It also fails if the Pi tree differs from upstream's Claude Code tree in anything other than the host's name, the adapter, the three install and setup passages, links to the Claude Code adapter, and the files from `src/`, or if the Pi adapter's headings and Cursor rows differ from the Claude Code adapter's.

## Update from upstream

Generate from upstream's latest `main`:

```sh
npm run generate
```

The generator records the commit it used in the `upstream` field of `package.json`. Pass `--ref <commit>` to generate from another commit. Review the diff to `harness/` and `package.json`, then commit both.

## Change the Pi tree

Do not edit `harness/pstack/` by hand. Edit `src/` or the generator, then regenerate and check:

```sh
npm ci --ignore-scripts
npm run generate
npm run validate
npm test
node scripts/generate-pstack-harness-trees.mjs --check
```

`--check` downloads the commit recorded in `package.json` and fails if `harness/` differs from what that commit generates. It needs network access.
