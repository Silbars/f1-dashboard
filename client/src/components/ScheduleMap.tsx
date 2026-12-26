import type { Race } from '@f1/shared';
import { Navigation2 } from 'lucide-react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { type PointerEvent, useEffect, useRef } from 'react';
import { trackOnMap } from '../lib/trackOnMap';

const PIN =
  'relative grid size-6 cursor-pointer place-items-center rounded-full text-[11px] font-bold tabular-nums ring-4 ring-zinc-950 transition-[scale] duration-300 data-current:scale-140 data-current:ring-2 data-current:ring-white motion-safe:animate-pop';
const PIN_COLOUR = {
  next: 'bg-accent text-accent-ink before:absolute before:inset-0 before:-z-10 before:rounded-full before:bg-accent motion-safe:before:animate-ping',
  past: 'bg-zinc-700 text-zinc-200',
  upcoming: 'bg-zinc-100 text-zinc-900',
};

/** Drawn bottom to top: a soft shadow, a grey side built from copies shifted down a pixel at a time, and a white top, so the track looks raised off the flat map. The shifts follow the screen, not the map, so it looks the same whichever way the map is turned. */
const TRACK_LINES = [
  { id: 'track-shadow', paint: { 'line-color': '#000000', 'line-width': 12, 'line-blur': 6, 'line-opacity': 0.85, 'line-translate': [5, 10] as [number, number], 'line-translate-anchor': 'viewport' as const } },
  ...[5, 4, 3, 2, 1].map((down) => ({
    id: `track-side-${down}`,
    paint: { 'line-color': '#7c828c', 'line-width': 6, 'line-translate': [0, down] as [number, number], 'line-translate-anchor': 'viewport' as const },
  })),
  { id: 'track', paint: { 'line-color': '#ffffff', 'line-width': 6 } },
];

/** From this zoom a track is bigger than its pin, so the pin only gets in the way. */
const PIN_MAX_ZOOM = 11;

/** From xl up the race's details float over the left of the map and the race cards over the bottom; the compass is always in the top right. Keep the pins clear of them all. */
const padding = () => (matchMedia('(min-width: 80rem)').matches ? { top: 48, right: 88, bottom: 240, left: 380 } : { top: 40, right: 80, bottom: 40, left: 40 });

/** Where the pointer is around the middle of the element, in degrees clockwise. */
const angleOn = (e: PointerEvent<HTMLElement>) => {
  const box = e.currentTarget.getBoundingClientRect();
  return (Math.atan2(e.clientY - box.y - box.height / 2, e.clientX - box.x - box.width / 2) * 180) / Math.PI;
};

