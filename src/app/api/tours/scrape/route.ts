import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { ImportError } from "@/services/import-error";
import { importTour } from "@/services/tour-import";

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { text } = await request.json();
    return NextResponse.json(
      await importTour(typeof text === "string" ? text : "")
    );
  } catch (error) {
    console.error("Error importing tour:", error);
    if (error instanceof ImportError) {
      return NextResponse.json({ error: error.message }, { status: 422 });
    }
    return NextResponse.json(
      { error: "Failed to import tour. Please try again." },
      { status: 500 }
    );
  }
}
