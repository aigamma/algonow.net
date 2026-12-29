import { atlasGroup, categories, referralGroup } from "./traffic.js";
import { visitHeaders } from "./browser-days.mjs";

async function count(internal) {
  if (location.origin !== "https://algonow.net") return;
  const page = document.querySelector('script[data-page-group]')?.dataset.pageGroup
    ?? atlasGroup(location.pathname);
  if (!categories.has(page)) return;
  const headers = { "X-Page-Group": page, ...await visitHeaders() };
  if (navigator.doNotTrack !== "1" && !navigator.globalPrivacyControl) {
    headers["X-Source-Group"] = internal ? "On site" : referralGroup(document.referrer, location.hostname);
  }
  fetch("/api/track", {
    method: "POST", credentials: "omit", referrerPolicy: "no-referrer",
    keepalive: true, redirect: "error", headers,
  }).catch(() => {});
}

count(false);
window.addEventListener("pageshow", event => { if (event.persisted) count(true); });
