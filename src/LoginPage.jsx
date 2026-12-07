import { useState } from "react";
import AuthLayout from "./AuthLayout.jsx";
import { login } from "./authApi.js";
import { ErrorBanner, PrimaryButton, TextInput } from "./components.jsx";

export default function LoginPage({ onLogin, onNavigate }) {
  const [values, setValues] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function updateField(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;
    if (!values.email.trim() || !values.password) {
      setError("Enter your email and password.");
      return;
    }

    setSubmitting(true);
    setError("");
    try {
      onLogin(await login(values));
    } catch (requestError) {
      setError(requestError.message);
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Log in"
      onBack={() => onNavigate("/")}
    >
      <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-5">
        <ErrorBanner message={error} onDismiss={() => setError("")} />
        <TextInput
          label="Email"
          name="email"
          type="email"
          autoComplete="username"
          required
          maxLength={254}
          value={values.email}
          onChange={updateField}
        />
        <TextInput
          label="Password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={128}
          value={values.password}
          onChange={updateField}
        />
        <PrimaryButton type="submit" loading={submitting} className="w-full">
          {submitting ? "Logging in..." : "Log in"}
        </PrimaryButton>
      </form>
      <p className="mt-4 text-sm text-text-secondary">
        New customer?{" "}
        <button
          type="button"
          onClick={() => onNavigate("/register")}
          className="min-h-11 cursor-pointer font-semibold text-primary underline underline-offset-4"
        >
          Create an account
        </button>
      </p>
    </AuthLayout>
  );
}
