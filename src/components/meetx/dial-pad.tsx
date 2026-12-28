import { useNavigate } from "@tanstack/react-router";
import { Delete, Grid3x3, Mic, Phone, UserPlus, Video, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { markAutoJoin } from "@/lib/meetx/auto-join";
import { useDocksStore } from "@/lib/meetx/docks-store";
import { formatPhone, isValidPhone, phonesMatch, toTelHref } from "@/lib/meetx/phone";
import { addContact, listContacts, startNumberCall } from "@/lib/meetx/server";
import type { MeetContact } from "@/lib/meetx/types";
import { cn } from "@/lib/utils";

const KEYS = [
  { d: "1", s: "" },
  { d: "2", s: "ABC" },
  { d: "3", s: "DEF" },
  { d: "4", s: "GHI" },
  { d: "5", s: "JKL" },
  { d: "6", s: "MNO" },
  { d: "7", s: "PQRS" },
  { d: "8", s: "TUV" },
  { d: "9", s: "WXYZ" },
  { d: "*", s: "" },
  { d: "0", s: "+" },
  { d: "#", s: "" },
] as const;

export function DialPadDock({ aboveNav }: { aboveNav?: boolean }) {
  const open = useDocksStore((s) => s.dialOpen);
  const setOpen = useDocksStore((s) => s.setDialOpen);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className={cn(
          "fixed z-40 flex size-14 items-center justify-center rounded-full border border-border bg-surface text-primary shadow-soft",
          aboveNav ? "left-4 md:left-80" : "left-4",
          aboveNav
            ? "bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-6"
            : "bottom-6",
          open && "ring-2 ring-primary/40",
        )}
        aria-label="Open dial pad"
      >
        <Grid3x3 className="size-5" />
      </button>
      {open ? <DialPadPanel onClose={() => setOpen(false)} aboveNav={aboveNav} /> : null}
    </>
  );
}

