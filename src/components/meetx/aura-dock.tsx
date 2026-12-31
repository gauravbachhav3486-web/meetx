import { Bot } from "lucide-react";
import { useCallback } from "react";
import type { AuraAction } from "@/lib/meetx/aura";
import { useDocksStore } from "@/lib/meetx/docks-store";
import { cn } from "@/lib/utils";
import { AuraConversation, useAuraSession } from "./aura-chat";

type Props = {
  inCall?: boolean;
  onAction?: (action: AuraAction) => void;
  notes?: string[];
  aboveNav?: boolean;
};

export function AuraDock({ inCall, onAction, notes, aboveNav }: Props) {
  const open = useDocksStore((s) => s.auraOpen);
  const setOpen = useDocksStore((s) => s.setAuraOpen);
  const openOnWake = useCallback(() => setOpen(true), [setOpen]);
  const session = useAuraSession({ inCall, onAction, openOnWake, notes });

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          "fixed right-4 z-40 flex size-14 items-center justify-center rounded-full border border-border bg-surface text-primary shadow-soft",
          aboveNav
            ? "bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-6"
            : "bottom-6",
          session.status === "listening" && "ring-2 ring-primary/40",
          session.status === "command" && "ring-2 ring-primary",
        )}
        aria-label="Open AURA"
        aria-expanded={open}
      >
        <span
          className={cn(
            "absolute inset-1 rounded-full border border-primary/30",
            session.status !== "idle" && "animate-pulse",
          )}
        />
        <Bot className="size-5" />
      </button>

      {open ? (
        <div
          className={cn(
            "fixed right-4 z-40 w-[min(calc(100vw-2rem),360px)] overflow-hidden rounded-xl border border-border bg-surface shadow-soft",
            aboveNav
              ? "bottom-[calc(8.5rem+env(safe-area-inset-bottom))] md:bottom-24"
              : "bottom-24",
          )}
        >
          <div className="border-b border-border px-4 py-3">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Assistant</p>
            <p className="font-display text-lg font-semibold">AURA</p>
          </div>
          <AuraConversation session={session} compact />
        </div>
      ) : null}
    </>
  );
}