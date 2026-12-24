import { Suspense } from "react";
import { AuthForm, AuthScreen } from "@/components/auth/AuthForm";

export const metadata = { title: "Sign up · Thuwi" };

export default function SignupPage() {
  return (
    <AuthScreen>
      <Suspense>
        <AuthForm mode="signup" />
      </Suspense>
    </AuthScreen>
  );
}
