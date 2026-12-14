/**
 * Public NASA Global Imagery Browse Services (GIBS) true-colour basemap layer.
 * NOAA-20 / VIIRS Corrected Reflectance, Web Mercator EPSG:3857.
 * The GIBS time dimension uses its documented "default" value to select the
 * service's default available scene. It is not a live feed.
 */
export const NASA_GIBS_IMAGERY = Object.freeze({
  product: 'VIIRS_NOAA20_CorrectedReflectance_TrueColor',
  tileMatrixSet: 'GoogleMapsCompatible_Level9',
  tileSize: 256,
  minZoom: 1,
  maxZoom: 9,
  tileUrl:
    'https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/default/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpeg',
  attribution:
    'NASA Global Imagery Browse Services (GIBS) · NOAA-20/VIIRS Corrected Reflectance True Color',
});
