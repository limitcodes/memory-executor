import { array, defineApp, mutation, number, object, query, router, string } from "apps"
import { init, Memory } from "./memory.ts"

const block = object({ id: string({ description: "Inclusive block id, e.g. 0-3" }) })

export default defineApp({}, {
  tools: router({
    init: mutation(
      { description: "Initialize mem and print the AGENTS.md block. Safe to repeat.", input: object({}) },
      async ({ sql }) => sql.transaction(init),
    ),
    wake: query(
      { description: "Read memory at startup. Follow the paging instructions until awake.",
        input: object({ part: number().optional(), total: number().optional() }) },
      async ({ sql }, { part, total }) => new Memory(sql).wake(part, total),
    ),
    note: mutation(
      { description: "Append one memory. Complete any requested compression.", input: object({ text: string() }) },
      async ({ sql }, { text }) => sql.transaction(tx => new Memory(tx).note(text)),
    ),
    nap: mutation(
      { description: "Get the next compression or submit its id and one-line summary.",
        input: object({ id: string().optional(), text: string().optional() }) },
      async ({ sql }, { id, text }) => sql.transaction(tx => new Memory(tx).nap(id, text)),
    ),
    recall: query(
      { description: "Search original memories by case-insensitive JavaScript regex.", input: object({ regex: string() }) },
      async ({ sql }, { regex }) => new Memory(sql).recall(regex),
    ),
    zoom: query(
      { description: "Read both halves of a summary.", input: block },
      async ({ sql }, { id }) => new Memory(sql).zoom(id),
    ),
    forget: mutation(
      { description: "Drop a summary and invalidate later and higher summaries. Keeps raw memories.", input: block },
      async ({ sql }, { id }) => sql.transaction(tx => new Memory(tx).forget(id)),
    ),
    config: mutation(
      { description: "Show sizes or set NAME=VALUE overrides. NAME= restores the default.",
        input: object({ changes: array(string()).optional() }) },
      async ({ sql }, { changes }) => sql.transaction(tx => new Memory(tx).config(changes)),
    ),
    import: mutation(
      { description: "Append dated file contents, one YYYY-MM-DD <text> per line, oldest first.",
        input: object({ content: string() }) },
      async ({ sql }, { content }) => sql.transaction(tx => new Memory(tx).import(content)),
    ),
  }),
})
