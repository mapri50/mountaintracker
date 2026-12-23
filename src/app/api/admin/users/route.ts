import { NextResponse } from "next/server";
import { getAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";

export async function GET() {
  if (!(await getAdmin())) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const users = await prisma.user.findMany({
    select: {
      id: true,
      username: true,
      approved: true,
      isAdmin: true,
      createdAt: true,
      lastSeenAt: true,
      _count: { select: { tours: true, ascents: true } },
      tours: {
        select: { updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 1,
      },
      ascents: {
        select: { updatedAt: true },
        orderBy: { updatedAt: "desc" },
        take: 1,
      },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json(
    users.map(({ tours, ascents, ...user }) => ({
      ...user,
      lastChangeAt:
        [...tours, ...ascents]
          .map((entry) => entry.updatedAt)
          .sort((a, b) => b.getTime() - a.getTime())[0] ?? null,
    }))
  );
}
