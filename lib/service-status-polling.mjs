/**
 * Return whether the service status panel should start a network refresh.
 * Hidden tabs stay quiet; a single in-flight request prevents overlap.
 */
export function shouldRefreshServiceStatus(visibilityState, isRefreshing) {
  return visibilityState === 'visible' && isRefreshing === false;
}
