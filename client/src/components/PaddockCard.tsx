import { useState } from 'react';

/** Near-black or white text for a full team colour: the cut-off is where both reach a contrast of 4.5 (WCAG AA). */
export const inkOn = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.183 ? '#050505' : '#ffffff';
};

/** Jolpica names some teams "Alpine F1 Team"; the cards use the short name. */
export const shortTeam = (name: string) => name.replace(/ F1 Team$/, '');

/** A driver photo that fills its box from the bottom; the driver's code stands in when there is no photo. */
export function Headshot({ src, code, className }: { src: string | null; code: string | null; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span aria-hidden className={`${className} grid place-items-end justify-center pb-4 text-5xl font-black text-white/15`}>
        {code}
      </span>
    );
  }
  return <img src={src} alt="" loading="lazy" className={`${className} object-contain object-bottom`} onError={() => setFailed(true)} />;
}
