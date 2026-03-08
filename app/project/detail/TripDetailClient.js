"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useRef, Suspense } from "react";
import { 
  ArrowLeft, MapPin, Calendar, Plane, Plus, Home, 
  Search, Settings, Bell, Sparkles, ChevronRight, 
  LogOut, Clock, Trash2, Edit2, CheckCircle2, Building,
  X, Trash, FileText, ArrowRight
} from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { 
  getTripById as getTrip, 
  getTripStages, 
  getTripDocuments as getTripFiles, 
  addTripStage, 
  updateTrip, 
  deleteTripStage,
  updateTripStage,
  uploadDocument as addTripFile
} from "@/firebase/firestoreUtils";
import { extractFlightInfo as extractTicketData, extractHotelInfo as extractHotelData } from "@/utils/aiUtils";
import { calculateSmartRoute, calculateValidationMetrics } from "@/utils/travelUtils";
import InTripDashboard from "@/components/InTripDashboard";
import ActivationBlock from "@/components/ActivationBlock";
import FlightConfirmationForm from "@/components/FlightConfirmationForm";
import HotelConfirmationForm from "@/components/HotelConfirmationForm";
import SegmentsConfirmModal from "@/components/SegmentsConfirmModal";

// --- Sub-componentes auxiliares ---

const formatDate = (dateStr) => {
  if (!dateStr) return "";
  const date = new Date(dateStr);
  return date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
};

