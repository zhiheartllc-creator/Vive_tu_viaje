"use client";

import { useAuth } from "../hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import LottieAnimation from "../components/LottieAnimation";

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (user && !loading) {
      router.replace("/dashboard");
    }
  }, [user, loading, router]);

  // Si está cargando o el usuario ya existe (redirigiendo), no mostramos nada para evitar destellos
  if (loading || user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--color-lumivi-bg)]">
        <LottieAnimation width={120} height={120} />
      </div>
    );
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-[var(--color-lumivi-bg)] px-6 text-center landing-appear">
      
      {/* Espacio superior para el Logo */}
      <div className="mb-4">
        <div className="flex justify-center">
            <Image
              src="/logo.png"
              alt="Lumívi Logo"
              width={180}
              height={180}
              className="object-contain"
              priority
            />
        </div>
      </div>

      {/* Espacio medio y botones */}
      <div className="mt-4 w-full max-w-[320px] space-y-8">
        <p className="text-[var(--color-lumivi-secondary)] text-[18px] md:text-[20px] font-normal tracking-wide">
          Organiza tu viaje con calma.
        </p>

        <div className="space-y-3.5">
          <Link
            href="/auth/register"
            className="block w-full rounded-[18px] bg-[var(--color-lumivi-primary)] text-[var(--color-lumivi-bg)] py-3.5 text-[16px] font-medium hover:opacity-90 transition-opacity"
          >
            Crear cuenta
          </Link>

          <Link
            href="/auth/login"
            className="block w-full rounded-[18px] border border-[var(--color-lumivi-accent)] text-[var(--color-lumivi-primary)] bg-transparent py-3.5 text-[16px] font-medium hover:bg-black/5 transition-colors"
          >
            Iniciar sesión
          </Link>
        </div>
      </div>

    </main>
  );
}
