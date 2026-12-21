import { useState, useEffect } from "react";
import { OptimisticProposal } from "@/plugins/optimistic-proposals/utils/types";
import { ProposalStatus } from "@aragon/ods";
import { useGovernanceSettings } from "./useGovernanceSettings";
import { useVetoState } from "./useVetoState";

export const useProposalVariantStatus = (proposal: OptimisticProposal) => {
  const [status, setStatus] = useState({ variant: "", label: "" });
  // The onchain verdict, so the tag always agrees with the contract and with the veto card.
  const { thresholdReached: isVetoed } = useVetoState(proposal);

  useEffect(() => {
    if (!proposal || !proposal?.parameters || isVetoed === undefined) return;

    setStatus(
      isVetoed
        ? { variant: "critical", label: "Vetoed" }
        : proposal.active
          ? { variant: "info", label: "Active" }
          : proposal.executed
            ? { variant: "primary", label: "Executed" }
            : { variant: "success", label: "Executable" }
    );
  }, [proposal?.active, proposal?.executed, isVetoed, proposal]);

  return status;
};

export const useProposalStatus = (proposal: OptimisticProposal | null) => {
  const [status, setStatus] = useState<ProposalStatus>();
  const { governanceSettings } = useGovernanceSettings();
  // The onchain verdict, so the status always agrees with the contract and with the veto card.
  const { thresholdReached: isVetoed } = useVetoState(proposal);

  useEffect(() => {
    if (!proposal || !proposal?.parameters || isVetoed === undefined) {
      return;
    }

    setStatus(
      isVetoed
        ? ProposalStatus.VETOED
        : proposal.active
          ? ProposalStatus.ACTIVE
          : proposal.executed
            ? ProposalStatus.EXECUTED
            : ProposalStatus.ACCEPTED
    );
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
  };
};
