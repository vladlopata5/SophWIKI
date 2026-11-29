import test, { describe } from "node:test"
import assert from "node:assert"
import { fetchCanonical } from "./util"

describe("fetchCanonical", () => {
  test("revalidates HTML pages without consuming the returned body", async (t) => {
    const response = new Response("<h1>Updated article</h1>", {
      headers: { "content-type": "text/html; charset=utf-8" },
    })
    const fetchMock = t.mock.method(globalThis, "fetch", async () => response)
    const url = new URL("https://example.org/SophWIKI/article")

    const result = await fetchCanonical(url)

    assert.strictEqual(result, response)
    assert.equal(await result.text(), "<h1>Updated article</h1>")
    assert.equal(fetchMock.mock.callCount(), 1)
    assert.deepStrictEqual(fetchMock.mock.calls[0].arguments, [
      url.toString(),
      { cache: "no-cache" },
    ])
  })

  test("revalidates both an alias and its relative canonical target", async (t) => {
    const alias = new Response('<link rel="canonical" href="../articles/new-entry">', {
      headers: { "content-type": "text/html" },
    })
    const target = new Response("<h1>Canonical article</h1>", {
      headers: { "content-type": "text/html" },
    })
    let requestCount = 0
    const fetchMock = t.mock.method(globalThis, "fetch", async () => {
      requestCount++
      return requestCount === 1 ? alias : target
    })

    const result = await fetchCanonical(new URL("https://example.org/SophWIKI/aliases/old-entry"))

    assert.strictEqual(result, target)
    assert.equal(await result.text(), "<h1>Canonical article</h1>")
    assert.equal(fetchMock.mock.callCount(), 2)
    assert.deepStrictEqual(
      fetchMock.mock.calls.map((call) => call.arguments),
      [
        ["https://example.org/SophWIKI/aliases/old-entry", { cache: "no-cache" }],
        ["https://example.org/SophWIKI/articles/new-entry", { cache: "no-cache" }],
      ],
    )
  })

  test("returns non-HTML resources without parsing them as redirects", async (t) => {
    const response = new Response('<link rel="canonical" href="unexpected">', {
      headers: { "content-type": "application/pdf" },
    })
    const fetchMock = t.mock.method(globalThis, "fetch", async () => response)

    const result = await fetchCanonical(new URL("https://example.org/SophWIKI/attachment.pdf"))

    assert.strictEqual(result, response)
    assert.equal(result.bodyUsed, false)
    assert.equal(fetchMock.mock.callCount(), 1)
    assert.equal(fetchMock.mock.calls[0].arguments[1]?.cache, "no-cache")
  })
})
