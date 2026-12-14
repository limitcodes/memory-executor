import type { QueryContext } from "apps"
import { cover, halves, label, parseBlock, type Block } from "./tree.ts"
import { instructions } from "./setup.ts"

const noteDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" })
const defaults = { WAKE_LINES: 96, ENTRY_CHARS: 280, PART_CHARS: 20000, PART_LINES: 500 }
type Key = keyof typeof defaults
const descriptions = {
  WAKE_LINES: "the memory context: how many lines wake prints",
  ENTRY_CHARS: "the longest one memory may be, in bytes",
  PART_CHARS: "output paging: largest part, in bytes",
  PART_LINES: "output paging: largest part, in lines",
}
type Entry = { id: number; date: string; text: string }
type Sql = QueryContext["sql"]
const encoder = new TextEncoder()
const bytes = (text: string) => encoder.encode(text).length
const format = (e: Entry) => `#${e.id} ${e.date} ${e.text}`
function count(n: number, noun: string) {
  if (n === 1) return `1 ${noun}`
  if (noun.endsWith("y")) return `${n} ${noun.slice(0, -1)}ies`
  return `${n} ${noun}${noun.endsWith("h") ? "es" : "s"}`
}

export function init(sql: Sql) {
  const fresh = sql.exec("INSERT OR IGNORE INTO settings (id) VALUES (1)").rowsWritten
  const mem = new Memory(sql)
  const status = fresh ? "Created mem." : `Found mem: ${count(mem.total, "memory")}.`
  return `${status}\n\n${instructions(mem.settings.ENTRY_CHARS)}`
}

export class Memory {
  private sql: Sql
  private overrides: Partial<typeof defaults>
  readonly total: number

  constructor(sql: Sql) {
    this.sql = sql
    const [row] = sql.exec<{ overrides: string }>("SELECT overrides FROM settings").toArray()
    if (!row) throw new Error("No memory. Run: tools.mem.init({})")
    this.overrides = JSON.parse(row.overrides)
    this.total = sql.exec<{ n: number }>("SELECT coalesce(max(id) + 1, 0) AS n FROM memories").one().n
  }

  get settings() {
    return { ...defaults, ...this.overrides }
  }

  config(changes: readonly string[] = []) {
    for (const change of changes) {
      const [name, value, extra] = change.split("=")
      const key = name.trim().toUpperCase() as Key
      if (!Object.hasOwn(defaults, key) || value === undefined || extra !== undefined) {
        throw new Error(`Expected NAME=VALUE. Names: ${Object.keys(defaults).join(", ")}`)
      }
      const n = Number(value)
      if (!value.trim()) delete this.overrides[key]
      else if (!/^\d+$/.test(value.trim()) || !Number.isSafeInteger(n) || n < 1) {
        throw new Error(`${key} must be a positive whole number.`)
      } else if (key === "ENTRY_CHARS" && n > 280) throw new Error("ENTRY_CHARS is at most 280.")
      else this.overrides[key] = n
    }
    if (changes.length) this.sql.exec("UPDATE settings SET overrides = ?", JSON.stringify(this.overrides))
    return (Object.keys(defaults) as Key[]).map(key => {
      const suffix = key in this.overrides ? ` (default ${defaults[key]})` : ""
      return `${key.padEnd(12)} ${String(this.settings[key]).padEnd(7)} ${descriptions[key]}${suffix}`
    }).join("\n")
  }

  private check(input: string) {
    const text = input.trim()
    if (!text) throw new Error("Empty. A memory is one line of text.")
    if (/[\r\n]/.test(text)) throw new Error("A memory is one line: merge them, or note them separately.")
    const n = bytes(text)
    if (n > this.settings.ENTRY_CHARS) throw new Error(`Too long: ${n} bytes, limit ${this.settings.ENTRY_CHARS}. Compress it further.`)
    return text
  }

