import type { IProposalResource, ProposalMetadata } from "@/utils/types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asResources(value: unknown): IProposalResource[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .filter((entry) => typeof entry.name === "string" && typeof entry.url === "string")
    .map((entry) => ({ name: entry.name as string, url: entry.url as string }));
}

/**
 * Proposal metadata comes from IPFS and is written by the proposer, so its shape is untrusted.
 * A non-string title reaching React as a child, or a non-array `resources`, would crash the list
 * or the page. Anything off-shape is dropped, which the cards and pages then show as unavailable.
 */
export function sanitizeProposalMetadata(raw: unknown): ProposalMetadata {
  if (!isRecord(raw)) return { title: "", summary: "", description: "", resources: [] };

  return {
    title: asText(raw.title),
    summary: asText(raw.summary),
    description: asText(raw.description),
    resources: asResources(raw.resources),
  };
}
