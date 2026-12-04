import type { Metadata } from "next";
import { SignInClient } from "@/components/SignInClient";
import {
  getServerSession,
  isGoogleAuthConfigured,
  sanitizeReturnTo,
} from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Sign in with Google",
  description:
    "Sign in with your Google email to sync your SchoolLens England shortlist, open day dates, and teacher interview notes across devices.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string; error?: string }>;
}) {
  const sp = await searchParams;
  const user = await getServerSession();
  const googleConfigured = isGoogleAuthConfigured();

  return (
    <SignInClient
      initialUser={user}
      googleConfigured={googleConfigured}
      returnTo={sanitizeReturnTo(sp.returnTo)}
      errorCode={sp.error ?? null}
    />
  );
}
