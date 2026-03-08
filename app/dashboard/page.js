"use client";

import { useAuth } from "../../hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { getUserProjects, deleteTrip, getTripStages, getAllUserDocuments, updateTrip } from "../../firebase/firestoreUtils";
import { calculateSmartRoute } from "../../utils/travelUtils";
import { 
  Plane, MapPin, Sparkles, FileText, ArrowRight, Plus, 
  Calendar, Trash2, Bell, User, House, FolderClosed, 
  Route, ChevronUp, ChevronDown, X, Compass, ChevronRight 
} from "lucide-react";
import LocationAutocomplete from "../../components/LocationAutocomplete";
import Link from "next/link";
import Image from "next/image";
import { logout } from "../../firebase/authUtils";
import { useGeolocated } from "react-geolocated";
import ChatPanel from "../../components/ChatPanel";
import NotificationPanel from "../../components/NotificationPanel";
import { motion, AnimatePresence } from "framer-motion";
import LottieAnimation from "../../components/LottieAnimation";

export default function Dashboard() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [allDocs, setAllDocs] = useState([]);
  const [isDeleting, setIsDeleting] = useState(null); // ID of the trip being deleted
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [tripToDelete, setTripToDelete] = useState(null);

  // Route edit state
  const [isEditRouteModalOpen, setIsEditRouteModalOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState(null);
  const [tempCities, setTempCities] = useState([]);
  const [currentCityInput, setCurrentCityInput] = useState("");
  const [isSavingRoute, setIsSavingRoute] = useState(false);
  const [editingCityIndex, setEditingCityIndex] = useState(null);
  const [editCityValue, setEditCityValue] = useState("");

  const { coords, isGeolocationAvailable, isGeolocationEnabled } = useGeolocated({
    positionOptions: { enableHighAccuracy: false },
    userDecisionTimeout: 5000,
  });

  const location = coords ? { latitude: coords.latitude, longitude: coords.longitude } : null;
  const activeTrips = projects.filter(p => p.status === "active" || p.status === "en curso");
  const provisionalTrips = projects.filter(p => p.status !== "active" && p.status !== "en curso");
  const currentTrip = projects.length > 0 ? projects[0] : null;

  const [isAIPanelOpen, setIsAIPanelOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [aiInitialQuery, setAiInitialQuery] = useState(null);
  const [aiSuggestionContext, setAiSuggestionContext] = useState(null);
  const [isExpandedDiscoveriesMode, setIsExpandedDiscoveriesMode] = useState(false);
  const [locationData, setLocationData] = useState({ city: "", country: "", suggestionData: null, photoUrl: null });
  const hasFetchedLocationRef = useRef(false);

  useEffect(() => {
    if (!coords || hasFetchedLocationRef.current) return;
    hasFetchedLocationRef.current = true;

    const fetchLocationDataInStages = async () => {
      try {
        const { reverseGeocode, generateLocationSuggestion, getPlacePhotoUrl } = await import('../../utils/aiUtils');

        // ── FASE 1: Ciudad + Sugerencias de Gemini (rápido, ~2-3s) ──────────
        const geoContext = await reverseGeocode(coords.latitude, coords.longitude) || {};
        const city = geoContext.city || "";
        const country = geoContext.country || "";

        let suggestionData = null;
        try {
          const hour = new Date().getHours();
          if (city) {
            suggestionData = await generateLocationSuggestion(city, country, hour);
          } else {
            suggestionData = { short_suggestion: "Hay experiencias interesantes cerca de ti." };
          }
        } catch (e) {
          console.error("Error AI suggestion:", e);
          suggestionData = {
            short_suggestion: "Descubre joyas ocultas cerca de ti.",
            place_name: "Explorando la zona",
            description: "Una oportunidad perfecta para conocer nuevos rincones.",
            alternatives: []
          };
        }

        // Mostrar tarjetas INMEDIATAMENTE con texto (sin fotos aún)
        setLocationData({ city, country, suggestionData, photoUrl: null });

        // ── FASE 2: Fotos — lazy, una a una, sin bloquear la UI ────────────
        // Foto principal de la sugerencia
        try {
          const mainQuery = suggestionData?.map_query || suggestionData?.place_name || city;
          const mainPhoto = await getPlacePhotoUrl(mainQuery);
          if (mainPhoto) {
            setLocationData(prev => ({
              ...prev,
              photoUrl: mainPhoto,
              suggestionData: prev.suggestionData
                ? { ...prev.suggestionData, photoUrl: mainPhoto }
                : prev.suggestionData
            }));
          }
        } catch (e) {
          console.warn("Foto principal no disponible:", e);
        }

        // Fotos de las alternativas — una a una para actualizar progresivamente
        if (suggestionData?.alternatives?.length > 0) {
          for (let i = 0; i < suggestionData.alternatives.length; i++) {
            const alt = suggestionData.alternatives[i];
            try {
              const altQuery = alt.map_query || alt.place_name || city;
              const altPhoto = await getPlacePhotoUrl(altQuery);
              if (altPhoto) {
                setLocationData(prev => {
                  if (!prev.suggestionData?.alternatives) return prev;
                  const updatedAlts = [...prev.suggestionData.alternatives];
                  if (updatedAlts[i]) updatedAlts[i] = { ...updatedAlts[i], photoUrl: altPhoto };
                  return {
                    ...prev,
                    suggestionData: { ...prev.suggestionData, alternatives: updatedAlts }
                  };
                });
              }
            } catch (e) {
              console.warn(`Foto alternativa ${i} no disponible:`, e);
            }
          }
        }

      } catch (error) {
        console.error("Error fetching location data:", error);
        setLocationData({ city: "Ubicación Actual", country: "", suggestionData: { short_suggestion: "Explorando posibilidades..." } });
      }
    };

    fetchLocationDataInStages();
  }, [coords]);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/");
    }
  }, [user, loading, router]);

  // Route Protection: If we have loaded projects and there are NO active trips,
  // redirect the user back to the planning dashboard for their first provisional trip (if any).
  useEffect(() => {
    if (!loadingProjects && projects.length > 0 && activeTrips.length === 0) {
      const firstPlanningTrip = provisionalTrips[0];
      if (firstPlanningTrip) {
        console.log('No active trips found. Redirecting to planning interface...');
        router.push(`/project/detail?id=${firstPlanningTrip.id}`);
      }
    }
  }, [loadingProjects, activeTrips.length, provisionalTrips, router]);

  // Handle hash scrolling after data loads
  useEffect(() => {
    if (!loadingProjects && window.location.hash === '#mis-viajes') {
      setTimeout(() => {
        const el = document.getElementById('mis-viajes');
        if (el) el.scrollIntoView({ behavior: 'smooth' });
      }, 150);
    }
  }, [loadingProjects]);

  useEffect(() => {
    const loadData = async () => {
      if (user) {
        try {
          const userProjects = await getUserProjects(user.uid);
          
          // Enriquecer proyectos con rutas inteligentes y FOTOS DINÁMICAS
          const projectsWithRoutes = await Promise.all(userProjects.map(async (p, idx) => {
            try {
              const stages = await getTripStages(user.uid, p.id);
              const { displayCities, hasNewCity } = calculateSmartRoute(p, stages);
              
              let dynamicPhotoUrl = p.photoUrl || null;

              // Si es el proyecto principal (el primero o activo), buscamos foto del "momento"
              if (idx === 0 || p.status === 'active' || p.status === 'live') {
                const now = new Date();
                // Encontrar la etapa actual o la próxima más cercana
                const sortedStages = [...stages].sort((a, b) => {
                   const dateA = a.date ? new Date(a.date) : new Date(0);
                   const dateB = b.date ? new Date(b.date) : new Date(0);
                   return dateA - dateB;
                });

                const currentOrNext = sortedStages.find(s => {
                   const sDate = s.date ? new Date(s.date) : null;
                   const sEndDate = s.endDate ? new Date(s.endDate) : sDate;
                   return sEndDate && sEndDate >= now;
                }) || sortedStages[sortedStages.length - 1];

                if (currentOrNext) {
                  const { getPlacePhotoUrl } = await import('../../utils/aiUtils');
                  const query = currentOrNext.city || currentOrNext.title || p.destination;
                  if (query) {
                    const fetchedPhoto = await getPlacePhotoUrl(query);
                    if (fetchedPhoto) dynamicPhotoUrl = fetchedPhoto;
                  }
                }
              }

              return {
                ...p,
                displayCities,
                hasNewCity,
                stages,
                dynamicPhotoUrl // Foto basada en el itinerario actual
              };
            } catch (e) {
              console.error(`Error loading stages/photo for project ${p.id}:`, e);
              return { ...p, displayCities: p.cities || [], hasNewCity: false, dynamicPhotoUrl: p.photoUrl };
            }
          }));
          
          // Sort projects: Active first, then by startDate, then by createdAt desc
          const sortedProjects = projectsWithRoutes.sort((a, b) => {
            // 1. Active status priority
            const isActiveA = a.status === 'active' || a.status === 'en curso' || a.status === 'live';
            const isActiveB = b.status === 'active' || b.status === 'en curso' || b.status === 'live';
            if (isActiveA && !isActiveB) return -1;
            if (!isActiveA && isActiveB) return 1;

            // 2. startDate proximity (nulls last)
            if (a.startDate && b.startDate) {
              const dateA = a.startDate.toDate ? a.startDate.toDate() : new Date(a.startDate);
              const dateB = b.startDate.toDate ? b.startDate.toDate() : new Date(b.startDate);
              return dateA - dateB;
            }
            if (a.startDate) return -1;
            if (b.startDate) return 1;

            // 3. createdAt desc (newest first)
            const createdA = a.createdAt?.toDate ? a.createdAt.toDate() : (a.createdAt ? new Date(a.createdAt) : new Date(0));
            const createdB = b.createdAt?.toDate ? b.createdAt.toDate() : (b.createdAt ? new Date(b.createdAt) : new Date(0));
            return createdB - createdA;
          });

          setProjects(sortedProjects);

          // Cargar todos los documentos para la vista previa de la Bóveda
          const userDocs = await getAllUserDocuments(user.uid);
          setAllDocs(userDocs);
        } catch (error) {
          console.error("Error loading projects:", error);
        } finally {
          setLoadingProjects(false);
        }
      }
    };
    loadData();
  }, [user]);

  const handleDeleteTrip = async (e, tripId) => {
    e.preventDefault();
    e.stopPropagation();
    
    if (confirm("¿Estás seguro de que deseas eliminar este viaje? Esta acción no se puede deshacer.")) {
      try {
        setIsDeleting(tripId);
        await deleteTrip(user.uid, tripId);
        setProjects(prev => prev.filter(p => p.id !== tripId));
      } catch (error) {
        console.error("Error deleting trip:", error);
        alert("Hubo un error al eliminar el viaje.");
      } finally {
        setIsDeleting(null);
      }
    }
  };

  const getTripTiming = (project, stages = []) => {
    const now = new Date();
    
    // Prioridad a las fechas de las etapas (tiquetes) si existen
    let start, end;
    
    if (stages && stages.length > 0) {
      const dates = stages
        .map(s => s.date?.toDate ? s.date.toDate() : (s.date ? new Date(s.date) : null))
        .filter(d => d && !isNaN(d.getTime()));
      
      if (dates.length > 0) {
        start = new Date(Math.min(...dates));
        end = new Date(Math.max(...dates));
      }
    }
    
    // Fallback a las fechas del proyecto si no hay etapas con fecha
    if (!start) {
      if (!project.startDate) return { label: "---", sub: "Sin fecha" };
      start = project.startDate?.toDate ? project.startDate.toDate() : new Date(project.startDate);
      end = project.endDate?.toDate ? project.endDate.toDate() : new Date(project.endDate);
    }
    
    // Duración Total
    const durationMs = end - start;
    const durationDays = Math.max(1, Math.ceil(durationMs / (1000 * 60 * 60 * 24)) + 1);
    
    // Cuenta atrás
    const diffMs = start - now;
    const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return { label: `${durationDays} días`, sub: "Empieza hoy" };
    if (diffDays < 0) {
      if (now <= end) return { label: `${durationDays} días`, sub: "En curso" };
      return { label: `${durationDays} días`, sub: "Finalizado" };
    }
    return { label: `${durationDays} días`, sub: `Falta ${diffDays} días` };
  };

  // --- ROUTE EDIT MODAL HANDLERS ---
  const handleOpenEditRoute = (e, trip) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingTrip(trip);
    setTempCities([...(trip.cities || [])]);
    setCurrentCityInput("");
    setEditingCityIndex(null);
    setEditCityValue("");
    setIsEditRouteModalOpen(true);
  };

  const handleStartEditCity = (index, value) => {
    setEditingCityIndex(index);
    setEditCityValue(value);
  };

  const handleConfirmEditCity = (index) => {
    if (editCityValue.trim()) {
      const newCities = [...tempCities];
      newCities[index] = editCityValue.trim();
      setTempCities(newCities);
    }
    setEditingCityIndex(null);
    setEditCityValue("");
  };

  const handleAddCityToRoute = (city) => {
    if (city && !tempCities.includes(city)) {
      setTempCities([...tempCities, city]);
      setCurrentCityInput("");
    }
  };

  const handleRemoveCityFromRoute = (index) => {
    setTempCities(tempCities.filter((_, i) => i !== index));
  };

  const handleMoveCity = (index, direction) => {
    const newCities = [...tempCities];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex >= 0 && targetIndex < newCities.length) {
      const [moved] = newCities.splice(index, 1);
      newCities.splice(targetIndex, 0, moved);
      setTempCities(newCities);
    }
  };

  const handleSaveRoute = async () => {
    if (!user || !editingTrip) return;
    setIsSavingRoute(true);
    try {
      await updateTrip(user.uid, editingTrip.id, { cities: tempCities });
      
      // Update local state without full reload
      setProjects(prev => prev.map(p => {
        if (p.id === editingTrip.id) {
          // Re-calculate derived data for the updated project
          const { displayCities, hasNewCity } = calculateSmartRoute({ ...p, cities: tempCities }, p.stages);
          return { ...p, cities: tempCities, displayCities, hasNewCity };
        }
        return p;
      }));
      
      setIsEditRouteModalOpen(false);
    } catch (error) {
      console.error("Error saving route:", error);
      alert("Hubo un error al guardar los cambios.");
    } finally {
      setIsSavingRoute(false);
    }
  };

  if (loading || loadingProjects) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--color-lumivi-bg)] gap-2">
      <LottieAnimation width={120} height={120} />
      <p className="text-[var(--color-lumivi-primary)] animate-pulse font-light tracking-wide">Viajando...</p>
    </div>
  );
  if (!user) return null;

  return (
    <div className="relative mx-auto min-h-screen w-full sm:max-w-xl md:max-w-2xl lg:max-w-3xl bg-[#FCFBF9] flex flex-col font-sans shadow-xl sm:border-x sm:border-[#092244]/5 select-none sm:select-auto">
      
      {/* Header */}
      <header className="px-6 pt-8 pb-8 flex justify-between items-center transition-all">
        <div className="flex flex-col">
          <h1 className="font-serif text-3xl text-[#092244]">Hola {user.displayName?.split(" ")[0] || 'Rafael'}</h1>
          <p className="text-[#092244]/60 text-[13px] mt-1 font-medium italic">Tu próximo horizonte te espera.</p>
        </div>
        <div className="relative">
          <button 
            onClick={() => setIsNotificationsOpen(true)}
            className="w-12 h-12 rounded-full bg-white shadow-sm flex items-center justify-center text-[#092244] border border-[#092244]/5 hover:bg-[#092244]/5 transition-colors"
          >
            <Bell size={20} />
          </button>
          <span className="absolute top-3.5 right-3.5 w-2.5 h-2.5 bg-[#00E59C] border-2 border-[#FCFBF9] rounded-full animate-pulse"></span>
        </div>
      </header>

      <NotificationPanel 
        isOpen={isNotificationsOpen} 
        onClose={() => setIsNotificationsOpen(false)} 
        projects={projects}
        onAction={(notif) => {
          setAiSuggestionContext({
            short_suggestion: notif.title,
            description: notif.message,
            type: notif.type
          });
          setAiInitialQuery(`Hablame sobre esta notificación: "${notif.title} - ${notif.message}"`);
          setIsAIPanelOpen(true);
        }}
      />

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto pb-40">
        
        {/* Active Trip Section */}
        <div className="px-6 py-4 flex flex-col gap-5">
          {/* Main Hero Card (Unified with Zhi Suggestion) */}
          <div className="relative w-full rounded-[2.5rem] overflow-hidden shadow-xl border border-white/10 shrink-0 bg-[#092244] flex flex-col min-h-[340px]">
            {/* Background Image */}
            <div 
              className="absolute inset-0 bg-cover bg-center transition-transform duration-1000 group-hover:scale-105" 
              style={{ 
                backgroundImage: `url('${locationData.photoUrl || currentTrip?.dynamicPhotoUrl || currentTrip?.photoUrl || "https://images.unsplash.com/photo-1549417229-aa67d3263c09?q=80&w=2070&auto=format&fit=crop"}')`
              }}
            ></div>
            {/* Soft Dark Blue Atmosphere Overlay */}
            <div className="absolute inset-0 bg-[#092244]/60 backdrop-blur-[2px] pointer-events-none"></div>
            
            {/* Top Section: Trip Context */}
            <div className="relative flex-1 p-8 flex flex-col justify-center">
              <div>
                <span className="inline-block px-4 py-1.5 bg-[#092244]/40 text-white/80 text-[10px] font-black tracking-[0.2em] uppercase rounded-full border border-white/20 backdrop-blur-md mb-3">
                  {currentTrip?.status === 'active' || currentTrip?.status === 'en curso' ? "VIAJE EN CURSO" : "PRÓXIMO DESTINO"}
                </span>
              </div>
              
              {/* Trip Route Display */}
              {currentTrip?.cities && currentTrip.cities.length > 0 && (
                 <div className="flex items-center gap-2 mb-1 group/route cursor-pointer" onClick={(e) => handleOpenEditRoute(e, currentTrip)}>
                   <p className="text-white/70 font-medium text-[13px] tracking-wide flex items-center gap-1.5 capitalize">
                     Ruta: {currentTrip.cities.join(' → ')}
                   </p>
                   <button 
                     className="text-white/30 group-hover/route:text-white transition-colors p-1"
                     title="Editar ruta"
                   >
                     <span className="material-symbols-outlined !text-[14px]">edit</span>
                   </button>
                 </div>
              )}
              
              <h2 className="text-white font-serif text-[48px] leading-none mb-2 capitalize">
                {locationData.city || currentTrip?.destination || "Explorando"}
              </h2>
            </div>

            {/* Subtle Horizontal Divider */}
            <div className="relative h-px w-full bg-white/10"></div>

            {/* Bottom Section: Zhi Suggestion */}
            <div                onClick={(e) => {
                  e.stopPropagation();
                  if (projects[0]?.suggestionData) {
                    sessionStorage.setItem("zhi_explore_suggestion", JSON.stringify(projects[0].suggestionData));
                    router.push("/explore/suggestion");
                  }
                }}

              className="relative bg-white/5 backdrop-blur-md p-6 flex flex-col gap-1 transition-colors hover:bg-white/10 cursor-pointer group"
            >
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[#00E59C] text-sm">✨</span>
                <span className="text-[10px] font-bold tracking-widest uppercase text-white/60">Zhi AI Suggestion</span>
              </div>
              <p className="text-white/90 text-[15px] leading-relaxed font-medium">
                 {locationData.suggestionData?.short_suggestion || 'Encontré una experiencia local que puede gustarte.'}
              </p>
              <div className="text-[#00E59C] font-bold text-[11px] uppercase tracking-wider flex items-center gap-1 mt-1 w-fit group-hover:text-white transition-colors">
                Ver Recomendación <ArrowRight size={14} className="group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          </div>
        </div>


        {/* Home Quick Actions Section */}
        <div className="px-8 py-8 flex flex-col gap-8">
          <div className="flex flex-col gap-6">
            <h3 className="text-[#092244]/40 text-[10px] font-black uppercase tracking-[0.2em] mb-2 px-1">Acciones</h3>
            
            <button 
              onClick={() => currentTrip && router.push(`/project/detail?id=${currentTrip.id}&showItinerary=true`)}
              className="group flex items-center justify-between w-full py-2 transition-all active:scale-[0.98]"
            >
              <div className="flex items-center gap-5">
                <div className="w-10 h-10 flex items-center justify-center text-[#092244] group-hover:text-[#00E59C] group-hover:translate-x-0.5 transition-all duration-300">
                  <Compass size={24} strokeWidth={1.5} />
                </div>
                <div className="text-left">
                  <span className="block text-[#092244] font-serif text-lg leading-tight group-hover:text-[#00E59C] transition-colors">Continúa tu itinerario</span>
                  <span className="block text-[#092244]/40 text-xs mt-0.5 font-medium italic">retoma tu planificación</span>
                </div>
              </div>
              <ChevronRight size={18} className="text-[#092244]/20 group-hover:text-[#00E59C] transition-colors" />
            </button>

            <div className="h-px w-full bg-[#092244]/5 ml-14" />

            <button 
              onClick={() => router.push('/project/new')}
              className="group flex items-center justify-between w-full py-2 transition-all active:scale-[0.98]"
            >
              <div className="flex items-center gap-5">
                <div className="w-10 h-10 flex items-center justify-center text-[#092244] group-hover:text-[#00E59C] group-hover:translate-x-0.5 transition-all duration-300">
                  <Plane size={24} strokeWidth={1.5} />
                </div>
                <div className="text-left">
                  <span className="block text-[#092244] font-serif text-lg leading-tight group-hover:text-[#00E59C] transition-colors">Crear nuevo viaje</span>
                  <span className="block text-[#092244]/40 text-xs mt-0.5 font-medium italic">comienza una nueva ruta</span>
                </div>
              </div>
              <ChevronRight size={18} className="text-[#092244]/20 group-hover:text-[#00E59C] transition-colors" />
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
                  <span className="block text-[#092244]/40 text-xs mt-0.5 font-medium italic">tickets, reservas y archivos</span>
                </div>
              </div>
              <ChevronRight size={18} className="text-[#092244]/20 group-hover:text-[#00E59C] transition-colors" />
            </button>
          </div>
        </div>

        {/* --- Next Action Task Section --- */}
        {(() => {
          const { getNextAction } = require('../../utils/travelUtils');
          const nextTask = getNextAction(currentTrip, currentTrip?.stages || []);
          if (!nextTask) return null;
          
          return (
            <div className="px-8 mt-2 mb-8">
              <h3 className="font-serif text-2xl text-[#092244] tracking-tight mb-4">Tu siguiente paso</h3>
              <div 
                onClick={() => currentTrip && router.push(`/project/detail?id=${currentTrip.id}`)}
                className="bg-white rounded-3xl p-5 shadow-sm border border-[#00E59C]/30 flex items-center justify-between cursor-pointer group hover:shadow-md hover:border-[#00E59C]/80 transition-all"
              >
                <div className="flex items-center gap-4">
                  <div className="bg-[#00E59C]/10 text-[#00E59C] p-3 rounded-2xl group-hover:bg-[#00E59C] group-hover:text-white transition-colors">
                    <span className="material-symbols-outlined !text-2xl">{nextTask.icon}</span>
                  </div>
                  <div>
                    <h4 className="text-[#092244] font-bold text-[15px]">{nextTask.title}</h4>
                    <p className="text-[#092244]/50 text-xs font-medium mt-0.5">{nextTask.subtitle}</p>
                  </div>
                </div>
                <div className="text-[#00E59C] bg-[#00E59C]/10 p-2 rounded-full group-hover:translate-x-1 transition-all">
                  <ArrowRight size={16} strokeWidth={2.5} />
                </div>
              </div>
            </div>
          );
        })()}

        {/* --- My Trips Section (Carousel) --- */}
        {projects.length > 0 && (
          <section id="mis-viajes" className="px-8 mt-4 mb-10">
            <div className="flex justify-between items-end mb-6">
              <h3 className="font-serif text-2xl text-[#092244] tracking-tight">Mis Viajes</h3>
              <span className="text-[#092244]/30 text-[10px] font-black uppercase tracking-[0.2em] pb-1">
                {projects.length} planes
              </span>
            </div>
            
            <div className="flex gap-4 overflow-x-auto pb-4 no-scrollbar snap-x">
              {projects.map((p, idx) => (
                <div 
                  key={p.id}
                  onClick={() => router.push(`/project/detail?id=${p.id}`)}
                  className={`min-w-[160px] max-w-[160px] aspect-[4/5] rounded-[2rem] p-5 flex flex-col justify-between cursor-pointer transition-all snap-start relative group/card ${
                    idx === 0 
                      ? 'bg-[#092244] text-white ring-4 ring-[#00E59C]/20 px-6' 
                      : 'bg-white border border-[#092244]/5 shadow-sm hover:shadow-md'
                  }`}
                >
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setTripToDelete(p);
                      setIsDeleteModalOpen(true);
                    }}
                    className={`absolute top-4 right-4 p-2 rounded-full opacity-0 group-hover/card:opacity-100 transition-opacity z-10 ${
                      idx === 0 ? 'bg-white/10 hover:bg-white/20 text-white/60' : 'bg-[#092244]/5 hover:bg-red-50 hover:text-red-500 text-[#092244]/40'
                    }`}
                  >
                    <Trash2 size={14} />
                  </button>

                  <div className="space-y-1">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center mb-3 ${idx === 0 ? 'bg-white/10' : 'bg-[#092244]/5 text-[#092244]'}`}>
                      <Plane size={16} />
                    </div>
                    <h4 className={`font-bold text-sm leading-tight line-clamp-2 ${idx === 0 ? 'text-white' : 'text-[#092244]'}`}>
                      {p.destination || p.name || 'Sin destino'}
                    </h4>
                  </div>
                  
                  <div className="space-y-1">
                    <p className={`text-[10px] font-medium uppercase tracking-wider ${idx === 0 ? 'text-white/40' : 'text-[#092244]/30'}`}>
                      {p.startDate ? new Date(p.startDate.toDate ? p.startDate.toDate() : p.startDate).toLocaleDateString('es-ES', { month: 'short', year: '2-digit' }) : 'Flexible'}
                    </p>
                    <div className="flex items-center gap-1">
                       <span className={`w-1.5 h-1.5 rounded-full ${p.status === 'active' || p.status === 'en curso' ? 'bg-[#00E59C]' : 'bg-gray-300'}`}></span>
                       <span className={`text-[9px] font-bold uppercase truncate ${idx === 0 ? 'text-white/60' : 'text-[#092244]/40'}`}>{p.status || 'Planeando'}</span>
                    </div>
                  </div>
                </div>
              ))}
              
              {/* Card sutil de "Crear Nuevo" al final */}
              <div 
                onClick={() => router.push('/project/new')}
                className="min-w-[160px] max-w-[160px] aspect-[4/5] rounded-[2rem] border-2 border-dashed border-[#092244]/10 flex flex-col items-center justify-center gap-3 cursor-pointer hover:border-[#00E59C]/40 hover:bg-[#00E59C]/5 transition-all snap-start group"
              >
                <div className="w-10 h-10 rounded-full bg-[#092244]/5 flex items-center justify-center text-[#092244]/30 group-hover:text-[#00E59C] group-hover:scale-110 transition-all">
                  <Plus size={20} />
                </div>
                <span className="text-[11px] font-bold text-[#092244]/40 group-hover:text-[#092244] uppercase tracking-wider">Nuevo Viaje</span>
              </div>
            </div>
          </section>
        )}

        {/* Discoveries Section */}
        <section className="px-8 mt-10">
          <div className="flex justify-between items-end mb-6">
            <h3 className="font-serif text-2xl text-[#092244] tracking-tight">Descubrimientos cercanos</h3>
            <button 
               onClick={() => {
                 const currentHour = new Date().getHours();
                 let timeContext = "hoy";
                 if (currentHour < 12) timeContext = "para desayunar o almorzar";
                 else if (currentHour >= 12 && currentHour < 17) timeContext = "para pasar la tarde";
                 else if (currentHour >= 17 && currentHour < 21) timeContext = "para cenar";
                 else timeContext = "para la vida nocturna";
                 
                 const queryText = `Zhi, dime en una sola frase muy corta y amistosa que tienes excelentes descubrimientos listos en ${locationData.city || "la ciudad actual"}, ${locationData.country || ""} ${timeContext}.`;
                 setAiInitialQuery(queryText);
                 setIsExpandedDiscoveriesMode(true);
                 setIsAIPanelOpen(true);
               }}

               className="text-[#00E59C] text-[10px] font-black uppercase tracking-[0.2em] pb-1 border-b border-[#00E59C]/20 transition-all hover:border-[#00E59C]/80"
            >
              Ver todos
            </button>
          </div>
          
          <div className="flex gap-5 overflow-x-auto pb-6 no-scrollbar snap-x">
            {locationData.suggestionData?.alternatives?.length > 0 ? (
              locationData.suggestionData.alternatives.map((alt, idx) => (
                <div 
                  key={idx} 
                  onClick={() => {
                    // Save the suggestion data to session storage before navigating
                    if (locationData.suggestionData) {
                      sessionStorage.setItem("zhi_explore_suggestion", JSON.stringify({
                        ...locationData.suggestionData,
                        ...alt,
                        // Restore alternatives so detail page can show them too
                        alternatives: locationData.suggestionData.alternatives,
                        city: locationData.city,
                        country: locationData.country,
                      }));
                    }
                    router.push(`/explore/suggestion`);
                  }}
                  className="min-w-[240px] flex flex-col gap-3 group snap-start cursor-pointer hover:scale-[1.02] transition-transform duration-300"
                >
                  <div 
                    className="h-44 w-full rounded-[18px] shadow-[0_8px_24px_rgba(0,0,0,0.08)] border border-[#092244]/5 relative overflow-hidden bg-[#092244]/5" 
                  >
                    {/* Shimmer while photo loads */}
                    {!alt.photoUrl && (
                      <div className="absolute inset-0 bg-gradient-to-r from-[#092244]/5 via-[#092244]/10 to-[#092244]/5 animate-[shimmer_1.5s_ease-in-out_infinite]" 
                        style={{ backgroundSize: '200% 100%', animation: 'shimmer 1.5s ease-in-out infinite' }}
                      />
                    )}
                    {/* Photo — fades in when ready */}
                    {alt.photoUrl && (
                      <img 
                        src={alt.photoUrl}
                        alt={alt.place_name}
                        className="w-full h-full object-cover animate-fade-in"
                        onError={e => {
                          e.target.onerror = null;
                          e.target.src = `https://images.unsplash.com/photo-1503220317375-aaad61436b1b?auto=format&fit=crop&w=800&q=80`;
                        }}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#092244]/50 via-transparent to-transparent pointer-events-none" />
                  </div>
                  <div className="px-1">
                    <h4 className="text-[#092244] font-serif font-bold text-lg tracking-tight truncate leading-tight">{alt.place_name || alt.short_suggestion}</h4>
                    <p className="text-[#092244]/60 text-xs mt-0.5 font-medium flex items-center gap-1.5"><MapPin size={12}/> {alt.description ? alt.description.substring(0, 40) + (alt.description.length > 40 ? '…' : '') : 'Sugerencia local'}</p>
                  </div>
                </div>
              ))
            ) : locationData.suggestionData && !locationData.suggestionData.alternatives?.length ? (
              // No alternatives but we have data — show a single card for the main suggestion
              <div 
                onClick={() => {
                  if (locationData.suggestionData) {
                    sessionStorage.setItem("zhi_explore_suggestion", JSON.stringify({ 
                      ...locationData.suggestionData, 
                      city: locationData.city,
                      country: locationData.country
                    }));
                    router.push('/explore/suggestion');
                  }
                }}
                className="min-w-[240px] flex flex-col gap-3 group snap-start cursor-pointer hover:scale-[1.02] transition-transform duration-300"
              >
                <div className="h-44 w-full rounded-[18px] shadow-[0_8px_24px_rgba(0,0,0,0.08)] border border-[#092244]/5 relative overflow-hidden bg-[#092244]/5">
                  {locationData.photoUrl ? (
                    <img 
                      src={locationData.photoUrl} 
                      alt="" 
                      className="w-full h-full object-cover animate-fade-in" 
                      onError={e => {
                        e.target.onerror = null;
                        e.target.src = "https://images.unsplash.com/photo-1503220317375-aaad61436b1b?auto=format&fit=crop&w=800&q=80";
                      }}
                    />
                  ) : (
                    <div className="absolute inset-0 bg-gradient-to-r from-[#092244]/5 via-[#092244]/12 to-[#092244]/5" style={{ animation: 'shimmer 1.5s ease-in-out infinite', backgroundSize: '200% 100%' }} />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-[#092244]/50 via-transparent to-transparent pointer-events-none" />
                </div>
                <div className="px-1">
                  <h4 className="text-[#092244] font-serif font-bold text-lg tracking-tight truncate leading-tight">{locationData.suggestionData.place_name || 'Explorar zona'}</h4>
                  <p className="text-[#092244]/60 text-xs mt-0.5 font-medium flex items-center gap-1.5"><MapPin size={12}/> Sugerencia local</p>
                </div>
              </div>
            ) : (
              // Pure skeleton — only shows while GPS + Gemini aún no respondieron
              <>
                {[0, 1, 2].map(i => (
                  <div key={i} className="min-w-[240px] flex flex-col gap-3 snap-start">
                    <div className="h-44 w-full rounded-[18px] bg-[#092244]/5 shadow-[0_8px_24px_rgba(0,0,0,0.08)] animate-[shimmer_1.5s_ease-in-out_infinite]" style={{ backgroundSize: '200% 100%' }} />
                    <div className="px-1 flex flex-col gap-2">
                      <div className="h-5 w-3/4 bg-[#092244]/10 rounded animate-pulse" />
                      <div className="h-3 w-1/2 bg-[#092244]/5 rounded animate-pulse" />
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        </section>
      </main>

      {/* --- NEW BOTTOM NAVIGATION (REFINED PILL DESIGN) --- */}
      <footer className="fixed bottom-8 left-1/2 -translate-x-1/2 w-full max-w-[calc(100%-3rem)] sm:max-w-[500px] z-50 pointer-events-none">
        <nav className="bg-white/80 backdrop-blur-2xl border border-white/40 px-6 py-3 flex items-center justify-between rounded-full shadow-[0_8px_32px_rgba(0,0,0,0.12)] pointer-events-auto">
          <button onClick={() => { window.scrollTo({ top: 0, behavior: 'smooth' }); router.push('/dashboard'); }} className="flex items-center justify-center w-12 h-12 text-[#00E59C] transition-all active:scale-90">
            <span className="material-symbols-outlined !text-2xl font-bold">home</span>
          </button>
          
          <button 
            onClick={() => {
              const el = document.getElementById('mis-viajes');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
              else router.push('/dashboard#mis-viajes');
            }}
            className="flex items-center justify-center w-12 h-12 text-[#092244]/40 transition-colors hover:text-[#092244] active:scale-90"
          >
            <span className="material-symbols-outlined !text-2xl font-bold">luggage</span>
          </button>
          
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

      {/* Zhi Chat Panel Overlay */}
      <ChatPanel 
        isOpen={isAIPanelOpen} 
        setIsOpen={(open) => {
          setIsAIPanelOpen(open);
          if (!open) {
            setIsExpandedDiscoveriesMode(false);
            setAiSuggestionContext(null);
          }
        }}
        tripContext={currentTrip}
        location={location}
        user={user}
        hideFloatingButton={true}
        initialQuery={aiInitialQuery}
        isExpandedDiscoveriesMode={isExpandedDiscoveriesMode}
        suggestionContext={aiSuggestionContext}
      />
      
      {/* Route Edit Modal */}
      <AnimatePresence>
        {isEditRouteModalOpen && (
           <motion.div 
             initial={{ opacity: 0 }}
             animate={{ opacity: 1 }}
             exit={{ opacity: 0 }}
             className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-md"
           >
             <div className="absolute inset-0 z-0" onClick={() => setIsEditRouteModalOpen(false)} />
             <motion.div 
               initial={{ scale: 0.9, opacity: 0, y: 20 }}
               animate={{ scale: 1, opacity: 1, y: 0 }}
               exit={{ scale: 0.9, opacity: 0, y: 20 }}
               className="bg-white rounded-[2rem] p-8 w-full max-w-lg shadow-2xl relative z-10 max-h-[90vh] overflow-y-auto no-scrollbar"
             >
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-serif text-2xl text-[#092244]">Editar Ruta</h3>
                  <button onClick={() => setIsEditRouteModalOpen(false)} className="text-[#092244]/40 hover:text-[#092244] p-2 bg-gray-50 rounded-full">
                    <X size={20} />
                  </button>
                </div>
                
                <p className="text-[#092244]/60 text-sm mb-6">
                  Modifica las ciudades de tu ruta. Puedes corregir nombres mal escritos eliminando la ciudad y volviéndola a añadir correctamente.
                </p>

                <div className="flex flex-col gap-3 mb-8">
                  {tempCities.length === 0 && (
                     <p className="text-center text-[#092244]/40 py-4 text-sm bg-gray-50 rounded-2xl italic">No hay ciudades en la ruta</p>
                  )}
                  {tempCities.map((city, idx) => (
                    <div key={`${city}-${idx}`} className="flex items-center gap-3 bg-white border border-[#092244]/10 rounded-2xl p-3 shadow-sm group">
                      <div className="w-8 h-8 rounded-full bg-[#092244]/5 flex items-center justify-center text-[#092244] font-bold text-xs">
                        {idx + 1}
                      </div>
                      
                      {editingCityIndex === idx ? (
                        <div className="flex-1 flex items-center gap-2">
                          <LocationAutocomplete 
                            value={editCityValue}
                            onChange={setEditCityValue}
                            onSelect={(val) => {
                              const newCities = [...tempCities];
                              newCities[idx] = val;
                              setTempCities(newCities);
                              setEditingCityIndex(null);
                            }}
                            placeholder="Editar ciudad..."
                            className="flex-1"
                            inputClassName="text-[16px] pb-1"
                          />
                          <button 
                            onClick={() => handleConfirmEditCity(idx)}
                            className="p-2 text-[#00E59C] hover:bg-[#00E59C]/10 rounded-full"
                          >
                            <span className="material-symbols-outlined !text-[20px]">check</span>
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="flex-1 font-medium text-[#092244] capitalize">{city}</span>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button 
                              onClick={() => handleStartEditCity(idx, city)}
                              className="p-1.5 text-[#092244]/40 hover:text-[#092244]"
                              title="Modificar"
                            >
                              <span className="material-symbols-outlined !text-[16px]">edit</span>
                            </button>
                            <button onClick={() => handleMoveCity(idx, 'up')} disabled={idx === 0} className="p-1.5 text-[#092244]/40 hover:text-[#092244] disabled:opacity-30">
                              <ChevronUp size={16} />
                            </button>
                            <button onClick={() => handleMoveCity(idx, 'down')} disabled={idx === tempCities.length - 1} className="p-1.5 text-[#092244]/40 hover:text-[#092244] disabled:opacity-30">
                              <ChevronDown size={16} />
                            </button>
                            <button onClick={() => handleRemoveCityFromRoute(idx)} className="p-1.5 text-red-400 hover:text-red-500 hover:bg-red-50 rounded-lg ml-1">
                              <Trash2 size={16} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>

                <div className="mb-8">
                  <h4 className="text-[11px] font-bold tracking-widest text-[#092244]/50 uppercase mb-3">Añadir nueva ciudad</h4>
                  <div className="flex items-center gap-2">
                    <LocationAutocomplete 
                      value={currentCityInput}
                      onChange={setCurrentCityInput}
                      onSelect={(val) => setCurrentCityInput(val)}
                      placeholder="Ej: Valencia, París..."
                      className="flex-1"
                    />
                    <button 
                      onClick={() => handleAddCityToRoute(currentCityInput)}
                      disabled={!currentCityInput}
                      className="h-12 w-12 rounded-2xl bg-[#092244] text-[#00E59C] flex items-center justify-center disabled:opacity-50 transition-transform active:scale-95"
                    >
                      <Plus size={20} />
                    </button>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button 
                    onClick={() => setIsEditRouteModalOpen(false)}
                    className="flex-1 py-4 bg-gray-100 text-[#092244]/60 rounded-2xl font-bold hover:bg-gray-200 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    onClick={handleSaveRoute} 
                    disabled={isSavingRoute || tempCities.length === 0}
                    className="flex-[2] py-4 bg-[#092244] text-[#00E59C] rounded-2xl font-bold hover:shadow-lg transition-all active:scale-[0.98] disabled:opacity-60 flex items-center justify-center gap-2"
                  >
                    {isSavingRoute ? (
                      <span className="animate-spin material-symbols-outlined">sync</span>
                    ) : (
                      "Guardar Ruta"
                    )}
                  </button>
                </div>
             </motion.div>
           </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {isDeleteModalOpen && (
           <motion.div 
             initial={{ opacity: 0 }}
             animate={{ opacity: 1 }}
             exit={{ opacity: 0 }}
             className="fixed inset-0 z-[110] flex items-center justify-center p-6 bg-black/60 backdrop-blur-md"
           >
             <div className="absolute inset-0 z-0" onClick={() => setIsDeleteModalOpen(false)} />
             <motion.div 
               initial={{ scale: 0.9, opacity: 0, y: 20 }}
               animate={{ scale: 1, opacity: 1, y: 0 }}
               exit={{ scale: 0.9, opacity: 0, y: 20 }}
               className="bg-white rounded-[2.5rem] p-10 w-full max-w-sm shadow-2xl relative z-10 text-center"
             >
                <div className="w-20 h-20 bg-red-50 text-red-500 rounded-full flex items-center justify-center mx-auto mb-6">
                  <Trash2 size={36} />
                </div>
                
                <h3 className="font-serif text-2xl text-[#092244] mb-3">¿Eliminar viaje?</h3>
                <p className="text-[#092244]/60 text-sm mb-8 leading-relaxed">
                  Estás a punto de eliminar tu viaje a <strong className="text-[#092244] underline decoration-[#00E59C]/40 underline-offset-2">{tripToDelete?.destination || tripToDelete?.name}</strong>. Esta acción no se puede deshacer.
                </p>

                <div className="flex flex-col gap-3">
                  <button 
                    onClick={async () => {
                      if (tripToDelete) {
                        try {
                          setIsDeleting(tripToDelete.id);
                          await deleteTrip(user.uid, tripToDelete.id);
                          setProjects(prev => prev.filter(p => p.id !== tripToDelete.id));
                          setIsDeleteModalOpen(false);
                          setTripToDelete(null);
                        } catch (err) {
                          console.error("Error deleting trip:", err);
                        } finally {
                          setIsDeleting(null);
                        }
                      }
                    }}
                    disabled={isDeleting !== null}
                    className="w-full py-4 bg-red-500 text-white rounded-2xl font-bold hover:bg-red-600 transition-all active:scale-[0.98] shadow-lg shadow-red-200"
                  >
                    {isDeleting ? "Eliminando..." : "Sí, eliminar viaje"}
                  </button>
                  <button 
                    onClick={() => setIsDeleteModalOpen(false)}
                    className="w-full py-4 bg-gray-50 text-[#092244]/60 rounded-2xl font-bold hover:bg-gray-100 transition-colors"
                  >
                    No, conservar viaje
                  </button>
                </div>
             </motion.div>
           </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}


