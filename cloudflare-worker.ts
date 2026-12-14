// OpenNext generates this module during the Cloudflare build.
// @ts-ignore -- generated OpenNext worker entrypoint
import { default as handler } from "./.open-next/worker.js";

type WorkerServiceBinding = {
  fetch(request: Request): Promise<Response>;
};
type Env = {
  PI_SANDBOX_MODE?: string;
  PI_MAINNET_APP_ENABLED?: string;
  WORKER_SELF_REFERENCE?: WorkerServiceBinding;
};
type ScheduledControllerLike = { cron: string; scheduledTime: number };
type ExecutionContextLike = { waitUntil(promise: Promise<unknown>): void };
type JsonRecord = Record<string, unknown>;

const SELF_ORIGIN = "https://foresight-paths-m";
const REFRESH_PATHS = ["/api/news", "/api/global-sense"] as const;
const MAX_RESPONSE_CHARS = 512_000;

function parseSummary(body: string): JsonRecord | null {
  if (body.length > MAX_RESPONSE_CHARS) return null;
  try {
    const parsed: unknown = JSON.parse(body);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed as JsonRecord
      : null;
  } catch {
    return null;
  }
}

function countRecords(payload: JsonRecord | null): number | null {
  if (!payload) return null;
  for (const key of ["articles", "signals", "events"]) {
    if (Array.isArray(payload[key])) return (payload[key] as unknown[]).length;
  }
  const sources = payload.sources;
  if (sources && typeof sources === "object" && !Array.isArray(sources)) {
    const counts = Object.values(sources as Record<string, unknown>)
      .filter((value): value is number => typeof value === "number" && Number.isFinite(value));
    return counts.length ? counts.reduce((sum, value) => sum + value, 0) : null;
  }
  return null;
}

async function refreshEndpoint(
  service: WorkerServiceBinding,
  path: typeof REFRESH_PATHS[number],
  controller: ScheduledControllerLike,
) {
  const response = await service.fetch(new Request(SELF_ORIGIN + path, {
    method: "GET",
    headers: { Accept: "application/json" },
  }));
  const payload = parseSummary(await response.text());
  const summary = {
    path,
    httpStatus: response.status,
    payloadStatus: typeof payload?.status === "string" ? payload.status : "unknown",
    records: countRecords(payload),
    fetchedAtUtc: typeof payload?.fetchedAtUtc === "string" ? payload.fetchedAtUtc : null,
    cron: controller.cron,
    scheduledTime: controller.scheduledTime,
  };
  if (response.ok) console.log("[scheduled-refresh] completed", summary);
  else console.warn("[scheduled-refresh] endpoint returned non-success", summary);
}

async function refreshAll(service: WorkerServiceBinding, controller: ScheduledControllerLike) {
  const results = await Promise.allSettled(
    REFRESH_PATHS.map((path) => refreshEndpoint(service, path, controller)),
  );
  results.forEach((result, index) => {
    if (result.status === "rejected") {
      console.error("[scheduled-refresh] endpoint invocation failed", {
        path: REFRESH_PATHS[index],
        errorName: result.reason instanceof Error ? result.reason.name : "UnknownError",
        cron: controller.cron,
        scheduledTime: controller.scheduledTime,
      });
    }
  });
}

export async function scheduled(
  controller: ScheduledControllerLike,
  env: Env,
  context: ExecutionContextLike,
) {
    if (env.PI_SANDBOX_MODE === "true" || env.PI_MAINNET_APP_ENABLED !== "true") {
      console.log("[scheduled-refresh] skipped outside the approved Mainnet Worker");
      return;
    }
    const service = env.WORKER_SELF_REFERENCE;
    if (!service || typeof service.fetch !== "function") {
      console.error("[scheduled-refresh] WORKER_SELF_REFERENCE binding is missing");
      throw new Error("WORKER_SELF_REFERENCE_BINDING_MISSING");
    }
    context.waitUntil(refreshAll(service, controller));
}

export default { fetch: handler.fetch, scheduled };
