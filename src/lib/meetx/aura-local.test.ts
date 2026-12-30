import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { localAuraIntent } from "./aura-local.ts";

describe("localAuraIntent", () => {
  it("calls a named person", () => {
    assert.deepEqual(localAuraIntent("please call Tanmay"), {
      type: "call_contact",
      name: "tanmay",
      media: "video",
    });
  });

  it("treats a bare number as an audio phone call", () => {
    const action = localAuraIntent("call 9876543210");
    assert.equal(action?.type, "call_number");
    if (action?.type === "call_number") {
      assert.equal(action.media, "audio");
      assert.match(action.phone, /9876543210/);
    }
  });

  it("keeps video when the user asks for video", () => {
    const action = localAuraIntent("video call 9876543210");
    assert.equal(action?.type, "call_number");
    if (action?.type === "call_number") assert.equal(action.media, "video");
  });

  it("opens chat and mute without inventing a call", () => {
    assert.deepEqual(localAuraIntent("mute"), { type: "mute" });
    assert.deepEqual(localAuraIntent("open chat"), { type: "open_chat" });
  });

  it("opens an existing section instead of inventing a page", () => {
    assert.deepEqual(localAuraIntent("open contacts"), { type: "open_page", page: "contacts" });
    assert.deepEqual(localAuraIntent("open settings"), { type: "open_page", page: "settings" });
  });

  it("does not treat a greeting as a command", () => {
    assert.equal(localAuraIntent("how are you"), null);
  });
});
