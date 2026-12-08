import { LoginForm } from "@/components/LoginForm";

export default function LoginPage() {
  return <LoginForm showStarterPin={process.env.NODE_ENV !== "production"} />;
}
