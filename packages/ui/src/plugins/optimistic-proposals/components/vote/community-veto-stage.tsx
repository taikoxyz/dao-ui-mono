import { FC } from "react";
import { Card, Tag, Button, Icon, IconType, Tabs } from "@aragon/ods";
import { Tabs as RadixTabsRoot } from "@radix-ui/react-tabs";
import { formatUnits } from "viem";
import { compactNumber } from "@/utils/numbers";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import { VotesDataList } from "@/components/proposalVoting/votesDataList/votesDataList";
import type { IVote } from "@/utils/types";
import { formatVetoDurationLabel } from "@/plugins/optimistic-proposals/utils/standard-proposal-cycle";
import { formatPercentDown, getVetoProgress } from "@/plugins/optimistic-proposals/utils/veto-progress";

dayjs.extend(relativeTime);

interface CommunityVetoStageProps {
  vetoCount: bigint;
  /** The voting power the veto threshold is measured against; undefined while it loads. */
  effectiveVotingPower?: bigint;
  /** The proposal's minimum veto ratio in parts per million; undefined until the proposal loads. */
  minVetoRatio?: number;
  /** isMinVetoRatioReached from the contract; decides "threshold reached" when known. */
  thresholdReached?: boolean;
  /** Reading voting power from the plugin failed. */
  votingPowerError?: boolean;
  /** "loading" while the veto verdict is read; "unavailable" if reading it failed. */
  status: "active" | "passed" | "defeated" | "executed" | "pending" | "loading" | "unavailable";
  startDate?: number;
  endDate?: number;
  canVeto?: boolean;
  onVeto?: () => void;
  isVetoLoading?: boolean;
  hasVetoed?: boolean;
  tokenSymbol?: string;
  votes?: IVote[];
  snapshotBlock?: number;
}

