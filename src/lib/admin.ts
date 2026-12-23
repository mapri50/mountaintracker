import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";

/** The signed-in user if they are an admin, otherwise null. */
export async function getAdmin() {
  const session = await getServerSession(authOptions);
  return session?.user?.isAdmin ? session.user : null;
}
