import { distance } from "@turf/turf";

export interface TrackSample {
  latitude: number;
  longitude: number;
  elevation: number | null; // meters
  distance: number; // kilometers from the start
}

const MAX_SAMPLES = 1500;

/** Adds the distance walked to each point and thins long tracks out for display. */
export function simplifyTrack(
  points: Omit<TrackSample, "distance">[]
): TrackSample[] {
  let total = 0;
  const samples = points.map((point, index) => {
    if (index > 0) {
      const previous = points[index - 1];
      total += distance(
        [previous.longitude, previous.latitude],
        [point.longitude, point.latitude],
        { units: "kilometers" }
      );
    }
    return { ...point, distance: total };
  });

  const step = Math.ceil(samples.length / MAX_SAMPLES);
  return samples.filter(
    (_, index) => index % step === 0 || index === samples.length - 1
  );
}