export const CommunityVetoStage: FC<CommunityVetoStageProps> = ({
  vetoCount,
  effectiveVotingPower,
  minVetoRatio,
  thresholdReached: contractReached,
  votingPowerError = false,
  status,
  startDate,
  endDate,
  canVeto = false,
  onVeto,
  isVetoLoading = false,
  hasVetoed = false,
  tokenSymbol = "TAIKO",
  votes = [],
  snapshotBlock,
}) => {
  const durationLabel = formatVetoDurationLabel(startDate, endDate);
  const {
    loaded,
    requiredToVeto,
    thresholdPercentage,
    vetoPercentage,
    remainingPercentage,
    progressPercentage,
    thresholdReached,
  } = getVetoProgress(vetoCount, effectiveVotingPower, minVetoRatio, contractReached);
  const thresholdLabel = thresholdPercentage === undefined ? "-" : `${thresholdPercentage}%`;
  const vetoPercentageLabel = vetoPercentage === undefined ? "-" : `${formatPercentDown(vetoPercentage, 2)}%`;

  const now = Date.now();
  const timeRemaining = endDate && status === "active" ? endDate - now : 0;
  const daysRemaining = Math.floor(timeRemaining / (1000 * 60 * 60 * 24));
  const hoursRemaining = Math.floor((timeRemaining % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

  const getStatusIcon = () => {
    if (status === "defeated" || thresholdReached)
      return <Icon icon={IconType.CLOSE} size="md" className="text-critical-600" />;
    if (status === "passed" || status === "executed")
      return <Icon icon={IconType.CHECKMARK} size="md" className="text-success-600" />;
    if (status === "active") return <Icon icon={IconType.CLOCK} size="md" className="text-primary-600" />;
    return <Icon icon={IconType.CLOCK} size="md" className="text-neutral-400" />;
  };

  const getStatusTag = () => {
    if (status === "defeated") return <Tag variant="critical" label="Vetoed" />;
    if (status === "passed") return <Tag variant="success" label="Passed" />;
    if (status === "executed") return <Tag variant="neutral" label="Executed" />;
    if (status === "active" && thresholdReached) return <Tag variant="critical" label="Will be vetoed" />;
    if (status === "active") return <Tag variant="primary" label="Active" />;
    if (status === "loading") return <Tag variant="neutral" label="Loading" />;
    if (status === "unavailable") return <Tag variant="neutral" label="Unavailable" />;
    return <Tag variant="neutral" label="Pending" />;
  };

  return (
    <Card className="overflow-hidden">
      {/* Header with clear distinction */}
      <div className="bg-critical-50 border-b border-critical-100 p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div>
              <h3 className="text-base font-semibold text-neutral-900">Community Veto Period</h3>
              <p className="text-sm text-neutral-600">Token holders can veto this proposal</p>
            </div>
          </div>
          {getStatusTag()}
        </div>
      </div>

      {/* Content with tabs */}
      <RadixTabsRoot defaultValue="overview">
        <Tabs.List className="px-6 pt-4">
          <Tabs.Trigger value="overview" label="Overview" />
          <Tabs.Trigger value="votes" label={`Votes (${votes.length})`} />
          <Tabs.Trigger value="details" label="Details" />
        </Tabs.List>

        <Tabs.Content value="overview">
          <div className="p-6 pt-4">
            <div className="flex flex-col gap-4">
              {/* Status message */}
              <div className="flex items-start gap-3">
                {getStatusIcon()}
                <div className="flex-1">
                  <p className="font-medium text-sm text-neutral-800">
                    {status === "defeated" && "Community successfully vetoed this proposal"}
                    {status === "passed" && "Veto period ended without reaching threshold"}
                    {status === "executed" && "Proposal has been executed"}
                    {status === "active" && thresholdReached && "Veto threshold reached - proposal will be defeated"}
                    {status === "active" &&
                      !thresholdReached &&
                      (loaded
                        ? `${(remainingPercentage ?? 0).toFixed(2)}% more vetoes needed`
                        : votingPowerError
                          ? "Voting power could not be loaded"
                          : "Loading voting power...")}
                    {status === "pending" && "Veto period has not started yet"}
                    {status === "loading" && "Loading veto status..."}
                    {status === "unavailable" && "Veto status could not be loaded"}
                  </p>
                  {status === "active" && timeRemaining > 0 && (
                    <p className="mt-1 text-xs text-neutral-500">
                      {daysRemaining > 0
                        ? `${daysRemaining} day${daysRemaining !== 1 ? "s" : ""} ${hoursRemaining}h remaining`
                        : `${hoursRemaining} hour${hoursRemaining !== 1 ? "s" : ""} remaining`}
                    </p>
                  )}
                </div>
              </div>

              {/* Progress visualization */}
              <div className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between">
                  <span className="font-medium text-sm text-neutral-700">Veto Progress</span>
                  <span className="text-xs text-neutral-500">{vetoPercentageLabel} of total voting power</span>
                </div>

                {/* Enhanced progress bar */}
                <div className="flex flex-col gap-2">
                  <div className="h-8 overflow-hidden rounded-lg bg-neutral-100">
                    <div
                      className={`h-full transition-all duration-500 ${
                        thresholdReached ? "bg-critical-500" : "bg-primary-500"
                      }`}
                      style={{ width: `${progressPercentage ?? 0}%` }}
                    />
                  </div>

                  {/* Progress legend */}
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5">
                        <div className={`h-3 w-3 rounded ${thresholdReached ? "bg-critical-500" : "bg-primary-500"}`} />
                        <span className="text-neutral-600">Current: {vetoPercentageLabel}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="bg-white h-3 w-3 rounded border-2 border-neutral-400" />
                        <span className="text-neutral-600">Threshold: {thresholdLabel}</span>
                      </div>
                    </div>
                    <span className="font-medium text-neutral-800">
                      {progressPercentage === undefined ? "-" : `${formatPercentDown(progressPercentage, 1)}%`} of
                      threshold reached
                    </span>
                  </div>
                </div>

                {/* Stats */}
                <div className="mt-2 grid grid-cols-2 gap-4 sm:grid-cols-3">
                  <div className="rounded-lg bg-neutral-50 p-3">
                    <p className="mb-1 text-xs text-neutral-500">Current Vetoes</p>
                    <p className="text-lg font-semibold text-neutral-900">
                      {compactNumber(formatUnits(vetoCount, 18))}
                    </p>
                    <p className="text-xs text-neutral-600">{tokenSymbol}</p>
                  </div>
                  <div className="rounded-lg bg-neutral-50 p-3">
                    <p className="mb-1 text-xs text-neutral-500">Required to Veto</p>
                    <p className="text-lg font-semibold text-neutral-900">
                      {requiredToVeto === undefined ? "-" : compactNumber(formatUnits(requiredToVeto, 18))}
                    </p>
                    <p className="text-xs text-neutral-600">
                      {tokenSymbol} ({thresholdLabel})
                    </p>
                  </div>
                  <div className="col-span-2 rounded-lg bg-neutral-50 p-3 sm:col-span-1">
                    <p className="mb-1 text-xs text-neutral-500">Total Voting Power</p>
                    <p className="text-lg font-semibold text-neutral-900">
                      {effectiveVotingPower === undefined ? "-" : compactNumber(formatUnits(effectiveVotingPower, 18))}
                    </p>
                    <p className="text-xs text-neutral-600">{tokenSymbol}</p>
                  </div>
                </div>
              </div>

              {/* Timeline */}
              {(startDate || endDate) && (
                <div className="border-t border-neutral-100 pt-4">
                  <div className="flex justify-between text-sm">
                    {startDate && (
                      <div>
                        <span className="text-neutral-500">Started: </span>
                        <span className="font-medium text-neutral-800">{dayjs(startDate).format("MMM D, HH:mm")}</span>
                      </div>
                    )}
                    {endDate && (
                      <div>
                        <span className="text-neutral-500">Ends: </span>
                        <span className="font-medium text-neutral-800">{dayjs(endDate).format("MMM D, HH:mm")}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Action button */}
              {status === "active" && (
                <div className="border-t border-neutral-100 pt-4">
                  {hasVetoed ? (
                    <div className="flex items-center gap-2 rounded-lg bg-neutral-50 p-3 text-sm text-neutral-600">
                      <Icon icon={IconType.CHECKMARK} size="sm" className="text-success-600" />
                      <span>You have already vetoed this proposal</span>
                    </div>
                  ) : (
                    <>
                      <Button
                        size="md"
                        variant={thresholdReached ? "critical" : "primary"}
                        disabled={!canVeto}
                        onClick={onVeto}
                        isLoading={isVetoLoading}
                        className="w-full"
                      >
                        {canVeto ? "Cast Veto" : "Unable to Veto"}
                      </Button>
                      {!canVeto && (
                        <p className="mt-2 text-xs text-neutral-500">
                          You need tokens from before the proposal creation to veto
                        </p>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* Alerts */}
              {thresholdReached && status === "active" && (
                <div className="bg-critical-50 flex gap-2 rounded-lg border border-critical-200 p-3">
                  <Icon icon={IconType.WARNING} size="md" className="mt-0.5 flex-shrink-0 text-critical-600" />
                  <div>
                    <p className="font-medium text-sm text-critical-800">Veto threshold reached</p>
                    <p className="mt-1 text-xs text-critical-700">
                      This proposal will be defeated when the veto period ends.
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </Tabs.Content>

        <Tabs.Content value="votes">
          <div className="p-6 pt-4">
            <VotesDataList votes={votes} />
          </div>
        </Tabs.Content>

        <Tabs.Content value="details">
          <div className="p-6 pt-4">
            <dl className="space-y-3">
              <div>
                <dt className="text-sm text-neutral-500">Voting Strategy</dt>
                <dd className="font-medium text-sm text-neutral-800">Token-based veto voting</dd>
              </div>
              <div>
                <dt className="text-sm text-neutral-500">Veto Threshold</dt>
                <dd className="font-medium text-sm text-neutral-800">{thresholdLabel} of total voting power</dd>
              </div>
              {snapshotBlock && (
                <div>
                  <dt className="text-sm text-neutral-500">Snapshot Block</dt>
                  <dd className="font-medium text-sm text-neutral-800">#{snapshotBlock}</dd>
                </div>
              )}
              {durationLabel && (
                <div>
                  <dt className="text-sm text-neutral-500">Duration</dt>
                  <dd className="font-medium text-sm text-neutral-800">{durationLabel}</dd>
                </div>
              )}
              <div>
                <dt className="text-sm text-neutral-500">Token</dt>
                <dd className="font-medium text-sm text-neutral-800">{tokenSymbol}</dd>
              </div>
            </dl>
          </div>
        </Tabs.Content>
      </RadixTabsRoot>
    </Card>
  );
};
