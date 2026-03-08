"use client";

import { auth, db } from "../../../firebase/config";
import {
  GoogleAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
} from "firebase/auth";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowLeft } from "lucide-react";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Reusable function to create user document if it doesn't exist
  const createUserDocument = async (user) => {
    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      await setDoc(userRef, {
        name: user.displayName || email.split("@")[0], // Fallback name
        email: user.email,
        createdAt: new Date(),
        preferences: [],
      });
    }
  };

  const handleGoogleSignIn = async () => {
    setError("");
    setLoading(true);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);
      await createUserDocument(result.user);
      router.push("/welcome");
    } catch (err) {
      console.error("Google sign in error:", err);
      // Solo mostramos error si no es que el usuario canceló el popup
      if (err.code !== 'auth/popup-closed-by-user') {
         setError("No se pudo iniciar sesión con Google.");
      }
    } finally {
      setLoading(false);
    }
  };

  const handleEmailRegister = async (e) => {
    e.preventDefault();
    setError("");
    if (!email || !password) {
      setError("Por favor completa todos los campos.");
      return;
    }
    if (password.length < 6) {
      setError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    setLoading(true);
    try {
      const result = await createUserWithEmailAndPassword(auth, email, password);
      await createUserDocument(result.user);
      router.push("/welcome");
    } catch (err) {
      console.error("Email register error:", err);
      if (err.code === 'auth/email-already-in-use') {
        setError("Este email ya está registrado.");
      } else {
        setError("Error al crear la cuenta. Intenta de nuevo.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-6 bg-[var(--color-lumivi-bg)] landing-appear relative">
      
      {/* Botón Volver */}
      <div className="absolute top-6 left-6 md:top-8 md:left-8">
        <button 
          onClick={() => router.back()}
          className="flex items-center gap-2 text-sm text-[var(--color-lumivi-secondary)] hover:text-[var(--color-lumivi-primary)] transition-colors"
        >
          <ArrowLeft size={16} /> Volver
        </button>
      </div>

      <div className="w-full max-w-[320px] space-y-8">
        
        {/* Header */}
        <div className="text-center space-y-3">
          <div className="flex justify-center mb-4">
            <Image
              src="/logo.png"
              alt="Lumívi Logo"
              width={120}
              height={120}
              className="object-contain"
              priority
            />
          </div>
          <h1 className="text-[28px] font-medium tracking-tight text-[var(--color-lumivi-primary)]">Crear cuenta</h1>
          <p className="text-[15px] text-[var(--color-lumivi-secondary)] font-normal tracking-wide">Vive tu viaje.</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-500 text-sm p-3 rounded-xl text-center">
            {error}
          </div>
        )}

        {/* Form Container */}
        <div className="space-y-4">
          <button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full rounded-[18px] bg-white border border-[var(--color-lumivi-accent)] py-3.5 text-[15px] font-medium text-[var(--color-lumivi-primary)] hover:border-[var(--color-lumivi-primary)] hover:bg-black/5 transition-all shadow-sm flex items-center justify-center gap-3 disabled:opacity-50"
          >
            <svg className="w-5 h-5" viewBox="0 0 24 24">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
            </svg>
            Continuar con Google
          </button>

          <div className="flex items-center gap-3 text-[var(--color-lumivi-secondary)] text-sm py-2">
            <div className="flex-1 h-px bg-[var(--color-lumivi-accent)] opacity-50" />
            <span className="opacity-70">o</span>
            <div className="flex-1 h-px bg-[var(--color-lumivi-accent)] opacity-50" />
          </div>

          <form onSubmit={handleEmailRegister} className="space-y-3">
            <input
              type="email"
              placeholder="Email"
              required
              disabled={loading}
              className="w-full rounded-[18px] bg-white border border-[var(--color-lumivi-accent)] px-4 py-3.5 text-[15px] text-[var(--color-lumivi-primary)] placeholder:text-[var(--color-lumivi-secondary)]/70 outline-none focus:border-[var(--color-lumivi-primary)] focus:ring-1 focus:ring-[var(--color-lumivi-primary)] transition-all shadow-sm"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />

            <input
              type="password"
              placeholder="Contraseña"
              required
              disabled={loading}
              className="w-full rounded-[18px] bg-white border border-[var(--color-lumivi-accent)] px-4 py-3.5 text-[15px] text-[var(--color-lumivi-primary)] placeholder:text-[var(--color-lumivi-secondary)]/70 outline-none focus:border-[var(--color-lumivi-primary)] focus:ring-1 focus:ring-[var(--color-lumivi-primary)] transition-all shadow-sm"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 rounded-[18px] bg-[var(--color-lumivi-primary)] text-[var(--color-lumivi-bg)] py-3.5 text-[15px] font-medium hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {loading ? "Creando..." : "Crear cuenta"}
            </button>
          </form>
        </div>

        {/* Footer Link */}
        <p className="text-center text-[14px] text-[var(--color-lumivi-secondary)] pt-4">
          ¿Ya tienes cuenta?{" "}
          <Link href="/auth/login" className="text-[var(--color-lumivi-primary)] font-medium hover:underline decoration-[var(--color-lumivi-accent)] underline-offset-4">
            Iniciar sesión
          </Link>
        </p>

      </div>
    </main>
  );
}
