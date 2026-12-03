import { describe, expect, test } from "bun:test"
import { runCLI, parseJSON } from "./helpers"
import { parseListing } from "../src/helpers"
import { normalizeId } from "../src/commands/detail"
import { buildSearchUrl } from "../src/commands/search"

interface Out { meta: { count: number; page: number }; results: { id: string; title: string; url: string; date: string | null; company: string | null }[] }

describe("live", () => {
  test("search returns jobs with id/title/url", async () => {
    const out = parseJSON<Out>(await runCLI(["search", "-q", "engineer", "--job-type", "engineering", "--limit", "5"]))
    expect(out.results.length).toBeGreaterThan(0)
    for (const r of out.results) {
      expect(r.title).toBeTruthy()
      expect(r.url).toStartWith("https://jobs.a16z.com/jobs/")
      expect(r.id).toContain("--")
    }
  })
  test("detail returns a description for a search result", async () => {
    const out = parseJSON<Out>(await runCLI(["search", "-q", "engineer", "--job-type", "engineering", "--limit", "1"]))
    const d = parseJSON<{ description: string | null }>(await runCLI(["detail", out.results[0].id]))
    expect((d.description ?? "").length).toBeGreaterThan(100)
  })
})

describe("argument errors", () => {
  test("unknown flag", async () => {
    const r = await runCLI(["search", "--bogus", "x"])
    expect(r.exitCode).toBe(1)
    expect(JSON.parse(r.stderr).code).toBe("UNKNOWN_FLAG")
  })
  test("page > 1 is refused, not silently page 1", async () => {
    const r = await runCLI(["search", "-q", "engineer", "--page", "2"])
    expect(r.exitCode).toBe(1)
    expect(JSON.parse(r.stderr).code).toBe("PAGE_UNSUPPORTED")
  })
  test("bad --remote", async () => {
    expect((await runCLI(["search", "--remote", "onsite"])).exitCode).toBe(1)
  })
  test("detail without id", async () => {
    expect((await runCLI(["detail"])).exitCode).toBe(1)
  })
})

describe("offline", () => {
  test("url builder maps flags to board params", () => {
    const u = new URL(buildSearchUrl({ query: "sdet", jobType: "engineering", remote: "remote", jobage: 14, location: "city:4140963", page: 1, format: "json" }))
    expect(u.searchParams.get("q")).toBe("sdet")
    expect(u.searchParams.get("jobTypes")).toBe("engineering")
    expect(u.searchParams.get("remoteOnly")).toBe("true")
    expect(u.searchParams.get("postedSince")).toBe("P14D")
    expect(u.searchParams.get("locations")).toBe("city:4140963")
  })
  test("listing parser reads RSC job objects and survives a bad chunk", () => {
    const job = { id: "ats:x1", ats_posting_id: "abc123", title: "SDET", company_name: "Acme", company_slug: "acme", posted_at: "2026-11-01T00:00:00Z" }
    const chunk = JSON.stringify(`1:["$","div",null,{"jobs":[${JSON.stringify(job)}],"total":1}]`)
    const html = `<script>self.__next_f.push([1,"\\q broken"])</script><script>self.__next_f.push([1,${chunk}])</script>`
    const { jobs, total } = parseListing(html)
    expect(jobs.map((j) => j.title)).toEqual(["SDET"])
    expect(total).toBe(1)
  })
  test("id normalisation", () => {
    expect(normalizeId("acme/abc12345--sdet")).toBe("/jobs/acme/abc12345--sdet")
    expect(normalizeId("https://jobs.a16z.com/jobs/acme/abc12345--sdet")).toBe("/jobs/acme/abc12345--sdet")
    expect(normalizeId("https://evil.example/jobs/acme/abc12345--sdet")).toBeNull()
  })
})
