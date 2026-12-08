import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PlaybackControls, clampReplaySeek, ReplayPanels } from '../src/pages/ReplayPage';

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
});

describe('mobile replay panels', () => {
  it('keeps all panel content mounted while exposing labelled panel tabs', () => {
    const html = renderToStaticMarkup(
      <ReplayPanels timing={<p>Timing fixture</p>} raceControl={<p>Race control fixture</p>} strategy={<p>Strategy fixture</p>} />,
    );

    expect(html).toContain('Timing');
    expect(html).toContain('Race Control');
    expect(html).toContain('Tyre Strategy');
    expect(html).toContain('Timing fixture');
    expect(html).toContain('Race control fixture');
    expect(html).toContain('Strategy fixture');
    expect(html).toContain('role="tablist"');
  });
});