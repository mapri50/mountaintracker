"use client";

import { useEffect, useRef, useState } from "react";
import type { CircleMarker } from "leaflet";
import "leaflet/dist/leaflet.css";
import type { TrackSample } from "@/lib/track";
import { formatDistance, formatElevation } from "@/lib/utils";

const TRACK_COLOR = "#0284c7";

/** Map and elevation profile of a recorded track. */
export function TrackView({ ascentId }: { ascentId: string }) {
  const mapElement = useRef<HTMLDivElement>(null);
  const marker = useRef<CircleMarker | null>(null);
  const [track, setTrack] = useState<TrackSample[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch(`/api/ascents/${ascentId}/track`)
      .then((response) => {
        if (!response.ok) throw new Error(`Error ${response.status}`);
        return response.json();
      })
      .then(setTrack)
      .catch((error) => {
        console.error("Error loading track:", error);
        setFailed(true);
      });
  }, [ascentId]);

  useEffect(() => {
    if (track.length === 0) return;
    let removed = false;
    let cleanUp = () => {};

    // Leaflet needs the browser, so it is only loaded here
    import("leaflet").then(({ default: L }) => {
      if (removed || !mapElement.current) return;
      const map = L.map(mapElement.current, { scrollWheelZoom: false });
      L.tileLayer("https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png", {
        maxZoom: 17,
        attribution:
          'Map data: &copy; <a href="https://openstreetmap.org/copyright">OpenStreetMap</a> contributors, SRTM | Map: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (CC-BY-SA)',
      }).addTo(map);
      const line = L.polyline(
        track.map((point) => [point.latitude, point.longitude]),
        { color: TRACK_COLOR, weight: 4 }
      ).addTo(map);
      map.fitBounds(line.getBounds(), { padding: [20, 20] });
      marker.current = L.circleMarker(line.getBounds().getCenter(), {
        radius: 7,
        color: "#ffffff",
        weight: 2,
        fillColor: TRACK_COLOR,
        fillOpacity: 0,
        opacity: 0,
      }).addTo(map);
      cleanUp = () => {
        marker.current = null;
        map.remove();
      };
    });

    return () => {
      removed = true;
      cleanUp();
    };
  }, [track]);

  const showOnMap = (point: TrackSample | null) => {
    if (point) marker.current?.setLatLng([point.latitude, point.longitude]);
    const opacity = point ? 1 : 0;
    marker.current?.setStyle({ opacity, fillOpacity: opacity });
  };

  if (failed) {
    return <p className="text-red-600">The track could not be loaded.</p>;
  }

  return (
    <div className="space-y-3 pt-2">
      <div
        ref={mapElement}
        className="relative z-0 h-72 w-full rounded-md bg-mountain-200"
      />
      <ElevationProfile track={track} onHover={showOnMap} />
    </div>
  );
}

function ElevationProfile({
  track,
  onHover,
}: {
  track: TrackSample[];
  onHover: (point: TrackSample | null) => void;
}) {
  const [active, setActive] = useState<TrackSample | null>(null);
  const points = track.filter((point) => point.elevation !== null);
  if (points.length < 2) return null;

  const total = track[track.length - 1].distance || 1;
  const heights = points.map((point) => point.elevation!);
  const lowest = Math.min(...heights);
  const highest = Math.max(...heights);
  const step = [10, 20, 50, 100, 200, 500, 1000, 2000].find(
    (size) => (highest - lowest) / size <= 4
  )!;
  const bottom = Math.floor(lowest / step) * step;
  const top = Math.max(Math.ceil(highest / step) * step, bottom + step);
  const ticks = Array.from(
    { length: (top - bottom) / step + 1 },
    (_, index) => bottom + index * step
  );

  const x = (point: TrackSample) => (point.distance / total) * 100;
  const y = (height: number) => 100 - ((height - bottom) / (top - bottom)) * 100;
  const line = points
    .map((point) => `${x(point).toFixed(2)},${y(point.elevation!).toFixed(2)}`)
    .join(" L");

  const select = (point: TrackSample | null) => {
    setActive(point);
    onHover(point);
  };
  const handleMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const target = ((event.clientX - box.left) / box.width) * total;
    select(
      points.reduce((best, point) =>
        Math.abs(point.distance - target) < Math.abs(best.distance - target)
          ? point
          : best
      )
    );
  };

  return (
    <figure aria-label={`Elevation profile from ${Math.round(lowest)} m to ${Math.round(highest)} m`}>
      <figcaption className="mb-2 flex justify-between text-xs text-mountain-600">
        <span className="font-medium">Elevation profile</span>
        <span className="tabular-nums">
          {active
            ? `${formatElevation(active.elevation!)} at ${formatDistance(Math.round(active.distance * 1000))}`
            : `${formatElevation(lowest)} to ${formatElevation(highest)}`}
        </span>
      </figcaption>
      <div className="flex">
        <div className="relative w-14 shrink-0 text-right text-xs tabular-nums text-mountain-500">
          {ticks.map((tick) => (
            <span
              key={tick}
              className="absolute right-2 -translate-y-1/2 whitespace-nowrap"
              style={{ top: `${y(tick)}%` }}
            >
              {formatElevation(tick)}
            </span>
          ))}
        </div>
        <div
          className="relative h-36 flex-1 touch-pan-y"
          onPointerMove={handleMove}
          onPointerDown={handleMove}
          onPointerLeave={() => select(null)}
        >
          {ticks.map((tick) => (
            <div
              key={tick}
              className="absolute inset-x-0 border-t border-mountain-200"
              style={{ top: `${y(tick)}%` }}
            />
          ))}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full overflow-visible"
            aria-hidden="true"
          >
            <path
              d={`M${x(points[0])},100 L${line} L${x(points[points.length - 1])},100 Z`}
              fill={TRACK_COLOR}
              opacity={0.1}
            />
            <path
              d={`M${line}`}
              fill="none"
              stroke={TRACK_COLOR}
              strokeWidth={2}
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {active && (
            <>
              <div
                className="pointer-events-none absolute inset-y-0 w-px bg-mountain-400"
                style={{ left: `${x(active)}%` }}
              />
              <div
                className="pointer-events-none absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-primary-600"
                style={{ left: `${x(active)}%`, top: `${y(active.elevation!)}%` }}
              />
            </>
          )}
        </div>
      </div>
      <div className="mt-1 flex justify-between pl-14 text-xs tabular-nums text-mountain-500">
        <span>0 km</span>
        <span>{formatDistance(Math.round(total * 1000))}</span>
      </div>
    </figure>
  );
}
