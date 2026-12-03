import { describe, expect, test } from "bun:test"
import { titleMatches } from "../src/boards"
import { sourceFor } from "../src/commands/detail"
import { runCLI, parseJSON } from "./helpers"

interface SearchOut {
  meta: { count: number; page: number; boards: string[]; errors: { board: string; error: string }[] }
  results: { id: string; title: string; company: string | null; location: string | null; date: string | null; url: string; board: string }[]
}

describe("unit", () => {
  test("titleMatches is a case/punctuation-insensitive phrase match", () => {
    expect(titleMatches("Software Engineer, Test Infrastructure", "test infrastructure")).toBe(true)
    expect(titleMatches("Site Reliability & Developer Experience", "developer experience")).toBe(true)
    expect(titleMatches("Learning Developer with EHR Experience", "developer experience")).toBe(false)
    expect(titleMatches("Senior SDETs", "SDET")).toBe(false)
    expect(titleMatches("anything", undefined)).toBe(true)
  })
  test("sourceFor accepts only the supported posting hosts over https", () => {
    expect(sourceFor("https://jobs.ashbyhq.com/acme/123")?.source).toBe("ashby")
    expect(sourceFor("https://boards.greenhouse.io/acme/jobs/1")?.source).toBe("greenhouse")
    expect(sourceFor("https://jobs.lever.co/acme/1")?.source).toBe("lever")
    expect(sourceFor("https://jobs.accel.com/companies/acme/jobs/1-x")?.source).toBe("getro")
    expect(sourceFor("https://jobs.scalevp.com/companies/acme/jobs/1-x")?.source).toBe("getro")
    expect(sourceFor("https://jobs.accel.com/jobs")).toBeNull()
    expect(sourceFor("http://jobs.lever.co/acme/1")).toBeNull()
    expect(sourceFor("https://evil.example/jobs.lever.co")).toBeNull()
  })
})

describe("cli errors", () => {
  test("unknown flag exits 1 with JSON error on stderr", async () => {
    const r = await runCLI(["search", "--bogus", "x"])
    expect(r.exitCode).toBe(1)
    expect(JSON.parse(r.stderr).code).toBe("UNKNOWN_FLAG")
  })
  test("bad board is rejected", async () => {
    const r = await runCLI(["search", "--board", "capitalg"])
    expect(r.exitCode).toBe(1)
    expect(JSON.parse(r.stderr).code).toBe("BAD_ARG")
  })
  test("page 2 is refused", async () => {
    const r = await runCLI(["search", "--page", "2"])
    expect(JSON.parse(r.stderr).code).toBe("PAGE_UNSUPPORTED")
  })
  test("detail without url / unsupported host", async () => {
    expect(JSON.parse((await runCLI(["detail"])).stderr).code).toBe("NO_ID")
    expect(JSON.parse((await runCLI(["detail", "https://example.com/job/1"])).stderr).code).toBe("UNSUPPORTED_URL")
  })
})

describe("live search", () => {
  for (const [board, q] of [["sequoia", "software engineer"], ["gv", "software engineer"], ["accel", "software engineer"], ["scalevp", "software engineer"], ["greylock", ""]] as const) {
    test(`${board} returns results`, async () => {
      const args = ["search", "-b", board, "--limit", "3"]
      if (q) args.push("-q", q)
      const out = parseJSON<SearchOut>(await runCLI(args))
      expect(out.meta.errors).toEqual([])
      expect(out.results.length).toBeGreaterThan(0)
      for (const r of out.results) {
        expect(r.id).toBeTruthy()
        expect(r.title).toBeTruthy()
        expect(r.url).toMatch(/^https:\/\//)
        expect(r.board).toBe(board)
      }
    })
  }
})
