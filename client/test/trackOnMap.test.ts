import { describe, expect, it } from 'vitest';
import { trackOnMap } from '../src/lib/trackOnMap';

describe('trackOnMap', () => {
  it('places 1/10 m offsets around the circuit origin and closes the ring', () => {
    // Sepang: practically unturned and near the equator, so 1 km is about 0.009 degrees both ways.
    const ring = trackOnMap({ id: 'sepang', outline: [[0, 0], [10_000, 0], [0, 10_000]] })!;
    expect(ring).toHaveLength(4);
    expect(ring[3]).toEqual(ring[0]);
    expect(ring[0]).toEqual([101.73721, 2.76162]);
    expect(ring[1]![0] - ring[0]![0]).toBeCloseTo(0.00899, 4);
    expect(ring[2]![1] - ring[0]![1]).toBeCloseTo(0.00898, 4);
  });

  it('turns the frame to true north', () => {
    const [start, east] = trackOnMap({ id: 'spa', outline: [[0, 0], [10_000, 0]] })!;
    expect(east![1]).toBeLessThan(start![1]); // Spa turns 2.4 degrees clockwise
  });

  it('is null without an outline or a known place', () => {
    expect(trackOnMap({ id: 'spa' })).toBeNull();
    expect(trackOnMap({ id: 'aintree', outline: [[0, 0]] })).toBeNull();
  });
});
