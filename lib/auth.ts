import NextAuth from "next-auth";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { connectDb } from "./db";
import UserProfile from "./models/UserProfile";
import SubscriberLead from "./models/SubscriberLead";
import AdminSetting from "./models/AdminSetting";
import { verifyPassword } from "./password";
import { sendWelcomeEmail } from "./welcome";
import { notifyNewRegistration, notifyUserLogin } from "./telegram";

export const { handlers, auth, signIn, signOut } = NextAuth({
  // One secret everywhere: NextAuth v5 prefers AUTH_SECRET, while older code
  // (and proxy.ts) uses NEXTAUTH_SECRET. Accept either, never diverge.
  secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
  // Runs behind nginx on the VPS; the forwarded host is the real public host.
  trustHost: true,
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
    }),
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null;
        try {
          await connectDb();
          const cleanEmail = (credentials.email as string).toLowerCase().trim();

          // Env-configured admin can sign in through the normal login form.
          // ADMIN_PASSWORD may be overridden by the DB setting changed via
          // /api/admin/change-password.
          const adminEmail = (process.env.ADMIN_EMAIL || "").toLowerCase().trim();
          if (adminEmail && cleanEmail === adminEmail) {
            const customPass = await AdminSetting.findOne({ key: "admin_password" }).lean();
            const activeAdminPassword =
              (customPass as any)?.value || process.env.ADMIN_PASSWORD || "";
            if (
              activeAdminPassword &&
              (credentials.password as string) === activeAdminPassword
            ) {
              return {
                id: `admin:${cleanEmail}`,
                name: "Joy Chandra Uday",
                email: cleanEmail,
                image: "",
                role: "ADMIN",
              } as any;
            }
          }

          const user = await UserProfile.findOne({ email: cleanEmail });
          if (!user || !user.passwordHash) return null;

          const isValid = verifyPassword(credentials.password as string, user.passwordHash);
          if (!isValid) return null;

          return {
            id: user._id.toString(),
            name: user.name || cleanEmail.split("@")[0],
            email: user.email,
            image: user.image || "",
            role: user.role || "STUDENT",
          };
        } catch (err) {
          console.error("Authorize error:", err);
          return null;
        }
      },
    }),
  ],
  session: { strategy: "jwt" },
  debug: process.env.NODE_ENV === "development",
  callbacks: {
    async jwt({ token, user, account, profile, trigger, session }: any) {
      if (user) {
        token.id = user.id || token.sub;
        let role = String(user.role || '').toUpperCase();
        const email = String(user.email || profile?.email || '').toLowerCase().trim();
        // OAuth sign-ins don't carry the DB role on the provider user object,
        // and we also determine whether this is a first-time signup vs returning login.
        const isOAuth = Boolean(account && account.provider && account.provider !== 'credentials');
        if ((!role || isOAuth) && email) {
          try {
            await connectDb();
            const dbUser: any = await UserProfile.findOne({ email }).select('role').lean();
            if (!role) {
              role = String(dbUser?.role || '').toUpperCase();
            }
            if (isOAuth) {
              token.pendingAuthEvent = dbUser ? 'login' : 'signup';
              token.authMethod = account.provider;
              token.authEventId = crypto.randomUUID();
            }
          } catch {
            /* keep default */
          }
        }
        token.role = role || 'STUDENT';
        token.name = user.name || profile?.name || token.name;
        token.email = user.email || profile?.email || token.email;
        token.picture = user.image || profile?.picture || token.picture;
      }

      if (trigger === "update" && session) {
        token.name = session.user?.name || token.name;
        token.email = session.user?.email || token.email;
        token.picture = session.user?.image || token.picture;
        token.role = session.user?.role || token.role;
        return token;
      }

      if (account) {
        token.accessToken = account.access_token;
      }
      return token;
    },

    async session({ session, token }: any) {
      if (token && session.user) {
        session.user.id = token.id || token.sub;
        session.user.role = token.role || "STUDENT";
        session.user.name = token.name;
        session.user.email = token.email;
        session.user.image = token.picture;
      }
      if (token?.pendingAuthEvent && token?.authEventId) {
        (session as any).authEvent = token.pendingAuthEvent;
        (session as any).authMethod = token.authMethod || 'google';
        (session as any).authEventId = token.authEventId;
      }
      return session;
    },
  },

  events: {
    async signIn({ account, profile, user, isNewUser }: any) {
      if (user?.email) {
        try {
          await connectDb();
          const cleanEmail = user.email.toLowerCase().trim();
          const fullName = user.name || profile?.name || cleanEmail.split("@")[0];
          const avatar = user.image || profile?.picture || "";

          const existingProfile: any = await UserProfile.findOne({ email: cleanEmail })
            .select('lastActiveAt targetExam role')
            .lean();
          const existed = Boolean(existingProfile);

          await UserProfile.findOneAndUpdate(
            { email: cleanEmail },
            {
              $set: {
                name: fullName,
                image: avatar,
                lastActiveAt: new Date(),
              },
              $setOnInsert: {
                role: "STUDENT",
                targetExam: "বিসিএস প্রিলিমিনারি (BCS)",
                preparationStage: "প্রিলিমিনারি",
                dailyGoal: 20,
                bio: "লক্ষ্য: বিসিএস ও প্রথম শ্রেণির সরকারি চাকরি",
                streakCount: 0,
                legacySynced: false,
              },
            },
            { upsert: true, new: true }
          );

          await SubscriberLead.findOneAndUpdate(
            { email: cleanEmail },
            {
              $set: {
                source: account?.provider ? `${account.provider} OAuth Login` : "Login",
              },
            },
            { upsert: true }
          );

          if (!existed) {
            void sendWelcomeEmail({ email: cleanEmail, name: fullName }).catch(() => {});
            void notifyNewRegistration({
              email: cleanEmail,
              name: fullName,
              source: account?.provider ? `${account.provider} সাইন-আপ` : 'লগইন সাইন-আপ',
            }).catch(() => {});
          } else {
            void notifyUserLogin({
              email: cleanEmail,
              name: fullName,
              targetExam: existingProfile?.targetExam,
              previousActiveAt: existingProfile?.lastActiveAt,
              provider: account?.provider || 'credentials',
            }).catch(() => {});
          }
        } catch (e) {
          console.error("Error auto-syncing UserProfile on login:", e);
        }
      }
    },
  },

  logger: {
    error(error: any) {
      try {
        const fs = require('node:fs');
        fs.appendFileSync(
          '/tmp/nextauth-err.log',
          `[${new Date().toISOString()}] ${error?.name}: ${error?.message}\n${error?.stack || ''}\ncause: ${error?.cause ? (error.cause.stack || JSON.stringify(error.cause)) : 'none'}\n\n`,
        );
      } catch {}
      console.error('❌ Auth Error:', error);
    },
    warn(code: any) {
      console.warn(code);
    },
    debug(code: any) {
      if (process.env.NODE_ENV === 'development') console.debug(code);
    },
  },

  pages: {
    signIn: "/login",
    error: "/auth/error",
  },
});
