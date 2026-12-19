import { redirect } from "next/navigation";
import { Suspense } from "react";
import { SignupForm } from "@/components/auth/signup-form";
import { getSession } from "@/modules/auth/session";

async function SignupGate() {
  const session = await getSession();
  if (session) {
    redirect("/dashboard");
  }
  return <SignupForm />;
}

export default function SignupPage() {
  return (
    <Suspense fallback={<SignupForm />}>
      <SignupGate />
    </Suspense>
  );
}
