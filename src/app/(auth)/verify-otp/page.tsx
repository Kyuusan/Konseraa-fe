import { getPendingSignup } from "@/lib/auth/session";
import VerifyOtpPage from "../verifyOtpPage";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { email } = await searchParams;
  const hasPendingSignup = (await getPendingSignup()) !== null;
  return <VerifyOtpPage email={typeof email === "string" ? email : undefined} hasPendingSignup={hasPendingSignup} />;
}