/** One numbered pin and the track's outline per circuit. The map frames the whole calendar until a race is picked, then flies to its circuit. */
export default function ScheduleMap({ races, nextRound, current, picked, onPick, token }: {
  races: Race[];
  nextRound: number | undefined;
  current: number;
  /** A new object on every pick, so picking the same race again flies back to it. */
  picked: { round: number } | null;
  onPick: (picked: { round: number }) => void;
  token: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const pins = useRef(new Map<number, HTMLElement>());
  const placed = useRef(false);
  const needle = useRef<HTMLSpanElement>(null);
  const bearing = useRef(0); // where the map is turned to, or turning to: a second key press mid-turn adds to the first
  const framed = useRef(true); // false once the viewer has moved the map by hand
  const spin = useRef<{ x: number; y: number; angle: number; bearing: number; moved: boolean } | null>(null);

  /** Fits the picked circuit, or the whole calendar, into view. */
  const frame = (options: mapboxgl.EasingOptions) => {
    framed.current = true;
    const shown = races.filter((r) => !picked || r.round === current);
    const track = picked && trackOnMap(shown[0]!.circuit);
    const bounds = new mapboxgl.LngLatBounds();
    for (const point of track || shown.map((r): [number, number] => [r.circuit.long, r.circuit.lat])) bounds.extend(point);
    mapRef.current?.fitBounds(bounds, { padding: padding(), maxZoom: track ? 16 : 13.5, bearing: bearing.current, ...options });
  };
  /** Turns the map, keeping the whole circuit in view unless the viewer has moved to a spot of their own. */
  const turnTo = (degrees: number, duration: number) => {
    bearing.current = degrees;
    if (framed.current) frame({ duration, linear: true });
    else mapRef.current?.rotateTo(degrees, { duration });
  };

  useEffect(() => {
    // Without WebGL the constructor throws; the cards and details work without the map.
    if (!mapboxgl.supported()) return;
    mapboxgl.accessToken = token;
    // cooperativeGestures: the page scrolls, so zooming needs ctrl/cmd + wheel instead of hijacking the scroll.
    // mercator: the default globe hides the circuits on its far side.
    const map = new mapboxgl.Map({
      container: container.current!,
      style: 'mapbox://styles/mapbox/dark-v11',
      projection: 'mercator',
      cooperativeGestures: true,
      maxPitch: 0, // turning by dragging would tilt it too
    });
    mapRef.current = map;
    placed.current = false;
    pins.current.clear();
    for (const r of races) {
      const start = r.sessions.find((s) => s.type === 'race')?.startsAt;
      const state = r.round === nextRound ? 'next' : start && Date.parse(start) < Date.now() ? 'past' : 'upcoming';
      const pin = document.createElement('button');
      pin.type = 'button';
      pin.ariaLabel = `${r.name}, round ${r.round}`;
      pin.role = 'button'; // or Mapbox labels it an image
      pin.style.scale = '1'; // the site's pressed-button shrink would drag the pin out from under the pointer
      // Mapbox positions the marker with a transform, so the animated part is a child of it.
      const dot = document.createElement('span');
      dot.textContent = String(r.round);
      dot.className = `${PIN} ${PIN_COLOUR[state]}`;
      dot.style.animationDelay = `${r.round * 40}ms`;
      pin.append(dot);
      pin.onclick = () => onPick({ round: r.round });
      pins.current.set(r.round, dot);
      const marker = new mapboxgl.Marker({ element: pin }).setLngLat([r.circuit.long, r.circuit.lat]).addTo(map);
      // Mapbox hops far-off pins to a repeated copy of the world and leaves them there, so start each move from the real place.
      const hasTrack = trackOnMap(r.circuit) !== null;
      map.on('move', () => {
        marker.setLngLat([r.circuit.long, r.circuit.lat]);
        pin.style.visibility = hasTrack && map.getZoom() >= PIN_MAX_ZOOM ? 'hidden' : '';
      });
    }
    map.on('movestart', (e) => {
      if (e.originalEvent) framed.current = false;
    });
    map.on('rotate', (e) => {
      needle.current!.style.rotate = `${-map.getBearing()}deg`;
      if (e.originalEvent) bearing.current = map.getBearing(); // turned by hand
    });
    map.on('style.load', () => {
      const coordinates = races.flatMap((r) => {
        const track = trackOnMap(r.circuit);
        return track ? [track] : [];
      });
      map.addSource('tracks', { type: 'geojson', data: { type: 'MultiLineString', coordinates } });
      // Further out a track is smaller than its pin.
      for (const line of TRACK_LINES) map.addLayer({ ...line, type: 'line', source: 'tracks', minzoom: 9, layout: { 'line-join': 'round' } });
    });
    // Mapbox only follows the window, not the sidebar. Resizing wipes the canvas, and Mapbox's own repaint can come a frame late,
    // so paint right here. shortcut: _render is typed but private, check it when upgrading mapbox-gl.
    const ro = new ResizeObserver(() => {
      map.resize();
      map._render(performance.now());
    });
    ro.observe(container.current!);
    return () => {
      ro.disconnect();
      mapRef.current = null;
      map.remove();
    };
  }, [races, nextRound, token, onPick]);

  useEffect(() => {
    for (const [round, dot] of pins.current) {
      dot.toggleAttribute('data-current', round === current);
      dot.parentElement!.style.zIndex = round === current ? '1' : ''; // European circuits overlap on the world view
    }
    if (!picked) bearing.current = 0;
    // Mapbox turns the flight into a jump for viewers who asked for less motion.
    frame({ duration: placed.current ? 2400 : 0 });
    placed.current = true;
  }, [races, nextRound, token, onPick, current, picked]);

  return (
    <div className="relative h-full">
      <div ref={container} className="h-full" />
      {mapboxgl.supported() && (
        <button
          type="button"
          aria-label="Map direction. Drag around to turn the map, or use the left and right arrow keys. Press for north."
          title="Drag to turn, click for north"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            spin.current = { x: e.clientX, y: e.clientY, angle: angleOn(e), bearing: bearing.current, moved: false };
          }}
          onPointerMove={(e) => {
            const s = spin.current;
            if (!s || !e.currentTarget.hasPointerCapture(e.pointerId)) return;
            s.moved ||= Math.hypot(e.clientX - s.x, e.clientY - s.y) > 4; // a click is never perfectly still
            if (s.moved) turnTo(s.bearing - (angleOn(e) - s.angle), 0);
          }}
          onClick={(e) => {
            // The end of a drag is a click too; one from the keyboard has no detail.
            if (e.detail === 0 || !spin.current?.moved) turnTo(0, 600);
          }}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            turnTo(bearing.current + (e.key === 'ArrowLeft' ? 15 : -15), 200);
          }}
          style={{ scale: '1' }} // the site's pressed-button shrink would hold for the whole drag
          className="absolute top-4 right-4 z-10 size-14 cursor-grab touch-none rounded-full bg-zinc-900 ring-1 ring-white/15 transition-colors select-none hover:bg-zinc-800 active:cursor-grabbing"
        >
          <span ref={needle} className="absolute inset-0 grid place-items-center text-[10px] leading-none font-bold text-zinc-400" aria-hidden>
            <span className="absolute top-1 text-white">N</span>
            <span className="absolute right-1.5">E</span>
            <span className="absolute bottom-1">S</span>
            <span className="absolute left-1">W</span>
            <Navigation2 size={16} className="fill-accent text-accent" />
          </span>
        </button>
      )}
    </div>
  );
}
