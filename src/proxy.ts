import { withAuth } from "next-auth/middleware";

export default withAuth({ pages: { signIn: "/auth/login" } });

export const config = {
  matcher: ["/tours/:path*", "/stats/:path*", "/admin/:path*"],
};
