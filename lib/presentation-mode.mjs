/**
 * Keep synthetic scenario data out of the consumer map while retaining useful
 * live intelligence. Simple Mode receives source-derived events and forecasts;
 * Pro Mode receives the complete scenario workspace and extra geometry.
 *
 * @template EventItem, ForecastItem, ArcItem
 * @param {'simple'|'pro'|string} mode
 * @param {{
 *   events?: EventItem[],
 *   forecasts?: ForecastItem[],
 *   geodesicArcs?: ArcItem[],
 *   liveEvents?: EventItem[],
 *   liveForecasts?: ForecastItem[]
 * }} data
 * @returns {{events: EventItem[], forecasts: ForecastItem[], geodesicArcs: ArcItem[]}}
 */
export function getMapPresentation(mode, data = {}) {
  const empty = { events: [], forecasts: [], geodesicArcs: [] };

  if (mode === 'pro') {
    return {
      events: Array.isArray(data.events) ? data.events : [],
      forecasts: Array.isArray(data.forecasts) ? data.forecasts : [],
      geodesicArcs: Array.isArray(data.geodesicArcs) ? data.geodesicArcs : [],
    };
  }

  if (mode === 'simple') {
    return {
      events: Array.isArray(data.liveEvents) ? data.liveEvents : [],
      forecasts: Array.isArray(data.liveForecasts) ? data.liveForecasts : [],
      geodesicArcs: [],
    };
  }

  return empty;
}
