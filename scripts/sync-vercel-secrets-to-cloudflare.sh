#!/usr/bin/env bash
set -euo pipefail
umask 077

: "${RUNNER_TEMP:?RUNNER_TEMP is required}"
: "${GITHUB_OUTPUT:?GITHUB_OUTPUT is required}"
: "${GITHUB_ENV:?GITHUB_ENV is required to pass verified values to later build steps}"

worker_exists="${CLOUDFLARE_WORKER_EXISTS:-}"
if [[ "${worker_exists}" != "true" && "${worker_exists}" != "false" ]]; then
  echo "::error::CLOUDFLARE_WORKER_EXISTS must be set from the authenticated Worker discovery step."
  exit 1
fi

session_secret_exists="${CLOUDFLARE_SESSION_SECRET_EXISTS:-}"
if [[ "${worker_exists}" == "false" ]]; then
  session_secret_exists="false"
elif [[ "${session_secret_exists}" != "true" && "${session_secret_exists}" != "false" ]]; then
  echo "::error::CLOUDFLARE_SESSION_SECRET_EXISTS must come from authenticated Worker secret-name discovery."
  exit 1
fi

if [[ "${session_secret_exists}" == "false" ]]; then
  # Never copy Vercel's browser-session key to the separate Cloudflare hostname.
  # If the Worker has no session key yet, create a new random Worker-only key.
  PI_APP_SESSION_SECRET="$(openssl rand -hex 48)"
  export PI_APP_SESSION_SECRET
  printf '::add-mask::%s\n' "${PI_APP_SESSION_SECRET}"
  required=(PI_APP_SESSION_SECRET PI_APP_VALIDATION_KEY SUPABASE_SECRET_KEY GEMINI_API_KEY)
  if [[ "${worker_exists}" == "false" ]]; then
    echo "::notice::Generated a unique session-encryption secret for the first backup Worker; value hidden."
  else
    echo "::notice::Existing Worker had no session secret; generated a new isolated Worker-only key; value hidden."
  fi
else
  # Cloudflare confirms this secret name exists; omit it so Wrangler preserves its encrypted value.
  unset PI_APP_SESSION_SECRET || true
  required=(PI_APP_VALIDATION_KEY SUPABASE_SECRET_KEY GEMINI_API_KEY)
  echo "::notice::Preserving the existing Cloudflare Worker session secret across this version update."
fi
optional=(PINETWORK_API_KEY PI_APP_WALLET_ADDRESS PI_MAINNET_PAYMENTS_ENABLED)

missing=()
for name in "${required[@]}" "${optional[@]}"; do
  value="${!name:-}"
  if [[ -z "${value}" ]]; then
    fallback_name="GH_FALLBACK_${name}"
    value="${!fallback_name:-}"
    if [[ -n "${value}" ]]; then
      printf -v "${name}" "%s" "${value}"
      export "${name}"
      echo "::notice::${name}: using the configured Actions fallback (value hidden)."
    fi
  fi
  if [[ -z "${value}" ]]; then
    is_required=false
    for required_name in "${required[@]}"; do
      if [[ "${name}" == "${required_name}" ]]; then
        is_required=true
        break
      fi
    done
    if [[ "${is_required}" == "true" ]]; then
      missing+=("${name}")
    fi
  fi
done
if (( ${#missing[@]} > 0 )); then
  printf '::error::Missing runtime values after Vercel Production env run and Actions fallback: %s\n' "${missing[*]}"
  echo "::notice::Keep values in Vercel Production where possible. Add only a missing fallback under Settings → Secrets and variables → Actions; never paste secrets into chat or commit them."
  exit 1
fi

if [[ "${session_secret_exists}" == "false" && ${#PI_APP_SESSION_SECRET} -lt 32 ]]; then
  echo "::error::Generated Cloudflare Worker session secret is shorter than 32 characters."
  exit 1
fi

if [[ "${PI_APP_VALIDATION_KEY}" == *$'\n'* || "${PI_APP_VALIDATION_KEY}" == *$'\r'* ]]; then
  echo "::error::PI_APP_VALIDATION_KEY must be a single-line validation token."
  exit 1
fi

if [[ "${PI_MAINNET_PAYMENTS_ENABLED:-false}" == "true" ]]; then
  if [[ -z "${PINETWORK_API_KEY:-}" ]]; then
    echo "::error::PI_MAINNET_PAYMENTS_ENABLED=true requires PINETWORK_API_KEY in GitHub Actions Secrets."
    exit 1
  fi
  if [[ ! "${PI_APP_WALLET_ADDRESS:-}" =~ ^G[A-Z2-7]{55}$ ]]; then
    echo "::error::PI_MAINNET_PAYMENTS_ENABLED=true requires a valid PI_APP_WALLET_ADDRESS in GitHub Actions Variables."
    exit 1
  fi
fi

if [[ "${PI_MAINNET_PAYMENTS_ENABLED:-false}" == "true" ]]; then
  if [[ ! "${PI_APP_WALLET_ADDRESS:-}" =~ ^G[A-Z2-7]{55}$ ]]; then
    echo "::error::PI_MAINNET_PAYMENTS_ENABLED=true requires a valid PI_APP_WALLET_ADDRESS."
    exit 1
  fi
elif [[ -n "${PI_APP_WALLET_ADDRESS:-}" && ! "${PI_APP_WALLET_ADDRESS}" =~ ^G[A-Z2-7]{55}$ ]]; then
  # A wallet address is a public payment destination, not an app-readiness
  # requirement while payments are explicitly disabled. Never ship placeholders.
  unset PI_APP_WALLET_ADDRESS
  echo "::notice::Ignoring invalid optional PI_APP_WALLET_ADDRESS because Mainnet payments are disabled."
fi

secrets_file="${RUNNER_TEMP}/foresight-paths-runtime-secrets.json"
printf '{}\n' > "${secrets_file}"

for name in "${required[@]}" "${optional[@]}"; do
  value="${!name:-}"
  if [[ -z "${value}" ]]; then
    is_optional=false
    for optional_name in "${optional[@]}"; do
      if [[ "${name}" == "${optional_name}" ]]; then
        is_optional=true
        break
      fi
    done
    if [[ "${is_optional}" == "true" ]]; then
      continue
    fi
    echo "::error::Required runtime value ${name} is empty after Vercel Production env run and fallback resolution."
    exit 1
  fi

  if [[ "${value}" == *$'\n'* || "${value}" == *$'\r'* ]]; then
    echo "::error::Runtime variable ${name} must be a single-line value."
    exit 1
  fi

  printf '::add-mask::%s\n' "${value}"
  delimiter="ghadelimiter_$(openssl rand -hex 16)"
  while [[ "${value}" == *"${delimiter}"* ]]; do
    delimiter="ghadelimiter_$(openssl rand -hex 16)"
  done
  {
    printf '%s<<%s\n' "${name}" "${delimiter}"
    printf '%s\n' "${value}"
    printf '%s\n' "${delimiter}"
  } >> "${GITHUB_ENV}"

  temp_file="${secrets_file}.tmp"
  jq --arg key "${name}" --arg value "${value}" '. + {($key): $value}' \
    "${secrets_file}" > "${temp_file}"
  mv "${temp_file}" "${secrets_file}"
  unset value
done

chmod 600 "${GITHUB_ENV}"
echo "::notice::Cloudflare runtime secrets were validated; the Worker-specific session key was generated or preserved, and all values remain hidden."
echo "file=${secrets_file}" >> "${GITHUB_OUTPUT}"
