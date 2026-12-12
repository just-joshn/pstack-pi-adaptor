# pstack harness tree

This folder is generated from `pstack/skills`, `pstack/agents`, `pstack/docs/guide`, `pstack/README.md`, `pstack/LICENSE`, and `pstack/plugin.json` in [cursor/plugins](https://github.com/cursor/plugins/tree/main/pstack), and from `src/` in this repository, which adds `pstack/docs/harness/pi.md` and four skills kept from cursor-team-kit. Do not edit it by hand.

Pi installs `pi/`. The tree leaves out the rest of `pstack/`, such as `pstack/automations`, `pstack/assets`, and `pstack/docs/harness/claude-code.md`. A relative link to a pstack file that the tree leaves out points at that file on GitHub `main` instead.

After editing `src/`, or to pick up pstack's latest `main`, run `node scripts/generate-pstack-harness-trees.mjs` from the repository root and commit the result.
