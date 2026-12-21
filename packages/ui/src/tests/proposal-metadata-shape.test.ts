import { describe, expect, test } from "vitest";
import { sanitizeProposalMetadata } from "@/utils/proposalMetadata";

describe("sanitizeProposalMetadata", () => {
  test("keeps well-formed metadata as is", () => {
    const metadata = {
      title: "Upgrade the bridge",
      summary: "Bumps the bridge to v2",
      description: "Full text",
      resources: [{ name: "Forum", url: "https://forum.example" }],
    };

    expect(sanitizeProposalMetadata(metadata)).toEqual(metadata);
  });

  test("drops text fields that are not strings, so they cannot reach React as children", () => {
    const metadata = { title: {}, summary: 42, description: ["a"], resources: [] };

    expect(sanitizeProposalMetadata(metadata)).toEqual({ title: "", summary: "", description: "", resources: [] });
  });

  test("replaces a resources field that is not an array", () => {
    expect(sanitizeProposalMetadata({ title: "T", resources: { name: "x" } }).resources).toEqual([]);
    expect(sanitizeProposalMetadata({ title: "T", resources: "https://x" }).resources).toEqual([]);
  });

  test("drops resource entries without a string name and url", () => {
    const resources = [
      { name: "Forum", url: "https://forum.example" },
      { name: "No url" },
      { name: 1, url: "https://x" },
      null,
      "https://bare-string",
    ];

    expect(sanitizeProposalMetadata({ title: "T", resources }).resources).toEqual([
      { name: "Forum", url: "https://forum.example" },
    ]);
  });

  test.each([undefined, null, "", "a string", 7, ["array"]])("treats %j as empty metadata", (raw) => {
    expect(sanitizeProposalMetadata(raw)).toEqual({ title: "", summary: "", description: "", resources: [] });
  });
});
