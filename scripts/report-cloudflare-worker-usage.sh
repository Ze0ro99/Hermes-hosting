#!/usr/bin/env bash
set -euo pipefail

SUMMARY_FILE="${GITHUB_STEP_SUMMARY:-}"
LIMIT=100000
API_URL="https://api.cloudflare.com/client/v4/graphql"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "${TMP_DIR}"' EXIT

warn_unavailable() {
  local reason="$1"
  echo "::warning::Cloudflare daily request usage could not be verified: ${reason}"
  if [[ -n "${SUMMARY_FILE}" ]]; then
    {
      echo "## Cloudflare Workers daily request usage"
      echo
      echo "**Not verified:** ${reason}"
      echo
      echo "Required permission: Account Analytics Read on the Cloudflare API token used by this workflow."
      echo "No usage value is assumed to be zero."
    } >> "${SUMMARY_FILE}"
  fi
}

if [[ -z "${CLOUDFLARE_ACCOUNT_ID:-}" || -z "${CLOUDFLARE_API_TOKEN:-}" ]]; then
  warn_unavailable "CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN is missing."
  exit 0
fi

START_UTC="$(date -u -d "$(date -u +%F) 00:00:00" +%Y-%m-%dT%H:%M:%SZ)"
END_UTC="$(date -u +%Y-%m-%dT%H:%M:%SZ)"

read -r -d '' QUERY <<'GRAPHQL' || true
query WorkersAccountDailyUsage($accountTag: string!, $start: Time!, $end: Time!) {
  viewer {
    accounts(filter: { accountTag: $accountTag }) {
      workersInvocationsAdaptive(
        limit: 10000
        filter: { datetime_geq: $start, datetime_leq: $end }
      ) {
        sum {
          requests
          errors
          subrequests
        }
        dimensions {
          datetime
          scriptName
          status
        }
      }
    }
  }
}
GRAPHQL

jq -n \
  --arg query "${QUERY}" \
  --arg accountTag "${CLOUDFLARE_ACCOUNT_ID}" \
  --arg start "${START_UTC}" \
  --arg end "${END_UTC}" \
  '{query:$query,variables:{accountTag:$accountTag,start:$start,end:$end}}' \
  > "${TMP_DIR}/payload.json"

HTTP_CODE="$(curl --silent --show-error --max-time 30 \
  --output "${TMP_DIR}/response.json" \
  --write-out '%{http_code}' \
  --request POST "${API_URL}" \
  --header "Authorization: Bearer ${CLOUDFLARE_API_TOKEN}" \
  --header "Accept: application/json" \
  --header "Content-Type: application/json" \
  --data-binary @"${TMP_DIR}/payload.json" || true)"

if [[ "${HTTP_CODE}" != "200" ]]; then
  warn_unavailable "Cloudflare GraphQL returned HTTP ${HTTP_CODE:-network-error}."
  exit 0
fi

if jq -e '.errors and (.errors | length > 0)' "${TMP_DIR}/response.json" >/dev/null; then
  ERROR_TEXT="$(jq -r '[.errors[].message // "GraphQL error"] | join("; ")' "${TMP_DIR}/response.json" | cut -c1-400)"
  warn_unavailable "${ERROR_TEXT}"
  exit 0
fi

if ! jq -e '.data.viewer.accounts | type == "array" and length == 1' "${TMP_DIR}/response.json" >/dev/null; then
  warn_unavailable "No account analytics dataset was returned for this account."
  exit 0
fi

ROWS="$(jq '.data.viewer.accounts[0].workersInvocationsAdaptive // [] | length' "${TMP_DIR}/response.json")"
if [[ "${ROWS}" -eq 0 ]]; then
  warn_unavailable "The analytics dataset returned no rows for the current UTC day; this is not treated as zero usage."
  exit 0
fi

REQUESTS="$(jq '[.data.viewer.accounts[0].workersInvocationsAdaptive[] | (.sum.requests // 0)] | add // 0' "${TMP_DIR}/response.json")"
ERRORS="$(jq '[.data.viewer.accounts[0].workersInvocationsAdaptive[] | (.sum.errors // 0)] | add // 0' "${TMP_DIR}/response.json")"
SUBREQUESTS="$(jq '[.data.viewer.accounts[0].workersInvocationsAdaptive[] | (.sum.subrequests // 0)] | add // 0' "${TMP_DIR}/response.json")"
PERCENT="$(awk -v used="${REQUESTS}" -v cap="${LIMIT}" 'BEGIN { printf "%.2f", (used / cap) * 100 }')"
REMAINING="$(awk -v used="${REQUESTS}" -v cap="${LIMIT}" 'BEGIN { remaining=cap-used; if (remaining < 0) remaining=0; printf "%.0f", remaining }')"

