import { describe, expect, test } from "bun:test"
import { runCLI, parseJSON } from "./helpers"
import { parseHeader, parseJobStoryTitle } from "../src/helpers"
import { normalizeId } from "../src/commands/detail"

interface Out { meta: { count: number; page: number }; results: { id: string; title: string | null; url: string; date: string | null }[] }

describe("live search", () => {
  test("whoishiring search returns postings with id/url", async () => {
    const out = parseJSON<Out>(await runCLI(["search", "-q", "engineer", "--source", "whoishiring", "--limit", "5"]))
    expect(out.results.length).toBeGreaterThan(0)
    for (const r of out.results) {
      expect(r.id).toMatch(/^\d+$/)
      expect(r.url).toStartWith("https://news.ycombinator.com/item?id=")
      expect(r.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    }
  })

  test("yc job stories search returns titled results", async () => {
    const out = parseJSON<Out>(await runCLI(["search", "-q", "engineer", "--source", "yc", "--limit", "3"]))
    expect(out.results.length).toBeGreaterThan(0)
    expect(out.results[0].title).toBeTruthy()
  })
})

describe("argument errors", () => {
  test("unknown flag exits 1 with JSON on stderr", async () => {
    const r = await runCLI(["search", "--bogus", "x"])
    expect(r.exitCode).toBe(1)
    expect(JSON.parse(r.stderr).code).toBe("UNKNOWN_FLAG")
    expect(r.stdout).toBe("")
  })
  test("empty query is rejected", async () => {
    const r = await runCLI(["search", "-q", ""])
    expect(r.exitCode).toBe(1)
  })
  test("bad month is rejected", async () => {
    const r = await runCLI(["search", "--month", "2026-13"])
    expect(r.exitCode).toBe(1)
  })
  test("detail without id exits 1", async () => {
    const r = await runCLI(["detail"])
    expect(r.exitCode).toBe(1)
    expect(JSON.parse(r.stderr).code).toBe("NO_ID")
  })
})

describe("parsers", () => {
  test("header line", () => {
    const h = parseHeader("Acme | Senior Backend Engineer and Senior SDET roles | REMOTE (US) | Full-time | $150k | https://x.io/")
    expect(h.company).toBe("Acme")
    expect(h.title).toBe("Senior Backend Engineer and Senior SDET roles")
    expect(h.location).toBe("REMOTE (US)")
  })
  test("no header -> nulls", () => {
    expect(parseHeader("We are hiring lots of people.")).toEqual({ company: null, title: null, location: null })
  })
  test("YC job story title", () => {
    expect(parseJobStoryTitle("Converge (YC S23) Is Hiring a Founding Platform Engineer")).toEqual({
      company: "Converge", title: "Founding Platform Engineer",
    })
  })
  test("detail id normalisation rejects other hosts", () => {
    expect(normalizeId("50343014")).toBe("50343014")
    expect(normalizeId("https://news.ycombinator.com/item?id=50343014")).toBe("50343014")
    expect(normalizeId("https://evil.example/item?id=50343014")).toBeNull()
    expect(normalizeId("news.ycombinator.com.evil.io/item?id=50343014")).toBeNull()
  })
})
