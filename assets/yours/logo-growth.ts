/**
 * The line each leaf of the mark grows along.
 *
 * Every shape in the logo is a thick arc, and an arc has a direction: it
 * starts somewhere and ends somewhere else. These are the centrelines, one per
 * leaf, running from where the shoot begins to where it stops, plus the width
 * of the band around them.
 *
 * Derived once from the artwork itself: each leaf was rasterised, distance
 * transformed, and the ridge between its two tips traced, then resampled and
 * smoothed. They are oriented so the four of them read as a single gesture,
 * each starting where the last one finished, which is what lets the mark draw
 * itself rather than fade in.
 *
 * `AnimatedMark` strokes these inside a mask and animates the dash, so the
 * artwork is revealed along its own curve and never scaled. The order here is
 * the leaf order in MARK_PATHS; the growth order lives with the animation.
 */
export const MARK_GROWTH = [
  { width: 33.6, d: "M65.9 226.8Q83.1 202.7 86.9 197.6Q90.7 192.6 94.4 187.6Q98.1 182.5 101.0 177.2Q104.0 171.8 105.8 165.9Q107.5 160.0 108.1 153.7Q108.7 147.4 108.5 141.1Q108.2 134.7 106.8 128.7Q105.5 122.7 102.8 117.2Q100.1 111.8 96.2 106.8Q92.2 101.9 87.6 97.6Q82.9 93.2 77.8 89.8Q72.6 86.4 66.9 84.2Q61.2 82.0 55.2 80.5Q49.3 78.9 43.5 77.2Q37.6 75.5 23.9 70.3L10.2 65.1" },
  { width: 33.4, d: "M-7.0 72.3Q10.4 89.3 13.0 91.8Q15.6 94.4 18.2 97.0Q20.8 99.5 23.4 102.0Q26.0 104.6 28.6 107.0Q31.3 109.5 34.0 111.8Q36.7 114.0 39.6 115.9Q42.5 117.8 45.5 119.3Q48.5 120.8 51.7 121.9Q54.9 123.1 58.2 123.9Q61.6 124.7 65.0 125.2Q68.5 125.7 72.0 126.1Q75.5 126.4 79.0 126.9Q82.4 127.4 85.7 128.4Q89.0 129.3 92.0 130.7Q95.1 132.0 105.7 137.5L116.2 143.0" },
  { width: 33.4, d: "M138.4 5.4Q132.8 27.3 132.3 30.1Q131.8 33.0 131.6 36.0Q131.3 38.9 131.2 42.0Q131.2 45.0 131.2 48.0Q131.2 51.1 131.2 54.2Q131.2 57.2 131.2 60.2Q131.2 63.3 131.1 66.3Q131.1 69.3 131.0 72.3Q130.9 75.3 130.7 78.2Q130.4 81.2 130.1 84.2Q129.8 87.1 129.6 90.0Q129.3 93.0 129.2 96.0Q129.0 99.0 128.8 102.0Q128.6 104.9 128.3 107.8Q128.0 110.7 126.4 122.0L124.8 133.3" },
  { width: 33.4, d: "M62.2 79.5Q77.6 64.0 79.3 62.3Q81.1 60.6 82.8 58.9Q84.4 57.1 85.9 55.2Q87.4 53.4 88.7 51.5Q90.0 49.6 91.0 47.6Q92.1 45.6 93.2 43.6Q94.2 41.6 95.5 39.7Q96.7 37.7 98.2 35.9Q99.8 34.1 101.4 32.4Q103.1 30.6 104.8 28.9Q106.5 27.1 108.2 25.4Q110.0 23.7 111.8 21.9Q113.5 20.2 115.2 18.4Q116.9 16.7 118.7 15.0Q120.4 13.3 128.1 5.6L135.8 -2.2" },
] as const;
