import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/login-form";
import { getSession } from "@/modules/auth/session";

async function LoginGate() {
  const session = await getSession();
  if (session) {
    redirect("/dashboard");
  }
  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <Suspense fallback={<LoginForm />}>
      <LoginGate />
    </Suspense>
  );
}
