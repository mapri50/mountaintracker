"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { Tour } from "@prisma/client";
import { TourForm } from "@/components/tours/TourForm";
import { AscentForm } from "@/components/tours/AscentForm";
import { TourFormData } from "@/lib/validations";
import { Card, CardHeader, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import {
  CONDITION_LABELS,
  ACTIVITY_LABELS,
  CONDITION_COLORS,
  ACTIVITY_COLORS,
  CONDITION_STYLES,
  ACTIVITY_STYLES,
} from "@/lib/constants";
import {
  formatDistance,
  formatElevation,
  formatDuration,
  cn,
} from "@/lib/utils";
import {
  Mountain,
  MapPin,
  Clock,
  TrendingUp,
  ExternalLink,
  Edit2,
  Trash2,
  CheckCircle2,
  Loader2,
  Plus,
  X,
  Calendar,
} from "lucide-react";
import Image from "next/image";

type Ascent = {
  id: string;
  date: string;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  photos: { id: string; url: string; caption: string | null }[];
};

export default function TourDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const { status } = useSession();
  const [tour, setTour] = useState<Tour | null>(null);
  const [ascents, setAscents] = useState<Ascent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isEditing, setIsEditing] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [showAscentForm, setShowAscentForm] = useState(false);

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/auth/login");
    } else if (status === "authenticated") {
      fetchTour();
      fetchAscents();
    }
  }, [status, params.id]);

  const fetchTour = async () => {
    try {
      const response = await fetch(`/api/tours/${params.id}`);
      if (response.ok) {
        const data = await response.json();
        setTour(data);
      } else {
        router.push("/tours");
      }
    } catch (error) {
      console.error("Error fetching tour:", error);
      router.push("/tours");
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAscents = async () => {
    try {
      const response = await fetch(`/api/tours/${params.id}/ascents`);
      if (response.ok) {
        const data = await response.json();
        setAscents(data);
      }
    } catch (error) {
      console.error("Error fetching ascents:", error);
    }
  };

  const handleUpdate = async (data: TourFormData) => {
    try {
      const response = await fetch(`/api/tours/${params.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        throw new Error("Failed to update tour");
      }

      const updatedTour = await response.json();
      setTour(updatedTour);
      setIsEditing(false);
    } catch (error) {
      console.error("Error updating tour:", error);
      alert("Failed to update tour. Please try again.");
    }
  };

  const handleDelete = async () => {
    if (!confirm("Are you sure you want to delete this tour?")) {
      return;
    }

    setIsDeleting(true);
    try {
      const response = await fetch(`/api/tours/${params.id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        throw new Error("Failed to delete tour");
      }

      router.push("/tours");
      router.refresh();
    } catch (error) {
      console.error("Error deleting tour:", error);
      alert("Failed to delete tour. Please try again.");
      setIsDeleting(false);
    }
  };

  const handleToggleCompleted = async () => {
    setShowAscentForm(!showAscentForm);
  };

  const handleAscentSuccess = async () => {
    await fetchAscents();
    setShowAscentForm(false);
  };

  const handleDeleteAscent = async (ascentId: string) => {
    if (!confirm("Are you sure you want to delete this ascent?")) {
      return;
    }

    try {
      const response = await fetch(
        `/api/tours/${params.id}/ascents/${ascentId}`,
        {
          method: "DELETE",
        }
      );

      if (!response.ok) {
        throw new Error("Failed to delete ascent");
      }

      await fetchAscents();
    } catch (error) {
      console.error("Error deleting ascent:", error);
      alert("Failed to delete ascent. Please try again.");
    }
  };

  if (isLoading || !tour) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary-600" />
      </div>
    );
  }

  if (isEditing) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <h1 className="text-4xl font-bold text-mountain-900 mb-8">Edit Tour</h1>
        <Card>
          <CardContent className="pt-6">
            <TourForm
              initialData={tour}
              onSubmit={handleUpdate}
              onCancel={() => setIsEditing(false)}
            />
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-2 sm:px-4 lg:px-8 py-4 sm:py-8">
      <Card>
        {tour.imageUrl && (
          <div className="relative h-48 sm:h-64 md:h-96 w-full">
            <Image
              src={tour.imageUrl}
              unoptimized={!tour.imageUrl.startsWith("/uploads/")}
              referrerPolicy="no-referrer"
              alt={tour.name}
              fill
              className="object-cover"
            />
          </div>
        )}

        <CardHeader>
          <div className="flex flex-col gap-4">
            <div className="flex-1">
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-mountain-900 mb-3">
                {tour.name}
              </h1>
              <div className="flex flex-wrap gap-2">
                {tour.conditions.map((condition) => (
                  <span
                    key={condition}
                    className={cn(
                      "px-2 sm:px-3 py-1 rounded-md text-xs sm:text-sm font-medium border",
                      CONDITION_COLORS[condition]
                    )}
                    style={CONDITION_STYLES[condition]}
                  >
                    {CONDITION_LABELS[condition]}
                  </span>
                ))}
                <span
                  className={cn(
                    "px-2 sm:px-3 py-1 rounded-md text-xs sm:text-sm font-medium border",
                    ACTIVITY_COLORS[tour.activity]
                  )}
                  style={ACTIVITY_STYLES[tour.activity]}
                >
                  {ACTIVITY_LABELS[tour.activity]}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={handleToggleCompleted}
                className="flex-1 sm:flex-none"
              >
                <Plus className="w-4 h-4 sm:mr-1" />
                <span className="hidden sm:inline">Add Ascent</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsEditing(true)}
                className="flex-1 sm:flex-none"
              >
                <Edit2 className="w-4 h-4 sm:mr-1" />
                <span className="hidden sm:inline">Edit</span>
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={handleDelete}
                disabled={isDeleting}
                className="flex-1 sm:flex-none"
              >
                <Trash2 className="w-4 h-4 sm:mr-1" />
                <span className="hidden sm:inline">Delete</span>
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-6">
          {tour.location && (
            <div className="flex items-center gap-2 text-mountain-700">
              <MapPin className="w-5 h-5" />
              <span className="text-lg">{tour.location}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {tour.elevation && (
              <div className="bg-mountain-50 p-3 sm:p-4 rounded-lg">
                <div className="flex items-center gap-2 text-mountain-600 mb-1">
                  <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="text-xs sm:text-sm font-medium">
                    Elevation
                  </span>
                </div>
                <p className="text-lg sm:text-xl font-bold text-mountain-900">
                  {formatElevation(tour.elevation)}
                </p>
              </div>
            )}

            {tour.distance && (
              <div className="bg-mountain-50 p-3 sm:p-4 rounded-lg">
                <div className="flex items-center gap-2 text-mountain-600 mb-1">
                  <Mountain className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="text-xs sm:text-sm font-medium">
                    Distance
                  </span>
                </div>
                <p className="text-lg sm:text-xl font-bold text-mountain-900">
                  {formatDistance(tour.distance)}
                </p>
              </div>
            )}

            {tour.duration && (
              <div className="bg-mountain-50 p-3 sm:p-4 rounded-lg">
                <div className="flex items-center gap-2 text-mountain-600 mb-1">
                  <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
                  <span className="text-xs sm:text-sm font-medium">
                    Duration
                  </span>
                </div>
                <p className="text-lg sm:text-xl font-bold text-mountain-900">
                  {formatDuration(tour.duration)}
                </p>
              </div>
            )}

            {tour.grade && (
              <div className="bg-mountain-50 p-3 sm:p-4 rounded-lg">
                <div className="text-mountain-600 mb-1">
                  <span className="text-xs sm:text-sm font-medium">Grade</span>
                </div>
                <p className="text-lg sm:text-xl font-bold text-mountain-900">
                  {tour.grade}
                </p>
              </div>
            )}
          </div>

          {tour.difficulty && (
            <div>
              <h3 className="text-lg font-semibold text-mountain-800 mb-2">
                Difficulty
              </h3>
              <p className="text-mountain-700">{tour.difficulty}</p>
            </div>
          )}

          {tour.description && (
            <div>
              <h3 className="text-lg font-semibold text-mountain-800 mb-2">
                Description
              </h3>
              <p className="text-mountain-700 whitespace-pre-wrap">
                {tour.description}
              </p>
            </div>
          )}

          {tour.notes && (
            <div>
              <h3 className="text-lg font-semibold text-mountain-800 mb-2">
                Notes
              </h3>
              <p className="text-mountain-700 whitespace-pre-wrap">
                {tour.notes}
              </p>
            </div>
          )}

          {tour.sourceUrl && (
            <div>
              <a
                href={tour.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-primary-600 hover:text-primary-700 font-medium"
              >
                <ExternalLink className="w-4 h-4" />
                View Original Source
              </a>
            </div>
          )}

          {showAscentForm && (
            <div className="border-t pt-6">
              <h3 className="text-lg font-semibold text-mountain-800 mb-4">
                Add New Ascent
              </h3>
              <AscentForm
                tourId={params.id}
                onSuccess={handleAscentSuccess}
                onCancel={() => setShowAscentForm(false)}
              />
            </div>
          )}

          {ascents.length > 0 && (
            <div className="border-t pt-6">
              <h3 className="text-lg font-semibold text-mountain-800 mb-4 flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Ascents ({ascents.length})
              </h3>
              <div className="space-y-3">
                {ascents.map((ascent) => (
                  <div
                    key={ascent.id}
                    className="bg-mountain-50 p-4 rounded-lg flex justify-between items-start"
                  >
                    <div className="flex-1">
                      <div className="flex items-center gap-2 text-green-600 font-medium mb-1">
                        <CheckCircle2 className="w-4 h-4" />
                        {new Date(ascent.date).toLocaleDateString("de-DE", {
                          year: "numeric",
                          month: "long",
                          day: "numeric",
                        })}
                      </div>
                      {ascent.notes && (
                        <p className="text-sm text-mountain-600 whitespace-pre-wrap mt-2">
                          {ascent.notes}
                        </p>
                      )}
                      {ascent.photos.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-3">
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
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleDeleteAscent(ascent.id)}
                    >
                      <Trash2 className="w-4 h-4 text-red-600" />
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
