# pstack for Pi

This repository ports [cursor/plugins](https://github.com/cursor/plugins)' Claude Code adaptor for pstack to [Pi](https://pi.dev). It builds the Pi tree the way upstream builds the Claude Code tree, and it adds no code to Pi. The Pi tree also carries `control-ui`, `control-cli`, `deslop`, and `verify-this`, written by hand in `harness/pstack/pi/skills/` from the retired cursor-team-kit plugin.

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
| `harness/pstack/claude-code/.claude-plugin/plugin.json`, a copy of `pstack/plugin.json` | `harness/pstack/pi/package.json`, built from `pstack/plugin.json` with a `pi` field that points Pi at `skills/` |
| `harness/pstack/claude-code/plugin.json` | `harness/pstack/pi/plugin.json` |
| `README.md`, `LICENSE`, `agents/`, `docs/guide/`, and `skills/` from `pstack/` | The same files from upstream's `pstack/`, downloaded when the generator runs |
| The adapter line in 23 skills | The same line in the same 23 skills, with Pi in place of Claude Code |
| `pstack/docs/harness/claude-code.md` | [`harness/pstack/pi/docs/harness/pi.md`](harness/pstack/pi/docs/harness/pi.md), written by hand, with the same sections as the Claude Code adapter |
| `harness/pstack/README.md` | `harness/pstack/README.md` |
| No cursor-team-kit skills | `control-ui`, `control-cli`, `deslop`, and `verify-this`, written by hand in [`harness/pstack/pi/skills/`](harness/pstack/pi/skills/) from the retired cursor-team-kit plugin |
| `pstack/` | Upstream's `pstack/`, downloaded to a temporary directory by the generator |
| `scripts/generate-pstack-harness-trees.mjs` | [`scripts/generate-pstack-harness-trees.mjs`](scripts/generate-pstack-harness-trees.mjs), upstream's script with the changes below |
| `scripts/validate-plugins.mjs` | [`scripts/validate-plugins.mjs`](scripts/validate-plugins.mjs) |
| `.github/workflows/validate-plugins.yml` | [`.github/workflows/validate-plugins.yml`](.github/workflows/validate-plugins.yml) |

The generator is upstream's `scripts/generate-pstack-harness-trees.mjs` with these changes for Pi:

- It downloads `pstack/` from cursor/plugins `main` into a temporary directory instead of reading a local `pstack/`. It adds the files this repository writes by hand in `harness/pstack/pi/`, listed in `HAND_WRITTEN`, to the download, so they go through the same checks. It fails if one of their paths exists upstream or if it would change one of them, and it never rewrites them.
- It writes the tree to `harness/pstack/pi/` with the Pi adapter, `docs/harness/pi.md`, and the Pi adapter line.
- It replaces the Claude Code install and setup passages in pstack's `README.md`, `docs/guide/01-setup.md`, and `skills/poteto-help/SKILL.md` with Pi's. Upstream writes those passages into `pstack/` for the Claude Code tree, and this repository cannot edit `pstack/`. It fails if a passage stops matching.
- It derives `package.json` from `plugin.json`, because Pi reads an npm manifest with a `pi` field where Claude Code reads `.claude-plugin/plugin.json`.
- It keeps only the skill frontmatter fields that Pi's [skills docs](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/skills.md#write-portable-frontmatter) list: the Agent Skills fields and `disable-model-invocation`. Pi ignores other fields, such as Cursor's `icon`, `color`, and `paths`.
- It fails if a skill would not load in Pi as intended: a missing description, a description over 1024 characters, a nested `SKILL.md`, or a loose Markdown file in `skills/`.

Everything else is upstream's: which skills get the adapter line, the check that the adapter has a row for each Cursor name, the skill name rules, the link rewriting to GitHub `main`, the dangling-link check, and `--check`.

## Update from upstream

Generate from upstream's latest `main`:

```sh
npm run generate
```

Review the diff to `harness/`, then commit it.

## Change the Pi tree

Edit by hand only the files in the generator's `HAND_WRITTEN` list: the Pi adapter, `harness/pstack/pi/docs/harness/pi.md`, and the `control-cli`, `control-ui`, `deslop`, and `verify-this` skills in `harness/pstack/pi/skills/`. The generator writes everything else in `harness/pstack/`. After an edit, regenerate and check:

```sh
npm ci --ignore-scripts
npm run generate
npm run validate
npm test
node scripts/generate-pstack-harness-trees.mjs --check
```

`--check` downloads upstream's `main` and fails if `harness/` differs from what it generates. It needs network access, and it fails after upstream changes `pstack/` until you regenerate.
