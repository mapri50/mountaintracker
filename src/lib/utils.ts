import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";
import { Tour } from "@prisma/client";
import { CONDITION_LABELS, ACTIVITY_LABELS } from "./constants";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} km`;
  }
  return `${meters} m`;
}

/** Rounds and groups thousands with a narrow space, e.g. 32 177. */
export function formatNumber(value: number): string {
  return Math.round(value)
    .toString()
    .replace(/\B(?=(\d{3})+$)/g, "\u202f");
}

export function formatElevation(meters: number): string {
  return `${formatNumber(meters)} m`;
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;

  if (hours === 0) {
    return `${mins} min`;
  }

  if (mins === 0) {
    return `${hours}h`;
  }

  return `${hours}h ${mins}min`;
}

export function toLocalDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Start and end of an ascent. An end before the start means the next day. */
export function getTimeRange(date: string, startTime: string, endTime: string) {
  const start = new Date(`${date}T${startTime}`);
  const end = new Date(`${date}T${endTime}`);
  const endsNextDay = end <= start;
  if (endsNextDay) end.setDate(end.getDate() + 1);
  return { start, end, endsNextDay };
}

/** Local time of day as HH:MM. */
export function formatTime(value: string | Date): string {
  return new Date(value).toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatDate(value: string | Date): string {
  return new Date(value).toLocaleDateString("de-DE", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/**
 * Performs a full-text search across all tour properties
 * Searches: name, description, location, notes, sourceUrl, difficulty, grade,
 * and translates activity/condition enums to their labels
 */
export function searchTours(tours: Tour[], searchQuery: string): Tour[] {
  if (!searchQuery.trim()) {
    return tours;
  }

  const query = searchQuery.toLowerCase().trim();

  return tours.filter((tour) => {
    // Search in text fields
    const searchableText = [
      tour.name,
      tour.description,
      tour.location,
      tour.notes,
      tour.sourceUrl,
      tour.difficulty,
      tour.grade,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    // Search in activity label
    const activityLabel = ACTIVITY_LABELS[tour.activity]?.toLowerCase() || "";

    // Search in condition labels
    const conditionLabels = tour.conditions
      .map((c) => CONDITION_LABELS[c]?.toLowerCase() || "")
      .join(" ");

    // Search in numeric fields (converted to strings)
    const numericText = [
      tour.elevation?.toString(),
      tour.distance?.toString(),
      tour.duration?.toString(),
    ]
      .filter(Boolean)
      .join(" ");

    // Combine all searchable content
    const allContent = `${searchableText} ${activityLabel} ${conditionLabels} ${numericText}`;

    return allContent.includes(query);
  });
}
