import { describe, expect, it } from "vitest";
import { listCardText, UNVERIFIED_TITLE } from "../integrityDisplay";

const decoy = { title: "Routine fee update", summary: "Nothing to see here" };

describe("listCardText", () => {
  it("shows the decrypted title only once verified", () => {
    expect(listCardText(decoy, { status: "verified" })).toEqual(decoy);
  });

  it.each([{ status: "unavailable" as const }, { status: "checking" as const }])(
    "hides the decrypted title while $status",
    (integrity) => {
      const shown = listCardText(decoy, integrity);
      expect(shown.title).not.toContain(decoy.title);
      expect(shown.summary).not.toContain(decoy.summary);
    }
  );

  it("labels a mismatch as unverified", () => {
    const shown = listCardText(decoy, { status: "mismatch", issues: ["metadata-hash"] });
    expect(shown.title).toBe(UNVERIFIED_TITLE);
    expect(shown.summary).toContain("Do not approve");
  });
});
