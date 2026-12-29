export const PERIODS = Object.freeze([30, 60, 90]);
const atlas = new Map([
  ["algo", "Algorithms"], ["problem", "Problems"], ["topic", "Topics"], ["category", "Categories"],
]);
export const atlasGroup = pathname => atlas.get(pathname.split("/", 2)[1]);
export const categories = new Set([
  "Home", "AI scenarios", "Legacy lessons", "Atlas", ...atlas.values(), "Stats",
]);
export const channels = ["Search", "Social", "Other sites", "On site", "Direct or unknown"];

export function referralGroup(value, ownHost) {
  try {
    const host = new URL(value).hostname;
    if (host === ownHost) return "On site";
    if (/(^|\.)(google\.com|bing\.com|duckduckgo\.com)$/.test(host)) return "Search";
    if (/(^|\.)(linkedin\.com|reddit\.com|x\.com|t\.co|facebook\.com)$/.test(host)) return "Social";
    return "Other sites";
  } catch {
    return "Direct or unknown";
  }
}
