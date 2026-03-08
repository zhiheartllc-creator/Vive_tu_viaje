"use client";

import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { 
  ArrowLeft, MapPin, Calendar, Plane, FolderClosed, Bell, Sparkles,
  ChevronRight, Compass, X, Share, ChevronDown, Trash2, Home, Folder, Clock, ArrowRight,
  Map, Building
} from "lucide-react";
import { useRouter } from "next/navigation";
import ChatPanel from "./ChatPanel";
import { calcCognitiveLoad, getCurrentWeather } from "../utils/travelUtils";
import { updateTrip } from "../firebase/firestoreUtils";
import { geocode, reverseGeocode } from "../utils/aiUtils";
import { Sun, Cloud, CloudRain, CloudLightning, CloudSnow, Wind } from "lucide-react";
import { useGeolocated } from "react-geolocated";

export default function InTripDashboard({ trip, user, stages, onBackToPlanning, onShowItinerary }) {
  const router = useRouter();
  const [isAIPanelOpen, setIsAIPanelOpen] = useState(false);
  const [aiInitialQuery, setAiInitialQuery] = useState(null);
  const [aiSuggestionContext, setAiSuggestionContext] = useState(null);
  const [nearbyDiscoveries, setNearbyDiscoveries] = useState([]);

  const { coords } = useGeolocated({
    positionOptions: { enableHighAccuracy: false },
    userDecisionTimeout: 5000,
  });

  const [gpsLocation, setGpsLocation] = useState({ city: null, country: null });

  useEffect(() => {
    if (!coords) return;
    
    const fetchGpsCity = async () => {
      try {
        const geoContext = await reverseGeocode(coords.latitude, coords.longitude);
        if (geoContext) {
          setGpsLocation({ city: geoContext.city, country: geoContext.country });
        }
      } catch (err) {
        console.error("GPS Reverse Geocode Error:", err);
      }
    };
    fetchGpsCity();
  }, [coords?.latitude, coords?.longitude]);

  // Countdown logic for next activity
  const [nextActivity, setNextActivity] = useState(null);
  const [timeLeft, setTimeLeft] = useState("");

  useEffect(() => {
    const calculateCountdown = () => {
      const now = new Date();
      
      // Find the next upcoming stage
      const upcomingStages = stages
        .map(s => {
          try {
            const [y, m, d] = s.date.split('-').map(Number);
            const [hh, mm] = (s.time || "00:00").split(':').map(Number);
            const dateObj = new Date(y, m - 1, d, hh, mm);
            return { ...s, dateObj };
          } catch (e) {
            return null;
          }
        })
        .filter(s => s && s.dateObj > now)
        .sort((a, b) => a.dateObj - b.dateObj);

      if (upcomingStages.length > 0) {
        const next = upcomingStages[0];
        setNextActivity(next);
        
        const diff = next.dateObj - now;
        const totalMinutes = Math.floor(diff / (1000 * 60));
        const days = Math.floor(totalMinutes / (60 * 24));
        const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
        const minutes = totalMinutes % 60;

        let timeStr = "";
        if (days > 0) timeStr += `${days}d `;
        if (hours > 0 || days > 0) timeStr += `${hours}h `;
        timeStr += `${minutes}m`;
        
        setTimeLeft(timeStr);
      } else {
        setNextActivity(null);
        setTimeLeft("");
      }
    };

    calculateCountdown();
    const interval = setInterval(calculateCountdown, 60000); // Update every minute
    return () => clearInterval(interval);
  }, [stages]);

  // --- Travel Flow Guardian Logic ---
  useEffect(() => {
    if (!stages || !trip?.id || !user?.uid) return;

    const syncFlowState = async () => {
      const newFlowState = calcCognitiveLoad(stages, trip);
      
      // Only update if significantly different or first time
      const currentStatus = trip.flow_state?.cognitive_load_status;
      if (newFlowState.cognitive_load_status !== currentStatus) {
        console.log("Updating Flow State:", newFlowState.cognitive_load_status);
        await updateTrip(user.uid, trip.id, {
          flow_state: newFlowState
        });
      }
    };

    syncFlowState();
  }, [stages, trip.id, user?.uid]);

  // Prioritize GPS location for Hero Card and Zhi logic
  const primaryCity = gpsLocation.city || trip?.currentCity || (trip?.cities && trip.cities.length > 0 ? trip.cities[0] : trip?.destination || "Explorando");
  const primaryCountry = gpsLocation.country || trip.destination || "";
  
  // Find "next" stage or just use the first confirmed one
  const nextStage = stages.find(s => s.status === 'confirmado') || stages[0];

  // --- Dynamic Trip Status Logic ---
  const [weather, setWeather] = useState(null);
  const [morningMessage, setMorningMessage] = useState("");
  const [suggestionData, setSuggestionData] = useState(trip?.suggestionData || null);

  // --- Zhi Intelligence (Discovery & Morning Message) ---
  useEffect(() => {
    if (!primaryCity || primaryCity === "Explorando") return;

    const runZhiIntelligence = async () => {
      // 1. Fetch Suggestion Data if missing
      let currentSuggestion = suggestionData;
      if (!currentSuggestion) {
        try {
          const { generateLocationSuggestion } = await import('../utils/aiUtils');
          const hour = new Date().getHours();
          currentSuggestion = await generateLocationSuggestion(primaryCity, "", hour);
          setSuggestionData(currentSuggestion);
        } catch (error) {
          if (error.message?.includes('503') || error.message?.includes('unavailable')) {
            console.warn("Gemini API overloaded/unavailable. Falling back gracefully. (runZhiIntelligence: generateLocationSuggestion)");
          } else {
            console.error("Error fetching suggestion:", error.message);
          }
        }
      }

      // 1.5 Fetch Nearby Discoveries if missing
      if (nearbyDiscoveries.length === 0) {
        try {
          const { generateFullDiscoveriesList, getPlacePhotoUrl } = await import('../utils/aiUtils');
          const list = await generateFullDiscoveriesList(primaryCity, "lugares interesantes cerca de mi ubicación", 3);
          
          // Fetch photos for each discovery
          const withPhotos = await Promise.all(list.map(async (item) => {
            const photoUrl = await getPlacePhotoUrl(item.map_query || item.place_name);
            return { ...item, photoUrl };
          }));
          
          setNearbyDiscoveries(withPhotos);
        } catch (error) {
          if (error.message?.includes('503') || error.message?.includes('unavailable')) {
            console.warn("Gemini API overloaded/unavailable. Falling back gracefully. (runZhiIntelligence: generateFullDiscoveriesList)");
          } else {
            console.error("Error fetching nearby discoveries:", error.message);
          }
        }
      }

      // 2. Generate Morning Message if conditions met
      if (weather && trip?.flow_state && !morningMessage) {
        try {
          const { generateZhiMorningMessage } = await import('../app/actions/zhiActions');
          const msg = await generateZhiMorningMessage({
            userName: user?.displayName?.split(' ')[0] || 'Viajero',
            location: primaryCity,
            cognitiveLoad: trip.flow_state.cognitive_load_status || 'OPTIMAL',
            weatherInfo: `${weather.temp}°C, código WMO: ${weather.condition}`,
            culturalDiscovery: currentSuggestion?.short_suggestion || "Explorar los alrededores con calma."
          });
          setMorningMessage(msg);
        } catch (error) {
          if (error.message?.includes('503') || error.message?.includes('unavailable')) {
            console.warn("Gemini API overloaded/unavailable. Falling back gracefully. (runZhiIntelligence: generateZhiMorningMessage)");
          } else {
            console.error("Error generating morning message:", error.message);
          }
        }
      }
    };

    runZhiIntelligence();
  }, [JSON.stringify([primaryCity, weather?.temp, trip?.flow_state?.cognitive_load_status, user?.displayName, !!suggestionData])]);

  // --- Weather Logic ---
  useEffect(() => {
    if (!primaryCity || primaryCity === "Explorando") return;

    const fetchWeather = async () => {
      try {
        const coords = await geocode(primaryCity);
        if (coords) {
          const wData = await getCurrentWeather(coords.lat, coords.lng);
          setWeather(wData);
        }
      } catch (error) {
        console.error("Error in weather flow:", error);
      }
    };

    fetchWeather();
  }, [primaryCity]);

  
  // --- Magic Gaps Detection (Zhi Interventions) ---
  const [magicGapAlert, setMagicGapAlert] = useState(null);

  useEffect(() => {
    if (!stages || stages.length === 0 || trip?.status !== 'active') return;
    
    // Find gaps greater than 24h between stages
    const checkGaps = () => {
      const sortedDates = stages
        .map(s => new Date(s.date))
        .filter(d => !isNaN(d.valueOf()))
        .sort((a, b) => a - b);
      
      for (let i = 0; i < sortedDates.length - 1; i++) {
        const diffDays = (sortedDates[i+1] - sortedDates[i]) / (1000 * 60 * 60 * 24);
        if (diffDays > 1.5) { // More than a day and a half without plans
          setMagicGapAlert({
            title: 'Detecté un espacio en tu itinerario',
            message: `Parece que no tienes planes para el día ${new Date(sortedDates[i].getTime() + 86400000).toLocaleDateString('es-ES', {weekday:'long', day:'numeric'})}. Tómatelo con calma o pregúntame por ideas cercanas.`,
            date: new Date(sortedDates[i].getTime() + 86400000)
          });
          return; // Just alert the first one for now to avoid spam
        }
      }
      setMagicGapAlert(null);
    };
    checkGaps();
  }, [stages, trip?.status]);


  // Helper to get weather icon
  const getWeatherIcon = (code, isDay) => {
    if (code === undefined || code === null) return null;
    if (code === 0) return <Sun size={20} className="text-yellow-400" />;
    if (code >= 1 && code <= 3) return <Cloud size={20} className="text-white/70" />;
    if (code >= 51 && code <= 67) return <CloudRain size={20} className="text-blue-400" />;
    if (code >= 80 && code <= 82) return <CloudRain size={20} className="text-blue-300" />;
    if (code >= 95) return <CloudLightning size={20} className="text-purple-400" />;
    if (code >= 71 && code <= 77) return <CloudSnow size={20} className="text-white" />;
    return <Cloud size={20} className="text-white/50" />;
  };
  const [tripStats, setTripStats] = useState({
    currentDay: 1,
    totalDays: 1,
    phase: "Exploración",
    progress: 0
  });

  useEffect(() => {
    if (!stages || stages.length === 0) return;

    const calculateStats = () => {
      const stageDates = stages
        .map(s => {
          try {
            const [y, m, d] = s.date.split('-').map(Number);
            return new Date(y, m - 1, d);
          } catch(e) { return null; }
        })
        .filter(d => d)
        .sort((a, b) => a - b);

      if (stageDates.length === 0) return;

      const start = stageDates[0];
      const end = stageDates[stageDates.length - 1];
      const now = new Date();
      now.setHours(0, 0, 0, 0);

      const dayInMs = 24 * 60 * 60 * 1000;
      const total = Math.round((end - start) / dayInMs) + 1;
      
      // Calculate current day (1-indexed)
      let current = Math.round((now - start) / dayInMs) + 1;
      current = Math.max(1, Math.min(current, total));

      const progress = current / total;
      
      let phase = "Inicio del viaje";
      if (progress > 0.8) phase = "Días finales";
      else if (progress > 0.6) phase = "Inmersión cultural";
      else if (progress > 0.3) phase = "Exploración plena";

      setTripStats({
        currentDay: current,
        totalDays: total,
        phase: phase,
        progress: progress
      });
    };

    calculateStats();
  }, [stages]);

  return (
    <div className="relative mx-auto min-h-screen w-full sm:max-w-xl md:max-w-2xl lg:max-w-3xl bg-[#FCFBF9] flex flex-col font-sans shadow-xl sm:border-x sm:border-[#092244]/5">
      
      {/* Header */}
      <header className="px-6 pt-8 pb-8 flex justify-between items-center text-center sm:text-left">
        <div className="flex flex-col flex-1">
          <h1 className="font-serif text-3xl sm:text-4xl text-[#092244]">Hola {user?.displayName?.split(' ')[0] || 'Viajero'}</h1>
          <p className="text-[#092244]/60 text-sm mt-1">¡Comenzamos tu aventura! Disfruta el camino.</p>
        </div>
        <div className="relative">
          <button className="w-12 h-12 rounded-full bg-white shadow-sm flex items-center justify-center text-[#092244] border border-[#092244]/5">
            <span className="material-symbols-outlined">notifications</span>
          </button>
          <span className="absolute top-3 right-3 w-2.5 h-2.5 bg-[#00E59C] border-2 border-[#FCFBF9] rounded-full"></span>
        </div>
      </header>

      {/* Main Content Scrollable Area */}
      <div className="flex-1 overflow-y-auto pb-40">
        
        
        {/* Magic Gap Alert Banner */}
        {magicGapAlert && (
          <div className="px-6 mb-3">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="bg-[#092244] border-l-4 border-[#00E59C] rounded-2xl p-4 flex gap-4 items-start shadow-lg"
            >
              <div className="text-[#00E59C] mt-1">
                <Sparkles size={24} />
              </div>
              <div className="flex-1">
                <p className="text-[10px] font-black uppercase tracking-widest text-[#00E59C] mb-1">{magicGapAlert.title}</p>
                <p className="text-sm text-white/90 leading-snug">{magicGapAlert.message}</p>
                <button 
                   onClick={() => {
                    setAiInitialQuery(`Sugéreme actividades para el ${magicGapAlert?.date ? magicGapAlert.date.toLocaleDateString('es-ES', {weekday:'long', day:'numeric'}) : 'día libre'} en ${trip?.destination || 'mi destino actual'}.`);
                    setIsAIPanelOpen(true);
                  }}
                  className="mt-3 text-xs font-bold bg-white/10 hover:bg-white/20 text-white px-3 py-1.5 rounded-full transition-colors"
                >
                  Explorar ideas con Zhi
                </button>
              </div>
            </motion.div>
          </div>
        )}


        {/* Next Activity Countdown Panel */}
        {nextActivity && (
          <div className="px-6 mb-2">
            <motion.div 
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-[#00E59C]/10 border border-[#00E59C]/20 rounded-3xl p-5 flex items-center justify-between shadow-sm relative overflow-hidden"
            >
              <div className="flex items-center gap-4 relative z-10">
                <div className="w-12 h-12 rounded-2xl bg-[#00E59C] flex items-center justify-center text-[#092244] shadow-lg shadow-[#00E59C]/20">
                  {nextActivity.type === 'flight' ? <Plane size={24} /> : 
                   nextActivity.type === 'hotel' ? <Building size={24} /> : <Calendar size={24} />}
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#092244]/40 mb-0.5">Siguiente actividad</p>
                  <p className="font-bold text-[#092244] text-[16px] leading-tight truncate max-w-[180px]">
                    {nextActivity.type === 'flight' ? `Vuelo ${nextActivity.details?.flightNumber || nextActivity.title}` : 
                     nextActivity.type === 'hotel' ? `Check-in ${nextActivity.details?.hotelName || nextActivity.title}` : 
                     (nextActivity.title || nextActivity.city)}
                  </p>
                </div>
              </div>
              <div className="text-right relative z-10">
                <p className="text-[10px] font-black uppercase tracking-[0.2em] text-[#092244]/40 mb-0.5">
                  {timeLeft.includes('d') ? 'Faltan' : 'Hoy'}
                </p>
                  <span className="text-[11px] font-bold text-[#092244]/70 tracking-wide uppercase">{timeLeft}</span>

              </div>

              {/* Decorative accent */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#00E59C]/5 rounded-full -mr-16 -mt-16 blur-3xl"></div>
            </motion.div>
          </div>
        )}

        {/* Active Trip Section */}
        <div className="px-6 py-4 flex flex-col gap-5">
          {/* Main Hero Card (Unified with Zhi Suggestion) */}
          <div className="relative w-full rounded-[2.5rem] overflow-hidden shadow-xl border border-white/10 shrink-0 bg-[#092244] flex flex-col min-h-[340px]">
             {/* Background Image */}
             <div 
               className="absolute inset-0 bg-cover bg-center transition-transform duration-1000 group-hover:scale-105" 
               style={{ 
                 backgroundImage: `url('${trip?.photoUrl || "https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?q=80&w=2070&auto=format&fit=crop"}')`
               }}
             ></div>
             {/* Soft Dark Blue Atmosphere Overlay */}
             <div className="absolute inset-0 bg-[#092244]/60 backdrop-blur-[2px] pointer-events-none"></div>
             
             {/* Top Section: Trip Context */}
             <div className="relative flex-1 p-8 flex flex-col justify-center">
               <div className="flex items-center gap-3 mb-3">
                 <span className="inline-block px-4 py-1.5 bg-[#092244]/40 text-white/80 text-[10px] font-black tracking-widest uppercase rounded-full border border-white/20 backdrop-blur-md">Viaje en curso</span>
                 {weather && (
                   <div className="flex items-center gap-1.5 px-3 py-1.5 bg-black/30 backdrop-blur-md rounded-full border border-white/10 whitespace-nowrap">
                     {getWeatherIcon(weather.condition, weather.isDay)}
                     <span className="text-white font-bold text-sm">{weather.temp}°C</span>
                   </div>
                 )}
               </div>
               
               {/* Trip Route Display */}
               {trip?.cities && trip.cities.length > 0 && (
                 <div className="flex items-center gap-2 mb-1 group/route cursor-pointer">
                   <p className="text-white/70 font-medium text-[13px] tracking-wide flex items-center gap-1.5 capitalize">
                     Ruta: {trip.cities.join(' → ')}
                   </p>
                 </div>
               )}
               
               <p className="text-[#00E59C] text-[10px] font-black tracking-widest uppercase mb-1">Ahora estás en</p>
               <h2 className="text-white font-serif text-[48px] leading-none capitalize mb-2">
                 {primaryCity}
               </h2>
             </div>

             {/* Subtle Horizontal Divider */}
             <div className="relative h-px w-full bg-white/10"></div>

             {/* Bottom Section: Zhi Suggestion */}
             <div 
                onClick={() => {
                  if (suggestionData) {
                    sessionStorage.setItem("zhi_explore_suggestion", JSON.stringify(suggestionData));
                    router.push("/explore/suggestion");
                  }
                }}
               className="relative bg-white/5 backdrop-blur-md p-6 flex flex-col gap-1 transition-colors hover:bg-white/10 cursor-pointer group"
             >
               <div className="flex items-center gap-2 mb-1">
                 <span className="text-[#00E59C] text-sm">✨</span>
                 <span className="text-[10px] font-bold tracking-widest uppercase text-white/60">Sugerencia de Zhi</span>
               </div>
               <p className="text-white/90 text-[15px] leading-relaxed font-medium">
                  {morningMessage || suggestionData?.short_suggestion || (new Date().getHours() < 12 ? "Empieza tu día con aromas dulces y café fresco." : new Date().getHours() < 18 ? "Es el momento perfecto para una experiencia local única." : "Termina el día con una cena inolvidable en un rincón especial.")}
               </p>
               <div className="text-[#00E59C] font-bold text-[11px] uppercase tracking-wider flex items-center gap-1 mt-1 w-fit group-hover:text-white transition-colors">
                 Explorar sugerencia <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
               </div>
             </div>
          </div>
        </div>


        {/* Main Navigation Actions */}
        <div className="px-8 py-8 flex flex-col gap-6">
          <h3 className="text-[#092244]/40 text-[10px] font-black uppercase tracking-[0.2em] mb-2 px-1">Acciones Rápidas</h3>
          
          <button 
            onClick={onShowItinerary}
            className="group flex items-center justify-between w-full py-2 transition-all active:scale-[0.98]"
          >
            <div className="flex items-center gap-5">
              <div className="w-10 h-10 flex items-center justify-center text-[#092244] group-hover:text-[#00E59C] group-hover:translate-x-0.5 transition-all duration-300">
                <Calendar size={24} strokeWidth={1.5} />
              </div>
              <div className="text-left">
                <span className="block text-[#092244] font-serif text-lg leading-tight group-hover:text-[#00E59C] transition-colors">Mi itinerario</span>
                <span className="text-[10px] text-[#092244]/40 font-bold uppercase tracking-widest mt-0.5 block">Ver planes detallados</span>
              </div>
            </div>
            <ChevronRight size={18} className="text-[#092244]/20 group-hover:text-[#00E59C] group-hover:translate-x-1 transition-all" />
          </button>

          <button 
            onClick={() => router.push('/explore/nearby')}
            className="group flex items-center justify-between w-full py-2 transition-all active:scale-[0.98]"
          >
            <div className="flex items-center gap-5">
              <div className="w-10 h-10 flex items-center justify-center text-[#092244] group-hover:text-[#00E59C] group-hover:rotate-12 transition-all duration-300">
                <Map size={24} strokeWidth={1.5} />
              </div>
              <div className="text-left">
                <span className="block text-[#092244] font-serif text-lg leading-tight group-hover:text-[#00E59C] transition-colors">Mapa interactivo</span>
                <span className="text-[10px] text-[#092244]/40 font-bold uppercase tracking-widest mt-0.5 block">Explorar sitios cercanos</span>
              </div>
            </div>
            <ChevronRight size={18} className="text-[#092244]/20 group-hover:text-[#00E59C] group-hover:translate-x-1 transition-all" />
          </button>

          <div className="h-px w-full bg-[#092244]/5 ml-14" />

          <button 
            onClick={() => router.push('/vault')}
            className="group flex items-center justify-between w-full py-2 transition-all active:scale-[0.98]"
          >
            <div className="flex items-center gap-5">
              <div className="w-10 h-10 flex items-center justify-center text-[#092244] group-hover:text-[#00E59C] group-hover:translate-x-0.5 transition-all duration-300">
                <FolderClosed size={24} strokeWidth={1.5} />
              </div>
              <div className="text-left">
                <span className="block text-[#092244] font-serif text-lg leading-tight group-hover:text-[#00E59C] transition-colors">Bóveda de documentos</span>
                <span className="block text-[#092244]/40 text-xs mt-0.5 font-medium italic">tickets y reservas</span>
              </div>
            </div>
            <ChevronRight size={18} className="text-[#092244]/20 group-hover:text-[#00E59C] transition-colors" />
          </button>

        </div>

        {/* Smart Alerts Section */}
        <section className="px-8 mt-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3 p-4 bg-amber-50 rounded-[24px] border border-amber-100 shadow-sm shadow-amber-900/5">
              <div className="size-10 rounded-full bg-amber-100 flex items-center justify-center text-amber-600">
                 <Clock size={20} />
              </div>
              <div>
                <p className="text-[10px] font-black uppercase tracking-widest text-amber-600/60 mb-0.5">Alerta Inteligente</p>
                <p className="text-sm font-bold text-[#092244]">Check-in disponible pronto</p>
              </div>
            </div>
          </div>
        </section>

        {/* Trip Status Narrative Section */}
        <section className="px-8 mt-10">
          <h3 className="text-[#092244]/40 text-[10px] font-black uppercase tracking-[0.2em] mb-4">Estado del viaje</h3>
          <div className="bg-white rounded-[28px] p-6 border border-[#092244]/5 shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-4">
               <div className="size-12 rounded-full bg-[#152D4A] flex items-center justify-center text-white">
                  <Compass size={24} />
               </div>
               <div>
                  <p className="text-lg font-bold text-[#092244] leading-tight">Día {tripStats.currentDay} de {tripStats.totalDays}</p>
                  <p className="text-xs text-[#092244]/50 font-medium">Fase: {tripStats.phase}</p>
               </div>
            </div>
            <div className="h-10 w-px bg-[#092244]/5"></div>
            <div className="text-right">
               <p className="text-xs font-black text-[#00E59C] uppercase tracking-wider">{primaryCity.split(',')[0]}</p>
               <p className="text-[10px] text-[#092244]/40 font-bold">{primaryCountry.toUpperCase() || 'VIAJE'}</p>
            </div>
          </div>
        </section>

        {/* Descubrimientos Cercanos Section */}
        <section className="px-8 mt-12 pb-10">
          <div className="flex justify-between items-end mb-6">
            <div>
              <p className="text-[#00E59C] text-[10px] font-black uppercase tracking-[0.2em] mb-1">Zhi Localiza • GPS</p>
              <h3 className="font-serif text-2xl text-[#092244] tracking-tight">Cerca de ti</h3>
            </div>
            <button 
               onClick={() => router.push('/explore/nearby')}
               className="text-[#092244]/40 text-[10px] font-black uppercase tracking-[0.2em] pb-1 border-b border-[#092244]/10 transition-all hover:text-[#092244]"
            >
              Ver mapa
            </button>
          </div>
          
          <div className="flex gap-5 overflow-x-auto pb-6 no-scrollbar snap-x">
            {nearbyDiscoveries.length > 0 ? (
              nearbyDiscoveries.map((item, idx) => (
                <div 
                  key={idx}
                  onClick={() => {
                    sessionStorage.setItem("zhi_explore_suggestion", JSON.stringify(item));
                    router.push("/explore/suggestion");
                  }}
                  className="min-w-[240px] flex flex-col gap-3 group snap-start cursor-pointer hover:scale-[1.02] transition-transform duration-300"
                >
                  <div 
                    className="h-44 w-full rounded-[18px] bg-cover bg-center shadow-[0_8px_24px_rgba(0,0,0,0.08)] border border-[#092244]/5 relative overflow-hidden" 
                    style={{ backgroundImage: `url('${item.photoUrl || "https://images.unsplash.com/photo-1543783207-ec64e4d95325?q=80&w=2070&auto=format&fit=crop"}')` }}
                  >
                     <div className="absolute inset-0 bg-gradient-to-t from-[#092244]/50 via-transparent to-transparent"></div>
                     <div className="absolute top-3 right-3 px-2 py-1 bg-white/10 backdrop-blur-md rounded-full border border-white/20 text-white text-[9px] font-bold uppercase tracking-wider">
                       {item.category}
                     </div>
                  </div>
                  <div className="px-1">
                    <h4 className="text-[#092244] font-serif font-bold text-lg tracking-tight truncate leading-tight">{item.place_name}</h4>
                    <p className="text-[#092244]/60 text-xs mt-0.5 font-medium flex items-center gap-1.5 line-clamp-1">
                      {item.short_description}
                    </p>
                  </div>
                </div>
              ))
            ) : (
              // Loading placeholders
              [1, 2, 3].map((_, i) => (
                <div key={i} className="min-w-[240px] flex flex-col gap-3 animate-pulse">
                  <div className="h-44 w-full rounded-[18px] bg-gray-200" />
                  <div className="h-6 w-3/4 bg-gray-100 rounded" />
                  <div className="h-4 w-1/2 bg-gray-50 rounded" />
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* --- NEW BOTTOM NAVIGATION (REFINED PILL DESIGN) --- */}
      <footer className="fixed bottom-8 left-1/2 -translate-x-1/2 w-full max-w-[calc(100%-3rem)] sm:max-w-[500px] z-50 pointer-events-none">
        <nav className="bg-white/90 backdrop-blur-2xl border border-white/40 px-6 py-3 flex items-center justify-between rounded-full shadow-[0_8px_32px_rgba(0,0,0,0.12)] pointer-events-auto">
          <button 
            onClick={() => router.push('/dashboard')}
            className="flex items-center justify-center w-12 h-12 text-[#00E59C] transition-all active:scale-90"
          >
            <span className="material-symbols-outlined !text-2xl font-bold">home</span>
          </button>
          
          <button 
            onClick={() => router.push('/dashboard#mis-viajes')}
            className="flex items-center justify-center w-12 h-12 text-[#092244]/40 transition-colors hover:text-[#092244] active:scale-90"
          >
            <span className="material-symbols-outlined !text-2xl font-bold">luggage</span>
          </button>
          
          {/* Central AI Action */}
          <div className="relative -top-6">
            <motion.button 
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setIsAIPanelOpen(true)}
              className="w-16 h-16 bg-[#00E59C] rounded-full pulse-zhi flex items-center justify-center text-[#092244] z-50 border-4 border-white active:scale-95 transition-shadow"
            >
              <span className="material-symbols-outlined !text-3xl font-bold">auto_awesome</span>
            </motion.button>
          </div>

          <button 
            onClick={() => router.push('/vault')}
            className="flex items-center justify-center w-12 h-12 text-[#092244]/40 transition-colors hover:text-[#092244] active:scale-90"
          >
            <span className="material-symbols-outlined !text-2xl font-bold">folder</span>
          </button>
          
          <button 
            onClick={() => router.push('/profile')}
            className="flex items-center justify-center w-12 h-12 text-[#092244]/40 transition-colors hover:text-[#092244] active:scale-90"
          >
            <span className="material-symbols-outlined !text-2xl font-bold">person</span>
          </button>
        </nav>
      </footer>

      <ChatPanel 
        isOpen={isAIPanelOpen} 
        setIsOpen={(open) => {
          setIsAIPanelOpen(open);
          if (!open) {
            setAiInitialQuery(null);
            setAiSuggestionContext(null);
          }
        }}
        tripContext={trip}
        user={user}
        hideFloatingButton={true}
        initialQuery={aiInitialQuery}
        suggestionContext={aiSuggestionContext}
      />
    </div>
  );
}


