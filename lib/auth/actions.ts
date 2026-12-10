"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const credentials = z.object({ email: z.string().email(), password: z.string().min(8).max(128) });
export type AuthState = { error?: string; success?: string };
export async function signInAction(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentials.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: "Enter a valid email and a password of at least 8 characters." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return { error: "Unable to sign in with those details. Check your email and password." };
  redirect("/dashboard");
}
export async function signUpAction(_: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentials.extend({ fullName: z.string().trim().min(2).max(100) }).safeParse({ email: formData.get("email"), password: formData.get("password"), fullName: formData.get("fullName") });
  if (!parsed.success) return { error: "Provide your name, a valid email and a password of at least 8 characters." };
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signUp({ email: parsed.data.email, password: parsed.data.password, options: { data: { full_name: parsed.data.fullName } } });
  if (error) return { error: error.message.includes("already registered") ? "An account with this email already exists." : "We could not create your account. Please try again." };
  return { success: "Account created. Check your email to confirm your address before signing in." };
}
export async function signOutAction() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
}
