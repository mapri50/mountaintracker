import "next-auth";

declare module "next-auth" {
  interface User {
    id: string;
    username: string;
  }

  interface Session {
    user: {
      id: string;
      username: string;
      isAdmin: boolean;
      pendingUsers: number; // accounts waiting for approval, admins only
    };
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    id: string;
    username: string;
  }
}
