import type { Circuit } from '@f1/shared';

/**
 * Where each circuit's OpenF1 frame sits on the globe: longitude and latitude of its (0, 0), and degrees to turn it
 * anticlockwise to true north. Measured by fitting the stored outlines to the traces in github.com/bacinger/f1-circuits.
 * A circuit missing here gets only its pin; add it along with its key in OPENF1_CIRCUIT_KEY.
 */
const ORIGIN: Record<string, [long: number, lat: number, turn: number]> = {
  albert_park: [144.97017, -37.84873, -1.3],
  shanghai: [121.2221, 31.339, 0.82],
  suzuka: [136.53702, 34.84536, -0.91],
  miami: [-80.24036, 25.95961, -0.34],
  villeneuve: [-73.52696, 45.49919, -1.06],
  monaco: [7.43057, 43.74128, 1.31],
  catalunya: [2.26019, 41.57098, 0.63],
  red_bull_ring: [14.76499, 47.22133, 0.15],
  silverstone: [-1.02085, 52.06728, -1.36],
  spa: [5.96649, 50.44204, -2.41],
  hungaroring: [19.25061, 47.57895, 1.3],
  zandvoort: [4.54016, 52.38581, -1.12],
  monza: [9.28262, 45.61709, -0.06],
  madring: [-3.62056, 40.46676, 0.32],
  baku: [49.85076, 40.37278, 0.86],
  sepang: [101.73721, 2.76162, 0.01],
  marina_bay: [103.86341, 1.29113, 0.78],
  americas: [-97.64072, 30.13376, -0.46],
  rodriguez: [-99.09451, 19.40523, -0.04],
  interlagos: [-46.69641, -23.69872, -0.22],
  vegas: [-115.16457, 36.10947, -0.84],
  losail: [51.45194, 25.48804, -0.2],
  yas_marina: [54.60378, 24.46792, 0.94],
  bahrain: [50.51079, 26.02932, 0.05],
  jeddah: [39.10648, 21.63048, -0.07],
  imola: [11.72118, 44.34543, -1.77],
};

const RAD = Math.PI / 180;
/** OpenF1 measures in 1/10 m. */
const UNITS_PER_DEGREE = 1_113_195;

/** The circuit's outline as a closed ring of [longitude, latitude], or null when it has no outline or no known place. */
export function trackOnMap({ id, outline }: Pick<Circuit, 'id' | 'outline'>): [number, number][] | null {
  const origin = ORIGIN[id];
  if (!origin || !outline?.length) return null;
  const [long, lat, turn] = origin;
  const cos = Math.cos(turn * RAD);
  const sin = Math.sin(turn * RAD);
  return [...outline, outline[0]!].map(([x, y]) => [
    long + (x * cos - y * sin) / (UNITS_PER_DEGREE * Math.cos(lat * RAD)),
    lat + (x * sin + y * cos) / UNITS_PER_DEGREE,
  ]);
}
