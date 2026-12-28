import { Sparkles } from "lucide-react";
import { AuraConversation, useAuraSession } from "./aura-chat";

export function AuraPanel() {
  const session = useAuraSession({});
  return (
    <aside className="sticky top-20 flex h-[calc(100dvh-7rem)] min-h-96 flex-col overflow-hidden rounded-xl border border-border bg-surface">
      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
        <span className="grid size-9 place-items-center rounded-full bg-surface-2 text-primary">
          <Sparkles className="size-4" />
        </span>
        <div>
          <p className="font-display text-base font-semibold">AURA</p>
          <p className="text-xs text-muted">Ask for a room, a meeting, or a number</p>
        </div>
      </div>
      <AuraConversation
        session={session}
        suggestions={["Plan a family call", "Show my meetings", "Call by number"]}
      />
    </aside>
  );
}
