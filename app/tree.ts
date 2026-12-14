export type Block = { start: number; size: number }

export function label({ start, size }: Block) {
  return size === 1 ? `${start}` : `${start}-${start + size - 1}`
}

export function parseBlock(id: string): Block {
  if (!/^\d+-\d+$/.test(id)) throw new Error(`'${id}' is not a block id.`)
  const [start, end] = id.split("-").map(Number)
  const size = end - start + 1
  if (!Number.isSafeInteger(end + 1) || size < 2 || 2 ** Math.floor(Math.log2(size)) !== size || start % size) {
    throw new Error(`${id} is not a block. Copy the id printed by wake, like 16-31.`)
  }
  return { start, size }
}

export function halves({ start, size }: Block): Block[] {
  return [{ start, size: size / 2 }, { start: start + size / 2, size: size / 2 }]
}

export function cover(total: number, budget: number): Block[] {
  if (total <= budget) return Array.from({ length: total }, (_, start) => ({ start, size: 1 }))

  function tile(alpha: number) {
    const blocks: Block[] = []
    function visit(start: number, size: number) {
      if (start >= total || (blocks.length > budget && alpha < 1)) return
      if (size > 1 && (start + size > total || size > alpha * (total - start))) {
        visit(start, size / 2)
        visit(start + size / 2, size / 2)
      } else {
        blocks.push({ start, size })
      }
    }
    visit(0, 2 ** Math.ceil(Math.log2(total)))
    return blocks
  }

  let low = 0, high = 1
  for (let i = 0; i < 60; i++) {
    const mid = (low + high) / 2
    if (tile(mid).length > budget) low = mid
    else high = mid
  }
  const blocks = tile(high)
  while (blocks.length < budget) {
    const i = blocks.findLastIndex(block => block.size > 1)
    if (i < 0) break
    blocks.splice(i, 1, ...halves(blocks[i]))
  }
  return blocks
}
