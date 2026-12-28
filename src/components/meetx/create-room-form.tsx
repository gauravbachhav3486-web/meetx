import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createRoom } from "@/lib/meetx/server";
import { PURPOSE_LABEL, PURPOSES, type MediaKind, type RoomPurpose } from "@/lib/meetx/types";

export function CreateRoomForm({
  defaultMedia = "video",
  defaultPurpose = "meeting",
  onDone,
}: {
  defaultMedia?: MediaKind;
  defaultPurpose?: RoomPurpose;
  onDone?: () => void;
}) {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [purpose, setPurpose] = useState<RoomPurpose>(defaultPurpose);
  const [media, setMedia] = useState<MediaKind>(defaultMedia);
  const [busy, setBusy] = useState(false);

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const room = await createRoom({
            data: {
              name: name || (purpose === "family" ? "Family room" : "Meeting"),
              purpose,
              media,
              persistent: purpose === "family",
            },
          });
          onDone?.();
          navigate({ to: "/call/$code", params: { code: room.code } });
        } catch {
          toast.error("Could not create the room. Sign in and try again.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="space-y-1.5">
        <Label htmlFor="room-name">Room name</Label>
        <Input
          id="room-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={purpose === "family" ? "The Kapoors" : "Weekly standup"}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="room-purpose">Purpose</Label>
        <select
          id="room-purpose"
          value={purpose}
          onChange={(e) => setPurpose(e.target.value as RoomPurpose)}
          className="h-11 w-full rounded-md border border-border bg-surface px-3 text-sm text-fg"
        >
          {PURPOSES.map((p) => (
            <option key={p} value={p}>
              {PURPOSE_LABEL[p]}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button
          type="button"
          variant={media === "video" ? "default" : "secondary"}
          onClick={() => setMedia("video")}
        >
          Video
        </Button>
        <Button
          type="button"
          variant={media === "audio" ? "success" : "secondary"}
          onClick={() => setMedia("audio")}
        >
          Audio
        </Button>
      </div>
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Creating…" : "Create and join"}
      </Button>
    </form>
  );
}
