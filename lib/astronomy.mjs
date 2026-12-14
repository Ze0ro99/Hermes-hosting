const PI = Math.PI;
const SYNODIC_MONTH_DAYS = 29.530588853;
const NEW_MOON_EPOCH_JD_UTC = 2_451_550.25972;

/**
 * Return approximate geocentric solar/lunar timing context for a complete ISO timestamp.
 * A time-of-day string without a calendar date is intentionally rejected.
 * Solar longitude uses the USNO/NOAA low-precision apparent-longitude model.
 * Lunar phase/illumination uses a mean synodic cycle and is not an eclipse ephemeris.
 */
export function computeAstronomicalTimeContext(timestamp) {
  if (
    typeof timestamp !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(timestamp)
  ) return null;

  const dateTimeMatch = timestamp.match(/^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})/);
  if (!dateTimeMatch) return null;
  const wallClockAsUtc = new Date(`${dateTimeMatch[1]}Z`);
  if (
    !Number.isFinite(wallClockAsUtc.getTime()) ||
    wallClockAsUtc.toISOString().slice(0, 19) !== dateTimeMatch[1]
  ) return null;

  const epochMs = Date.parse(timestamp);
  if (!Number.isFinite(epochMs)) return null;

  const referenceTimestampUtc = new Date(epochMs).toISOString();
  const julianDayUtc = epochMs / 86_400_000 + 2_440_587.5;
  const centuries = (julianDayUtc - 2_451_545) / 36_525;
  const toRadians = (degrees) => (degrees * PI) / 180;
  const normalizeDegrees = (degrees) => ((degrees % 360) + 360) % 360;

  const meanSolarLongitude = normalizeDegrees(
    280.46646 + centuries * (36_000.76983 + 0.0003032 * centuries)
  );
  const meanSolarAnomaly = normalizeDegrees(
    357.52911 + centuries * (35_999.05029 - 0.0001537 * centuries)
  );
  const solarAnomalyRad = toRadians(meanSolarAnomaly);
  const equationOfCenter =
    Math.sin(solarAnomalyRad) * (1.914602 - centuries * (0.004817 + 0.000014 * centuries)) +
    Math.sin(2 * solarAnomalyRad) * (0.019993 - 0.000101 * centuries) +
    Math.sin(3 * solarAnomalyRad) * 0.000289;
  const omega = toRadians(125.04 - 1934.136 * centuries);
  const solarApparentLongitudeDeg = normalizeDegrees(
    meanSolarLongitude + equationOfCenter - 0.00569 - 0.00478 * Math.sin(omega)
  );

  const phaseDays = (julianDayUtc - NEW_MOON_EPOCH_JD_UTC) % SYNODIC_MONTH_DAYS;
  const lunarAgeDays = (phaseDays + SYNODIC_MONTH_DAYS) % SYNODIC_MONTH_DAYS;
  const lunarPhaseFraction = lunarAgeDays / SYNODIC_MONTH_DAYS;
  const lunarIlluminationPct =
    ((1 - Math.cos(2 * PI * lunarPhaseFraction)) / 2) * 100;

  return {
    referenceTimestampUtc,
    julianDayUtc: Number(julianDayUtc.toFixed(5)),
    solarApparentLongitudeDeg: Number(solarApparentLongitudeDeg.toFixed(3)),
    lunarPhaseFraction: Number(lunarPhaseFraction.toFixed(4)),
    lunarAgeDays: Number(lunarAgeDays.toFixed(3)),
    lunarIlluminationPct: Number(lunarIlluminationPct.toFixed(2)),
    interpretation: 'timing_context_only_not_causal_evidence',
  };
}
