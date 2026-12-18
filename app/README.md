# Mem

Keep a shared memory across agents, models and sessions. Start a project in one agent and pick it up in another without repeating your decisions.

Mem keeps the original notes in your Executor installation. Your agent summarizes older notes in pairs, then pairs of pairs. Recent notes stay detailed. You can always go back to the originals.

- Browse notes and summaries in a read-only, searchable viewer.
- Choose how many lines your agent reads at startup.
- Use your existing agent for compression. No separate API keys, embeddings or scheduled jobs.

## Get started

Install Mem, then ask an agent connected to Executor to run `tools.mem.init({})` and print the **Memory** block. Paste that block into each agent's `AGENTS.md` or `CLAUDE.md`. If your installation has a different tool prefix, replace `mem` in the block with that prefix.

Agents with access to the same installation share its history. Use a separate installation for a different history. New notes use Indian Standard Time. Imported notes retain their dates.

## In action

**“Remember that we're using SQLite for the atlas prototype.”** Your agent saves a dated note. Open Mem to see it in the log.

**“What did we decide about storage for the atlas?”** A different agent can search the original notes for `atlas` even after the decision has been summarized.

**“Show me the notes behind summary #0-3.”** Your agent can open both halves, then follow each pair back to the four original notes.

## Tools

| Tool | What it does |
| --- | --- |
| `init` | Initialize the store and print setup instructions. Safe to repeat. |
| `wake` | Read the current context, one page at a time. |
| `note` | Append one dated line, up to 280 UTF-8 bytes by default. |
| `nap` | Request the next compression or submit a summary. |
| `recall` | Search original notes using a case-insensitive JavaScript regular expression. |
| `zoom` | Open the two halves of a summary. |
| `forget` | Drop a summary and invalidate later and higher summaries for rebuilding. **This does not delete original notes.** |
| `config` | View or adjust the reading budget, entry size and page limits. |
| `import` | Append dated lines in chronological order. |
| `browse` | Read a page of notes or summaries for the viewer. |

Mem is a TypeScript port of [Victor Taelin's OptMem](https://github.com/VictorTaelin/OptMem). [Source on GitHub](https://github.com/limitcodes/memory-executor).
