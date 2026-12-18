import { useMemo, useState } from "react"
import { createRoot } from "react-dom/client"
import { createAppClient, queryReference } from "apps/client"
import { useAppQuery } from "apps/react"
import type { browse } from "../index.ts"
import { Page, pageSize } from "../page.ts"
import "./style.css"

const client = createAppClient()
const ref = queryReference<typeof browse>("browse")
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" })

function Viewer() {
  const [summaries, setSummaries] = useState(false)
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(0)
  const atom = useMemo(() => client.queryAtom(ref, { summaries, search: search.trim(), page }, Page), [summaries, search, page])
  const { data, pending, error } = useAppQuery(atom)
  const pages = Math.ceil((data?.total ?? 0) / pageSize)
  const kind = summaries ? "summaries" : "memories"
  return <main>
    <header>
      <img src="/_executor/icon.svg" width="38" height="38" alt="" />Mem
      <span role="status">{error ? "Offline" : pending ? "Syncing" : "Live"}</span>
    </header>
    <h1>Memory log<span>.</span></h1>
    <section aria-label="Filter memory log">
      <nav>
        {["Memories", "Summaries"].map((name, i) =>
          <button key={name} aria-pressed={summaries === Boolean(i)}
            onClick={() => { setSummaries(Boolean(i)); setPage(0) }}>{name}</button>
        )}
      </nav>
      <label>
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <circle cx="8" cy="8" r="6"/><path d="m12.5 12.5 5 5"/>
        </svg>
        <input type="search" aria-label={`Search ${kind}`} placeholder={`Search ${kind}`} value={search}
          onChange={e => { setSearch(e.target.value); setPage(0) }} />
      </label>
    </section>
    {error ? <p role="alert">Could not load {kind}. Refresh to retry.</p> : data && <>
      <div className="caption">{data.total} {data.total === 1 ? "entry" : "entries"} <span>Newest first</span></div>
      <ol>
        {data.rows.map(({ id, size, date, text }) =>
          <li key={`${id}:${size}`}>
            <code>#{id}{size > 1 && `-${id + size - 1}`}</code>
            <div>{text}</div>
            {date ? <time dateTime={date}>{dateFormat.format(new Date(date))}</time> : <small>{size} notes</small>}
          </li>
        )}
      </ol>
      {!data.total && <p>{search.trim() ? `No matching ${kind}.` : summaries
        ? "Summaries appear when your agent compresses a pair of notes."
        : "Ask your agent to run mem.init and save your first note."}</p>}
      {(pages > 1 || page > 0) && <footer>
        <button disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
        {page + 1} / {pages}
        <button disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</button>
      </footer>}
    </>}
  </main>
}

createRoot(document.getElementById("root")!).render(<Viewer />)
