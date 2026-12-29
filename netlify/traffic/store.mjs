import { getDeployStore, getStore } from "@netlify/blobs";

export function trafficStore(context) {
  const options = { name: "site-traffic-v1", consistency: "strong" };
  if (!context?.deploy?.context) throw new Error("Missing deploy context");
  return context.deploy.context === "production" ? getStore(options) : getDeployStore(options);
}
