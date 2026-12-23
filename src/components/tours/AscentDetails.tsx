"use client";

import Image from "next/image";
import {
  CheckCircle2,
  Clock,
  CloudSun,
  Footprints,
  Mountain,
  TrendingUp,
  Users,
} from "lucide-react";
import { TrackView } from "@/components/tours/TrackView";
import {
  formatDate,
  formatDistance,
  formatDuration,
  formatElevation,
  formatTime,
} from "@/lib/utils";
import { AscentData } from "@/types/ascent";

/** Everything recorded about one ascent. */
export function AscentDetails({ ascent }: { ascent: AscentData }) {
  const times = [ascent.startTime, ascent.endTime]
    .map((time) => (time ? formatTime(time) : "?"))
    .join(" – ");
  const facts = [
    (ascent.startTime || ascent.endTime) && { icon: Clock, text: times },
    ascent.duration && {
      icon: Footprints,
      text: formatDuration(ascent.duration),
    },
    ascent.elevationGain && {
      icon: TrendingUp,
      text: formatElevation(ascent.elevationGain),
    },
    ascent.distance && {
      icon: Mountain,
      text: formatDistance(Math.round(ascent.distance * 1000)),
    },
  ].filter((fact) => !!fact);

  return (
    <div className="min-w-0 flex-1 space-y-2 text-sm text-mountain-700">
      <div className="flex items-center gap-2 text-base font-medium text-green-600">
        <CheckCircle2 className="h-4 w-4" />
        {formatDate(ascent.date)}
      </div>

      {facts.length > 0 && (
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {facts.map(({ icon: Icon, text }) => (
            <span key={text} className="inline-flex items-center gap-1">
              <Icon className="h-4 w-4 text-mountain-500" />
              {text}
            </span>
          ))}
        </div>
      )}

      {ascent.partners.length > 0 && (
        <div className="flex items-start gap-2">
          <Users className="mt-0.5 h-4 w-4 shrink-0 text-mountain-500" />
          <span>{ascent.partners.join(", ")}</span>
        </div>
      )}
      {ascent.weather && (
        <div className="flex items-start gap-2">
          <CloudSun className="mt-0.5 h-4 w-4 shrink-0 text-mountain-500" />
          <span className="whitespace-pre-wrap">{ascent.weather}</span>
        </div>
      )}
      {ascent.conditions && (
        <p className="whitespace-pre-wrap">
          <span className="font-medium">Conditions:</span> {ascent.conditions}
        </p>
      )}
      {ascent.notes && <p className="whitespace-pre-wrap">{ascent.notes}</p>}

      {ascent.photos.length > 0 && (
        <div className="grid grid-cols-2 gap-2 pt-1 sm:grid-cols-4">
          {ascent.photos.map((photo) => (
            <a
              key={photo.id}
              href={photo.url}
              target="_blank"
              rel="noopener noreferrer"
              className="relative block aspect-square overflow-hidden rounded-md"
            >
              <Image
                src={photo.url}
                unoptimized={!photo.url.startsWith("/uploads/")}
                alt={photo.caption || "Ascent photo"}
                fill
                sizes="(min-width: 640px) 200px, 50vw"
                className="object-cover"
              />
            </a>
          ))}
        </div>
      )}

      {ascent._count.trackPoints > 0 && <TrackView ascentId={ascent.id} />}
    </div>
  );
}
