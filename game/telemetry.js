import { POSTHOG_PROJECT_TOKEN } from "./posthog-config.js";

const POSTHOG_HOST = "https://eu.i.posthog.com";
const DISTINCT_ID_KEY = "dungeon-prototype-telemetry-id";

function getDistinctId() {
  try {
    let id = sessionStorage.getItem(DISTINCT_ID_KEY);
    if (!id) {
      id = globalThis.crypto?.randomUUID?.() || `session-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      sessionStorage.setItem(DISTINCT_ID_KEY, id);
    }
    return id;
  } catch {
    return globalThis.crypto?.randomUUID?.() || `session-${Date.now()}`;
  }
}

const distinctId = getDistinctId();
let enabled = Boolean(POSTHOG_PROJECT_TOKEN);

function send(event, properties = {}) {
  if (!enabled) return;
  const payload = {
    api_key: POSTHOG_PROJECT_TOKEN,
    event,
    distinct_id: distinctId,
    properties: {
      $lib: "dungeon-prototype-telemetry",
      $lib_version: "1.0.0",
      ...properties,
    },
  };

  try {
    fetch(`${POSTHOG_HOST}/i/v0/e/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
      mode: "cors",
    }).catch(() => {});
  } catch {
    // Telemetry must never interfere with gameplay.
  }
}

export function initializeTelemetry(build) {
  if (!enabled) {
    if (build?.channel === "development") {
      console.warn("POSTHOG_PROJECT_TOKEN is not configured; game telemetry is disabled.");
    }
    return;
  }

  send("game_app_loaded", {
    game_version: build.version,
    build_id: build.buildId,
    build_channel: build.channel,
    app: "dungeon-prototype",
  });
}

export function captureGameEvent(event, properties = {}) {
  send(event, properties);
}

export function captureGameError(error, context = {}) {
  const value = error instanceof Error ? error : new Error(String(error));
  send("game_runtime_error", {
    error_name: value.name,
    error_message: String(value.message || "Unknown error").slice(0, 500),
    error_stack: String(value.stack || "").slice(0, 3000),
    ...context,
  });
}
