import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { planCommand, summarizeChat } from "./aura-commands.ts";

const base = { inCall: false, signedIn: true, lastAction: null, chatLines: [] as string[] };

describe("planCommand", () => {
  it("asks who to call when the name is missing", () => {
    const plan = planCommand("call", base);
    assert.equal(plan.kind, "ask");
  });

  it("switches the previous call to audio", () => {
    const plan = planCommand("make it audio", {
      ...base,
      lastAction: { type: "call_contact", name: "tanmay", media: "video" },
    });
    assert.deepEqual(plan, {
      kind: "run",
      action: { type: "call_contact", name: "tanmay", media: "audio" },
    });
  });

  it("does not pretend a mute worked outside a meeting", () => {
    const plan = planCommand("mute", base);
    assert.equal(plan.kind, "say");
  });

  it("refuses to invent a summary and will not claim a recording", () => {
    const outside = planCommand("summarize the meeting", base);
    assert.equal(outside.kind, "say");
    const empty = planCommand("summarize the meeting", { ...base, inCall: true });
    assert.equal(empty.kind, "say");
    const ready = planCommand("summarize the meeting", {
      ...base,
      inCall: true,
      chatLines: ["Asha: hello"],
    });
    assert.deepEqual(ready, { kind: "run", action: { type: "summarize" } });
  });
});

describe("summarizeChat", () => {
  it("quotes only the lines it was given", () => {
    assert.match(summarizeChat(["Asha: hello"]), /Asha: hello/);
    assert.match(summarizeChat(["Asha: hello"]), /not a recording/);
  });
});
