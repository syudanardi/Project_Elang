import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { Role } from "@prisma/client";

import { authConfig } from "@/lib/auth/config";
import { prisma } from "@/lib/db";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET
      ? [
          Google({
            clientId: process.env.AUTH_GOOGLE_ID,
            clientSecret: process.env.AUTH_GOOGLE_SECRET,
          }),
        ]
      : []),
    Credentials({
      id: "admin-credentials",
      name: "Admin",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const email = credentials?.email?.toString().trim().toLowerCase();
        const password = credentials?.password?.toString();

        if (!email || !password) return null;

        const user = await prisma.user.findUnique({ where: { email } });
        if (!user?.passwordHash) return null;
        if (user.role !== Role.ADMIN && user.role !== Role.STAFF) return null;

        const valid = await bcrypt.compare(password, user.passwordHash);
        if (!valid) return null;

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ user, account, profile }) {
      if (account?.provider === "google") {
        const email = user.email?.toLowerCase();
        if (!email) return false;

        const existing = await prisma.user.findUnique({ where: { email } });

        if (existing) {
          if (existing.role !== Role.CUSTOMER) {
            return false;
          }

          if (!existing.googleId && account.providerAccountId) {
            await prisma.user.update({
              where: { id: existing.id },
              data: {
                googleId: account.providerAccountId,
                name: user.name ?? existing.name,
              },
            });
          }

          user.role = Role.CUSTOMER;
          user.id = existing.id;
          return true;
        }

        const created = await prisma.user.create({
          data: {
            email,
            name: user.name ?? profile?.name ?? email,
            googleId: account.providerAccountId,
            role: Role.CUSTOMER,
          },
        });

        user.role = Role.CUSTOMER;
        user.id = created.id;
      }

      return true;
    },
    jwt: authConfig.callbacks.jwt,
    session: authConfig.callbacks.session,
  },
});

export function isAdminRole(role: Role | undefined): boolean {
  return role === Role.ADMIN || role === Role.STAFF;
}

export function isStaffOnly(role: Role | undefined): boolean {
  return role === Role.STAFF;
}
