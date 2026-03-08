"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, MapPin, Sparkles, Navigation, Clock, Banknote, Tag } from "lucide-react";
import LottieAnimation from "../../../components/LottieAnimation";

export default function ExpandedDiscoveries() {
  const router = useRouter();
  const [sessionData, setSessionData] = useState(null);
  const [discoveries, setDiscoveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    const saved = sessionStorage.getItem("zhi_explore_suggestion");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setSessionData(parsed);
      } catch (e) {
        console.error("Error parsing suggestion data");
        router.push("/dashboard");
      }
    } else {
      router.push("/dashboard");
    }
  }, [router]);

  useEffect(() => {
    async function fetchDiscoveries() {
      if (!sessionData?.city) return;
      
      try {
        const { generateFullDiscoveriesList, getPlacePhotoUrl } = await import('../../../utils/aiUtils');
        
        // Determinar el contexto
        const currentHour = new Date().getHours();
        let timeContext = "hoy";
        if (currentHour < 12) timeContext = "actividades para desayunar o almorzar; turismo temprano";
        else if (currentHour >= 12 && currentHour < 17) timeContext = "actividades de tarde, museos, caminatas, vistas";
        else if (currentHour >= 17 && currentHour < 21) timeContext = "restaurantes para cenar y atardeceres";
        else timeContext = "vida nocturna, bares o lugares abiertos tarde";

        // Llamar a Gemini para la lista con el contexto de país
        const locationQuery = `${sessionData.city}${sessionData.country ? ", " + sessionData.country : ""}`;
        const places = await generateFullDiscoveriesList(locationQuery, timeContext, 5);
        
        if (places && places.length > 0) {
          // Poblar estado inicial para mostrar texto inmediato
          setDiscoveries(places);
          setLoading(false);

          // Cargar fotos una por una sin bloquear UI
          const updatedPlaces = [...places];
          for (let i = 0; i < updatedPlaces.length; i++) {
            try {
              const photoUrl = await getPlacePhotoUrl(updatedPlaces[i].map_query);
              if (photoUrl) {
                updatedPlaces[i] = { ...updatedPlaces[i], photoUrl };
                // Ir renderizando las fotos a medida que llegan
                setDiscoveries([...updatedPlaces]); 
              }
            } catch (err) {
              console.warn(`No se pudo cargar foto para ${updatedPlaces[i].place_name}`);
            }
          }
        } else {
          setError(true);
          setLoading(false);
        }

      } catch (err) {
        console.error("Error en discoveries:", err);
        setError(true);
        setLoading(false);
      }
    }

    if (sessionData && discoveries.length === 0 && loading) {
      fetchDiscoveries();
    }
  }, [sessionData, discoveries.length, loading]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FCFBF9] gap-4">
        <LottieAnimation width={120} height={120} />
        <p className="text-[#092244] font-medium tracking-wide animate-pulse">Explorando rincones de {sessionData?.city || "tu destino"}...</p>
        <p className="text-[#092244]/40 text-xs italic">Zhi está preparando una lista especial para ti</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FCFBF9] px-6">
        <p className="text-[#092244] font-medium text-lg mb-4 text-center">No pudimos cargar los descubrimientos en este momento.</p>
        <button 
          onClick={() => router.push('/dashboard')}
          className="bg-[#092244] text-white px-6 py-3 rounded-full font-bold"
        >
          Volver al Dashboard
        </button>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen w-full sm:max-w-xl md:max-w-2xl lg:max-w-3xl mx-auto bg-[#FCFBF9] flex flex-col font-sans pb-10">
      
      {/* Header Sticky */}
      <header className="sticky top-0 z-50 bg-[#FCFBF9]/90 backdrop-blur-md px-6 py-4 flex items-center justify-between border-b border-[#092244]/5">
        <button 
          onClick={() => router.push('/dashboard')}
          className="w-10 h-10 flex items-center justify-center rounded-full bg-white shadow-sm border border-[#092244]/5 text-[#092244] hover:bg-gray-50 transition-colors"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="text-center">
          <h1 className="font-serif text-xl font-bold text-[#092244]">
            {sessionData?.city} 
            {sessionData?.country && <span className="text-[#092244]/50 font-medium">, {sessionData.country}</span>}
          </h1>
          <p className="text-[10px] font-bold tracking-widest uppercase text-[#00E59C] flex items-center justify-center gap-1">
            <Sparkles size={10} /> Descubrimientos Zhi
          </p>
        </div>
        <div className="w-10"></div> {/* Spacer for alignment */}
      </header>

      {/* Main Content */}
      <div className="px-6 mt-8 space-y-8">
        <div className="mb-2">
          <h2 className="font-serif text-3xl text-[#092244] leading-tight mb-2">
            Joyas Ocultas para Explorar
          </h2>
          <p className="text-[#092244]/60 text-sm leading-relaxed">
            He preparado una selección exclusiva de lugares y experiencias que encajan perfectamente con el momento actual en la ciudad.
          </p>
        </div>

        {discoveries.map((place, idx) => (
          <div key={idx} className="bg-white rounded-[2rem] shadow-xl shadow-[#092244]/5 overflow-hidden border border-[#092244]/5 flex flex-col">
            
            {/* Foto Hero */}
            <div className="h-56 sm:h-64 w-full relative bg-[#092244]/5 overflow-hidden">
               {!place.photoUrl && (
                  <div className="absolute inset-0 bg-gradient-to-r from-[#092244]/5 via-[#092244]/10 to-[#092244]/5 animate-[shimmer_1.5s_ease-in-out_infinite]" style={{ backgroundSize: '200% 100%' }} />
               )}
               {place.photoUrl && (
                  <img 
                    src={place.photoUrl} 
                    alt={place.place_name}
                    className="w-full h-full object-cover animate-fade-in"
                    loading="lazy"
                    onError={(e) => {
                      e.target.onerror = null; // prevents looping
                      e.target.src = "https://images.unsplash.com/photo-1503220317375-aaad61436b1b?auto=format&fit=crop&w=800&q=80";
                    }}
                  />
               )}
               {/* Categoría Badge */}
               <div className="absolute top-4 left-4 inline-flex items-center gap-1.5 px-3 py-1.5 bg-black/40 backdrop-blur-md rounded-full text-white text-xs font-bold uppercase tracking-wider border border-white/20 shadow-sm">
                  {place.category}
               </div>
            </div>

            {/* Contenido info */}
            <div className="p-6">
              <h3 className="font-serif text-2xl text-[#092244] mb-1 leading-tight">{place.place_name}</h3>
              <p className="text-[#00E59C] font-semibold text-sm mb-3">{place.short_description}</p>
              
              <div className="flex flex-wrap items-center gap-3 mb-4">
                {place.price_level && (
                  <div className="flex items-center gap-1 text-[#092244]/50 text-xs font-medium bg-[#092244]/5 px-2 py-1 rounded-md">
                    <Banknote size={12} /> {place.price_level}
                  </div>
                )}
                {place.estimated_duration && (
                  <div className="flex items-center gap-1 text-[#092244]/50 text-xs font-medium bg-[#092244]/5 px-2 py-1 rounded-md">
                    <Clock size={12} /> {place.estimated_duration}
                  </div>
                )}
              </div>

              <p className="text-[#092244]/70 text-sm leading-relaxed mb-5">
                {place.long_description}
              </p>

              {/* Tags */}
              <div className="flex flex-wrap gap-2 mb-6">
                {place.tags && place.tags.map((tag, tIdx) => (
                  <span key={tIdx} className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#092244]/40 bg-[#FCFBF9] border border-[#092244]/10 px-2 py-1 rounded-full">
                    <Tag size={10} /> {tag}
                  </span>
                ))}
              </div>

              {/* CTA ir al mapa */}
              <button 
                onClick={() => {
                  const query = encodeURIComponent(place.map_query || `${place.place_name}, ${sessionData?.city}`);
                  window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
                }}
                className="w-full h-12 flex items-center justify-center gap-2 bg-[#092244] text-[#00E59C] rounded-full font-bold text-sm tracking-wide shadow-lg hover:shadow-xl active:scale-[0.98] transition-all group"
              >
                <Navigation size={18} className="group-hover:rotate-12 transition-transform" />
                Cómo llegar
              </button>
            </div>
          </div>
        ))}

        {/* Cierre / Saludo Final */}
        <div className="pt-8 pb-12 flex flex-col items-center justify-center border-t border-[#092244]/10 text-center">
            <div className="w-12 h-12 bg-[#00E59C]/20 text-[#00E59C] rounded-full flex items-center justify-center mb-4">
               <Sparkles size={24} />
            </div>
            <h4 className="font-serif text-xl text-[#092244]">Sigue explorando</h4>
            <p className="text-[#092244]/50 text-sm mt-2 max-w-sm">
               Pronto te traeré más sugerencias mágicas ajustadas a lo que más disfrutas.
            </p>
        </div>
      </div>
    </div>
  );
}
