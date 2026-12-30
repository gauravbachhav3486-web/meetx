import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/meetx/app-shell";
import { InstallOnDevice } from "@/components/meetx/install-app";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { RedirectToSignIn } from "@/lib/auth/gates";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { queryPermission, requestMedia, stopStream, QUALITY_LABEL, type CallQuality } from "@/lib/meetx/media";
import { formatPhone, isValidPhone } from "@/lib/meetx/phone";
import { getMyNumber, setMyNumber } from "@/lib/meetx/server";
import { useMeetSettings } from "@/lib/meetx/settings-store";
import { speechSupported, speak } from "@/lib/meetx/speech";
import { captureVoiceprint, clearVoiceprint, loadVoiceprint, saveVoiceprint } from "@/lib/meetx/voiceprint";

export const Route = createFileRoute("/settings")({ component: SettingsPage });

function SettingsPage() {
  const { user, isPending } = useCurrentUserState();
  const settings = useMeetSettings();
  const [cam, setCam] = useState<string>("unknown");
  const [mic, setMic] = useState<string>("unknown");
  const [hasPrint, setHasPrint] = useState(false);
  const [enrolling, setEnrolling] = useState(false);
  const [myNumber, setNumber] = useState("");

  useEffect(() => {
    setHasPrint(Boolean(loadVoiceprint()));
    void queryPermission("camera").then(setCam);
    void queryPermission("microphone").then(setMic);
    if (!user) return;
    void getMyNumber()
      .then((row) => setNumber(row.phone ? formatPhone(row.phone) : ""))
      .catch(() => toast.error("Could not load your saved number."));
  }, [user]);

  if (isPending) return <AppShell><div className="h-32 animate-pulse rounded-xl bg-surface" /></AppShell>;
  if (!user) return <RedirectToSignIn />;

  async function grant(kind: "audio" | "video") {
    try {
      const stream = await requestMedia(kind);
      stopStream(stream);
      toast.success(kind === "video" ? "Camera and microphone allowed" : "Microphone allowed");
      void queryPermission("camera").then(setCam);
      void queryPermission("microphone").then(setMic);
    } catch {
      toast.error("Permission was blocked in the browser.");
    }
  }

  async function enroll() {
    setEnrolling(true);
    try {
      const stream = await requestMedia("audio");
      speak("Please say ok AURA.");
      const print = await captureVoiceprint(stream, 2000);
      stopStream(stream);
      saveVoiceprint(print);
      setHasPrint(true);
      toast.success("Voice check saved on this device.");
    } catch {
      toast.error("Could not record a voice sample.");
    } finally {
      setEnrolling(false);
    }
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-xl space-y-6">
        <div>
          <h1 className="font-display text-3xl font-semibold">Settings</h1>
          <p className="mt-1 text-sm text-muted">
            Camera and microphone stay on this device. Calls are live. MeetX does not store recordings or files.
          </p>
        </div>

        <InstallOnDevice />

        <section className="space-y-3 rounded-xl border border-border bg-surface p-5">
          <h2 className="font-display text-lg font-semibold">Your number</h2>
          <p className="text-sm text-muted">
            Save the mobile number people should dial. If MeetX is open on this phone, laptop, or desktop, you get the ring. Calls are not stored.
          </p>
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const saved = await setMyNumber({ data: myNumber });
                setNumber(saved.phone ? formatPhone(saved.phone) : "");
                toast.success(saved.phone ? "This device can be reached on that number." : "Number removed.");
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Could not save that number.");
              }
            }}
          >
            <Input
              value={myNumber}
              onChange={(e) => setNumber(e.target.value)}
              placeholder="98765 43210"
              inputMode="tel"
              aria-label="Your mobile number"
            />
            <Button type="submit" className="shrink-0" disabled={myNumber.trim() !== "" && !isValidPhone(myNumber)}>
              Save number
            </Button>
          </form>
        </section>

        <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
          <h2 className="font-display text-lg font-semibold">Devices</h2>
          <Row
            title="Camera"
            hint={`Browser status: ${cam}`}
            action={
              <Button size="sm" variant="secondary" onClick={() => void grant("video")}>
                Allow
              </Button>
            }
          />
          <Row
            title="Microphone"
            hint={`Browser status: ${mic}`}
            action={
              <Button size="sm" variant="secondary" onClick={() => void grant("audio")}>
                Allow
              </Button>
            }
          />
          <Row
            title="Prefer camera on join"
            hint="You can still turn it off in the lobby."
            action={<Switch checked={settings.preferCam} onCheckedChange={settings.setPreferCam} />}
          />
          <Row
            title="Prefer microphone on join"
            hint="Mute anytime from the call bar."
            action={<Switch checked={settings.preferMic} onCheckedChange={settings.setPreferMic} />}
          />
          <Row
            title="Voice cleanup"
            hint="Echo cancel, noise suppression, and auto gain on your microphone."
            action={<Switch checked={settings.noiseSuppression} onCheckedChange={settings.setNoiseSuppression} />}
          />
        </section>

        <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
          <h2 className="font-display text-lg font-semibold">Call quality</h2>
          <p className="text-sm text-muted">
            HD captures a sharper camera and sends a fuller voice. Use Data saver on a weak connection.
          </p>
          <div className="grid grid-cols-3 gap-2">
            {(["hd", "balanced", "saver"] as const).map((q) => (
              <Button
                key={q}
                type="button"
                variant={settings.callQuality === q ? "default" : "secondary"}
                onClick={() => settings.setCallQuality(q as CallQuality)}
              >
                {QUALITY_LABEL[q]}
              </Button>
            ))}
          </div>
        </section>

        <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
          <h2 className="font-display text-lg font-semibold">AURA</h2>
          <Row
            title="Listen for “ok AURA”"
            hint={
              speechSupported()
                ? "Works while MeetX is open in this tab after you allow the microphone."
                : "This browser has no speech recognition. Type to AURA instead."
            }
            action={
              <Switch
                checked={settings.auraListen}
                onCheckedChange={(v) => {
                  settings.setAuraListen(v);
                  if (v) speak("I'm here with you.");
                }}
                disabled={!speechSupported()}
              />
            }
          />
          <Row
            title="Voice check"
            hint="A light on-device match after the wake phrase. This is not bank-grade biometrics."
            action={<Switch checked={settings.voiceId} onCheckedChange={settings.setVoiceId} disabled={!hasPrint} />}
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => void enroll()} disabled={enrolling}>
              {enrolling ? "Listening…" : hasPrint ? "Re-record voice" : "Enroll voice"}
            </Button>
            {hasPrint ? (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  clearVoiceprint();
                  setHasPrint(false);
                  settings.setVoiceId(false);
                }}
              >
                Forget voice
              </Button>
            ) : null}
          </div>
          <p className="text-sm text-muted">
            When a phone or laptop is locked, browsers stop the microphone. AURA can greet you only while
            MeetX is open. A native app would be required for a lock-screen wake word.
          </p>
        </section>
      </div>
    </AppShell>
  );
}

function Row({
  title,
  hint,
  action,
}: {
  title: string;
  hint: string;
  action: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <p className="font-medium">{title}</p>
        <p className="text-sm text-muted">{hint}</p>
      </div>
      <div className="shrink-0 pt-0.5">{action}</div>
    </div>
  );
}
