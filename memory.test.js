import { test, expect } from "bun:test"
import { Database } from "bun:sqlite"
import { readFileSync } from "node:fs"
import { init, Memory } from "./app/memory.ts"

function store() {
  const db = new Database(":memory:")
  db.exec(readFileSync(new URL("./app/migrations/0001_mem.sql", import.meta.url), "utf8"))
  const sql = {
    exec(statement, ...args) {
      const query = db.query(statement)
      if (!query.columnNames.length) return { rowsWritten: query.run(...args).changes }
      return { one: () => query.get(...args), toArray: () => query.all(...args) }
    },
  }
  return db.transaction((command, ...args) =>
    command === "init" ? init(sql) : new Memory(sql)[command](...args)
  )
}

test("initialization, UTF-8 limits and atomic imports", () => {
  const mem = store()
  expect(() => mem("wake")).toThrow("init")
  expect(mem("init")).toContain("## Memory")
  mem("config", ["entry_chars=4"])
  expect(() => mem("import", "2024-02-29 ok\n2024-02-30 bad")).toThrow("line 2")
  expect(mem("note", "🦊")).toContain("#0")
  expect(() => mem("note", "🦊!")).toThrow("5 bytes")
  expect(mem("init")).toContain("1 memory")
  mem("config", ["ENTRY_CHARS="])
  expect(mem("note", "🦊!")).toContain("Compress memories #0-1")
})

test("paging keeps its snapshot while a second session writes", () => {
  const mem = store()
  mem("init")
  mem("config", ["PART_LINES=1"])
  mem("import", "2025-01-01 A\n2025-01-02 B")
  expect(mem("wake")).toContain("part:2,total:2")
  mem("note", "C")
  const page = mem("wake", 2, 2)
  expect(page).toContain("#1 2025-01-02 B\nYou are awake.")
  expect(page).not.toContain("#2 ")
})

test("ordered compression, duplicate submissions and rebuilding after forget", () => {
  const mem = store()
  mem("init")
  mem("config", ["WAKE_LINES=1"])
  mem("import", Array.from({ length: 32 }, (_, i) => `2025-01-01 raw-${i}`).join("\n"))
  expect(mem("wake")).toContain("Cannot wake")
  expect(() => mem("nap", "0-3", "early")).toThrow("Wrong block")
  mem("nap", "0-1", "first")
  expect(mem("nap", "0-1", "duplicate")).toContain("already settled")
  let prompt = mem("nap")
  for (let i = 1; i < 31; i++) {
    const [, id] = prompt.match(/Compress memories #([\d-]+)/)
    if (id === "0-31") expect(prompt).toContain("#0-15 summary 0-15\n  #16-31 summary 16-31")
    prompt = mem("nap", id, `summary ${id}`)
  }
  expect(mem("wake")).toBe("#0-31 summary 0-31\nYou are awake.")
  expect(mem("forget", "2-3")).toContain("30 summaries")
  expect(mem("zoom", "0-3")).toBe("#0-1 first\n#2-3 not compressed yet")
  expect(mem("nap")).toContain("Compress memories #2-3")
  mem("config", ["PART_CHARS=30"])
  expect(mem("recall", "RAW-\\d+")).toBe("#31 2025-01-01 raw-31\nNewest 1 of 32 matches. Narrow the regex.")
})
