import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { tourSchema } from "@/lib/validations";

export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tour = await prisma.tour.findFirst({
      where: {
        id: params.id,
        userId: session.user.id,
      },
    });

    if (!tour) {
      return NextResponse.json({ error: "Tour not found" }, { status: 404 });
    }

    return NextResponse.json(tour);
  } catch (error) {
    console.error("Error fetching tour:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const validation = tourSchema.partial().safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.errors },
        { status: 400 }
      );
    }

    const tour = await prisma.tour.findFirst({
      where: {
        id: params.id,
        userId: session.user.id,
      },
    });

    if (!tour) {
      return NextResponse.json({ error: "Tour not found" }, { status: 404 });
    }

    const { plannedDate, irrelevant, imageUrl, ...rest } = validation.data;

    const normalizedImageUrl =
      imageUrl !== undefined
        ? imageUrl?.trim()
          ? imageUrl.trim()
          : null
        : undefined;

    const updatedTour = await prisma.tour.update({
      where: { id: params.id },
      data: {
        ...rest,
        irrelevant: irrelevant ?? tour.irrelevant,
        ...(normalizedImageUrl !== undefined
          ? { imageUrl: normalizedImageUrl }
          : {}),
        plannedDate:
          plannedDate !== undefined
            ? plannedDate
              ? new Date(plannedDate)
              : null
            : undefined,
      },
    });

    // Ascents without a GPS track take their values from the tour
    const copied = { tourId: tour.id, trackPoints: { none: {} } };
    if (updatedTour.elevation !== tour.elevation) {
      await prisma.ascent.updateMany({
        where: { ...copied, elevationGain: tour.elevation },
        data: { elevationGain: updatedTour.elevation },
      });
    }
    if (updatedTour.distance !== tour.distance) {
      await prisma.ascent.updateMany({
        where: {
          ...copied,
          distance: tour.distance === null ? null : tour.distance / 1000,
        },
        data: {
          distance:
            updatedTour.distance === null ? null : updatedTour.distance / 1000,
        },
      });
    }

    return NextResponse.json(updatedTour);
  } catch (error) {
    console.error("Error updating tour:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tour = await prisma.tour.findFirst({
      where: {
        id: params.id,
        userId: session.user.id,
      },
    });

    if (!tour) {
      return NextResponse.json({ error: "Tour not found" }, { status: 404 });
    }

    await prisma.tour.delete({
      where: { id: params.id },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting tour:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
