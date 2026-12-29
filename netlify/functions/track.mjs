import { readEvent, write } from "../traffic/aggregate.mjs";
import { trafficStore } from "../traffic/store.mjs";

export const config = { path: "/api/track" };
export default async (request, context) => {
  if (request.method !== "POST") return new Response(null, { status: 405 });
  const event = readEvent(request, context);
  try {
    if (event) await write(trafficStore(context), event);
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
};
