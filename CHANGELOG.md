# Changelog

## [2.0.0]

- Port pstack to Pi the way cursor/plugins ports it to Claude Code. The package installs upstream's skills, agents, guide, and README from `harness/pstack/pi/` and adds no Pi extension.
- Map each Cursor name to a Pi built-in in the [Pi adapter](harness/pstack/pi/docs/harness/pi.md). Subagents are `pi --print` children that `bash` starts. Questions are asked in plain text. Workflows read the model rule from `~/.pi/agent/pstack-models.md`.
- Invoke skills with Pi's native `/skill:<name>` command. Install with `pi install git:github.com/just-joshn/pstack-pi-adaptor`, or install `harness/pstack/pi/` directly.
- Put Pi's install and setup notes in the shared README, the setup guide, and `poteto-help`, where upstream puts Claude Code's. Leave the rest of the guide as upstream ships it.
- Keep copies of upstream's `pstack/` and `cursor-team-kit/` at the repository root, taken from cursor/plugins at `c6a1d764`, and generate the tree from `pstack/`. `node scripts/sync-upstream.mjs main` updates the copies and regenerates the tree. The sync and its `--check` fail if the tree differs from upstream's Claude Code tree in anything but the host. `npm run validate` checks the manifests.
- This is a breaking release. It removes the 1.0.0 extension and its tools (`pstack_task`, `pstack_task_status`, `pstack_todo`, `pstack_ask`, and `pstack_models`), and it removes the GitHub release automation.

See [npm](https://www.npmjs.com/package/@justjoshn/pstack-pi-adaptor?activeTab=versions) and [GitHub releases](https://github.com/just-joshn/pstack-pi-adaptor/releases) for earlier releases.
