import { PERIODS } from "./traffic.js";
function element(tag, text, name) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (name) node.className = name;
  return node;
}

const number = n => n == null ? "Unavailable" : n.toLocaleString("en-US");
const dateText = d => new Date(d).toLocaleDateString("en-US", {
  month: "short", day: "numeric", year: "numeric", timeZone: "UTC",
});
const day = 86400000;

function metric(label, count, detail) {
  const box = element("div", undefined, "traffic-metric");
  box.append(element("strong", number(count)), element("span", label), element("small", detail));
  return box;
}

function ranking(title, entries, note) {
  const box = element("section");
  box.append(element("h2", title));
  if (note) box.append(element("p", note));
  const list = element("ol");
  for (const [label, count] of entries) {
    const row = element("li");
    const meter = element("meter");
    meter.max = entries[0][1];
    meter.value = count;
    meter.setAttribute("aria-label", label);
    row.append(element("span", label), meter, element("b", number(count)));
    list.append(row);
  }
  box.append(entries.length ? list : element("p", "No results to show for this period."));
  return box;
}

function chart(series, days, end) {
  const start = end - (days - 1) * day;
  const box = element("section");
  const title = element("h2", "Daily readership");
  box.append(title, element("p", dateText(start) + " to " + dateText(end) + " · " + days + " days including today (UTC)"));
  if (!series.length) {
    box.append(element("p", "No recorded activity in this period."));
    return box;
  }
  const highest = Math.max(1, ...series.map(row => row.views));
  const legend = element("div", undefined, "traffic-legend");
  const visitors = series.some(row => row.visitors != null);
  legend.append(element("span", "Page views"));
  if (visitors) legend.append(element("span", "Daily estimates"));
  box.append(legend);
  const drawing = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  drawing.setAttribute("role", "img");
  drawing.setAttribute("aria-label", visitors ? "Views and daily estimates. Values follow the chart."
    : "Page views. Exact counts follow the chart.");
  drawing.setAttribute("viewBox", "0 0 660 195");
  const svg = (tag, attrs, label) => {
    const part = document.createElementNS(drawing.namespaceURI, tag);
    for (const [name, value] of Object.entries(attrs)) part.setAttribute(name, value);
    if (label) part.textContent = label;
    drawing.append(part);
    return part;
  };
  for (const n of new Set([0, Math.ceil(highest / 2), highest])) {
    const y = 154 - n / highest * 134;
    svg("line", { x1: 64, x2: 650, y1: y, y2: y, stroke: "#394456" });
    svg("text", { x: 56, y: y + 4, "text-anchor": "end", fill: "#ccdaeb" }, number(n));
  }
  const rows = new Map(series.map(row => [row.date, row]));
  const details = element("details");
  const table = element("table");
  details.append(element("summary", "Daily figures"), table);
  const head = table.createTHead().insertRow();
  for (const label of ["Date (UTC)", "Views", "Daily estimate"]) head.append(element("th", label));
  const body = table.createTBody();
  const points = [];
  for (let i = 0; i < days; i++) {
    const stamp = start + i * day;
    const date = new Date(stamp).toISOString().slice(0, 10);
    const row = rows.get(date);
    const x = 64 + 586 * i / (days - 1);
    if (i === 0 || i === days - 1 || i === Math.floor(days / 2)) {
      svg("text", { x, y: 184, "text-anchor": i === 0 ? "start" : i === days - 1 ? "end" : "middle", fill: "#ccdaeb" }, date.slice(5));
    }
    points.push({ date, row, x });
    if (!row) continue;
    const tr = body.insertRow();
    for (const value of [date, number(row.views), number(row.visitors)]) tr.insertCell().textContent = value;
  }
  for (const [key, color] of [["views", "#4a9eff"], ["visitors", "#2ecc71"]]) {
    let previous = null;
    for (const { date, row, x } of points) {
      if (row?.[key] == null) { previous = null; continue; }
      const y = 154 - row[key] / highest * 134;
      if (previous) svg("line", { x1: previous.x, y1: previous.y, x2: x, y2: y, stroke: color,
        "stroke-width": 2, "stroke-dasharray": key === "visitors" ? "6 3" : "none" });
      const point = svg("circle", { cx: x, cy: y, r: key === "views" ? 4 : 2.5, fill: color });
      const tip = document.createElementNS(drawing.namespaceURI, "title");
      tip.textContent = date + " · " + row[key] + (key === "views" ? " views" : " estimated");
      point.append(tip);
      previous = { x, y };
    }
  }
  box.append(drawing, details);
  return box;
}

export function mountStats(root, site) {
  const controller = new AbortController();
  const top = element("section");
  const heading = element("h1", site + " · Stats");
  const status = element("p", "Loading public traffic figures…");
  status.setAttribute("role", "status");
  top.append(heading, status);
  root.replaceChildren(top);
  fetch("/api/stats", { signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer", redirect: "error" })
    .then(response => {
      if (!response.ok) throw new Error("Stats unavailable");
      return response.json();
    })
    .then(data => {
      if (controller.signal.aborted) return;
      const periods = PERIODS;
      if (!periods.every(n => data.windows[n]?.daily)) throw new Error("Missing period");
      const toggle = element("div", undefined, "traffic-period");
      toggle.setAttribute("role", "group");
      toggle.setAttribute("aria-label", "Time window");
      const cards = element("div", undefined, "traffic-cards");
      const plots = element("div", undefined, "traffic-plots");
      const lower = element("div", undefined, "traffic-grid");
      const end = Date.parse(data.generated_at.slice(0, 10));
      const render = n => {
        const w = data.windows[n];
        [...toggle.children].forEach((button, i) => button.setAttribute("aria-pressed", String(periods[i] === n)));
        status.textContent = data.since
          ? "Tracking started " + dateText(data.since) + ". " + w.daily.length + " of " + n + " days have records. Gaps indicate dates without records."
          : "Tracking has just started. Figures appear after the first recorded visit.";
        const available = w.daily.length > 0;
        cards.replaceChildren(
          metric("Page views", available ? w.views : null, "excluding known bots"),
          metric("Estimated browsers", w.measured ? w.browsers : null,
            w.measured_since ? number(w.measured) + " of " + number(w.views) + " views measured · since " + dateText(w.measured_since) : ""),
          metric("Bot traffic", available ? w.bots : null, "recognized crawlers and automated visits"),
        );
        plots.replaceChildren(chart(w.daily, n, end));
        lower.replaceChildren(
          ranking("Most-visited sections", w.pages, ""),
          ranking("Top referrers", w.sources, "Source groups, excluding full URLs."),
          ranking("Countries", w.countries, "Countries with at least five page views."),
        );
      };
      for (const n of periods) {
        const button = element("button", n === 30 ? "1 month" : (n / 30) + " months");
        button.type = "button";
        button.addEventListener("click", () => render(n));
        toggle.append(button);
      }
      top.replaceChildren(heading, toggle, status, cards);
      const note = element("small", "Updated " + new Date(data.generated_at).toUTCString());
      render(30);
      root.append(plots, lower, note);
    })
    .catch(() => {
      if (!controller.signal.aborted) status.textContent = "Traffic figures are unavailable. Please try again later.";
    });
  return () => controller.abort();
}

mountStats(document.getElementById("main"), "algonow.net");
