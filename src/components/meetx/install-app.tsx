import { Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

type InstallPrompt = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function isStandalone() {
  const nav = navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

export function useInstallApp() {
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [standalone, setStandalone] = useState(false);
  const [ios, setIos] = useState(false);

  useEffect(() => {
    setStandalone(isStandalone());
    setIos(/iphone|ipad|ipod/i.test(navigator.userAgent));
    function onPrompt(event: Event) {
      event.preventDefault();
      setPrompt(event as InstallPrompt);
    }
    function onInstalled() {
      setPrompt(null);
      setStandalone(true);
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const choice = await prompt.userChoice;
    if (choice.outcome === "accepted") setStandalone(true);
    setPrompt(null);
  }

  return { standalone, ios, canPrompt: Boolean(prompt), install };
}

export function InstallOnDevice() {
  const { standalone, ios, canPrompt, install } = useInstallApp();

  return (
    <section className="flex flex-col gap-3 rounded-xl border border-border bg-surface px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-2 text-primary">
          <Smartphone className="size-4" />
        </span>
        <div>
          <p className="font-medium">{standalone ? "MeetX is on this device" : "Put MeetX on this device"}</p>
          <p className="text-sm text-muted">
            {standalone
              ? "Calls use this phone, laptop, or desktop camera, microphone, and speaker. Nothing is recorded."
              : "Opens like an app on your phone, laptop, or desktop. Live calls only — no recordings, no file storage."}
          </p>
          {!standalone && ios ? (
            <p className="mt-1 text-sm text-muted">On iPhone or iPad: Share, then Add to Home Screen.</p>
          ) : null}
          {!standalone && !ios && !canPrompt ? (
            <p className="mt-1 text-sm text-muted">
              In Chrome or Edge, open the browser menu and choose Install MeetX.
            </p>
          ) : null}
        </div>
      </div>
      {canPrompt && !standalone ? (
        <Button type="button" onClick={() => void install()} className="shrink-0">
          Install
        </Button>
      ) : null}
    </section>
  );
}
