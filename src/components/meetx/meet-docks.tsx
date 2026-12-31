import { useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import type { AuraAction } from "@/lib/meetx/aura";
import { AuraDock } from "./aura-dock";
import { DialPadDock } from "./dial-pad";

export function MeetDocks({
  inCall,
  onAction,
  notes,
  forceAuraFab,
  aboveNav,
}: {
  inCall?: boolean;
  onAction?: (action: AuraAction) => void;
  notes?: string[];
  forceAuraFab?: boolean;
  aboveNav?: boolean;
}) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [compact, setCompact] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023px)");
    const sync = () => setCompact(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const dashboard = pathname === "/" && !inCall;
  const showAuraFab = forceAuraFab || inCall || !dashboard || compact;

  return (
    <>
      {inCall ? null : <DialPadDock aboveNav={aboveNav} />}
      {showAuraFab ? <AuraDock inCall={inCall} onAction={onAction} notes={notes} aboveNav={aboveNav} /> : null}
    </>
  );
}
