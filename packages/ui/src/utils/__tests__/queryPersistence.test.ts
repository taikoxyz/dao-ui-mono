import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { NO_PERSIST_META, shouldPersistQuery } from "../queryPersistence";

async function cachedQuery(meta?: Record<string, unknown>) {
  const client = new QueryClient();
  await client.prefetchQuery({ queryKey: ["k"], queryFn: () => "value", meta });
  return client.getQueryCache().getAll()[0];
}

describe("shouldPersistQuery", () => {
  it("persists ordinary successful queries", async () => {
    expect(shouldPersistQuery(await cachedQuery())).toBe(true);
  });

  it("never persists queries marked as confidential", async () => {
    expect(shouldPersistQuery(await cachedQuery(NO_PERSIST_META))).toBe(false);
  });
});
