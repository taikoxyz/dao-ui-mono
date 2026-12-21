import { useState, useEffect } from "react";
import { OptimisticProposal } from "@/plugins/optimistic-proposals/utils/types";
import { ProposalStatus } from "@aragon/ods";
import { useGovernanceSettings } from "./useGovernanceSettings";
import { useVetoState } from "./useVetoState";
import { deriveProposalStatus } from "../utils/proposal-status";

const VARIANT_STATUS = {
  [ProposalStatus.VETOED]: { variant: "critical", label: "Vetoed" },
  [ProposalStatus.ACTIVE]: { variant: "info", label: "Active" },
  [ProposalStatus.EXECUTED]: { variant: "primary", label: "Executed" },
  [ProposalStatus.ACCEPTED]: { variant: "success", label: "Executable" },
} as const;

export const useProposalVariantStatus = (proposal: OptimisticProposal) => {
  const [status, setStatus] = useState({ variant: "", label: "" });
  // The onchain verdict, so the tag always agrees with the contract and with the veto card.
  const { thresholdReached: isVetoed } = useVetoState(proposal);

  useEffect(() => {
    if (!proposal || !proposal?.parameters) return;
    const derived = deriveProposalStatus(proposal, isVetoed);
    if (derived === undefined) return;

    setStatus(VARIANT_STATUS[derived as keyof typeof VARIANT_STATUS]);
  }, [proposal?.active, proposal?.executed, isVetoed, proposal]);

  return status;
};

export const useProposalStatus = (proposal: OptimisticProposal | null) => {
  const [status, setStatus] = useState<ProposalStatus>();
  const { governanceSettings } = useGovernanceSettings();
  // The onchain verdict, so the status always agrees with the contract and with the veto card.
  const { thresholdReached: isVetoed, isError: statusError } = useVetoState(proposal);

  useEffect(() => {
    if (!proposal || !proposal?.parameters) return;
    const derived = deriveProposalStatus(proposal, isVetoed);
    if (derived !== undefined) setStatus(derived);
  }, [proposal?.active, proposal?.executed, isVetoed, proposal]);

  const isEmergency = !!proposal && proposal.parameters.vetoStartDate === proposal.parameters.vetoEndDate;
  const isPastEndDate = !!proposal && proposal.parameters.vetoEndDate * 1000n < Date.now();

  // Both periods come from the same contract read, so they resolve together.
  // Until they do, the window booleans below collapse to false and callers must
  // not read that as "past the timelock" — see getPhaseTag.
  const governanceSettingsLoaded =
    governanceSettings.timelockPeriod !== undefined && governanceSettings.l2AggregationGracePeriod !== undefined;

  let isL2GracePeriod = false;
  let isTimelockPeriod = false;
  let l2GracePeriodEnd = 0n;
  let timelockPeriodEnd = 0n;

  if (!isEmergency && status === ProposalStatus.ACCEPTED) {
    let l2AggregationGracePeriod = 0;
    let timelockPeriod = 0;

    if (!!proposal && !proposal.parameters.unavailableL2 && governanceSettings.l2AggregationGracePeriod) {
      l2AggregationGracePeriod = governanceSettings.l2AggregationGracePeriod;
    }
    if (governanceSettings.timelockPeriod) {
      timelockPeriod = governanceSettings.timelockPeriod;
    }

    if (proposal) {
      l2GracePeriodEnd = (proposal.parameters.vetoEndDate + BigInt(l2AggregationGracePeriod)) * 1000n;
      timelockPeriodEnd = l2GracePeriodEnd + BigInt(timelockPeriod) * 1000n;

      if (isPastEndDate) {
        if (proposal.parameters.vetoEndDate * 1000n <= Date.now() && Date.now() < l2GracePeriodEnd) {
          isL2GracePeriod = true;
        } else if (l2GracePeriodEnd <= Date.now() && Date.now() < timelockPeriodEnd) {
          isTimelockPeriod = true;
        }
      }
    }
  }

  return {
    status,
    isEmergency,
    isL2GracePeriod,
    isTimelockPeriod,
    isPastEndDate,
    l2GracePeriodEnd,
    timelockPeriodEnd,
    governanceSettingsLoaded,
    /** The veto verdict could not be read; status stays undefined (unless executed) until it can. */
    statusError: statusError && status === undefined,
  };
};
