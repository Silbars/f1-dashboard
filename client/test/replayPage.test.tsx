import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { PlaybackControls, ReplayView, clampReplaySeek, replayKeyboardAction } from '../src/pages/ReplayPage';

vi.mock('../src/features/replay/TrackMap', () => ({ TrackMap: () => <div>Track fixture</div> }));
vi.mock('../src/features/replay/StrategyTimeline', () => ({ StrategyTimeline: () => <div>Strategy fixture</div> }));
vi.mock('../src/features/replay/useReplay', () => ({
  useReplay: () => ({
    meta: {
      session: { meetingName: 'Fixture GP', sessionType: 'Race', startsAt: '2025-01-01T12:00:00Z', durationMs: 120_000, totalLaps: 10 },
      drivers: [{ n: 1, code: 'AAA', name: 'A Driver', teamName: 'Fixture Team', colour: '#fff' }],
      outline: [[0, 0], [100, 0], [100, 100]],
      stints: [],
      track: { corners: [], pitLane: [], retired: [] },
    },
    track: { corners: [], pitLane: [], retired: [] },
    state: { t: 40_000, playing: false, speed: 1, reset: false, at: 0 },
    board: { t: 40_000, lap: 4, rows: [{ n: 1, position: 1, gap: null, interval: null, compound: 'SOFT' }] },
    events: [{ t: 30_000, category: 'Flag', flag: 'GREEN', message: 'Green flag' }],
    buffering: false,
    error: null,
    buffer: { current: new Map() },
    retry: vi.fn(),
    play: vi.fn(),
    pause: vi.fn(),
    seek: vi.fn(),
    setSpeed: vi.fn(),
  }),
}));

describe('replay transport', () => {
  it('clamps ten-second seeks to the replay bounds', () => {
    expect(clampReplaySeek(0, -10_000, 120_000)).toBe(0);
    expect(clampReplaySeek(115_000, 10_000, 120_000)).toBe(120_000);
    expect(clampReplaySeek(40_000, -10_000, 120_000)).toBe(30_000);
  });

  it('renders transport controls as one reachable group', () => {
    const html = renderToStaticMarkup(
      <PlaybackControls
        duration={120_000}
        position={40_000}
        playing={false}
        speed={1}
        onPlay={vi.fn()}
        onPause={vi.fn()}
        onSeek={vi.fn()}
        onSpeed={vi.fn()}
      />,
    );

    expect(html).toContain('aria-label="Replay transport"');
    expect(html).toContain('>Play<');
    expect(html).toContain('10 seconds back');
    expect(html).toContain('10 seconds forward');
    expect(html).toContain('aria-label="Replay position"');
    expect(html).toContain('1×');
  });

  it('marks the selected speed with a visible state', () => {
    const html = renderToStaticMarkup(
      <PlaybackControls duration={120_000} position={40_000} playing={false} speed={2} onPlay={vi.fn()} onPause={vi.fn()} onSeek={vi.fn()} onSpeed={vi.fn()} />,
    );

    expect(html).toMatch(/aria-pressed="true"[^>]*class="[^"]*bg-accent/);
  });

  it('handles global shortcuts without taking native control keys', () => {
    expect(replayKeyboardAction({ code: 'Space', key: ' ', nativeControl: false, playing: false, position: 40_000, duration: 120_000 })).toEqual({ type: 'play' });
    expect(replayKeyboardAction({ code: 'Space', key: ' ', nativeControl: false, playing: true, position: 40_000, duration: 120_000 })).toEqual({ type: 'pause' });
    expect(replayKeyboardAction({ code: 'ArrowRight', key: 'ArrowRight', nativeControl: false, playing: false, position: 115_000, duration: 120_000 })).toEqual({ type: 'seek', position: 120_000 });
    expect(replayKeyboardAction({ code: 'ArrowLeft', key: 'ArrowLeft', nativeControl: true, playing: false, position: 40_000, duration: 120_000 })).toBeNull();
  });
});

describe('ReplayView mobile panels', () => {
  it('renders the production replay view with labelled tabs and mounted panel content', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter>
        <ReplayView sessionKey={1} />
      </MemoryRouter>,
    );

    expect(html).toContain('Timing');
    expect(html).toContain('Race Control');
    expect(html).toContain('Tyre Strategy');
    expect(html).toContain('Race order at the replay time');
    expect(html).toContain('Green flag');
    expect(html).toContain('Strategy fixture');
    expect(html).toContain('aria-label="Replay panels"');
    expect(html).toMatch(/aria-controls="replay-panel-timing" aria-pressed="true"/);
    for (const panel of ['timing', 'race-control', 'strategy']) {
      expect(html).toContain(`id="replay-panel-${panel}"`);
    }
  });
});