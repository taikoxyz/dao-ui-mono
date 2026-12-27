import { formatHexString } from "@/utils/evm";
import { getChildrenText } from "@/utils/content";
import { type ReactNode, useState, useEffect } from "react";
import { usePublicClient } from "wagmi";
import { PUB_CHAIN } from "@/constants";
// import { Link } from '@aragon/ods'

export const TransactionText = ({ children }: { children: ReactNode }) => {
  const txHash = getChildrenText(children);
  const client = usePublicClient({ chainId: PUB_CHAIN.id });
  const [link, setLink] = useState<string>();

  useEffect(() => {
    if (!client) return;

    setLink(`${client.chain.blockExplorers?.default.url}/tx/${txHash}`);
  }, [txHash, client]);

  const formattedHexValue = formatHexString(txHash.trim());
  if (!link) {
    return <span className="font-semibold text-primary-400 underline">{formattedHexValue}</span>;
  }
  return (
    <>
      {/**
        <Link href={link} iconRight="LINK_EXTERNAL">
          {formattedHexValue}
        </Link>
     */}
      <a href={link} target="_blank" className="font-semibold text-primary-400 underline">
        {formattedHexValue}
      </a>
    </>
  );
};
