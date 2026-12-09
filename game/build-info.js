// Update BUILD_ID for every published deployment so browser reports identify stale builds.
export const GAME_VERSION = "0.1.0-dev";
export const BUILD_ID = "2026.12.09.04";
export const BUILD_CHANNEL = "development";

export function getBuildLabel() {
  return `v${GAME_VERSION} · build ${BUILD_ID}`;
}