function DialPadPanel({ onClose, aboveNav }: { onClose: () => void; aboveNav?: boolean }) {
  const navigate = useNavigate();
  const { user } = useCurrentUserState();
  const [digits, setDigits] = useState("");
  const [name, setName] = useState("");
  const [people, setPeople] = useState<MeetContact[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    void listContacts()
      .then(setPeople)
      .catch(() => setPeople([]));
  }, [user]);

  const match = useMemo(
    () => (digits ? people.find((p) => phonesMatch(p.phone, digits)) : undefined),
    [people, digits],
  );
  const ready = isValidPhone(digits);

  function push(key: string) {
    setDigits((cur) => (cur + key).slice(0, 16));
  }

  async function call(media: "audio" | "video") {
    if (!ready) return;
    if (!user) {
      toast.message("Sign in to place a MeetX call.");
      navigate({ to: "/login" });
      return;
    }
    setBusy(true);
    try {
      const result = await startNumberCall({
        data: { phone: digits, media, name: name || match?.name, save: true },
      });
      toast.message(
        result.ringing
          ? `Ringing ${result.contact.name} in MeetX. They get a call popup if the app is open.`
          : `${result.contact.name} is not on MeetX with this number yet, so no popup will appear. Copy the invite from the call screen.`,
      );
      markAutoJoin(result.room.code);
      onClose();
      navigate({ to: "/call/$code", params: { code: result.room.code } });
    } catch {
      toast.error("Could not start that call.");
    } finally {
      setBusy(false);
    }
  }

  async function saveOnly() {
    if (!ready || !user) {
      if (!user) navigate({ to: "/login" });
      return;
    }
    try {
      const row = await addContact({
        data: { name: name || formatPhone(digits), phone: digits },
      });
      setPeople((cur) => [...cur, row]);
      toast.success("Number saved to your people.");
      setName("");
    } catch {
      toast.error("Could not save this number.");
    }
  }

  return (
    <div
      className={cn(
        "fixed z-40 flex max-h-[calc(100dvh-7rem)] w-[min(calc(100vw-2rem),22rem)] flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-soft",
        aboveNav ? "left-4 md:left-80" : "left-4",
        aboveNav
          ? "bottom-[calc(8.5rem+env(safe-area-inset-bottom))] md:bottom-24"
          : "bottom-24",
      )}
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <div>
          <p className="font-display text-base font-semibold">New call</p>
          <p className="text-xs text-muted">MeetX first. SIM only if the phone allows it</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="grid size-9 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
          aria-label="Close dial pad"
        >
          <X className="size-4" />
        </button>
      </div>
      <div className="min-h-0 overflow-y-auto px-4 py-3">
        <div className="flex min-h-10 items-center justify-center gap-2">
          <p
            className={cn(
              "min-w-0 truncate text-center font-sans text-2xl font-semibold tracking-wide tabular-nums",
              digits ? "text-fg" : "text-sm font-medium text-subtle",
            )}
          >
            {digits ? formatPhone(digits) : "Add a number"}
          </p>
          {digits ? (
            <button
              type="button"
              onClick={() => setDigits((cur) => cur.slice(0, -1))}
              className="grid size-10 shrink-0 place-items-center rounded-full text-muted hover:bg-surface-2 hover:text-fg"
              aria-label="Delete last digit"
            >
              <Delete className="size-4" />
            </button>
          ) : null}
        </div>
        <p className="mb-2 min-h-5 text-center text-sm text-muted">
          {match ? match.name : ready ? "New number" : " "}
        </p>
        {ready && !match ? (
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Save as (optional)"
            aria-label="Contact name"
            className="mb-3 h-10 w-full rounded-lg border border-border bg-surface px-3 text-center text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
          />
        ) : null}
        <div className="mx-auto grid max-w-xs grid-cols-3 justify-items-center gap-y-2">
          {KEYS.map((key) => (
            <button
              key={key.d}
              type="button"
              onClick={() => push(key.d)}
              className="grid size-14 place-items-center rounded-full bg-surface-2 leading-none transition-colors duration-150 hover:bg-tint-lilac active:scale-[0.98]"
            >
              <span className="font-sans text-lg font-semibold tabular-nums">{key.d}</span>
              <span className="h-3 text-xs font-medium tracking-widest text-muted">{key.s}</span>
            </button>
          ))}
        </div>
        <div className="mt-3 space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!ready || busy}
              onClick={() => void call("video")}
              className="flex h-11 items-center justify-center gap-2 rounded-full bg-primary text-sm font-medium text-primary-fg disabled:opacity-40"
            >
              <Video className="size-4" />
              MeetX video
            </button>
            <button
              type="button"
              disabled={!ready || busy}
              onClick={() => void call("audio")}
              className="flex h-11 items-center justify-center gap-2 rounded-full border border-border bg-surface text-sm font-medium text-fg disabled:opacity-40"
            >
              <Mic className="size-4" />
              MeetX audio
            </button>
          </div>
          {ready ? (
            <a
              href={toTelHref(digits)}
              onClick={() => {
                if (user && !match) {
                  void addContact({
                    data: { name: name || formatPhone(digits), phone: digits },
                  }).catch(() => {});
                }
              }}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-success text-sm font-semibold text-fg"
            >
              <Phone className="size-4" />
              SIM call
            </a>
          ) : (
            <span className="flex h-11 w-full items-center justify-center gap-2 rounded-full bg-success text-sm font-semibold text-fg opacity-40">
              <Phone className="size-4" />
              SIM call
            </span>
          )}
        </div>
        <button
          type="button"
          disabled={!ready}
          onClick={() => void saveOnly()}
          className="mx-auto mt-3 flex items-center gap-2 text-sm font-medium text-primary disabled:opacity-40"
        >
          <UserPlus className="size-4" />
          Save to people
        </button>
        <p className="mt-2 text-center text-xs text-subtle">
          If the phone shows “Check SIM network settings” or “Explore VoIP calling apps”, close it. That is not MeetX. Use MeetX video to test in this preview. A real SIM call needs a working SIM, and the other person can join only after you publish.
        </p>
      </div>
    </div>
  );
}

export function CallByNumberCard() {
  const setOpen = useDocksStore((s) => s.setDialOpen);
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="flex min-h-32 flex-col justify-between rounded-xl border border-border bg-surface p-4 text-left shadow-border transition-colors duration-150 hover:bg-surface-2"
    >
      <span className="grid size-10 place-items-center rounded-lg bg-surface-2 text-primary">
        <Phone className="size-4" />
      </span>
      <span>
        <span className="block font-medium">Call by number</span>
        <span className="mt-0.5 block text-sm text-muted">Test a MeetX call before you publish</span>
      </span>
    </button>
  );
}
