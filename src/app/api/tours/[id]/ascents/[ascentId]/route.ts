import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ascentSchema } from "@/lib/validations";
import { updateUserStats } from "@/lib/stats";

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; ascentId: string }> }
) {
  try {
    const { ascentId } = await params;
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const validation = ascentSchema.partial().safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.issues },
        { status: 400 }
      );
    }

    const ascent = await prisma.ascent.findFirst({
      where: {
        id: ascentId,
        userId: session.user.id,
      },
      include: { _count: { select: { trackPoints: true } } },
    });

    if (!ascent) {
      return NextResponse.json({ error: "Ascent not found" }, { status: 404 });
    }

    const { date, startTime, endTime, ...details } = validation.data;
    const start =
      startTime === undefined
        ? ascent.startTime
        : startTime && new Date(startTime);
    const end =
      endTime === undefined ? ascent.endTime : endTime && new Date(endTime);

    if (start && end && end <= start) {
      return NextResponse.json(
        { error: "The end time must be after the start time" },
        { status: 400 }
      );
    }

    let duration = ascent.duration;
    if (startTime !== undefined || endTime !== undefined) {
      if (start && end) {
        duration = Math.round((end.getTime() - start.getTime()) / 60000);
      } else if (ascent._count.trackPoints === 0) {
        duration = null;
      }
    }

    const updatedAscent = await prisma.ascent.update({
      where: { id: ascentId },
      data: {
        ...details,
        date: date && new Date(date),
        startTime: start || null,
        endTime: end || null,
        duration,
      },
    });

    // Update user stats
    await updateUserStats(session.user.id);

    return NextResponse.json(updatedAscent);
  } catch (error) {
    console.error("Error updating ascent:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; ascentId: string }> }
) {
  try {
    const { ascentId } = await params;
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const ascent = await prisma.ascent.findFirst({
      where: {
        id: ascentId,
        userId: session.user.id,
      },
    });

    if (!ascent) {
      return NextResponse.json({ error: "Ascent not found" }, { status: 404 });
    }

    await prisma.ascent.delete({
      where: { id: ascentId },
    });

    // Update user stats after deletion
    await updateUserStats(session.user.id);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting ascent:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
