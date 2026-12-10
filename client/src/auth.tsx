import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, Route, Routes, useNavigate } from "react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { SellerCatalogue } from "./seller";

const identity = z.object({
  name: z.string(), phone: z.string(), role: z.enum(["CLIENT", "SERVER"]),
  email: z.string().nullable(), phoneVerifiedAt: z.string().nullable(),
});
type FormValues = { name: string; phone: string; email: string; password: string };

async function request(path: string, body?: object) {
  const response = await fetch(`/api/v1/auth/${path}`, body ? {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  } : undefined);
  if (response.status === 204) return null;
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error?.message ?? "Request failed");
  return identity.parse(payload.data);
}

function AccountForm({ create }: { create: boolean }) {
  const { register, handleSubmit, formState } = useForm<FormValues>();
  const navigate = useNavigate();
  const cache = useQueryClient();
  const [error, setError] = useState("");
  const submit = handleSubmit(async ({ name, phone, email, password }) => {
    setError("");
    try {
      if (create) {
        await request("register", { name, phone, password, ...(email ? { email } : {}) });
        navigate("/login");
      } else {
        const user = await request("login", { phone, password });
        await cache.cancelQueries({ queryKey: ["seller"] });
        cache.removeQueries({ queryKey: ["seller"] });
        cache.setQueryData(["account"], user);
        navigate("/account");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Request failed");
    }
  });

  const title = create ? "Create account" : "Sign in";
  const input = "block w-full rounded border border-stone-500 bg-white p-2";
  return (
    <section className="mt-8">
      <h2 className="text-2xl font-semibold">{title}</h2>
      <form className="mt-4 grid gap-4" onSubmit={submit}>
        {create && <label>Name<input className={input} autoComplete="name" required maxLength={100} {...register("name", { required: true })} /></label>}
        <label>Phone number<input className={input} type="tel" autoComplete="tel" required maxLength={40} {...register("phone", { required: true })} /></label>
        {create && <label>Email (optional)<input className={input} type="email" autoComplete="email" maxLength={254} {...register("email")} /></label>}
        <label>Password<input className={input} type="password" required minLength={create ? 12 : 1} maxLength={128}
          autoComplete={create ? "new-password" : "current-password"} {...register("password", { required: true })} /></label>
        {error && <p role="alert">{error}</p>}
        <button className="w-fit rounded bg-stone-800 px-4 py-2 text-white" disabled={formState.isSubmitting}>
          {formState.isSubmitting ? "Submitting…" : title}
        </button>
      </form>
    </section>
  );
}

function Account() {
  const cache = useQueryClient();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [signingOut, setSigningOut] = useState(false);
  const account = useQuery({ queryKey: ["account"], queryFn: () => request("me"), retry: false });
  async function signOut() {
    setSigningOut(true);
    setError("");
    try {
      await request("logout", {});
      await cache.cancelQueries({ queryKey: ["account"] });
      cache.removeQueries({ queryKey: ["account"] });
      cache.removeQueries({ queryKey: ["seller"] });
      navigate("/login");
    } catch {
      setError("Could not sign out. Try again.");
    } finally {
      setSigningOut(false);
    }
  }
  if (account.isPending) return <p role="status">Loading account…</p>;
  if (!account.data) return <p>{account.error?.message ?? "Account unavailable"} <Link className="underline" to="/login">Sign in</Link></p>;
  return (
    <section className="mt-8">
      <h2 className="text-2xl font-semibold">{account.data.name}</h2>
      <p>{account.data.phone} · {account.data.phoneVerifiedAt ? "Verified" : "Unverified"}</p>
      {account.data.email && <p>{account.data.email}</p>}
      {account.data.role === "SERVER" && <p><Link className="underline" to="/seller">Manage books</Link></p>}
      {error && <p role="alert">{error}</p>}
      <button className="mt-4 rounded border px-4 py-2" disabled={signingOut} onClick={() => void signOut()}>Sign out</button>
    </section>
  );
}

export function AccountRoutes() {
  const { t } = useTranslation();
  return (
    <>
      <nav aria-label="Account" className="my-6 flex flex-wrap gap-4 underline">
        <Link to="/">{t("home")}</Link>
        <Link to="/catalogue">{t("catalogue")}</Link>
        <Link to="/register">{t("register")}</Link>
        <Link to="/login">{t("signIn")}</Link>
        <Link to="/account">{t("account")}</Link>
      </nav>
      <Routes>
        <Route path="/register" element={<AccountForm key="register" create />} />
        <Route path="/login" element={<AccountForm key="login" create={false} />} />
        <Route path="/account" element={<Account />} />
        <Route path="/seller" element={<SellerCatalogue />} />
        <Route path="*" element={null} />
      </Routes>
    </>
  );
}
