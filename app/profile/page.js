"use client";

import { useAuth } from "../../hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "../../firebase/authUtils";
import { getUserProjects } from "../../firebase/firestoreUtils";
import { 
  ArrowLeft, LogOut, User, Mail, ShieldCheck, 
  Settings, Bell, Globe, CreditCard, ChevronRight,
  Heart, Map, Camera
} from "lucide-react";
import { motion } from "framer-motion";

export default function ProfilePage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState({ trips: 0, destinations: 0, stamps: 0 });
  const [isStatsLoading, setIsStatsLoading] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/");
      return;
    }

    if (user) {
      const fetchUserData = async () => {
        try {
          const trips = await getUserProjects(user.uid);
          
          // Calcular destinos únicos (ciudades)
          const allCities = trips.flatMap(t => t.cities || []);
          const uniqueCities = new Set(allCities.map(c => c.toLowerCase().trim()));
          
          // Calcular sellos (países únicos aproximados)
          const uniqueCountries = new Set();
          allCities.forEach(cityStr => {
            const parts = cityStr.split(",");
            if (parts.length > 1) {
              uniqueCountries.add(parts[parts.length - 1].trim().toLowerCase());
            } else {
              // Si no hay coma, tratamos la ciudad como destino único que cuenta como sello inicial
              uniqueCountries.add(cityStr.trim().toLowerCase());
            }
          });

          setStats({
            trips: trips.length,
            destinations: uniqueCities.size,
            stamps: Math.max(trips.length > 0 ? 1 : 0, uniqueCountries.size)
          });
        } catch (error) {
          console.error("Error fetching user stats:", error);
        } finally {
          setIsStatsLoading(false);
        }
      };

      fetchUserData();
    }
  }, [user, loading, router]);

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-[var(--color-lumivi-bg)]">
      <div className="size-12 rounded-full border-4 border-[var(--color-lumivi-primary)] border-t-transparent animate-spin"></div>
    </div>
  );
  if (!user) return null;

  const handleLogout = async () => {
    try {
      await logout();
      router.push("/");
    } catch (error) {
      console.error("Logout error:", error);
    }
  };

  const sections = [
    {
      title: "Cuenta",
      items: [
        { icon: <User size={20} />, label: "Información Personal", value: user.displayName || "Completar perfil" },
        { icon: <Mail size={20} />, label: "Correo Electrónico", value: user.email },
        { icon: <ShieldCheck size={20} />, label: "Seguridad y Contraseña", value: "Protegido" },
      ]
    },
    {
      title: "Preferencias de Viaje",
      items: [
        { icon: <Globe size={20} />, label: "Idioma y Región", value: "Español (ES)" },
        { icon: <CreditCard size={20} />, label: "Pagos y Bóveda", value: "Gestionar" },
        { icon: <Bell size={20} />, label: "Notificaciones", value: "Activadas" },
      ]
    }
  ];

  return (
    <div className="min-h-screen bg-[#FCFBF9] text-[#092244] font-sans pb-20">
      {/* Header Profile */}
      <header className="px-6 pt-12 pb-10 bg-white shadow-sm rounded-b-[3rem]">
        <div className="max-w-2xl mx-auto flex flex-col items-center">
          <div className="flex w-full justify-between items-center mb-8">
            <button 
              onClick={() => router.back()}
              className="p-3 bg-gray-50 rounded-2xl text-[#092244] hover:bg-gray-100 transition-colors"
            >
              <ArrowLeft size={24} />
            </button>
            <h1 className="font-serif text-2xl font-bold">Perfil</h1>
            <div className="w-12"></div> {/* Spacer */}
          </div>

          <div className="relative mb-6">
            <div className="size-32 rounded-full overflow-hidden border-4 border-white shadow-2xl relative group">
              {user.photoURL ? (
                <img src={user.photoURL} alt={user.displayName} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full bg-[var(--color-lumivi-primary)] flex items-center justify-center text-white text-4xl font-serif">
                  {user.displayName?.[0] || "U"}
                </div>
              )}
              <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                <Camera size={24} className="text-white" />
              </div>
            </div>
            <div className="absolute bottom-1 right-1 size-8 bg-[#00E59C] rounded-full border-4 border-white flex items-center justify-center">
              <span className="material-symbols-outlined !text-[14px] text-[#092244] font-bold">star</span>
            </div>
          </div>

          <h2 className="text-2xl font-serif font-bold text-center">{user.displayName || "Viajero Lumívi"}</h2>
          <p className="text-[#092244]/40 text-sm mt-1 mb-6 italic">Explorador de horizontes</p>

          <div className="flex gap-4 w-full">
            <div className="flex-1 bg-[var(--color-lumivi-primary)]/5 rounded-3xl p-4 flex flex-col items-center gap-1">
              <span className="text-xl font-bold">{isStatsLoading ? "..." : stats.trips}</span>
              <span className="text-[10px] uppercase tracking-widest font-bold text-[#092244]/40">Viajes</span>
            </div>
            <div className="flex-1 bg-[var(--color-lumivi-primary)]/5 rounded-3xl p-4 flex flex-col items-center gap-1">
              <span className="text-xl font-bold">{isStatsLoading ? "..." : stats.destinations}</span>
              <span className="text-[10px] uppercase tracking-widest font-bold text-[#092244]/40">Destinos</span>
            </div>
            <div className="flex-1 bg-[var(--color-lumivi-primary)]/5 rounded-3xl p-4 flex flex-col items-center gap-1">
              <span className="text-xl font-bold">{isStatsLoading ? "..." : stats.stamps}</span>
              <span className="text-[10px] uppercase tracking-widest font-bold text-[#092244]/40">Sellos</span>
            </div>
          </div>
        </div>
      </header>

      <main className="px-6 py-10 max-w-2xl mx-auto space-y-10">
        {sections.map((section, sIdx) => (
          <section key={sIdx}>
            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-[#092244]/40 mb-4 px-1">{section.title}</h3>
            <div className="bg-white rounded-[2rem] overflow-hidden shadow-sm border border-[#092244]/5">
              {section.items.map((item, iIdx) => (
                <button 
                  key={iIdx}
                  className="w-full flex items-center justify-between p-5 hover:bg-gray-50 transition-colors border-b border-[#092244]/5 last:border-0 text-left"
                >
                  <div className="flex items-center gap-4">
                    <div className="p-2.5 bg-[#092244]/5 rounded-xl text-[#092244]">
                      {item.icon}
                    </div>
                    <div>
                      <p className="text-[13px] font-bold text-[#092244]">{item.label}</p>
                      <p className="text-[12px] text-[#092244]/40 mt-0.5">{item.value}</p>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-[#092244]/20" />
                </button>
              ))}
            </div>
          </section>
        ))}

        <section className="pt-4">
          <button 
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-3 p-5 bg-red-50 text-red-500 rounded-[2rem] font-bold hover:bg-red-100 transition-all active:scale-[0.98]"
          >
            <LogOut size={20} />
            Cerrar Sesión
          </button>
          <p className="text-center text-[#092244]/20 text-[10px] mt-8 uppercase tracking-[0.3em] font-medium">Lumívi v1.0.4</p>
        </section>
      </main>
    </div>
  );
}

