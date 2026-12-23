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
