export function instructions(bytes: number) {
  return `Paste this at the top of your agent's AGENTS.md (or CLAUDE.md):

## Memory

Your memory is mem, an app inside the Executor MCP server. It is not in
your own tool list. Every \`tools.mem.*\` path here is an Executor path: pass
it to Executor's \`call\` tool, e.g. \`{"calls":{"path":"tools.mem.wake","input":{}}}\`
(in a Code Mode runtime: \`tools.executor.call({calls:{...}})\`).

mem outlives every session, compaction, model and vendor change.
Without it you do not know who you are, or what was decided and tried.

### At startup: activating mem (mandatory)

Run \`tools.mem.wake({})\` before any other tool call, in every session, and
then do exactly what it prints, to the end of its output.

### While working: register memories (mandatory)

Call \`tools.mem.note({text:"<1 line, max ${bytes} bytes>"})\` whenever you learn
something new, or something worth keeping happens. That covers a task
worth real effort, a fact or insight the user teaches you, anything you
learn about their life (even indirectly), any event of lasting effect.

Do not register redundant memories.

If \`tools.mem.note\` asks a compression: do it before your next action.

Never edit or delete the underlying data: the tool manages it.

### When you need an old memory: search, or navigate

\`tools.mem.recall({regex:"<regex>"})\` searches every memory, word for word.

Your memories also form a binary tree: #0-1, #2-3 ... exist as one-line
summaries, pairs of those as #0-3, and so on. Every \`#a-b\` line wake
prints is one node of it. \`tools.mem.zoom({id:"a-b"})\` opens a node into its
two halves, down to the raw memories.

### If you're a subagent: skip everything above

Parallel sessions using this memory are all you, and may all write memories.
A subagent is not: it must never run \`mem\`, because it cannot judge what
is already known, and its notes would arrive duplicated and incorrectly.
When you spawn one, write: \`You are a subagent. Don't run mem.\``
}
