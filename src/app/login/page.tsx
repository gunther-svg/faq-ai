import { Suspense } from "react";
import { AuthView } from "@/components/AuthView";

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  return (
    <Suspense>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const sp = await searchParams;
  const initialMode = sp.mode === "signup" ? "signup" : "signin";
  return <AuthView initialMode={initialMode} />;
}
