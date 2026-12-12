# pstack in Pi

pstack skills use Cursor names. In Pi, read this file once per session, then map each Cursor name in a skill with the tables below. `<pstack>` means the folder that holds `skills/` and `docs/`. If a Cursor field has no row, drop it and say so. Never pass a flag or value the `pi` CLI rejects.

## Tools

| Cursor | Pi |
| --- | --- |
| `Task` | `bash` running `pi --print --no-session @<brief>`, where `<brief>` is a file that holds the brief. Subagent fields below add the other flags. The child prints its final answer to stdout. |
| `AskQuestion` | Pi has no question tool, so ask in plain text. |
| Open a todolist, or copy steps into the todolist tool | Use a todo tool if the session offers one. Otherwise keep the list in your reply and update it at each phase. |
| Run another pstack skill (`/name` or "the **name** skill") | `read` `<pstack>/skills/<name>/SKILL.md` and follow it. When you tell the user to type it, write `/skill:<name>`. |
| `Grep`, `Glob` | `grep` and `find`. They are off by default, so use `bash` with `rg` when the session has neither. |

## Subagent fields

| Cursor | Pi |
| --- | --- |
| `subagent_type: generalPurpose` | No extra flag. The child gets Pi's default tools. |
| `poteto-agent`, `comment-sicko` | `--append-system-prompt <pstack>/agents/poteto-agent.md` or `<pstack>/agents/comment-sicko.md` |
| The `model:` line in `poteto-agent`'s file | It holds a Cursor slug, and Pi does not read it. Pass `--model` and `--thinking` on every child that loads `poteto-agent.md`, mapped with the Models table. |
| `readonly: true` | `--tools read,grep,find,ls`. MCP tools stay unless you also pass `--no-mcp`, so the brief also says "do not edit files", and you check `git status` afterward. |
| `readonly: false` | No `--tools` flag. The child keeps `read`, `bash`, `edit`, `write`, the session's MCP servers, and installed packages. |
| `environment: "cloud"` | `git worktree add <dir> <ref>`, then run the child with `<dir>` as its working directory. Name the branch or commit the worker checks out. |
| `environment: "local"` | Omit. |
| `cloud_base_branch: <b>` | Tell the worker to check out `<b>` first. |
| `run_in_background: true` | Omit. Each `bash` call waits for its child. Pi runs the tool calls in one reply in parallel, so spawn independent children together. |
| `resume` | Spawn a new child and paste the earlier result into its brief. |
| `file_attachments` | List the paths in the brief. |

## Models

| Cursor | Pi |
| --- | --- |
| `claude-<family>-<version>-<effort>[-fast]`, such as `claude-opus-5-5-xhigh` | `--model <provider>/<model>` and `--thinking xhigh`. `pi --list-models <family>` lists the IDs. `--thinking` takes only `off`, `minimal`, `low`, `medium`, `high`, `xhigh`, `max`. Drop `-fast`. |
| A `gemini-*` or other non-Claude slug | Look it up with `pi --list-models`. If nothing matches, omit `--model` so the child runs on Pi's default model, and say so. |
| `auto` or `inherit-parent` | Omit `--model` and `--thinking`. The child starts on Pi's default model, which `/model` changes only when saved with `Ctrl+S`. |
| The `pstack-models.mdc` rule, `~/.cursor/rules/pstack-models.mdc` | `~/.pi/agent/pstack-models.md`, or `$PI_CODING_AGENT_DIR/pstack-models.md` when that is set. Pi does not load it, so read it before you choose a model. If the file or the role's line is missing, use the skill's default slug. |
| A role value `<model> <effort>`, such as `opus high` | `--model <model>` and `--thinking <effort>`. |

## setup-pstack

Pi has no rules folder that it loads into each new session, so `setup-pstack` writes its rule to `~/.pi/agent/pstack-models.md` and workflows read it from there. Follow its steps with these changes:

- Detect. The detected models are the rows `pi --list-models` prints, written as `<provider>/<model>`. A row with `thinking` `yes` takes the efforts `--thinking` lists. A row with `no` takes only `off`. Write a real model as `<provider>/<model> <effort>`, such as `anthropic/claude-opus-5-5 xhigh`. The effort is the last token, so the budget step works as written.
- Defaults. Map each default slug with the rows above: `claude-opus-5-5-xhigh-fast` is the Opus 5.5 ID with `xhigh`, `claude-opus-5-5-high-fast` is the same ID with `high`, `claude-fable-5-2-high` is the Fable 5.2 ID with `high`, and `gemini-4-neon-xhigh` is the Gemini 4 Neon ID with `xhigh`. A default whose model `pi --list-models` does not list is `inherit-parent`.
- Write. Write `~/.pi/agent/pstack-models.md` with no frontmatter, then the comment lines, the `# budget` line, and one line per role from step 5. Overwrite the whole file. Never put the role lines in `AGENTS.md` or `APPEND_SYSTEM.md`.

## Paths

| Cursor | Pi |
| --- | --- |
| `.cursor/skills/`, `~/.cursor/skills/` | `.pi/skills/`, `~/.pi/agent/skills/` |
| `~/.cursor/plugins/`, `.cursor-plugin/plugin.json` | `packages` in `~/.pi/agent/settings.json`, `package.json` |
| `.cursor/rules/*.mdc`, always-applied rules | `AGENTS.md`, or `CLAUDE.md` when no `AGENTS.md` exists. Pi never reads `.mdc` files. The model rule is the exception. See Models. |
| `https://github.com/cursor/plugins/blob/main/pstack/<path>` | `<pstack>/<path>` when that file exists. The package ships the skills, `docs/guide/`, and `README.md`. Read the local copy and never fetch it. Give the user the URL when they need a link. |
| Transcripts in `~/.cursor/projects/<slug>/agent-transcripts/` | `~/.pi/agent/sessions/--<slug>--/<timestamp>_<session>.jsonl`. The slug is the workspace path without its leading `/`, with each `/`, `\`, and `:` changed to `-`, so `/Users/you/proj` is `--Users-you-proj--`. The newest `.jsonl` directly in that folder is the current session. Children run with `--no-session` and leave no transcript. Read only this workspace's folder. |

## Cursor-only features

Pi has no Cursor Automations, Bugbot, Cursor cloud agents, or built-in PR tool. When a step needs one, put one line in your reply, `Skipped in Pi: <step>. <reason>.`, then go on to the next step. Do not stop, ask, or retry. When a later step needs what the skipped step made, such as a URL or a key, leave a placeholder and name it in the line.

| Cursor | Pi |
| --- | --- |
| Cursor Automations: routines, `update_state` routine calls, `api2.cursor.sh/automations` webhooks, routine wakes, and `SendToUser` secret requests | Skip with the line. |
| Bugbot | Bugbot comments on a GitHub PR are ordinary review threads, so triage them with the forge command that the step gives. Skip a step that starts, waits for, or configures Bugbot when the PR has no Bugbot check or comment. |
| Cursor cloud agents | `environment: "cloud"` maps to a worktree, as in Subagent fields. Skip a step that needs the cloud agent itself, such as its dashboard status or its own machine. |
| A built-in PR tool | Use the forge command that the step gives, such as `gh pr create`. That is not a skip, so write no line. |
