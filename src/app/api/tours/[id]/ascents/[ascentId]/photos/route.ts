import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { saveImage, UploadError } from "@/lib/storage";

export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; ascentId: string }> }
) {
  try {
    const { id, ascentId } = await params;
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify ascent exists and belongs to user
    const ascent = await prisma.ascent.findFirst({
      where: {
        id: ascentId,
        tourId: id,
        userId: session.user.id,
      },
    });

    if (!ascent) {
      return NextResponse.json({ error: "Ascent not found" }, { status: 404 });
    }

    const formData = await request.formData();
    const photoFiles = formData
      .getAll("photos")
      .filter((f): f is File => f instanceof File);

    if (photoFiles.length === 0) {
      return NextResponse.json(
        { error: "No photos uploaded" },
        { status: 400 }
      );
    }

    const captionField = formData.get("caption");
    const latitudeField = formData.get("latitude");
    const longitudeField = formData.get("longitude");

    const uploadedPhotos = [];

    for (const file of photoFiles) {
      const url = await saveImage(file, `ascents/${ascentId}`);

      const caption =
        typeof captionField === "string" && captionField.length > 0
          ? captionField
          : null;
      const latitude =
        typeof latitudeField === "string" && latitudeField.length > 0
          ? parseFloat(latitudeField)
          : null;
      const longitude =
        typeof longitudeField === "string" && longitudeField.length > 0
          ? parseFloat(longitudeField)
          : null;

      const photo = await prisma.photo.create({
        data: {
          url,
          caption,
          latitude,
          longitude,
          ascentId,
        },
      });

      uploadedPhotos.push(photo);
    }

    return NextResponse.json({ photos: uploadedPhotos });
  } catch (error) {
    console.error("Error uploading photos:", error);
    if (error instanceof UploadError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    return NextResponse.json({ error: "Photo upload failed" }, { status: 500 });
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; ascentId: string }> }
) {
  try {
    const { id, ascentId } = await params;
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const photos = await prisma.photo.findMany({
      where: {
        ascent: {
          id: ascentId,
          tourId: id,
          userId: session.user.id,
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    return NextResponse.json(photos);
  } catch (error) {
    console.error("Error fetching photos:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
