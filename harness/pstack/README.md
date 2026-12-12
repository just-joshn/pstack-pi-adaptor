# pstack harness tree

This folder is generated from `pstack/skills`, `pstack/agents`, `pstack/docs/guide`, `pstack/README.md`, `pstack/LICENSE`, and `pstack/plugin.json` in [cursor/plugins](https://github.com/cursor/plugins/tree/main/pstack). This repository writes `pi/docs/harness/pi.md`, `pi/skills/control-cli`, `pi/skills/control-ui`, `pi/skills/deslop`, and `pi/skills/verify-this` by hand. Do not edit the other files by hand.

Pi installs `pi/`. The tree leaves out the rest of `pstack/`, such as `pstack/automations`, `pstack/assets`, and `pstack/docs/harness/claude-code.md`. A relative link to a pstack file that the tree leaves out points at that file on GitHub `main` instead.

After editing a hand-written file, or to pick up pstack's latest `main`, run `node scripts/generate-pstack-harness-trees.mjs` from the repository root and commit the result.
