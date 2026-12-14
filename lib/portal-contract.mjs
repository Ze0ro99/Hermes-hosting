export const PORTAL = Object.freeze({ id: "hermes-hosting", title: "hermes-hosting" });
export function getPiApiBase(network, env = {}) {
  const key = network === "mainnet" ? "PI_MAINNET_API_BASE_URL" : network === "testnet" ? "PI_TESTNET_API_BASE_URL" : null;
  if (!key) return null;
  const value = String(env[key] ?? "").trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.toString() : null;
  } catch { return null; }
}