  private entries(start: number, size: number) {
    return this.sql.exec<Entry>("SELECT * FROM memories WHERE id >= ? AND id < ? ORDER BY id", start, start + size).toArray()
  }

  private summary({ size, start }: Block) {
    return this.sql.exec<{ text: string }>("SELECT text FROM summaries WHERE size = ? AND start = ?", size, start).toArray()[0]?.text
  }

  private pending(total: number) {
    let next: Block | undefined
    let remaining = 0
    for (let size = 2; size <= total; size *= 2) {
      const { start } = this.sql.exec<{ start: number }>(
        "SELECT coalesce(max(start) + ?, 0) AS start FROM summaries WHERE size = ?", size, size
      ).one()
      if (start + size > total) continue
      next ??= { start, size }
      remaining += Math.floor((total - start) / size)
    }
    return { next, remaining }
  }

  private prompt(total: number) {
    const { next, remaining } = this.pending(total)
    if (!next) return ""
    const id = label(next)
    const lines = next.size <= 16
      ? this.entries(next.start, next.size).map(format)
      : halves(next).map(block => {
          const text = this.summary(block)
          if (!text) throw new Error(`Missing summary #${label(block)}.`)
          return `#${label(block)} ${text}`
        })
    const tail = remaining > 1 ? `\n${count(remaining - 1, "compression")} ${remaining === 2 ? "remains" : "remain"} after this one.` : ""
    return `Compress memories #${id} into one line of at most ${this.settings.ENTRY_CHARS} bytes.
Keep what has lasting effect, drop what does not. Invent nothing.

  ${lines.join("\n  ")}
${tail}
Run: tools.mem.nap({id:"${id}",text:"<your line>"})`
  }

  note(input: string) {
    const date = noteDate.format(new Date())
    this.sql.exec("INSERT INTO memories VALUES (?, ?, ?)", this.total, date, this.check(input))
    return [`Saved as #${this.total}.`, this.prompt(this.total + 1)].filter(Boolean).join("\n\n")
  }

  nap(id?: string, text?: string) {
    if ((id === undefined) !== (text === undefined)) throw new Error("Supply both id and text, or neither.")
    let status = ""
    if (id !== undefined && text !== undefined) {
      const block = parseBlock(id)
      const { next } = this.pending(this.total)
      if (!next) return "Nothing left to compress."
      if (label(block) === label(next)) {
        this.sql.exec("INSERT INTO summaries VALUES (?, ?, ?)", block.size, block.start, this.check(text))
        status = `${label(block)} saved.`
      } else if (this.summary(block)) status = `${label(block)} is already settled.`
      else throw new Error(`Wrong block: ${id}. Blocks are built in order; the next is ${label(next)}. Run: tools.mem.nap({})`)
    }
    const prompt = this.prompt(this.total)
    return [status, prompt || "Nothing left to compress."].filter(Boolean).join(prompt ? "\n\n" : "\n")
  }

  wake(part = 1, total = this.total) {
    if (!Number.isSafeInteger(total) || total < 0 || total > this.total) throw new Error(`Invalid snapshot. The log holds ${count(this.total, "memory")}.`)
    if (!total) return 'No memories yet. Record the first with: tools.mem.note({text:"<one line>"})\nYou are awake.'
    const { WAKE_LINES, PART_LINES, PART_CHARS } = this.settings
    const pages: string[][] = [[]]
    let page = pages[0], used = 0
    for (const block of cover(total, WAKE_LINES)) {
      const text = block.size === 1 ? format(this.entries(block.start, 1)[0]) : this.summary(block)
      if (!text) {
        const { remaining } = this.pending(total)
        return `Cannot wake: the memory context needs #${label(block)}, which is not compressed yet.\nDo the ${count(remaining, "compression")} below, then run tools.mem.wake({}) again.\n\n${this.prompt(total)}`
      }
      const line = block.size === 1 ? text : `#${label(block)} ${text}`
      const n = bytes(line) + 1
      if (page.length && (page.length >= PART_LINES || used + n > PART_CHARS)) {
        page = []
        pages.push(page)
        used = 0
      }
      page.push(line)
      used += n
    }
    if (!Number.isSafeInteger(part) || part < 1 || part > pages.length) throw new Error(`No part ${part}: the memory has ${count(pages.length, "part")}.`)
    const lines = pages[part - 1]
    if (pages.length > 1) lines.unshift(`Your memory, part ${part} of ${pages.length}, oldest first (${count(total, "memory")}).`)
    if (part < pages.length) lines.push(`Not awake yet. Run: tools.mem.wake({part:${part + 1},total:${total}})`)
    else {
      lines.push("You are awake.")
      const prompt = this.prompt(total)
      if (prompt) lines.push("", prompt)
    }
    return lines.join("\n")
  }

