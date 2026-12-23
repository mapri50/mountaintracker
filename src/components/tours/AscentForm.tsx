"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Textarea } from "@/components/ui/Textarea";
import {
  formatDuration,
  formatTime,
  getTimeRange,
  toLocalDate,
} from "@/lib/utils";
import { AscentData } from "@/types/ascent";
import {
  CheckCircle2,
  X,
  Upload,
  Image as ImageIcon,
  Loader2,
} from "lucide-react";

interface AscentFormProps {
  tourId: string;
  ascent?: AscentData; // set when an existing ascent is edited
  onSuccess: () => void;
  onCancel: () => void;
}

async function describeFailure(file: File, response: Response) {
  const result = await response.json().catch(() => ({}));
  return `${file.name}: ${result.error || `error ${response.status}`}`;
}

export function AscentForm({
  tourId,
  ascent,
  onSuccess,
  onCancel,
}: AscentFormProps) {
  const initialDate = ascent?.date.slice(0, 10) ?? toLocalDate(new Date());
  const initialStart = ascent?.startTime ? formatTime(ascent.startTime) : "";
  const initialEnd = ascent?.endTime ? formatTime(ascent.endTime) : "";
  const [date, setDate] = useState(initialDate);
  const [startTime, setStartTime] = useState(initialStart);
  const [endTime, setEndTime] = useState(initialEnd);
  const [notes, setNotes] = useState(ascent?.notes ?? "");
  const [partnerInput, setPartnerInput] = useState("");
  const [partners, setPartners] = useState<string[]>(
    ascent?.partners ?? []
  );
  const [conditions, setConditions] = useState(ascent?.conditions ?? "");
  const [weather, setWeather] = useState(ascent?.weather ?? "")
  const [elevationGain, setElevationGain] = useState(
    ascent?.elevationGain?.toString() ?? ""
  );
  const [distance, setDistance] = useState(
    ascent?.distance?.toString() ?? ""
  );
  const [gpxFile, setGpxFile] = useState<File | null>(null);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleAddPartner = () => {
    if (partnerInput.trim() && !partners.includes(partnerInput.trim())) {
      setPartners([...partners, partnerInput.trim()]);
      setPartnerInput("");
    }
  };

  const handleRemovePartner = (partner: string) => {
    setPartners(partners.filter((p) => p !== partner));
  };

  const handleGpxChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setGpxFile(e.target.files[0]);
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      setPhotoFiles(Array.from(e.target.files));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const timesChanged =
      date !== initialDate ||
      startTime !== initialStart ||
      endTime !== initialEnd;

    if (timesChanged && startTime && endTime) {
      const { start, end, endsNextDay } = getTimeRange(date, startTime, endTime);
      const minutes = Math.round((end.getTime() - start.getTime()) / 60000);
      if (
        endsNextDay &&
        !confirm(
          `Did you really finish the next day?\n\nStart ${startTime}, end ${endTime} the next day: ${formatDuration(minutes)}.\n\nChoose Cancel to correct the times.`
        )
      ) {
        return;
      }
    }

    setIsSubmitting(true);

    try {
      // Create ascent
      const number = (value: string) => (value.trim() ? Number(value) : null);
      // A name still in the input counts, even without a click on "Add"
      const lastPartner = partnerInput.trim();
      const ascentData: Record<string, unknown> = {
        date: new Date(date).toISOString(),
        notes: notes.trim() || null,
        partners:
          lastPartner && !partners.includes(lastPartner)
            ? [...partners, lastPartner]
            : partners,
        conditions: conditions.trim() || null,
        weather: weather.trim() || null,
        elevationGain: number(elevationGain),
        distance: number(distance),
      };

      if (timesChanged || !ascent) {
        const toIso = (time: string) => new Date(`${date}T${time}`).toISOString();
        ascentData.startTime = startTime ? toIso(startTime) : null;
        ascentData.endTime = !endTime
          ? null
          : startTime
            ? getTimeRange(date, startTime, endTime).end.toISOString()
            : toIso(endTime);
      }

      const response = await fetch(
        `/api/tours/${tourId}/ascents${ascent ? `/${ascent.id}` : ""}`,
        {
          method: ascent ? "PATCH" : "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(ascentData),
        }
      );

      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error || `Error ${response.status}`);
      }

      const savedAscent = await response.json();
      const failedUploads: string[] = [];

      // Upload GPX file if provided
      if (gpxFile) {
        const gpxFormData = new FormData();
        gpxFormData.append("gpx", gpxFile);

        const gpxResponse = await fetch(
          `/api/tours/${tourId}/ascents/${savedAscent.id}/gpx`,
          {
            method: "POST",
            body: gpxFormData,
          }
        );

        if (!gpxResponse.ok) {
          failedUploads.push(await describeFailure(gpxFile, gpxResponse));
        }
      }

      // Upload photos if provided
      // One request per photo keeps each request small and isolates failures
      for (const file of photoFiles) {
        const photoFormData = new FormData();
        photoFormData.append("photos", file);

        const photoResponse = await fetch(
          `/api/tours/${tourId}/ascents/${savedAscent.id}/photos`,
          {
            method: "POST",
            body: photoFormData,
          }
        );

        if (!photoResponse.ok) {
          failedUploads.push(await describeFailure(file, photoResponse));
        }
      }

      if (failedUploads.length > 0) {
        alert(
          `The ascent was saved, but these files failed to upload:\n${failedUploads.join("\n")}`
        );
      }

      onSuccess();
    } catch (error) {
      console.error("Error saving ascent:", error);
      alert(
        `The ascent could not be saved: ${error instanceof Error ? error.message : "please try again"}`
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-mountain-700 mb-1">
            Date *
          </label>
          <Input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-sm font-medium text-mountain-700 mb-1">
              Start Time
            </label>
            <Input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-mountain-700 mb-1">
              End Time
            </label>
            <Input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>
        </div>
        {date && startTime && endTime && (
          <div className="text-sm text-mountain-600 mt-2">
            {(() => {
              const { start, end, endsNextDay } = getTimeRange(
                date,
                startTime,
                endTime
              );
              const minutes = Math.round(
                (end.getTime() - start.getTime()) / 60000
              );
              return (
                <>
                  Duration: {formatDuration(minutes)}
                  {endsNextDay && (
                    <span className="block text-orange-600">
                      Ends the next day. Check the times if that is not right.
                    </span>
                  )}
                </>
              );
            })()}
          </div>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-mountain-700 mb-1">
          Partners
        </label>
        <div className="flex gap-2 mb-2">
          <Input
            type="text"
            value={partnerInput}
            onChange={(e) => setPartnerInput(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddPartner();
              }
            }}
            placeholder="Add partner name"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleAddPartner}
          >
            Add
          </Button>
        </div>
        {partners.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {partners.map((partner) => (
              <span
                key={partner}
                className="inline-flex items-center gap-1 px-3 py-1 bg-mountain-100 text-mountain-700 rounded-full text-sm"
              >
                {partner}
                <button
                  type="button"
                  onClick={() => handleRemovePartner(partner)}
                  className="hover:text-red-600"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-mountain-700 mb-1">
            Weather
          </label>
          <Input
            type="text"
            value={weather}
            onChange={(e) => setWeather(e.target.value)}
            placeholder="e.g., Sunny, 15°C"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-mountain-700 mb-1">
            Route Conditions
          </label>
          <Input
            type="text"
            value={conditions}
            onChange={(e) => setConditions(e.target.value)}
            placeholder="e.g., Good snow, icy sections"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          label="Elevation gain (m)"
          type="number"
          min="0"
          step="any"
          value={elevationGain}
          onChange={(e) => setElevationGain(e.target.value)}
          placeholder={ascent ? undefined : "Taken from the tour if empty"}
        />
        <Input
          label="Distance (km)"
          type="number"
          min="0"
          step="any"
          value={distance}
          onChange={(e) => setDistance(e.target.value)}
          placeholder={ascent ? undefined : "Taken from the tour if empty"}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-mountain-700 mb-1">
          Notes
        </label>
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="How was the tour? Any highlights or challenges?"
          rows={4}
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-mountain-700 mb-2">
          <Upload className="w-4 h-4 inline mr-1" />
          {ascent?._count.trackPoints
            ? "Replace GPX/TCX track"
            : "GPX/TCX Track File"}
        </label>
        <Input
          type="file"
          accept=".gpx,.tcx"
          onChange={handleGpxChange}
          className="cursor-pointer"
        />
        {gpxFile && (
          <p className="text-sm text-mountain-600 mt-1">
            Selected: {gpxFile.name}
          </p>
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-mountain-700 mb-2">
          <ImageIcon className="w-4 h-4 inline mr-1" />
          {ascent ? "Add photos" : "Photos"}
        </label>
        <Input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          multiple
          onChange={handlePhotoChange}
          className="cursor-pointer"
        />
        {photoFiles.length > 0 && (
          <p className="text-sm text-mountain-600 mt-1">
            {photoFiles.length} photo(s) selected
          </p>
        )}
      </div>

      <div className="flex gap-2 pt-4 border-t">
        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <>
              <Loader2 className="w-4 h-4 mr-1 animate-spin" />
              Saving...
            </>
          ) : (
            <>
              <CheckCircle2 className="w-4 h-4 mr-1" />
              Save Ascent
            </>
          )}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onCancel}
          disabled={isSubmitting}
        >
          <X className="w-4 h-4 mr-1" />
          Cancel
        </Button>
      </div>
    </form>
  );
}
