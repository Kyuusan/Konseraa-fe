import LoginPage from "../loginPage";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { verified, email, next, error } = await searchParams;
  return (
    <LoginPage
      verified={verified === "1"}
      email={typeof email === "string" ? email : undefined}
      next={typeof next === "string" ? next : undefined}
      error={typeof error === "string" ? error : undefined}
    />
  );
}
