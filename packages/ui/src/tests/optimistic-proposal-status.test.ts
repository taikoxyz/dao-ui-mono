import { describe, expect, test } from "vitest";
import { ProposalStatus } from "@aragon/ods";
import { deriveProposalStatus } from "@/plugins/optimistic-proposals/utils/proposal-status";

const open = { active: true, executed: false };
const ended = { active: false, executed: false };

describe("deriveProposalStatus", () => {
  test("follows the contract's veto verdict", () => {
    expect(deriveProposalStatus(open, true)).toBe(ProposalStatus.VETOED);
    expect(deriveProposalStatus(ended, true)).toBe(ProposalStatus.VETOED);
    expect(deriveProposalStatus(open, false)).toBe(ProposalStatus.ACTIVE);
    expect(deriveProposalStatus(ended, false)).toBe(ProposalStatus.ACCEPTED);
  });

  test("knows an executed proposal without the verdict, since a vetoed one cannot execute", () => {
    expect(deriveProposalStatus({ active: false, executed: true }, undefined)).toBe(ProposalStatus.EXECUTED);
  });

  test("is unknown while the verdict is unknown", () => {
    expect(deriveProposalStatus(open, undefined)).toBeUndefined();
    expect(deriveProposalStatus(ended, undefined)).toBeUndefined();
  });
});
