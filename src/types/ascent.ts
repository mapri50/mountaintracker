/** An ascent as the API returns it. */
export interface AscentData {
  id: string;
  date: string;
  startTime: string | null;
  endTime: string | null;
  duration: number | null; // minutes
  distance: number | null; // kilometers
  elevationGain: number | null; // meters
  partners: string[];
  weather: string | null;
  conditions: string | null;
  notes: string | null;
  photos: { id: string; url: string; caption: string | null }[];
  _count: { trackPoints: number };
}
