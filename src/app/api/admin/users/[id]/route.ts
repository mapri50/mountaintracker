import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { computeStats } from "@/lib/stats";

type Context = { params: Promise<{ id: string }> };

const notFound = () =>
  NextResponse.json({ error: "Not found" }, { status: 404 });

export async function GET(_request: NextRequest, { params }: Context) {
  if (!(await getAdmin())) return notFound();
  const { id } = await params;

  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      id: true,
      username: true,
      approved: true,
      isAdmin: true,
      createdAt: true,
      lastSeenAt: true,
      tours: {
        orderBy: { createdAt: "desc" },
        include: {
          ascents: {
            orderBy: { date: "desc" },
            include: {
              photos: { orderBy: { createdAt: "asc" } },
              _count: { select: { trackPoints: true } },
            },
          },
        },
      },
    },
  });
  if (!user) return notFound();

  const stats = computeStats(user.tours.flatMap((tour) => tour.ascents));
  return NextResponse.json({ ...user, stats });
}

/** Approves or blocks an account. */
export async function PATCH(request: NextRequest, { params }: Context) {
  const admin = await getAdmin();
  if (!admin) return notFound();
  const { id } = await params;

  const body = z
    .object({ approved: z.boolean() })
    .safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }
  if (id === admin.id) {
    return NextResponse.json(
      { error: "You cannot block your own account" },
      { status: 400 }
    );
  }

  const { count } = await prisma.user.updateMany({
    where: { id },
    data: { approved: body.data.approved },
  });
  return count ? NextResponse.json({ success: true }) : notFound();
}

/** Rejects a sign-up. Accounts that hold any data are never deleted here. */
export async function DELETE(_request: NextRequest, { params }: Context) {
  if (!(await getAdmin())) return notFound();
  const { id } = await params;

  const { count } = await prisma.user.deleteMany({
    where: {
      id,
      approved: false,
      isAdmin: false,
      tours: { none: {} },
      ascents: { none: {} },
    },
  });
  if (count === 0) {
    return NextResponse.json(
      { error: "Only waiting accounts without any data can be removed" },
      { status: 409 }
    );
  }
  return NextResponse.json({ success: true });
}
