/**
 * Travelpayouts Drive: a script from the Travelpayouts dashboard (account marker 623654) that turns
 * outbound links to its partner brands into affiliate links. The marker is public by design: the
 * same snippet is served on every page.
 *
 * Loaded only in production builds and never with TRIPLAN_OFFLINE, so dev, tests and e2e stay
 * free of third-party requests. TRAVELPAYOUTS_DRIVE=false switches it off without a code change.
 */
export const TRAVELPAYOUTS_DRIVE_SRC = "https://emrldtp.cc/NjIzNjU0.js?t=623654";

export function travelpayoutsDriveEnabled(): boolean {
  return (
    process.env.NODE_ENV === "production" &&
    process.env.TRIPLAN_OFFLINE !== "true" &&
    process.env.TRAVELPAYOUTS_DRIVE !== "false"
  );
}
