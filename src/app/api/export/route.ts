import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") || "json";
    const withAscentsOnly = searchParams.get("withAscentsOnly") === "true";

    // Get all user data
    const tours = await prisma.tour.findMany({
      where: { userId: session.user.id },
      include: {
        ascents: {
          include: {
            photos: true,
            trackPoints: { orderBy: { position: "asc" } },
          },
        },
      },
    });

    const filteredTours = withAscentsOnly
      ? tours.filter((tour) => tour.ascents.length > 0)
      : tours;

    const stats = await prisma.userStats.findUnique({
      where: { userId: session.user.id },
    });

    const exportData = {
      exportDate: new Date().toISOString(),
      user: {
        id: session.user.id,
        username: session.user.username,
      },
      stats,
      tours: filteredTours,
    };

    if (format === "csv") {
      // Convert to CSV format
      const csv = convertToCSV(filteredTours);
      return new NextResponse(csv, {
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="mountaintracker-export-${Date.now()}.csv"`,
        },
      });
    }

    // JSON format (default)
    return new NextResponse(JSON.stringify(exportData, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="mountaintracker-export-${Date.now()}.json"`,
      },
    });
  } catch (error) {
    console.error("Error exporting data:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

function convertToCSV(tours: any[]): string {
  const headers = [
    "Tour Name",
    "Activity",
    "Location",
    "Difficulty",
    "Grade",
    "Elevation (m)",
    "Distance (m)",
    "Duration (min)",
    "Ascent Date",
    "Ascent Notes",
    "Partners",
    "Conditions",
    "Weather",
    "Distance (km)",
    "Elevation Gain (m)",
    "Elevation Loss (m)",
  ];

  const rows: string[][] = [headers];

  for (const tour of tours) {
    for (const ascent of tour.ascents) {
      rows.push([
        tour.name,
        tour.activity,
        tour.location || "",
        tour.difficulty || "",
        tour.grade || "",
        tour.elevation?.toString() || "",
        tour.distance?.toString() || "",
        tour.duration?.toString() || "",
        new Date(ascent.date).toISOString(),
        ascent.notes || "",
        ascent.partners.join(", "),
        ascent.conditions || "",
        ascent.weather || "",
        ascent.distance?.toString() || "",
        ascent.elevationGain?.toString() || "",
        ascent.elevationLoss?.toString() || "",
      ]);
    }

    // If no ascents, add tour row
    if (tour.ascents.length === 0) {
      rows.push([
        tour.name,
        tour.activity,
        tour.location || "",
        tour.difficulty || "",
        tour.grade || "",
        tour.elevation?.toString() || "",
        tour.distance?.toString() || "",
        tour.duration?.toString() || "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
      ]);
    }
  }

  const csv = rows
    .map((row) =>
      row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(",")
    )
    .join("\r\n");
  // The byte order mark makes Excel read umlauts correctly
  return `\uFEFF${csv}`;
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();

    if (!body.tours || !Array.isArray(body.tours)) {
      return NextResponse.json(
        { error: "Invalid import data format" },
        { status: 400 }
      );
    }

    const userId = session.user.id;
    const existing = await prisma.tour.findMany({
      where: { userId },
      select: { name: true, sourceUrl: true },
    });
    const tourKey = (tour: { name: string; sourceUrl?: string | null }) =>
      JSON.stringify([tour.name, tour.sourceUrl || null]);
    const known = new Set(existing.map(tourKey));
    const newTours = body.tours.filter((tour: any) => !known.has(tourKey(tour)));
    const skipped = body.tours.length - newTours.length;

    // All or nothing, so a bad file never leaves half an import behind
    await prisma.$transaction(
      newTours.map((tourData: any) => {
        const { id: _id, userId: _userId, ascents, ...tourInfo } = tourData;
        return prisma.tour.create({
          data: {
            ...tourInfo,
            user: { connect: { id: userId } },
            ascents: {
              create: (ascents ?? []).map((ascentData: any) => {
                const {
                  id: _ascentId,
                  tourId: _tourId,
                  userId: _ascentUserId,
                  photos = [],
                  trackPoints = [],
                  ...ascentInfo
                } = ascentData;
                // Older exports hold the tour's meters here instead of kilometers
                const isInMeters =
                  trackPoints.length === 0 &&
                  ascentInfo.distance &&
                  ascentInfo.distance === tourInfo.distance;
                return {
                  ...ascentInfo,
                  distance: isInMeters
                    ? ascentInfo.distance / 1000
                    : ascentInfo.distance,
                  user: { connect: { id: userId } },
                  photos: {
                    create: photos.map((p: any) => ({
                      url: p.url,
                      caption: p.caption,
                      latitude: p.latitude,
                      longitude: p.longitude,
                    })),
                  },
                  trackPoints: {
                    create: trackPoints.map((tp: any, position: number) => ({
                      position,
                      latitude: tp.latitude,
                      longitude: tp.longitude,
                      elevation: tp.elevation,
                      timestamp: tp.timestamp,
                    })),
                  },
                };
              }),
            },
          },
        });
      })
    );
    const imported = newTours.length;

    return NextResponse.json({
      success: true,
      imported,
      message: `Imported ${imported} tours, skipped ${skipped} you already have`,
    });
  } catch (error) {
    console.error("Error importing data:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
