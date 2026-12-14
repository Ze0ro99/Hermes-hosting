/** Mainnet release requests identity only; payments scope is never requested. */
export function getPiAuthScopes(_paymentsEnabled = false) {
  return ['username'];
}
