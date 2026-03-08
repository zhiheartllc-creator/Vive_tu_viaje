"use client";

import { useAuth } from "../../hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Image from "next/image";
import { getUserProjects } from "../../firebase/firestoreUtils";

export default function WelcomePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/");
    }
  }, [user, loading, router]);

  useEffect(() => {
    const checkUserHistory = async () => {
      if (user) {
        try {
          const projects = await getUserProjects(user.uid);
          if (projects.length > 0) {
            // Ya tiene viajes, redirigir al dashboard
            router.replace("/dashboard");
          } else {
            // Es nuevo (o no tiene viajes), mostrar pantalla de bienvenida
            setChecking(false);
          }
        } catch (error) {
          console.error("Error checking user history:", error);
          setChecking(false);
        }
      }
    };
    checkUserHistory();
  }, [user, router]);

  if (loading || checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--color-lumivi-bg)]">
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[var(--color-lumivi-bg)] flex flex-col items-center justify-center px-6 text-center landing-appear">
      
      <div className="space-y-4 mb-12">
        <div className="flex justify-center mb-4">
            <Image
              src="/logo.png"
              alt="Lumívi Logo"
              width={160}
              height={160}
              className="object-contain"
              priority
            />
        </div>
        <h1 className="text-[32px] md:text-[40px] font-medium tracking-tight text-[var(--color-lumivi-primary)]">
          Bienvenido
        </h1>
        <p className="text-[18px] md:text-[20px] text-[var(--color-lumivi-secondary)] font-normal tracking-wide">
          Vive tu viaje.
        </p>
      </div>

      <div className="w-full max-w-[340px] flex flex-col gap-6 stagger-in">
        
        {/* Opción 1: Planificar viaje */}
        <button
          onClick={() => router.push("/project/new")}
          className="w-full bg-[var(--color-lumivi-bg)] border border-[var(--color-lumivi-accent)] rounded-[20px] py-4 px-6 text-center hover:border-[var(--color-lumivi-primary)] hover:bg-black/5 transition-all shadow-sm group"
        >
          <span className="text-[16px] font-medium text-[var(--color-lumivi-primary)] flex items-center justify-center gap-2">
            <span className="text-[18px]">🌱</span> Comenzar a planificar tu viaje
          </span>
        </button>

        {/* Opción 2: Explorar primero */}
        <button
          onClick={() => router.push("/dashboard")}
          className="w-full bg-transparent border border-transparent rounded-[20px] py-3 px-6 text-center hover:bg-black/5 transition-all group"
        >
          <span className="text-[15px] font-medium text-[var(--color-lumivi-secondary)] group-hover:text-[var(--color-lumivi-primary)] flex items-center justify-center gap-2 transition-colors">
             <span className="text-[16px] opacity-70 group-hover:opacity-100 transition-opacity">💬</span> Explorar primero / Ver demostración
          </span>
        </button>

      </div>
    </main>
  );
}