WORKER_ROWS="$(jq -r '
  [.data.viewer.accounts[0].workersInvocationsAdaptive[]]
  | group_by(.dimensions.scriptName // "unknown")
  | map({
      name: (.[0].dimensions.scriptName // "unknown"),
      requests: (map(.sum.requests // 0) | add // 0),
      errors: (map(.sum.errors // 0) | add // 0)
    })
  | sort_by(.requests) | reverse
  | .[]
  | "| " + .name + " | " + (.requests|tostring) + " | " + (.errors|tostring) + " |"
' "${TMP_DIR}/response.json")"

STATUS_ROWS="$(jq -r '
  [.data.viewer.accounts[0].workersInvocationsAdaptive[]]
  | group_by([.dimensions.scriptName // "unknown", .dimensions.status // "unknown"])
  | map({
      name: (.[0].dimensions.scriptName // "unknown"),
      status: (.[0].dimensions.status // "unknown"),
      requests: (map(.sum.requests // 0) | add // 0),
      errors: (map(.sum.errors // 0) | add // 0)
    })
  | sort_by(.errors) | reverse
  | .[]
  | "| " + .name + " | " + .status + " | " + (.requests|tostring) + " | " + (.errors|tostring) + " |"
' "${TMP_DIR}/response.json")"

STATUS="WITHIN FREE LIMIT"
if awk -v used="${REQUESTS}" -v cap="${LIMIT}" 'BEGIN { exit !(used >= cap) }'; then
  STATUS="LIMIT REACHED OR EXCEEDED"
elif awk -v used="${REQUESTS}" -v cap="${LIMIT}" 'BEGIN { exit !(used >= cap * 0.9) }'; then
  STATUS="HIGH — 90% OR MORE"
elif awk -v used="${REQUESTS}" -v cap="${LIMIT}" 'BEGIN { exit !(used >= cap * 0.75) }'; then
  STATUS="WARNING — 75% OR MORE"
fi

{
  echo "## Cloudflare Workers daily request usage"
  echo
  echo "- Window: ${START_UTC} to ${END_UTC} (UTC)"
  echo "- Scope: whole Cloudflare account, all Workers included in the Workers analytics dataset"
  echo "- Analytics rows: ${ROWS}"
  echo
  echo "| Metric | Value |"
  echo "|---|---:|"
  echo "| Incoming Worker requests | ${REQUESTS} |"
  echo "| Free daily request allowance | ${LIMIT} |"
  echo "| Remaining requests | ${REMAINING} |"
  echo "| Allowance used | ${PERCENT}% |"
  echo "| Invocation errors | ${ERRORS} |"
  echo "| Subrequests (separate per-invocation limit) | ${SUBREQUESTS} |"
  echo "| Status | ${STATUS} |"
  echo
  echo "### Per-Worker breakdown"
  echo
  echo "| Worker | Requests | Errors |"
  echo "|---|---:|---:|"
  echo "${WORKER_ROWS}"
  echo
  echo "### Per-Worker invocation status"
  echo
  echo "| Worker | Status | Requests | Errors |"
  echo "|---|---|---:|---:|"
  echo "${STATUS_ROWS}"
  echo
  echo "Metrics queried from Cloudflare GraphQL Analytics API. Requests are account-wide; the 100,000/day free allowance resets at 00:00 UTC."
} >> "${SUMMARY_FILE}"

echo "Cloudflare Workers daily usage: ${REQUESTS}/${LIMIT} requests (${PERCENT}%), ${REMAINING} remaining; ${ERRORS} invocation errors; ${SUBREQUESTS} subrequests."
while IFS= read -r row; do
  [[ -n "${row}" ]] && echo "Cloudflare Worker usage: ${row}"
done <<< "${WORKER_ROWS}"
while IFS= read -r row; do
  [[ -n "${row}" ]] && echo "Cloudflare Worker invocation status: ${row}"
done <<< "${STATUS_ROWS}"
if [[ "${STATUS}" == "LIMIT REACHED OR EXCEEDED" ]]; then
  echo "::error::Cloudflare Workers account daily Free request limit is reached or exceeded."
elif [[ "${STATUS}" == "HIGH — 90% OR MORE" ]]; then
  echo "::warning::Cloudflare Workers account is at least 90% of its daily Free request allowance."
elif [[ "${STATUS}" == "WARNING — 75% OR MORE" ]]; then
  echo "::warning::Cloudflare Workers account is at least 75% of its daily Free request allowance."
fi
