import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { mergePartnerNames } from "@/lib/partners";

const mergeSchema = z.object({
  names: z.array(z.string().trim().min(1)).min(1),
  into: z.string().trim().min(1).max(100),
});

/** Renames the given partners to one name on all of the user's ascents. */
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const validation = mergeSchema.safeParse(await request.json());
    if (!validation.success) {
      return NextResponse.json(
        { error: "Validation failed", details: validation.error.issues },
        { status: 400 }
      );
    }
    const { names, into } = validation.data;

    const ascents = await prisma.ascent.findMany({
      where: { userId: session.user.id, NOT: { partners: { isEmpty: true } } },
      select: { id: true, partners: true },
    });

    const updates = ascents.flatMap((ascent) => {
      const partners = mergePartnerNames(ascent.partners, names, into);
      return partners
        ? [prisma.ascent.update({ where: { id: ascent.id }, data: { partners } })]
        : [];
    });
    await prisma.$transaction(updates);

    return NextResponse.json({ updated: updates.length });
  } catch (error) {
    console.error("Error merging partners:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
