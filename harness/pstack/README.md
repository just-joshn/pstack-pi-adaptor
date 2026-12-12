# pstack harness tree

This folder is generated from `pstack/`, downloaded from [cursor/plugins@c6a1d76](https://github.com/cursor/plugins/tree/c6a1d764ee9eb0308ee099e17c04e566c76128b9/pstack), with this repository's `src/` laid over it. It uses `pstack/skills`, `pstack/agents`, `pstack/docs/guide`, `pstack/docs/harness/pi.md`, `pstack/README.md`, `pstack/LICENSE`, and `pstack/plugin.json`. Do not edit it by hand.

Pi installs `pi/`. The tree leaves out the rest of upstream's `pstack/`, such as `pstack/automations`, `pstack/assets`, and `pstack/docs/harness/claude-code.md`. Its `control-cli`, `control-ui`, `deslop`, and `verify-this` skills come from this repository's `src/skills/`, kept from the retired cursor-team-kit plugin. A relative link to a pstack file that the tree leaves out points at that file on GitHub at that commit instead.

Run `node scripts/generate-pstack-harness-trees.mjs` from the repository root after editing `src/`, or to pick up upstream's latest `main`, and commit the result.
