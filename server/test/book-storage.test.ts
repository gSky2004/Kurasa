import { afterEach, expect, it, vi } from "vitest";
import { createBookStorage } from "../src/books/storage.js";

afterEach(() => vi.unstubAllGlobals());

it("refuses uploads to a bucket configured as public", async () => {
  const fetch = vi.fn(async (_input: RequestInfo | URL) => Response.json({ id: "books", name: "books", public: true }));
  vi.stubGlobal("fetch", fetch);
  const storage = createBookStorage("https://storage.example", "test-key", "books", "assets");
  await expect(storage.put("full", "books/test.pdf", Uint8Array.of(1), "application/pdf"))
    .rejects.toMatchObject({ code: "STORAGE_UNAVAILABLE" });
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(String(fetch.mock.calls[0]?.[0])).toContain("/storage/v1/bucket/books");
});
