import { readTotals, report } from "../traffic/aggregate.mjs";
import { trafficStore } from "../traffic/store.mjs";

export const config = { path: "/api/stats" };
export default async (request, context) => {
  if (request.method !== "GET") return new Response(null, { status: 405 });
  try {
    const data = await readTotals(trafficStore(context));
    return Response.json(report(data, Date.now()), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
};
