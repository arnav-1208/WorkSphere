
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type {
  LoginResponse,
  OrganizationOption,
} from "@/lib/auth";
import { connectSocket } from "@/lib/socket";

const API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000/api";

export default function LoginPage() {
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [organizations, setOrganizations] = useState<OrganizationOption[]>([]);
  const [organizationSlug, setOrganizationSlug] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          ...(organizationSlug ? { organizationSlug } : {}),
        }),
      });

      const data = await response.json();

      if (response.status === 409 && data.organizations) {
        setOrganizations(data.organizations);
        setError("Select your organization to continue.");
        return;
      }

      if (!response.ok) {
        throw new Error(data.message || "Login failed.");
      }

      const result = data as LoginResponse;

      if (!result.token || !result.user || !result.organization) {
        throw new Error("Invalid login response from server.");
      }

      sessionStorage.setItem("worksphere_token", result.token);
      sessionStorage.setItem("worksphere_user", JSON.stringify(result.user));
      sessionStorage.setItem(
        "worksphere_organization",
        JSON.stringify(result.organization)
      );

      try {
        connectSocket(result.token);
      } catch (socketError) {
        console.error("Socket initialization error:", socketError);
      }

      router.replace("/");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to connect to server."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl md:grid-cols-2">

        <section className="hidden flex-col justify-between bg-indigo-700 p-10 text-white md:flex">
          <div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white text-2xl font-bold text-indigo-700">
              W
            </div>

            <h1 className="mt-10 text-4xl font-bold">WorkSphere</h1>

            <p className="mt-4 max-w-sm text-indigo-100">
              One workspace to manage projects, collaborate with teams and
              deliver work efficiently.
            </p>
          </div>

          <p className="text-sm text-indigo-200">
            Organize work. Empower teams. Achieve more.
          </p>
        </section>

        <section className="p-7 sm:p-10">
          <div className="mb-8">
            <p className="text-sm font-semibold text-indigo-600">
              Welcome back
            </p>

            <h2 className="mt-2 text-3xl font-bold text-slate-900">
              Sign in to WorkSphere
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Enter your account details to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label
                htmlFor="email"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Email address
              </label>

              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-2 block text-sm font-medium text-slate-700"
              >
                Password
              </label>

              <input
                id="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />

              <label className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                <input
                  type="checkbox"
                  checked={showPassword}
                  onChange={(event) => setShowPassword(event.target.checked)}
                />
                Show password
              </label>

              <div className="mt-3 text-right">
                <Link
                  href="/forgot-password"
                  className="text-sm font-medium text-indigo-600 hover:text-indigo-800 hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>
            </div>

            {organizations.length > 0 && (
              <div>
                <label
                  htmlFor="organization"
                  className="mb-2 block text-sm font-medium text-slate-700"
                >
                  Select Organization
                </label>

                <select
                  id="organization"
                  required
                  value={organizationSlug}
                  onChange={(event) => setOrganizationSlug(event.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500"
                >
                  <option value="">Choose an organization</option>

                  {organizations.map((org) => (
                    <option key={org.slug} value={org.slug}>
                      {org.name} — {org.role}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {error && (
              <p
                role="alert"
                className="rounded-xl bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-indigo-600 px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign In"}
            </button>
          </form>

          <p className="mt-8 text-center text-xs text-slate-400">
            Secure workspace access powered by WorkSphere.
          </p>
        </section>
      </div>
    </main>
  );
}
