import { array, boolean, defineApp, mutation, number, object, query, router, string, type QueryContext } from "apps"
import { Page, pageSize } from "./page.ts"
import { init, Memory } from "./memory.ts"

const block = object({ id: string({ description: "Inclusive block id, e.g. 0-3" }) })

export const browse = query(
  {
    description: "Browse a page of memories or summaries, newest first.",
    input: object({ summaries: boolean(), search: string(), page: number() }),
    output: Page,
  },
  async ({ sql }: QueryContext<{}>, { summaries, search, page }) => {
    if (!Number.isSafeInteger(page) || page < 0) throw new Error("Invalid page.")
    const source = summaries
      ? "SELECT start AS id, size, '' AS date, text FROM summaries"
      : "SELECT id, 1 AS size, date, text FROM memories"
    const filter = search ? " WHERE instr(lower(text), lower(?)) > 0" : ""
    const params = search ? [search] : []
    const { total } = sql.exec<{ total: number }>(
      `SELECT count(*) AS total FROM (${source})${filter}`, ...params
    ).one()
    const rows = sql.exec<{ id: number; size: number; date: string; text: string }>(
      `${source}${filter} ORDER BY id DESC, size DESC LIMIT ? OFFSET ?`, ...params, pageSize, page * pageSize
    ).toArray()
    return { total, rows }
  },
)

const icon = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA5NiA5NiI+CiAgPHJlY3Qgd2lkdGg9Ijk2IiBoZWlnaHQ9Ijk2IiByeD0iMjQiIGZpbGw9IiMyMDJjMmIiLz4KICA8cGF0aCBkPSJNMTggNzJWNDZhMTUgMTUgMCAwIDEgMzAgMHYyNiIgZmlsbD0ibm9uZSIgc3Ryb2tlPSIjZmY3OTU2IiBzdHJva2Utd2lkdGg9IjEyIi8+CiAgPHBhdGggZD0iTTQ4IDcyVjQ2YTE1IDE1IDAgMCAxIDMwIDB2MjYiIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2ZmY2Q4MSIgc3Ryb2tlLXdpZHRoPSIxMiIvPgogIDxwYXRoIGQ9Ik00OCAxMFE1MCAyMiA2MSAyM1E1MCAyNSA0OCAzNlE0NiAyNSAzNSAyM1E0NiAyMiA0OCAxMCIgZmlsbD0iI2Y4ZjZlOSIvPgogIDxjaXJjbGUgY3g9IjQ4IiBjeT0iNzAiIHI9IjYiIGZpbGw9IiNmZjc5NTYiLz4KPC9zdmc+Cg=="

export default defineApp({ icons: [{ src: icon }] }, {
  tools: router({
    browse,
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
