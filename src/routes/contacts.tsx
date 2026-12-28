import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Mic, Phone, Trash2, Video } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/meetx/app-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { markAutoJoin } from "@/lib/meetx/auto-join";
import { formatPhone, isValidPhone, toTelHref } from "@/lib/meetx/phone";
import { addContact, deleteContact, listContacts, startNumberCall } from "@/lib/meetx/server";
import type { MeetContact } from "@/lib/meetx/types";

export const Route = createFileRoute("/contacts")({ component: ContactsPage });

function ContactsPage() {
  const { user, isPending } = useCurrentUserState();
  const navigate = useNavigate();
  const [people, setPeople] = useState<MeetContact[] | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!user) return;
    void listContacts()
      .then(setPeople)
      .catch(() => setPeople([]));
  }, [user]);

  if (isPending) return <AppShell><div className="h-32 animate-pulse rounded-xl bg-surface" /></AppShell>;
  if (!user) return <RedirectToSignIn />;

  async function callPerson(person: MeetContact, media: "audio" | "video") {
    try {
      if (person.phone) {
        const result = await startNumberCall({
          data: { phone: person.phone, media, name: person.name, save: true },
        });
        markAutoJoin(result.room.code);
        navigate({ to: "/call/$code", params: { code: result.room.code } });
        return;
      }
      toast.message("Save a number for this person, or use the dial pad.");
    } catch {
      toast.error("Could not start that call.");
    }
  }

  return (
    <AppShell crumb="People">
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-3xl font-semibold">People</h1>
          <p className="mt-1 text-sm text-muted">
            Save a name, a mobile number, or both. Dial that number anytime for a video or audio MeetX call.
          </p>
        </div>
        <form
          className="grid gap-3 rounded-xl border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]"
          onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim() && !isValidPhone(phone)) {
              toast.error("Add a name or a valid mobile number.");
              return;
            }
            try {
              const row = await addContact({ data: { name, phone, note } });
              setPeople((cur) => [...(cur ?? []), row].sort((a, b) => a.name.localeCompare(b.name)));
              setName("");
              setPhone("");
              setNote("");
            } catch {
              toast.error("Could not save this person.");
            }
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="person-name">Name</Label>
            <Input id="person-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Tanmay" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="person-phone">Mobile number</Label>
            <Input
              id="person-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="98765 43210"
              inputMode="tel"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="person-note">Note</Label>
            <Input id="person-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Brother, school…" />
          </div>
          <Button type="submit" className="sm:self-end">
            Save
          </Button>
        </form>
        {people === null ? (
          <div className="h-24 animate-pulse rounded-xl bg-surface" />
        ) : people.length === 0 ? (
          <p className="text-sm text-muted">No people yet. A number alone is enough.</p>
        ) : (
          <ul className="divide-y divide-border rounded-xl border border-border bg-surface">
            {people.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{p.name}</p>
                  <p className="truncate text-sm text-muted">
                    {p.phone ? formatPhone(p.phone) : p.note || "No number yet"}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {p.phone ? (
                    <Button size="icon" variant="success" asChild>
                      <a href={toTelHref(p.phone)} aria-label={`Phone call ${p.name}`}>
                        <Phone className="size-4" />
                      </a>
                    </Button>
                  ) : null}
                  <Button
                    size="icon"
                    variant="secondary"
                    onClick={() => void callPerson(p, "video")}
                    aria-label={`Video call ${p.name}`}
                    disabled={!p.phone}
                  >
                    <Video className="size-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="secondary"
                    onClick={() => void callPerson(p, "audio")}
                    aria-label={`Audio call ${p.name}`}
                    disabled={!p.phone}
                  >
                    <Mic className="size-4" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    onClick={() => {
                      void deleteContact({ data: p.id });
                      setPeople((cur) => (cur ?? []).filter((x) => x.id !== p.id));
                    }}
                    aria-label={`Remove ${p.name}`}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
