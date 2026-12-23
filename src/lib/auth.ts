import { NextAuthOptions, Session } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/prisma";

const LAST_SEEN_INTERVAL_MS = 10 * 60 * 1000;

export const PENDING_APPROVAL = "PENDING_APPROVAL";

export const authOptions: NextAuthOptions = {
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/auth/login",
  },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        username: { label: "Username", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) {
          throw new Error("Invalid credentials");
        }

        const user = await prisma.user.findUnique({
          where: {
            username: credentials.username,
          },
        });

        if (!user) {
          throw new Error("Invalid credentials");
        }

        const isPasswordValid = await compare(
          credentials.password,
          user.password
        );

        if (!isPasswordValid) {
          throw new Error("Invalid credentials");
        }

        if (!user.approved) {
          throw new Error(PENDING_APPROVAL);
        }

        return {
          id: user.id,
          username: user.username,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.username = user.username;
      }
      return token;
    },
    async session({ session, token }) {
      // Checked on every request, so blocking an account takes effect at once.
      // An empty session counts as signed out.
      const user = await prisma.user.findUnique({ where: { id: token.id } });
      if (!user?.approved) return {} as Session;

      const now = new Date();
      if (
        !user.lastSeenAt ||
        now.getTime() - user.lastSeenAt.getTime() > LAST_SEEN_INTERVAL_MS
      ) {
        await prisma.user.update({
          where: { id: user.id },
          data: { lastSeenAt: now },
        });
      }

      session.user = {
        id: user.id,
        username: user.username,
        isAdmin: user.isAdmin,
        pendingUsers: user.isAdmin
          ? await prisma.user.count({ where: { approved: false } })
          : 0,
      };
      return session;
    },
  },
};
