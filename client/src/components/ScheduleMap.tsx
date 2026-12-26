import type { Race } from '@f1/shared';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useEffect, useRef } from 'react';

const PIN =
  'relative grid size-6 cursor-pointer place-items-center rounded-full text-[11px] font-bold tabular-nums ring-4 ring-zinc-950 transition-[scale] duration-300 data-current:scale-140 data-current:ring-2 data-current:ring-white motion-safe:animate-pop';
const PIN_COLOUR = {
  next: 'bg-accent text-accent-ink before:absolute before:inset-0 before:-z-10 before:rounded-full before:bg-accent motion-safe:before:animate-ping',
  past: 'bg-zinc-700 text-zinc-200',
  upcoming: 'bg-zinc-100 text-zinc-900',
};

/** From xl up the race's details float over the left of the map and the race cards over the bottom; keep the pins clear of both. */
const padding = () => (matchMedia('(min-width: 80rem)').matches ? { top: 48, right: 48, bottom: 240, left: 380 } : 40);

/** One numbered pin per circuit. The map frames the whole calendar until a race is picked, then flies to its circuit. */
export default function ScheduleMap({ races, nextRound, current, zoomed, onPick, token }: {
  races: Race[];
  nextRound: number | undefined;
  current: number;
  zoomed: boolean;
  onPick: (round: number) => void;
  token: string;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const pins = useRef(new Map<number, HTMLElement>());
  const placed = useRef(false);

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
      pin.onclick = () => onPick(r.round);
      pins.current.set(r.round, dot);
      new mapboxgl.Marker({ element: pin }).setLngLat([r.circuit.long, r.circuit.lat]).addTo(map);
    }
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
    const bounds = new mapboxgl.LngLatBounds();
    for (const r of races) if (!zoomed || r.round === current) bounds.extend([r.circuit.long, r.circuit.lat]);
    // Mapbox turns the flight into a jump for viewers who asked for less motion.
    mapRef.current?.fitBounds(bounds, { padding: padding(), maxZoom: 13.5, duration: placed.current ? 2400 : 0 });
    placed.current = true;
  }, [races, nextRound, token, onPick, current, zoomed]);

  return <div ref={container} className="h-full" />;
}
