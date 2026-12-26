import { createElement } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import { expect, it } from 'vitest';
import { SeasonProvider, THIS_YEAR, useSeason } from '../src/lib/useSeason';

const Shown = () => String(useSeason()[0]);
const seasonAt = (location: string) => renderToString(createElement(StaticRouter, { location }, createElement(SeasonProvider, null, createElement(Shown))));

it('takes the season from the address, and this year when it has none or a bad one', () => {
  expect(seasonAt('/results?season=2010')).toBe('2010');
  expect(seasonAt('/results')).toBe(String(THIS_YEAR));
  expect(seasonAt('/results?season=1949')).toBe(String(THIS_YEAR));
  expect(seasonAt('/results?season=abc')).toBe(String(THIS_YEAR));
});
