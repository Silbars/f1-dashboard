import { expect, it } from 'vitest';
import { driverNumber, driverPhoto, f1Team, teamCar } from '../src/lib/f1Media';

const perez = { givenName: 'Sergio', familyName: 'Pérez' };

it('files a driver under the first three letters of each name, without accents', () => {
  const t = f1Team(2026, 'cadillac', 'Cadillac', null);
  expect(driverPhoto(2026, t, perez, 440)).toMatch(/\/2026\/cadillac\/serper01\/2026cadillacserper01right\.webp$/);
  expect(driverPhoto(2026, t, { givenName: 'Andrea Kimi', familyName: 'Antonelli' }, 440)).toContain('andant01');
  expect(driverPhoto(2026, t, { givenName: 'Andrea', familyName: 'Kimi Antonelli' }, 440)).toContain('andant01');
  expect(driverPhoto(2026, t, { givenName: 'Nyck', familyName: 'de Vries' }, 440)).toContain('nycdev01');
});

it('uses the 2024 folder names for Racing Bulls and Haas', () => {
  expect(teamCar(2024, f1Team(2024, 'rb', 'RB', null))).toMatch(/\/2024\/rb\/2024rbcarright\.webp$/);
  expect(teamCar(2025, f1Team(2025, 'rb', 'RB', null))).toMatch(/\/2025\/racingbulls\/2025racingbullscarright\.webp$/);
});

it('has no images for seasons and teams formula1.com does not cover', () => {
  expect(teamCar(2023, f1Team(2023, 'ferrari', 'Ferrari', '#ED1131'))).toBeNull();
  expect(driverPhoto(2026, f1Team(2026, 'newteam', 'New', null), perez, 440)).toBeNull();
  expect(driverNumber(2024, f1Team(2024, 'red_bull', 'Red Bull', null), perez)).toBeNull();
});