function TripCalendar({ stages, trip }) {
  const [currentMonth, setCurrentMonth] = useState(() => {
    if (trip?.startDate) {
      const d = new Date(trip.startDate);
      if (!isNaN(d.getTime())) return new Date(d.getFullYear(), d.getMonth(), 1);
    }
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDay, setSelectedDay] = useState(null);

  const monthLabel = currentMonth.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 0).getDate();
  const firstDayIdx = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1).getDay();

  const getDayStages = (day) => {
    const d = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), day);
    const dateStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return stages.filter(s => s.date === dateStr || (s.endDate && dateStr >= s.date && dateStr <= s.endDate));
  };

  const selectedStages = selectedDay ? getDayStages(selectedDay) : [];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-6 px-2">
        <button onClick={() => { setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() - 1, 1)); setSelectedDay(null); }} className="p-2 hover:bg-[#152D4A]/5 rounded-full transition-colors">
          <ArrowLeft size={20} className="text-[#152D4A]" />
        </button>
        <h3 className="font-bold text-[#152D4A] capitalize text-lg">{monthLabel}</h3>
        <button onClick={() => { setCurrentMonth(new Date(currentMonth.getFullYear(), currentMonth.getMonth() + 1, 1)); setSelectedDay(null); }} className="p-2 hover:bg-[#152D4A]/5 rounded-full transition-colors">
          <ChevronRight size={20} className="text-[#152D4A]" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center mb-2">
        {["D", "L", "M", "M", "J", "V", "S"].map((d, i) => (
          <span key={i} className="text-[10px] font-bold text-[#152D4A]/30 uppercase">{d}</span>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-2">
        {Array.from({ length: firstDayIdx }).map((_, i) => <div key={`empty-${i}`} className="aspect-square" />)}
        {Array.from({ length: daysInMonth }).map((_, i) => {
          const day = i + 1;
          const dayStages = getDayStages(day);
          const hasStages = dayStages.length > 0;
          const isSelected = selectedDay === day;

          return (
            <button
              key={day}
              onClick={() => setSelectedDay(isSelected ? null : day)}
              className={`aspect-square rounded-2xl flex flex-col items-center justify-center relative transition-all active:scale-90
                ${isSelected ? "bg-[#152D4A] text-white shadow-xl scale-105 z-10" : "hover:bg-[#152D4A]/5 text-[#152D4A]"}
                ${hasStages && !isSelected ? "bg-[#00E59C]/10 border-2 border-[#00E59C]/20 ring-1 ring-[#00E59C]/10" : ""}
              `}
            >
              <span className={`text-sm ${isSelected ? "font-bold" : "font-medium"}`}>{day}</span>
              {hasStages && !isSelected && <div className="absolute bottom-1.5 w-1.5 h-1.5 rounded-full bg-[#00E59C]" />}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait">
        {selectedDay && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="mt-8 pt-6 border-t border-[#152D4A]/10">
              <div className="flex items-center justify-between mb-4">
                <h4 className="font-bold text-[#152D4A] text-sm flex items-center gap-2">
                  <div className="size-2 rounded-full bg-[#00E59C]" />
                  {selectedDay} de {monthLabel}
                </h4>
              </div>
              <div className="space-y-3">
                {selectedStages.length === 0 ? (
                  <div className="p-8 rounded-[24px] bg-[#152D4A]/5 text-center">
                    <p className="text-xs text-[#152D4A]/30 italic font-light tracking-wide">No tienes planes registrados para este día</p>
                  </div>
                ) : (
                  selectedStages.map(stage => (
                    <div key={stage.id} className="p-4 rounded-[24px] bg-white border border-[#152D4A]/5 shadow-sm flex items-center gap-4 group hover:border-[#152D4A]/10 transition-all">
                      <div className={`size-10 rounded-full flex items-center justify-center shrink-0 ${stage.type === 'flight' ? 'bg-[#00E59C] text-white' : 'bg-[#152D4A] text-white'}`}>
                        {stage.type === 'flight' ? <Plane size={16} /> : stage.type === 'hotel' ? <Building size={16} /> : <MapPin size={16} />}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-bold text-[#152D4A] truncate">
                          {stage.time || "--:--"} · {stage.type === 'hotel' ? (stage.details?.hotelName || stage.title) : (stage.title || stage.city)}
                        </p>
                        <p className="text-[10px] text-[#152D4A]/40 uppercase tracking-widest font-bold mt-1">
                          {stage.type === 'flight' ? "Vuelo" : stage.type === 'hotel' ? "Alojamiento" : "Evento"}
                        </p>
                      </div>
                      <ChevronRight size={14} className="text-[#152D4A]/10 group-hover:text-[#152D4A]/30 transition-colors" />
                    </div>
                  ))
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// --- Componente Principal ---

function TripDetailContent() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tripId = searchParams.get('id');

  const [trip, setTrip] = useState(null);
  const [stages, setStages] = useState([]);
  const [files, setFiles] = useState([]);
  const [loadingTrip, setLoadingTrip] = useState(true);
  const [isReadyForDashboard, setIsReadyForDashboard] = useState(false);

  // Modal states
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [newStageCity, setNewStageCity] = useState("");
  const [newStageDate, setNewStageDate] = useState("");
  const [newStageEndDate, setNewStageEndDate] = useState("");
  const [newStageNotes, setNewStageNotes] = useState("");

  const [editingStage, setEditingStage] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDate, setEditDate] = useState("");
  const [editEndDate, setEditEndDate] = useState("");
  const [editTime, setEditTime] = useState("");
  const [editFocus, setEditFocus] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const [isAIRecommendationOpen, setIsAIRecommendationOpen] = useState(false);
  const [viewMode, setViewMode] = useState("timeline"); // timeline, calendar

  // Extraction related
  const [isExtracting, setIsExtracting] = useState(false);
  const [extractedFlight, setExtractedFlight] = useState(null);
  const [isActivating, setIsActivating] = useState(false);
  const [isAddFlightMode, setIsAddFlightMode] = useState(false);
  const [isHotelExtracting, setIsHotelExtracting] = useState(false);
  const [extractedHotel, setExtractedHotel] = useState(null);
  const [segmentsModalData, setSegmentsModalData] = useState(null);
  const [localShowItinerary, setLocalShowItinerary] = useState(false);
  const showItineraryAnyway = searchParams.get('showItinerary') === 'true' || localShowItinerary;

  // Sync route logic
  const { displayCities } = calculateSmartRoute(trip, stages);

  useEffect(() => {
    if (!loading && !user) router.push("/");
  }, [user, loading, router]);

  useEffect(() => {
    const loadTripData = async () => {
      if (user && tripId) {
        try {
          const [tripData, stagesData, filesData] = await Promise.all([
            getTrip(user.uid, tripId),
            getTripStages(user.uid, tripId),
            getTripFiles(user.uid, tripId)
          ]);

          if (!tripData) {
            router.push("/dashboard");
            return;
          }

          setTrip(tripData);
          setStages(stagesData);
          setFiles(filesData);

          // Check if it's already "live" or has enough data
          const isPlanning = ['planning', 'pre-planeado', 'flexible', 'draft'].includes(tripData.status) || !tripData.status;
          if (!isPlanning || stagesData.length > 0) {
            setIsReadyForDashboard(true);
          } else {
            setIsReadyForDashboard(false);
          }
        } catch (e) {
          console.error("Error loading trip:", e);
        } finally {
          setLoadingTrip(false);
        }
      }
    };
    loadTripData();
  }, [user, tripId, router]);

  const handleStartTrip = async () => {
    if (user && tripId) {
      try {
        await updateTrip(user.uid, tripId, { status: "live" });
        setTrip(prev => ({ ...prev, status: "live" }));
        window.scrollTo(0, 0);
      } catch (e) {
        console.error("Error starting trip:", e);
      }
    }
  };

  const handleAddStage = async () => {
    if (newStageCity.trim() && user) {
      setIsSubmitting(true);
      try {
        const order = stages.length;
        await addTripStage(user.uid, tripId, {
          city: newStageCity.trim(),
          date: newStageDate || null,
          endDate: newStageEndDate || null,
          notes: newStageNotes || "",
          status: "planificado",
          order
        });
        const updatedStages = await getTripStages(user.uid, tripId);
        setStages(updatedStages);
        setNewStageCity("");
        setNewStageDate("");
        setNewStageEndDate("");
        setNewStageNotes("");
        setIsAddModalOpen(false);
        setIsReadyForDashboard(true);
      } catch (e) {
        console.error("Error adding stage:", e);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleUpdateStage = async () => {
    if (editingStage && user) {
      setIsUpdating(true);
      try {
        const updates = {
          title: editTitle.trim() || undefined,
          city: editTitle.trim() || undefined,
          date: editDate || null,
          endDate: editEndDate || null,
          time: editTime || null,
          focus: editFocus.trim() || null
        };
        // Remove undefined keys
        Object.keys(updates).forEach(key => updates[key] === undefined && delete updates[key]);

        await updateTripStage(user.uid, tripId, editingStage.id, updates);
        setStages(prev => prev.map(s => s.id === editingStage.id ? { ...s, ...updates } : s));
        setEditingStage(null);
      } catch (e) {
        console.error("Error updating stage:", e);
      } finally {
        setIsUpdating(false);
      }
    }
  };

  const handleDeleteStage = async (id) => {
    try {
      await deleteTripStage(user.uid, tripId, id);
      setStages(prev => prev.filter(s => s.id !== id));
    } catch (e) {
      console.error("Error deleting stage:", e);
    }
  };

  const handleTicketUpload = async (file) => {
    if (file && user && tripId) {
      setIsExtracting(true);
      try {
        const extraction = await extractTicketData(file);
        const fileName = extraction?.suggestedFilename || file.name;
        // This normally uploads the file too, but we depend on the extraction result
        await addTripFile(user.uid, tripId, file, "vuelo", fileName);
        const updatedFiles = await getTripFiles(user.uid, tripId);
        setFiles(updatedFiles);

        if (extraction) {
          const clean = (val) => val && val !== "null" ? val : "";
          if (extraction.segments && Array.isArray(extraction.segments) && extraction.segments.length > 0) {
            setSegmentsModalData({
              reservationCode: clean(extraction.reservationCode),
              passengerName: clean(extraction.passengerName),
              segments: extraction.segments.map(s => ({
                ...s,
                airline: clean(s.airline),
                flightNumber: clean(s.flightNumber),
                departureCity: clean(s.departureCity),
                arrivalCity: clean(s.arrivalCity),
                originCode: clean(s.originCode),
                destinationCode: clean(s.destinationCode),
                departureDate: clean(s.departureDate),
                departureTime: clean(s.departureTime),
                arrivalDate: clean(s.arrivalDate),
                arrivalTime: clean(s.arrivalTime),
                seat: clean(s.seat),
                class: clean(s.class),
                baggage: clean(s.baggage),
                selected: true
              }))
            });
          } else {
            setExtractedFlight({
              airline: clean(extraction.airline),
              flightNumber: clean(extraction.flightNumber),
              departureCity: clean(extraction.departureCity),
              arrivalCity: clean(extraction.arrivalCity),
              originCode: clean(extraction.originCode),
              destinationCode: clean(extraction.destinationCode),
              departureDate: clean(extraction.departureDate),
              departureTime: clean(extraction.departureTime),
              arrivalDate: clean(extraction.arrivalDate),
              arrivalTime: clean(extraction.arrivalTime),
              seat: clean(extraction.seat),
              class: clean(extraction.class),
              baggage: clean(extraction.baggage),
              reservationCode: clean(extraction.reservationCode),
              fileId: fileName
            });
          }
        } else {
          // Fallback manual or error
          console.error("Extraction failed");
        }
      } catch (e) {
        console.error("Error in ticket upload:", e);
      } finally {
        setIsExtracting(false);
      }
    }
  };

  if (loading || loadingTrip) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--color-lumivi-bg)]">
        <div className="flex flex-col items-center gap-4">
          <div className="size-12 rounded-full border-4 border-[var(--color-lumivi-primary)] border-t-transparent animate-spin" />
          <p className="text-[10px] uppercase tracking-widest font-medium text-[var(--color-lumivi-primary)]/40 animate-pulse">Cargando tu viaje...</p>
        </div>
      </div>
    );
  }

  if (trip?.status === 'live' && !showItineraryAnyway) {
    return (
      <InTripDashboard 
        trip={trip} 
        user={user} 
        stages={stages} 
        onShowItinerary={() => setLocalShowItinerary(true)}
        onBackToPlanning={async () => {
          await updateTrip(user.uid, tripId, { status: "active" });
          setTrip(prev => ({ ...prev, status: "active" }));
        }} 
      />
    );
  }

  return (
    <div className="min-h-screen bg-[var(--color-lumivi-bg)] text-[var(--color-lumivi-primary)] flex flex-col items-center">
      <header className="w-full max-w-2xl px-6 py-6 flex items-center justify-between sticky top-0 bg-white/50 backdrop-blur-md z-30">
        <button 
          onClick={() => {
            if (localShowItinerary) {
              setLocalShowItinerary(false);
            } else {
              router.push("/dashboard");
            }
          }} 
          className="text-[#152D4A] p-2 -ml-2 rounded-full hover:bg-black/5 transition-colors"
        >
          <ArrowLeft size={24} />
        </button>
        <h1 className="font-serif text-2xl font-bold text-[#152D4A]">Armando tu Viaje</h1>
        <div className="flex items-center gap-2">
          <button className="text-[#152D4A] p-2 -mr-2 rounded-full hover:bg-black/5 transition-colors">
            <Settings size={24} />
          </button>
        </div>
      </header>

      <motion.main 
        className="flex-1 w-full max-w-2xl px-0 pb-40"
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      >
        {/* Progress Section */}
        <section className="px-6 mb-8">
          <div className="flex justify-between items-end mb-3">
            <div>
              <p className="text-[#152D4A]/60 text-xs font-medium uppercase tracking-widest">{trip.cities?.[0] || "Destino por definir"}</p>
              <p className="text-[#152D4A] text-lg font-semibold">Progreso del Itinerario</p>
            </div>
            <p className="text-[#152D4A] font-bold">
              {stages.filter(s => s.status === 'confirmado' || s.type === 'flight' || s.type === 'hotel').length}/{Math.max(stages.length, 5)}
              <span className="text-[#152D4A]/40 font-normal ml-1 text-sm">etapas</span>
            </p>
          </div>
          <div className="h-2 w-full bg-[#152D4A]/10 rounded-full overflow-hidden">
            <motion.div 
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, (stages.filter(s => s.status === 'confirmado' || s.type === 'flight' || s.type === 'hotel').length / Math.max(stages.length, 5)) * 100)}%` }}
              className="h-full bg-[#00E59C]"
            />
          </div>
          <div className="flex items-center justify-between mt-3">
            <p className="text-[#152D4A]/70 text-sm italic">
              "{stages.length < 3 ? "¡Comencemos a armar tu aventura!" : "¡Ya casi tienes todo listo para tu viaje!"}"
            </p>
            {trip?.status !== 'live' && (
              <button 
                onClick={handleStartTrip}
                className="bg-[#00E59C] text-[#092244] text-[10px] font-bold px-6 py-3 rounded-full shadow-lg shadow-[#00E59C]/20 hover:scale-105 transition-all flex items-center gap-2"
              >
                <Sparkles size={16} />
                COMENZAR VIAJE
              </button>
            )}
          </div>
        </section>

        {/* AI Suggestion Card */}
        <section className="px-6 mb-8">
          <div className="group relative overflow-hidden rounded-2xl bg-[#092244] p-6 shadow-xl transition-all hover:scale-[1.01] ai-glow">
            <div className="relative z-10 flex items-center justify-between gap-6">
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[#00E59C] !text-sm">auto_awesome</span>
                  <p className="text-[#00E59C]/80 text-[10px] font-bold uppercase tracking-widest">Zhi AI Suggestion</p>
                </div>
                <h3 className="text-white text-xl font-semibold leading-tight font-serif">
                  {trip.cities?.[0] || "Tu viaje"} — {stages.some(s => s.type === 'flight') ? "Logística inteligente" : "Planificación en marcha"}
                </h3>
                <p className="text-white/60 text-sm leading-relaxed max-w-[280px]">
                  {stages.some(s => s.type === 'flight') ? "Te sugiero añadir un margen de 2 horas tras tu vuelo para trámites de aduana." : "Zhi está analizando tu ruta para ofrecerte recomendaciones logísticas únicas."}
                </p>
                <button 
                  onClick={() => setIsAIRecommendationOpen(true)}
                  className="mt-4 flex w-fit items-center gap-2 rounded-full bg-[#00E59C] px-5 py-2.5 text-[#092244] font-bold text-[11px] uppercase tracking-wider hover:bg-white transition-colors"
                >
                  <span>Ver Recomendación</span>
                  <span className="material-symbols-outlined !text-sm">arrow_forward</span>
                </button>
              </div>
              <div className="absolute -bottom-6 -right-6 h-32 w-32 rounded-full bg-[#00E59C]/10 blur-2xl group-hover:bg-[#00E59C]/20 transition-all"></div>
              <div className="relative hidden sm:flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/5">
                <span className="material-symbols-outlined text-[#00E59C] !text-4xl animate-pulse">auto_awesome</span>
              </div>
            </div>
          </div>
        </section>

        {/* Tabs Control */}
        <section className="px-6 mb-6">
          <div className="flex bg-[#152D4A]/5 p-1 rounded-2xl w-fit">
            <button 
              onClick={() => setViewMode("timeline")}
              className={`px-6 py-2 rounded-xl text-sm font-semibold transition-all ${viewMode === 'timeline' ? 'bg-white text-[#152D4A] shadow-sm' : 'text-[#152D4A]/40 hover:text-[#152D4A]'}`}
            >
              Línea de tiempo
            </button>
            <button 
              onClick={() => setViewMode("calendar")}
              className={`px-6 py-2 rounded-xl text-sm font-semibold transition-all ${viewMode === 'calendar' ? 'bg-white text-[#152D4A] shadow-sm' : 'text-[#152D4A]/40 hover:text-[#152D4A]'}`}
            >
              Calendario
            </button>
          </div>
        </section>

        {/* Content Section */}
        <section className="px-6 mb-8">
          {viewMode === "timeline" ? (
            <div className="space-y-0">
              {stages.length === 0 ? (
                <div className="bg-white/50 border border-dashed border-[#152D4A]/10 rounded-3xl p-12 text-center">
                  <MapPin size={32} className="mx-auto text-[#152D4A]/20 mb-4" />
                  <p className="text-[#152D4A]/40 text-sm font-light italic">Tu línea de tiempo está esperando el primer destino...</p>
                </div>
              ) : (
                [...stages].sort((a,b) => {
                  const dateA = a.date ? new Date(a.date) : new Date(8640000000000000);
                  const dateB = b.date ? new Date(b.date) : new Date(8640000000000000);
                  if (dateA - dateB !== 0) return dateA - dateB;
                  return (a.time || "00:00").localeCompare(b.time || "00:00");
                }).map((stage, idx, arr) => {
                  const isFlight = stage.type === 'flight';
                  const isHotel = stage.type === 'hotel';
                  const isLast = idx === arr.length - 1;
                  const Icon = isFlight ? Plane : isHotel ? Building : MapPin;

                  return (
                    <div key={stage.id} className="flex gap-6 group">
                      <div className="flex flex-col items-center">
                        <div className="size-10 rounded-full bg-[#152D4A] flex items-center justify-center text-white shrink-0 group-hover:scale-110 transition-transform">
                          <Icon size={18} />
                        </div>
                        {!isLast && <div className="w-[2px] flex-grow my-2 border-l-2 border-dashed border-[#152D4A]/20" />}
                        {isLast && <div className="h-12" />}
                      </div>
                      <div className="pb-8 pt-1 flex-1">
                        <div className="flex justify-between items-start">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-[10px] uppercase font-bold tracking-widest text-[#00E59C] bg-[#00E59C]/10 px-2 py-0.5 rounded-full">
                                {stage.date ? formatDate(stage.date) : "Fecha pendiente"}
                              </span>
                              {stage.time && (
                                <span className="text-[10px] uppercase font-bold tracking-widest text-[#152D4A]/40 flex items-center gap-1">
                                  <Clock size={10} />
                                  {stage.time}
                                </span>
                              )}
                            </div>
                            <h3 className="font-bold text-[#152D4A] text-base truncate">
                              {isHotel ? (stage.details?.hotelName || stage.title || "Reserva de Hotel") : (stage.title || stage.city)}
                            </h3>
                            <p className="text-[#152D4A]/60 text-sm flex items-center gap-1 mt-0.5 truncate">
                              <MapPin size={12} className="opacity-40" />
                              {isHotel ? (stage.details?.address || stage.city) : (stage.departureCity || stage.city)}
                            </p>
                            
                            {isFlight && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {stage.details?.flightNumber && (
                                  <div className="text-[11px] font-bold text-[#152D4A] bg-[#152D4A]/5 px-3 py-1 rounded-lg flex items-center gap-2">
                                    <Plane size={12} className="text-[#00E59C]" />
                                    {stage.details.airline || "Vuelo"} {stage.details.flightNumber}
                                  </div>
                                )}
                                {stage.details?.pnr && (
                                  <div className="text-[11px] font-bold text-[#152D4A]/40 px-3 py-1 border border-[#152D4A]/10 rounded-lg flex items-center gap-2">
                                    <Bell size={12} />
                                    PNR: {stage.details.pnr}
                                  </div>
                                )}
                              </div>
                            )}

                            {isHotel && (
                              <div className="mt-3 flex flex-wrap gap-2">
                                {stage.details?.checkOutDate && (
                                  <div className="text-[11px] font-bold text-[#152D4A] bg-[#152D4A]/5 px-3 py-1 rounded-lg flex items-center gap-2">
                                    <Calendar size={12} className="text-[#00E59C]" />
                                    Hasta el {formatDate(stage.details.checkOutDate)}
                                  </div>
                                )}
                                {stage.details?.reservationCode && (
                                  <div className="text-[11px] font-bold text-[#152D4A]/40 px-3 py-1 border border-[#152D4A]/10 rounded-lg flex items-center gap-2">
                                    <Bell size={12} />
                                    Ref: {stage.details.reservationCode}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity ml-2">
                            <button onClick={() => {
                                setEditingStage(stage);
                                setEditTitle(stage.title || stage.city || "");
                                setEditDate(stage.date || "");
                                setEditEndDate(stage.endDate || "");
                                setEditTime(stage.time || "");
                                setEditFocus(stage.focus || "");
                              }} className="p-2 text-[#152D4A]/30 hover:text-[#152D4A]">
                              <Edit2 size={14} />
                            </button>
                            <button onClick={() => handleDeleteStage(stage.id)} className="p-2 text-[#152D4A]/30 hover:text-red-500">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          ) : (
            <div className="bg-white rounded-[32px] p-6 shadow-sm border border-[#152D4A]/5">
              <TripCalendar stages={stages} trip={trip} />
            </div>
          )}

          {/* Quick Add Buttons */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mt-4">
            <button 
              onClick={() => setIsAddModalOpen(true)}
              className="flex flex-col items-center justify-center gap-1 p-5 rounded-2xl bg-white border border-[#152D4A]/5 hover:bg-[#152D4A]/5 transition-all group active:scale-95"
            >
              <Plus size={20} className="text-[#152D4A] group-hover:text-[#00E59C]" />
              <span className="text-[#152D4A] text-xs font-semibold">Evento</span>
            </button>
            <button 
              onClick={() => { setIsAddFlightMode(true); document.getElementById('ticket-upload-manual-redesign')?.click(); }}
              className="flex flex-col items-center justify-center gap-1 p-5 rounded-2xl bg-white border border-[#152D4A]/5 hover:bg-[#152D4A]/5 transition-all group active:scale-95"
            >
              <Plane size={20} className="text-[#152D4A] group-hover:text-[#00E59C]" />
              <span className="text-[#152D4A] text-xs font-semibold">Vuelo</span>
            </button>
            <button 
              onClick={() => { document.getElementById('hotel-upload-manual-redesign')?.click(); }}
              className="flex flex-col items-center justify-center gap-1 p-5 rounded-2xl bg-white border border-[#152D4A]/5 hover:bg-[#152D4A]/5 transition-all group active:scale-95"
            >
              <Building size={20} className="text-[#152D4A] group-hover:text-[#00E59C]" />
              <span className="text-[#152D4A] text-xs font-semibold">Hotel</span>
            </button>
            <input type="file" id="ticket-upload-manual-redesign" className="hidden" accept=".pdf,image/*" onChange={(e) => e.target.files?.[0] && handleTicketUpload(e.target.files[0])} />
            <input type="file" id="hotel-upload-manual-redesign" className="hidden" accept=".pdf,image/*" onChange={(e) => {
              if (e.target.files?.[0]) {
                const f = e.target.files[0];
                setIsHotelExtracting(true);
                extractHotelData(f).then(h => { setExtractedHotel(h); setIsHotelExtracting(false); });
              }
            }} />
          </div>
        </section>

        {/* Activation Block (only if empty or planning) */}
        {!isReadyForDashboard && (['planning', 'draft'].includes(trip.status) || !trip.status || stages.length === 0) && (
          <ActivationBlock tripId={tripId} onManualAdd={() => setIsAddModalOpen(true)} onTicketUpload={handleTicketUpload} />
        )}
      </motion.main>

      {/* Loaders and Forms */}
      <AnimatePresence>
        {isExtracting && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-md">
            <div className="flex flex-col items-center gap-4">
              <Sparkles size={40} className="text-[var(--color-lumivi-copper)] animate-pulse" />
              <p className="text-xs uppercase tracking-[0.2em] font-medium text-[var(--color-lumivi-primary)]/50 text-center px-6">Zhi está organizando tus detalles de viaje...</p>
            </div>
          </motion.div>
        )}
        {isHotelExtracting && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-md">
            <div className="flex flex-col items-center gap-4">
              <Building size={40} className="text-[var(--color-lumivi-copper)] animate-bounce" />
              <p className="text-xs uppercase tracking-[0.2em] font-medium text-[var(--color-lumivi-primary)]/50 text-center px-6">Zhi está procesando tu reservación de hotel...</p>
            </div>
          </motion.div>
        )}
        {extractedFlight && (
          <FlightConfirmationForm 
            extractedData={extractedFlight} 
            setExtractedData={setExtractedFlight} 
            onConfirm={async () => {
              setIsActivating(true);
              const stageData = {
                title: `Vuelo ${extractedFlight.airline} ${extractedFlight.flightNumber}`,
                description: `De ${extractedFlight.departureCity} (${extractedFlight.originCode}) a ${extractedFlight.arrivalCity} (${extractedFlight.destinationCode})`,
                type: "flight",
                date: extractedFlight.departureDate,
                time: extractedFlight.departureTime,
                details: { ...extractedFlight }
              };
              await addTripStage(user.uid, tripId, stageData);
              const updatedStages = await getTripStages(user.uid, tripId);
              setStages(updatedStages);
              setExtractedFlight(null);
              setIsActivating(false);
            }} 
          />
        )}
        {segmentsModalData && (
          <SegmentsConfirmModal 
            segmentsData={segmentsModalData} 
            setSegmentsData={setSegmentsModalData} 
            onConfirm={async (segs) => {
              setIsActivating(true);
              for (const s of segs) {
                await addTripStage(user.uid, tripId, {
                  title: `Vuelo ${s.airline} ${s.flightNumber}`,
                  type: "flight",
                  date: s.departureDate,
                  time: s.departureTime,
                  details: s
                });
              }
              const updatedStages = await getTripStages(user.uid, tripId);
              setStages(updatedStages);
              setSegmentsModalData(null);
              setIsActivating(false);
            }} 
          />
        )}
        {extractedHotel && (
          <HotelConfirmationForm 
            extractedData={extractedHotel} 
            setExtractedData={setExtractedHotel} 
            onConfirm={async () => {
              setIsActivating(true);
              await addTripStage(user.uid, tripId, {
                title: extractedHotel.hotelName || "Reserva de Hotel",
                type: "hotel",
                date: extractedHotel.checkInDate,
                endDate: extractedHotel.checkOutDate,
                details: extractedHotel
              });
              const updatedStages = await getTripStages(user.uid, tripId);
              setStages(updatedStages);
              setExtractedHotel(null);
              setIsActivating(false);
            }} 
          />
        )}
      </AnimatePresence>

      {/* Add Stage Modal */}
      <AnimatePresence>
        {isAddModalOpen && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/20 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} className="w-full max-w-md bg-white rounded-[32px] p-8 shadow-2xl">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-semibold">Nueva etapa</h3>
                <button onClick={() => setIsAddModalOpen(false)} className="text-gray-400 hover:text-black">
                  <X size={24} />
                </button>
              </div>
              <div className="space-y-5">
                <div className="space-y-2">
                  <label className="text-[11px] uppercase tracking-widest font-bold text-gray-400 px-1">Destino</label>
                  <input type="text" value={newStageCity} onChange={(e) => setNewStageCity(e.target.value)} placeholder="¿A qué ciudad vas?" className="w-full bg-[var(--color-lumivi-bg)] border-none rounded-2xl p-4 text-[15px] focus:ring-2 ring-[var(--color-lumivi-sand)]/30" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[11px] uppercase tracking-widest font-bold text-gray-400 px-1">Fecha Inicio</label>
                    <input type="date" value={newStageDate} onChange={(e) => setNewStageDate(e.target.value)} className="w-full bg-[var(--color-lumivi-bg)] border-none rounded-2xl p-4 text-[15px] focus:ring-2 ring-[var(--color-lumivi-sand)]/30" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] uppercase tracking-widest font-bold text-gray-400 px-1">Fecha Fin</label>
                    <input type="date" value={newStageEndDate} onChange={(e) => setNewStageEndDate(e.target.value)} className="w-full bg-[var(--color-lumivi-bg)] border-none rounded-2xl p-4 text-[15px] focus:ring-2 ring-[var(--color-lumivi-sand)]/30" />
                  </div>
                </div>
                <button disabled={isSubmitting || !newStageCity} onClick={handleAddStage} className="w-full bg-[var(--color-lumivi-primary)] text-white p-5 rounded-full font-medium mt-4 shadow-xl shadow-[var(--color-lumivi-primary)]/20 disabled:opacity-50 flex items-center justify-center gap-2">
                  {isSubmitting ? "Añadiendo..." : "Confirmar etapa"}
                  <ArrowRight size={18} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit Stage Modal */}
      <AnimatePresence>
        {editingStage && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/20 backdrop-blur-sm">
            <motion.div initial={{ scale: 0.95, y: 20 }} animate={{ scale: 1, y: 0 }} className="w-full max-w-md bg-white rounded-[32px] p-8 shadow-2xl">
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-semibold">Editar etapa</h3>
                <button onClick={() => setEditingStage(null)} className="text-gray-400 hover:text-black">
                  <X size={24} />
                </button>
              </div>
              <div className="space-y-5">
                <div className="space-y-2">
                  <label className="text-[11px] uppercase tracking-widest font-bold text-gray-400 px-1">Título / Ciudad</label>
                  <input type="text" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} className="w-full bg-[var(--color-lumivi-bg)] border-none rounded-2xl p-4 text-[15px] focus:ring-2 ring-[var(--color-lumivi-sand)]/30" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-[11px] uppercase tracking-widest font-bold text-gray-400 px-1">Fecha</label>
                    <input type="date" value={editDate} onChange={(e) => setEditDate(e.target.value)} className="w-full bg-[var(--color-lumivi-bg)] border-none rounded-2xl p-4 text-[15px] focus:ring-2 ring-[var(--color-lumivi-sand)]/30" />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[11px] uppercase tracking-widest font-bold text-gray-400 px-1">Hora</label>
                    <input type="time" value={editTime} onChange={(e) => setEditTime(e.target.value)} className="w-full bg-[var(--color-lumivi-bg)] border-none rounded-2xl p-4 text-[15px] focus:ring-2 ring-[var(--color-lumivi-sand)]/30" />
                  </div>
                </div>
                <button disabled={isUpdating || !editTitle} onClick={handleUpdateStage} className="w-full bg-[var(--color-lumivi-primary)] text-white p-5 rounded-full font-medium mt-4 shadow-xl shadow-[var(--color-lumivi-primary)]/20 disabled:opacity-50 flex items-center justify-center gap-2">
                  {isUpdating ? "Guardando..." : "Guardar cambios"}
                  <CheckCircle2 size={18} />
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function TripDetailClient() {
  return (
    <Suspense fallback={<div className="min-h-screen flex items-center justify-center bg-[var(--color-lumivi-bg)]">...</div>}>
      <TripDetailContent />
    </Suspense>
  );
}
