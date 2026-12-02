import { defaultShouldDehydrateQuery, type Query } from "@tanstack/react-query";

/**
 * Query `meta` for data that must never reach persistent storage (decrypted emergency
 * proposal content and anything derived from it). The query cache is persisted to
 * localStorage, which outlives sign-out and wallet switches.
 */
export const NO_PERSIST_META = { persist: false } as const;

export function shouldPersistQuery(query: Query): boolean {
  return defaultShouldDehydrateQuery(query) && query.meta?.persist !== false;
}
