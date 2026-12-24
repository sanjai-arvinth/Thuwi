import { Suspense } from "react";
import { AuthForm, AuthScreen } from "@/components/auth/AuthForm";

export const metadata = { title: "Log in · Thuwi" };

export default function LoginPage() {
  return (
    <AuthScreen>
      <Suspense>
        <AuthForm mode="login" />
      </Suspense>
    </AuthScreen>
  );
}
