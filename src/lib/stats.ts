import { Ascent } from "@prisma/client";
import { prisma } from "@/lib/prisma";

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEK_MS = 7 * DAY_MS;

type StatsAscent = Pick<
  Ascent,
  "date" | "distance" | "elevationGain" | "duration"
>;

/** Number of the Monday-Sunday week. Ascent dates are stored as midnight UTC. */
function weekNumber(date: Date): number {
  // 1970-01-05 was a Monday
  return Math.floor((date.getTime() - 4 * DAY_MS) / WEEK_MS);
}

/** Distance in km, elevation in meters, duration in minutes, streaks in weeks. */
export function computeStats(ascents: StatsAscent[], now = new Date()) {
  const total = (value: (ascent: StatsAscent) => number | null) =>
    ascents.reduce((sum, ascent) => sum + Math.max(value(ascent) ?? 0, 0), 0);

  const weeks = Array.from(
    new Set(ascents.map((ascent) => weekNumber(ascent.date)))
  ).sort((a, b) => b - a);

  // Lengths of all runs of consecutive weeks, newest first
  const streaks: number[] = [];
  weeks.forEach((week, index) => {
    if (index > 0 && weeks[index - 1] - week === 1) {
      streaks[streaks.length - 1]++;
    } else {
      streaks.push(1);
    }
  });

  // The streak survives until a full week passes without an ascent
  const isActive = weeks.length > 0 && weekNumber(now) - weeks[0] <= 1;

  return {
    totalAscents: ascents.length,
    totalElevationGain: total((ascent) => ascent.elevationGain),
    totalDistance: total((ascent) => ascent.distance),
    totalDuration: total((ascent) => ascent.duration),
    currentStreak: isActive ? streaks[0] : 0,
    longestStreak: Math.max(0, ...streaks),
    lastAscentDate:
      ascents.length > 0
        ? new Date(Math.max(...ascents.map((ascent) => ascent.date.getTime())))
        : null,
  };
}

export interface YearSummary {
  year: number;
  ascents: number;
  elevationGain: number; // meters
  distance: number; // kilometers
  duration: number; // minutes
  monthlyElevation: number[]; // meters, January to December
}

/** Totals per year, newest first and without gaps, and how often each partner came along. */
export function computeHistory(
  ascents: (StatsAscent & Pick<Ascent, "partners">)[]
) {
  const years = new Map<number, YearSummary>();
  const partners = new Map<string, { name: string; ascents: number }>();
  const addYear = (year: number) => {
    const summary: YearSummary = {
      year,
      ascents: 0,
      elevationGain: 0,
      distance: 0,
      duration: 0,
      monthlyElevation: Array(12).fill(0),
    };
    years.set(year, summary);
    return summary;
  };

  for (const ascent of ascents) {
    const year = ascent.date.getUTCFullYear();
    const summary = years.get(year) ?? addYear(year);
    const elevation = Math.max(ascent.elevationGain ?? 0, 0);
    summary.ascents += 1;
    summary.elevationGain += elevation;
    summary.distance += Math.max(ascent.distance ?? 0, 0);
    summary.duration += Math.max(ascent.duration ?? 0, 0);
    summary.monthlyElevation[ascent.date.getUTCMonth()] += elevation;

    const names = new Map(
      ascent.partners.map((name) => [name.trim().toLowerCase(), name.trim()])
    );
    names.delete("");
    names.forEach((name, key) => {
      const partner = partners.get(key) ?? { name, ascents: 0 };
      partner.ascents += 1;
      partners.set(key, partner);
    });
  }

  const known = Array.from(years.keys());
  for (let year = Math.min(...known); year < Math.max(...known); year++) {
    if (!years.has(year)) addYear(year);
  }

  return {
    years: Array.from(years.values()).sort((a, b) => b.year - a.year),
    partners: Array.from(partners.values()).sort(
      (a, b) => b.ascents - a.ascents || a.name.localeCompare(b.name)
    ),
  };
}

/** Recalculates the stored statistics of a user and returns them with the goals. */
export async function updateUserStats(userId: string) {
  const ascents = await prisma.ascent.findMany({
    where: { userId },
    select: { date: true, distance: true, elevationGain: true, duration: true },
  });
  const stats = computeStats(ascents);

  return prisma.userStats.upsert({
    where: { userId },
    update: stats,
    create: { userId, ...stats },
  });
}
