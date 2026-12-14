#!/usr/bin/env bash
set -euo pipefail

SUMMARY_FILE="${GITHUB_STEP_SUMMARY:-}"
API_URL="https://api.cloudflare.com/client/v4/accounts/${CLOUDFLARE_ACCOUNT_ID:-}/workers/observability/telemetry/query"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "${TMP_DIR}"' EXIT

report_unavailable() {
  local reason="$1"
  echo "::warning::Cloudflare Worker exception details were not available: ${reason}"
  if [[ -n "${SUMMARY_FILE}" ]]; then
    {
      echo "## Primary Worker exception diagnostics"
      echo
      echo "**Not available:** ${reason}"
      echo "The request-count/error aggregate remains valid; no error is treated as resolved."
    } >> "${SUMMARY_FILE}"
  fi
}

if [[ -z "${CLOUDFLARE_ACCOUNT_ID:-}" || -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
  report_unavailable "Cloudflare credentials are missing."
  exit 0
fi

TO_MS="$(date -u +%s000)"
FROM_MS="$(date -u -d '24 hours ago' +%s000)"

jq -n \
  --argjson from "${FROM_MS}" \
  --argjson to "${TO_MS}" \
  '{
    queryId: "foresight-mainnet-worker-exceptions",
    timeframe: {from: $from, to: $to},
    view: "events",
    limit: 100,
    ignoreSeries: true,
    dry: true,
    parameters: {
      datasets: ["cloudflare-workers"],
      filterCombination: "and",
      filters: [
        {key: "$workers.scriptName", operation: "eq", type: "string", value: "foresight-paths-m"},
        {key: "$metadata.error", operation: "exists", type: "string"}
      ]
    }
  }' > "${TMP_DIR}/payload.json"

HTTP_CODE="$(curl --silent --show-error --max-time 30 \
  --output "${TMP_DIR}/response.json" \
  --write-out '%{http_code}' \
  --request POST "${API_URL}" \
  --header "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
  --header "Accept: application/json" \
  --header "Content-Type: application/json" \
  --data-binary @"${TMP_DIR}/payload.json" || true)"

if [[ "${HTTP_CODE}" != "200" ]]; then
  report_unavailable "Observability API returned HTTP ${HTTP_CODE:-network-error}; the token may not have Workers Observability Read permission."
  exit 0
fi

if jq -e '.errors and (.errors | length > 0)' "${TMP_DIR}/response.json" >/dev/null; then
  ERROR_TEXT="$(jq -r '[.errors[].message // "Observability query error"] | join("; ")' "${TMP_DIR}/response.json" | cut -c1-320)"
  report_unavailable "${ERROR_TEXT}"
  exit 0
fi

if ! jq -e '.success == true or .result.events.events != null or .result.events != null' "${TMP_DIR}/response.json" >/dev/null; then
  report_unavailable "The Observability response did not contain event data."
  exit 0
fi

EVENTS="$(node scripts/filter-cloudflare-production-events.mjs < "${TMP_DIR}/response.json")"
COUNT="$(jq 'length' <<< "${EVENTS}")"
if [[ "${COUNT}" -eq 0 ]]; then
  echo "No stored Production exception events were returned for the primary Worker in the last 24 hours (PR preview traffic is excluded)."
  if [[ -n "${SUMMARY_FILE}" ]]; then
    printf '%s\n' "## Primary Worker exception diagnostics" "" "No stored exception events were returned in the last 24 hours." >> "${SUMMARY_FILE}"
  fi
  exit 0
fi

REPORT="$(jq -r '
  .[:30][]
  | . as $event
  | ($event["$metadata"] // {}) as $meta
  | ($event["$workers"] // {}) as $workers
  | ($meta.url // $meta.trigger // "-") as $raw
  | ($raw | tostring | sub("^https?://[^/]+";"") | split("?")[0]) as $path
  | (($meta.error // $meta.errorTemplate // $meta.message // $event.message // "Unspecified exception")
      | tostring
      | gsub("(?i)(bearer[[:space:]]+)[A-Za-z0-9._-]+";"\\\\1[REDACTED]")
      | gsub("(?i)(token|secret|api[_-]?key)([=: ]+)[^ ,;]+";"\\\\1\\\\2[REDACTED]")
      | .[0:240]) as $error
  | "| " + (($event.timestamp // 0)|tostring) +
    " | " + ($path // "-") +
    " | " + (($meta.statusCode // "-")|tostring) +
    " | " + (($workers.eventType // "-")|tostring) +
    " | " + $error + " |"
' <<< "${EVENTS}")"

{
  echo "## Primary Worker exception diagnostics"
  echo
  echo "- Worker: foresight-paths-m"
  echo "- Window: last 24 hours (UTC)"
  echo "- Events returned: ${COUNT} (up to 30 shown)"
  echo
  echo "| Timestamp (ms) | Request path | HTTP status | Event type | Sanitized error |"
  echo "|---:|---|---:|---|---|"
  echo "${REPORT}"
} >> "${SUMMARY_FILE}"

echo "Cloudflare primary Worker Production exception events returned: ${COUNT} (PR previews excluded)"
echo "${REPORT}"