  zoom(id: string) {
    const block = parseBlock(id)
    if (block.start >= this.total) throw new Error(`#${id} is beyond the memory: it holds ${count(this.total, "memory")}.`)
    return halves(block).filter(b => b.start < this.total).map(b =>
      b.size === 1 ? format(this.entries(b.start, 1)[0]) : `#${label(b)} ${this.summary(b) ?? "not compressed yet"}`
    ).join("\n")
  }

  forget(id: string) {
    const block = parseBlock(id)
    let gone = 0
    for (let size = block.size; size <= this.total; size *= 2) {
      const start = Math.floor(block.start / size) * size
      gone += this.sql.exec("DELETE FROM summaries WHERE size = ? AND start >= ?", size, start).rowsWritten
    }
    if (!gone) throw new Error(`No summary at ${id}.`)
    return `Forgot ${count(gone, "summary")}, from ${label(block)} up. Run: tools.mem.nap({})`
  }

  recall(regex: string) {
    const pattern = new RegExp(regex, "iu")
    const limit = this.settings.PART_CHARS
    const lines: string[] = []
    let hits = 0, used = 0
    for (let end = this.total; end > 0; end -= 500) {
      for (const entry of this.entries(end - 500, 500).reverse()) {
        const line = format(entry)
        if (!pattern.test(line)) continue
        hits++
        used += bytes(line) + 1
        if (used <= limit) lines.push(line)
      }
    }
    if (!hits) return "No match."
    const matches = count(hits, "match")
    const footer = lines.length < hits ? `Newest ${lines.length} of ${matches}. Narrow the regex.` : `${matches}.`
    return `${lines.reverse().join("\n")}\n${footer}`
  }

  import(content: string) {
    let last = this.entries(this.total - 1, 1)[0]?.date ?? "0000-00-00"
    let id = this.total
    for (const [i, line] of content.split(/\r\n?|\n/).entries()) {
      if (!line.trim()) continue
      const date = line.slice(0, 10)
      if (!/^\d{4}-\d\d-\d\d /.test(line)) throw new Error(`line ${i + 1}: expected 'YYYY-MM-DD <text>'.`)
      const parsed = new Date(date)
      if (date.startsWith("0000") || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
        throw new Error(`line ${i + 1}: ${date} is not a real date.`)
      }
      if (date < last) throw new Error(`line ${i + 1}: date ${date} precedes the previous memory (${last}).`)
      const text = line.slice(11).trim()
      if (!text || bytes(text) > this.settings.ENTRY_CHARS) throw new Error(`line ${i + 1}: ${bytes(text)} bytes, limit ${this.settings.ENTRY_CHARS}.`)
      this.sql.exec("INSERT INTO memories VALUES (?, ?, ?)", id++, date, text)
      last = date
    }
    if (id === this.total) throw new Error("Input has no memories.")
    const { remaining } = this.pending(id)
    return `Imported ${count(id - this.total, "memory")}, #${this.total} to #${id - 1}.` +
      (remaining ? `\n${count(remaining, "compression")} pending. Run: tools.mem.nap({})` : "")
  }
}
