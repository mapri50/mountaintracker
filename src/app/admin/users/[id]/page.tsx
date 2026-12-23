"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Tour, UserStats } from "@prisma/client";
import { ArrowLeft, ExternalLink, Loader2 } from "lucide-react";
import { AscentDetails } from "@/components/tours/AscentDetails";
import { Card, CardContent } from "@/components/ui/Card";
import { ACTIVITY_LABELS } from "@/lib/constants";
import {
  formatDate,
  formatDistance,
  formatDuration,
  formatElevation,
  formatNumber,
} from "@/lib/utils";
import { AscentData } from "@/types/ascent";

interface UserData {
  username: string;
  createdAt: string;
  lastSeenAt: string | null;
  stats: UserStats;
  tours: (Tour & { ascents: AscentData[] })[];
}

/** Read-only view of everything a user has entered. */
export default function AdminUserPage() {
  const { id } = useParams<{ id: string }>();
  const [user, setUser] = useState<UserData | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch(`/api/admin/users/${id}`)
      .then((response) => {
        if (!response.ok) throw new Error(`Error ${response.status}`);
        return response.json();
      })
      .then(setUser)
      .catch(() => setFailed(true));
  }, [id]);

  if (failed) {
    return (
      <p className="p-12 text-center text-mountain-700">
        This user could not be loaded.
      </p>
    );
  }
  if (!user) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary-600" />
      </div>
    );
  }

  const summary = [
    ["Tours", user.tours.length],
    ["Ascents", user.stats.totalAscents],
    ["Elevation", formatElevation(user.stats.totalElevationGain)],
    ["Distance", `${formatNumber(user.stats.totalDistance)} km`],
    ["Time", `${formatNumber(user.stats.totalDuration / 60)} h`],
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/admin"
        className="inline-flex items-center gap-1 text-primary-600 hover:text-primary-700"
      >
        <ArrowLeft className="h-4 w-4" />
        All users
      </Link>
      <div>
        <h1 className="text-4xl font-bold text-mountain-900">{user.username}</h1>
        <p className="text-mountain-600">
          Joined {formatDate(user.createdAt)}
          {user.lastSeenAt && `, last seen ${formatDate(user.lastSeenAt)}`}
        </p>
      </div>

      <Card>
        <CardContent>
          <dl className="flex flex-wrap gap-x-10 gap-y-4">
            {summary.map(([label, value]) => (
              <div key={label}>
                <dt className="text-sm text-mountain-600">{label}</dt>
                <dd className="text-2xl font-bold text-mountain-900">{value}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>

      {user.tours.length === 0 && (
        <p className="text-mountain-600">No tours yet.</p>
      )}
      {user.tours.map((tour) => (
        <details key={tour.id} className="rounded-lg bg-white shadow-md">
          <summary className="cursor-pointer px-6 py-4">
            <span className="font-semibold text-mountain-900">{tour.name}</span>
            <span className="ml-2 text-sm text-mountain-600">
              {ACTIVITY_LABELS[tour.activity]}, {tour.ascents.length}{" "}
              {tour.ascents.length === 1 ? "ascent" : "ascents"}
              {tour.irrelevant && ", irrelevant"}
            </span>
          </summary>
          <div className="space-y-4 border-t border-mountain-200 px-6 py-4 text-sm text-mountain-700">
            <p className="text-mountain-600">
              {[
                `Added ${formatDate(tour.createdAt)}`,
                tour.location,
                tour.elevation && formatElevation(tour.elevation),
                tour.distance && formatDistance(tour.distance),
                tour.duration && formatDuration(tour.duration),
                tour.grade,
              ]
                .filter(Boolean)
                .join(" · ")}
            </p>
            {tour.description && (
              <p className="whitespace-pre-wrap">{tour.description}</p>
            )}
            {tour.notes && (
              <p className="whitespace-pre-wrap">
                <span className="font-medium">Notes:</span> {tour.notes}
              </p>
            )}
            {tour.sourceUrl && (
              <a
                href={tour.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-primary-600 hover:text-primary-700"
              >
                <ExternalLink className="h-4 w-4" />
                Source
              </a>
            )}
            {tour.ascents.map((ascent) => (
              <div key={ascent.id} className="rounded-lg bg-mountain-50 p-4">
                <AscentDetails ascent={ascent} />
              </div>
            ))}
          </div>
        </details>
      ))}
    </div>
  );
}
