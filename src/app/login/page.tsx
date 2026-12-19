import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { getSession } from "@/modules/auth/session";

interface LoginPageProps {
  searchParams: Promise<{ error?: string }>;
}

async function LoginGate({ searchParams }: LoginPageProps) {
  const session = await getSession();
  if (session) {
    redirect("/dashboard");
  }

  const params = await searchParams;
  return <LoginForm initialError={params.error ?? null} />;
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense fallback={<LoginForm />}>
      <LoginGate searchParams={searchParams} />
    </Suspense>
  );
}
