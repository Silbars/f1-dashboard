import { describe, expect, it } from 'vitest';
import { alongOutline } from '../src/lib/replay';
import { besideTrack, zonesOnLap } from '../src/features/replay/aero';

describe('zonesOnLap', () => {
  // A square lap starting halfway along the bottom, with a turn in each corner: at 1/8, 3/8, 5/8 and 7/8 of the lap.
  const outline: [number, number][] = [[50, 0], [100, 0], [100, 100], [0, 100], [0, 0]];
  const corners = [[100, 0], [100, 100], [0, 100], [0, 0]].map(([x, y], i) => ({ number: i + 1, x: x!, y: y!, angle: 0 }));

  it('places a zone between two turns', () => {
    const [[from, to]] = zonesOnLap([[1.2, 1.8]], corners, outline) as [[number, number]];
    expect(from).toBeCloseTo(0.175, 3);
    expect(to).toBeCloseTo(0.325, 3);
  });

  it('runs a zone from the last turn on past the start line, and one through a turn', () => {
    const [[a, b], [c, d]] = zonesOnLap([[4.2, 4.8], [2.5, 3.5]], corners, outline) as [[number, number], [number, number]];
    expect([a, b, c, d].map((v) => Number(v.toFixed(3)))).toEqual([0.925, 1.075, 0.5, 0.75]);
  });

  it('has none without turn positions', () => {
    expect(zonesOnLap([[1.2, 1.8]], [], outline)).toEqual([]);
  });
});

describe('besideTrack', () => {
  // A square with a slot 10 wide cut into its right side; the lap is 560 long.
  const lap: [number, number][] = [[0, 0], [100, 0], [100, 45], [20, 45], [20, 55], [100, 55], [100, 100], [0, 100]];
  const heights = (outline: [number, number][], from: number, to: number) => {
    const at = alongOutline(outline);
    const line = Array.from({ length: 560 }, (_, i) => at(i / 560));
    return new Set(besideTrack(at, line, [from / 560, to / 560], 10).map(([, y]) => Math.round(y)));
  };

  it('runs outside the track, whichever way the lap goes', () => {
    expect(heights(lap, 20, 80)).toEqual(new Set([-10]));
    expect(heights([...lap].reverse(), 380, 440)).toEqual(new Set([-10]));
  });

  it('goes inside where another part of the track is in the way', () => {
    expect(heights(lap, 160, 210)).toEqual(new Set([35]));
  });
});
