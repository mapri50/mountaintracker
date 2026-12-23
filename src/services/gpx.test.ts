import { describe, expect, it } from "vitest";
import { simplifyTrack } from "@/lib/track";
import { calculateGPXStats, parseTrackFile } from "@/services/gpx";

const point = (elevation: number, index = 0) => ({
  latitude: 47 + index * 0.001,
  longitude: 15,
  elevation,
});

describe("calculateGPXStats", () => {
  it("ignores small jumps in the recorded height", () => {
    const noise = Array.from({ length: 100 }, (_, i) => point(1000 + (i % 2) * 3, i));
    expect(calculateGPXStats(noise).elevationGain).toBe(0);
  });

  it("adds up slow climbs and descents", () => {
    const heights = [...Array(101).keys()].map((i) => 1000 + i);
    const stats = calculateGPXStats(
      [...heights, ...heights.reverse()].map((height, i) => point(height, i))
    );
    expect(stats.elevationGain).toBe(100);
    expect(stats.elevationLoss).toBe(100);
    expect(stats.maxElevation).toBe(1100);
  });
});

it("reads distance in kilometers and duration in minutes from a GPX file", async () => {
  const stats = await parseTrackFile(
    `<gpx><trk><trkseg>
      <trkpt lat="47.0" lon="15.0"><ele>500</ele><time>2026-07-01T06:00:00Z</time></trkpt>
      <trkpt lat="47.1" lon="15.0"><ele>900</ele><time>2026-07-01T08:30:00Z</time></trkpt>
    </trkseg></trk></gpx>`,
    "track.gpx"
  );
  expect(stats.distance).toBeCloseTo(11.1, 1);
  expect(stats.elevationGain).toBe(400);
  expect(stats.duration).toBe(150);
});

it("thins out long tracks but keeps the end and the full distance", () => {
  const points = Array.from({ length: 5000 }, (_, i) => point(1000, i));
  const samples = simplifyTrack(points);
  expect(samples.length).toBeLessThanOrEqual(1501);
  expect(samples.at(-1)).toMatchObject({ latitude: points[4999].latitude });
  expect(samples.at(-1)!.distance).toBeCloseTo(555.8, 0);
});
