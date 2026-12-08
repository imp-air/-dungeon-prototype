import test from "node:test";
import assert from "node:assert/strict";
import { initializeTelemetry, captureGameEvent, captureGameError } from "../game/telemetry.js";

test("telemetry remains safe when the PostHog token is not configured", () => {
  assert.doesNotThrow(() => initializeTelemetry({
    version: "0.1.0-dev",
    buildId: "test",
    channel: "production",
  }));
  assert.doesNotThrow(() => captureGameEvent("game_session_started", { mode: "local" }));
  assert.doesNotThrow(() => captureGameError(new Error("test failure"), { phase: "test" }));
});
