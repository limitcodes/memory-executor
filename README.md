# mem

Persistent memory for agents connected to [Executor](https://executor.sh).
A TypeScript port of [OptMem by Victor Taelin](https://github.com/VictorTaelin/OptMem),
based on [this revision](https://github.com/VictorTaelin/OptMem/tree/1fb164cf39028047781f72ac3bb1e5a691c1dcb0).
The memory algorithm and agent instructions come from OptMem; the
instructions only add how to reach mem through Executor.

Each installation has one SQLite database. Agents using the same installation
share an append-only log and a rebuildable tree of summaries. The agent writes
the summaries when prompted. Nothing runs in the background.

Open Mem in your Executor dashboard to search the original notes and browse
summaries in a read-only viewer. See the [listing](app/README.md) for examples.

## Setup

Run from the project root. For Executor Cloud, sign in first with
`npx executor@beta login`.

```sh
npx executor@beta apps create --name mem --files app
npx executor@beta apps deploy --app <app-id> --files app
npx executor@beta call tools.mem.init --input '{}'
```

Use the app ID returned by `create`. Copy the `## Memory` block from `init`
to the top of each agent's `AGENTS.md` or `CLAUDE.md`. You can also ask your
agent to call `tools.mem.init({})` and print the block. Repeating `init` keeps
existing memories and settings. For updates, deploy to the same app ID.

## Tools

| Tool | Example input | Behavior |
| --- | --- | --- |
| `mem.init` | `{}` | Initialize storage and print setup instructions. |
| `mem.wake` | `{}` | Read memory. Follow any continuation using the supplied `part` and `total`. |
| `mem.note` | `{"text":"Use Bun for this project."}` | Append one line, at most 280 UTF-8 bytes by default. |
| `mem.nap` | `{}` or `{"id":"0-1","text":"Summary"}` | Request or answer the next compression. |
| `mem.recall` | `{"regex":"bun"}` | Search raw entries case-insensitively, keeping the newest matches that fit. |
| `mem.zoom` | `{"id":"0-3"}` | Show both halves of an inclusive block. |
| `mem.forget` | `{"id":"0-1"}` | Invalidate that summary and later summaries at that level and above. Raw entries remain. |
| `mem.config` | `{"changes":["WAKE_LINES=128"]}` | Use `{}` to list settings or `NAME=` to restore a default. |
| `mem.import` | `{"content":"2025-01-01 First note\n2025-01-02 Second note"}` | Append dated lines in chronological order. |
| `mem.browse` | `{"summaries":false,"search":"","page":0}` | Read a page of notes or summaries for the viewer. |

Executor receives file contents instead of a local path. New notes use Indian
Standard Time (`Asia/Kolkata`). To use another timezone, change `timeZone`
in `app/memory.ts` before deploying. Only the calendar date is stored, so
existing dates cannot be converted reliably. Imports keep the supplied dates.

`recall` uses native JavaScript regular expressions with Unicode and
case-insensitive matching enabled. Omit Python's `(?i)` prefix.

## Development

```sh
bun install --cwd app
bun test
```

Tests use in-memory SQLite and the same migration as the app.
