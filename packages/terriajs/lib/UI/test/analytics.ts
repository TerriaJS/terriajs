import type { Analytics } from "../../Core/Analytics/types";

/** Analytics that keep each event logged, as its category and action */
export const recordingAnalytics = (): {
  analytics: Analytics;
  events: [category: string, action: string][];
} => {
  const events: [string, string][] = [];
  return {
    analytics: {
      start: () => {},
      logEvent: (category, action) => {
        events.push([category, action]);
      }
    },
    events
  };
};
