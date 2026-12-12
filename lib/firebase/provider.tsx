"use client";

import React, {
  Component,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ErrorInfo,
  type ReactNode,
} from "react";
import {
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from "firebase/auth";
import type { DemoUser } from "@/lib/demo-data/types";
import { auth, googleProvider } from "./config";
import { isVerifiedAdminIdentity, syncAuthenticatedUser } from "./firestore";

type FirebaseAuthContextValue = {
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  profile: DemoUser | null;
  isAdmin: boolean;
  isMerchant: boolean;
  authError: string | null;
  clearAuthError: () => void;
  signInWithGoogle: () => Promise<DemoUser | null>;
  signInWithEmail: (email: string, password: string) => Promise<DemoUser>;
  signUpWithEmail: (
    name: string,
    email: string,
    password: string,
  ) => Promise<DemoUser>;
  sendPasswordReset: (email: string) => Promise<void>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<void>;
};

const FirebaseContext = createContext<FirebaseAuthContextValue | null>(null);

function mapFirebaseAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? "";
  switch (code) {
    case "auth/popup-closed-by-user":
      return "Google sign-in window was closed before completing.";
    case "auth/cancelled-popup-request":
      return "Previous Google sign-in prompt was superseded. Please try again.";
    case "auth/unauthorized-domain":
      return "This preview domain is not yet allowlisted in Firebase Authentication Authorized Domains.";
    case "auth/operation-not-allowed":
      return "This sign-in provider is not enabled yet in your Firebase Console Authentication settings.";
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
      return "Invalid email or password. Please double-check your details.";
    case "auth/email-already-in-use":
      return "An account already exists with this email address. Please sign in instead.";
    case "auth/weak-password":
      return "Password must be at least 6 characters long.";
    case "auth/invalid-email":
      return "Please enter a valid email address.";
    case "auth/too-many-requests":
      return "Too many attempts. Please wait a moment and try again.";
    default:
      return error instanceof Error
        ? error.message
        : "Authentication failed. Please try again.";
  }
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[AfriBridge Boundary]", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#fafaf7] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#e3e5dd] rounded-2xl p-8 shadow-sm">
            <p className="text-xs font-semibold tracking-wider text-[#b36b3d] uppercase">
              Session Notice
            </p>
            <h1 className="mt-2 text-2xl font-bold text-[#15221b]">
              We encountered a data or permission error
            </h1>
            <p className="mt-3 text-sm text-[#55635a] leading-relaxed break-words">
              {this.state.message ||
                "Please refresh the page or return to the marketplace."}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: "" })}
                className="px-4 py-2.5 rounded-xl bg-[#176b4b] text-white text-sm font-semibold hover:bg-[#105a3d] transition-colors"
              >
                Try again
              </button>
              <a
                href="/"
                className="px-4 py-2.5 rounded-xl bg-[#eef1eb] text-[#15221b] text-sm font-semibold hover:bg-[#e3e7de] transition-colors"
              >
                Back to storefront
              </a>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function FirebaseProvider({ children }: { children: ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [profile, setProfile] = useState<DemoUser | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const hydrateProfile = useCallback(async (user: FirebaseUser | null) => {
    if (!user) {
      setProfile(null);
      return null;
    }
    try {
      const synced = await syncAuthenticatedUser(user);
      setProfile(synced);
      return synced;
    } catch (err) {
      console.error("[AfriBridge] Profile sync failed:", err);
      const fallback: DemoUser = {
        id: user.uid,
        name: user.displayName || user.email?.split("@")[0] || "Member",
        email: user.email || "",
        roles: isVerifiedAdminIdentity(user)
          ? ["buyer", "merchant", "admin"]
          : ["buyer"],
        createdAt: new Date().toISOString(),
      };
      setProfile(fallback);
      return fallback;
    }
  }, []);

  useEffect(() => {
    let active = true;

    getRedirectResult(auth)
      .then((res) => {
        if (res?.user && active) {
          void hydrateProfile(res.user);
        }
      })
      .catch((err) => {
        if (active) setAuthError(mapFirebaseAuthError(err));
      });

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setFirebaseUser(user);
      if (user) {
        await hydrateProfile(user);
      } else {
        setProfile(null);
      }
      if (active) {
        setAuthReady(true);
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [hydrateProfile]);

  const signInWithGoogle = useCallback(async (): Promise<DemoUser | null> => {
    setAuthError(null);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const synced = await hydrateProfile(cred.user);
      return synced;
    } catch (error) {
      const code = (error as { code?: string })?.code ?? "";
      if (code === "auth/popup-blocked") {
        await signInWithRedirect(auth, googleProvider);
        return null;
      }
      const message = mapFirebaseAuthError(error);
      setAuthError(message);
      throw new Error(message);
    }
  }, [hydrateProfile]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<DemoUser> => {
      setAuthError(null);
      try {
        const cred = await signInWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        );
        const synced = await hydrateProfile(cred.user);
        if (!synced) throw new Error("Unable to load user profile.");
        return synced;
      } catch (error) {
        const message = mapFirebaseAuthError(error);
        setAuthError(message);
        throw new Error(message);
      }
    },
    [hydrateProfile],
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<DemoUser> => {
      setAuthError(null);
      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          email.trim(),
          password,
        );
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
        }
        sendEmailVerification(cred.user).catch(() => undefined);
        const synced = await hydrateProfile(cred.user);
        if (!synced) throw new Error("Unable to initialize user profile.");
        return synced;
      } catch (error) {
        const message = mapFirebaseAuthError(error);
        setAuthError(message);
        throw new Error(message);
      }
    },
    [hydrateProfile],
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    setAuthError(null);
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error) {
      const message = mapFirebaseAuthError(error);
      setAuthError(message);
      throw new Error(message);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setFirebaseUser(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (auth.currentUser) {
      await hydrateProfile(auth.currentUser);
    }
  }, [hydrateProfile]);

  const isAdmin = useMemo(
    () =>
      Boolean(
        isVerifiedAdminIdentity(firebaseUser) ||
          (firebaseUser?.emailVerified && profile?.roles.includes("admin")),
      ),
    [firebaseUser, profile],
  );

  const isMerchant = useMemo(
    () => Boolean(profile?.roles.includes("merchant") || isAdmin),
    [profile, isAdmin],
  );

  const value = useMemo<FirebaseAuthContextValue>(
    () => ({
      authReady,
      firebaseUser,
      profile,
      isAdmin,
      isMerchant,
      authError,
      clearAuthError: () => setAuthError(null),
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      signOutUser,
      refreshProfile,
    }),
    [
      authReady,
      firebaseUser,
      profile,
      isAdmin,
      isMerchant,
      authError,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      signOutUser,
      refreshProfile,
    ],
  );

  return (
    <AppErrorBoundary>
      <FirebaseContext.Provider value={value}>
        {children}
      </FirebaseContext.Provider>
    </AppErrorBoundary>
  );
}

export function useFirebase(): FirebaseAuthContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error("useFirebase must be used inside FirebaseProvider");
  }
  return ctx;
}
