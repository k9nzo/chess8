import posthog from "posthog-js";

let initialized = false;

export function initAnalytics() {
  if (initialized) return;
  initialized = true;

  // PostHog
  posthog.init("phc_y9hiYPB24HMUQVfSoDLPHPMJ7vgTveYPbzAmR5uoRdXH", {
    api_host: "https://us.i.posthog.com",
    capture_pageview: true,
    persistence: "localStorage",
  });
}

export function trackPageView(path: string) {
  // PostHog
  posthog.capture("$pageview", { $current_url: window.location.origin + path });

  // GA4
  if (typeof window !== "undefined" && (window as any).gtag) {
    (window as any).gtag("config", "G-J2EDRWLLDL", { page_path: path });
  }
}
