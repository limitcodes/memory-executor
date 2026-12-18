import { array, number, object, string } from "apps"

export const pageSize = 30
export const Page = object({
  total: number(),
  rows: array(object({ id: number(), size: number(), date: string(), text: string() })),
})
