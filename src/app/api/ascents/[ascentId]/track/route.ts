import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { simplifyTrack } from "@/lib/track";

/** The GPS track of an ascent, for its owner and for admins. */
export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ ascentId: string }> }
) {
  const { ascentId } = await params;
  const session = await getServerSession(authOptions);

  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const points = await prisma.trackPoint.findMany({
    where: {
      ascentId,
      ascent: session.user.isAdmin ? undefined : { userId: session.user.id },
    },
    select: { latitude: true, longitude: true, elevation: true },
    orderBy: { position: "asc" },
  });

  return NextResponse.json(simplifyTrack(points));
}
