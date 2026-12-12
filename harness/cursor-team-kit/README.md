# cursor-team-kit harness tree

This folder is generated from `cursor-team-kit/`, which is [cursor/plugins@c6a1d76](https://github.com/cursor/plugins/tree/c6a1d764ee9eb0308ee099e17c04e566c76128b9/cursor-team-kit)'s `cursor-team-kit/`, and from this repository's `pstack/docs/harness/pi.md`. It uses `cursor-team-kit/skills`, `cursor-team-kit/agents`, `cursor-team-kit/README.md`, `cursor-team-kit/LICENSE`, and `cursor-team-kit/.cursor-plugin/plugin.json`. Do not edit it by hand.

Pi installs `pi/`. Upstream has no Claude Code tree for cursor-team-kit. Its skills get the Pi adapter line by the same rule as pstack's. The tree leaves out `cursor-team-kit/rules` and `cursor-team-kit/assets`. A relative link to a cursor-team-kit file that the tree leaves out points at that file on GitHub at the pinned commit instead.

After editing `pstack/docs/harness/pi.md`, run `node scripts/generate-pstack-harness-trees.mjs` from the repository root and commit the result. To move to a newer upstream commit, run `node scripts/sync-upstream.mjs main`.
