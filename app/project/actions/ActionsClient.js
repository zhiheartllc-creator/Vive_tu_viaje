"use client";

import { useAuth } from "../../../hooks/useAuth";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, Suspense } from "react";
import { 
  getTripById, 
  getTripStages, 
  getTripDocuments,
  uploadDocument
} from "../../../firebase/firestoreUtils";
import { calculateSmartRoute, normalizeString } from "../../../utils/travelUtils";
import { motion, AnimatePresence } from "framer-motion";
import { 
  ArrowLeft, Check, Sparkles, Plane, Building, Ticket, ShieldCheck, Search, BedDouble, Plus, X, MapPin, ArrowRight
} from "lucide-react";
import AddFlightByPNR from "../../../components/AddFlightByPNR";
import FlightConfirmationForm from "../../../components/FlightConfirmationForm";
import SegmentsConfirmModal from "../../../components/SegmentsConfirmModal";

function ActionsClient() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tripId = searchParams.get("id");

  const [trip, setTrip] = useState(null);
  const [stages, setStages] = useState([]);
  const [docs, setDocs] = useState([]);
  const [loadingData, setLoadingData] = useState(true);

  // Modals / State for actions
  const [showPNRModal, setShowPNRModal] = useState(false);
  const [showNewStage, setShowNewStage] = useState(false);
  const [newStageCity, setNewStageCity] = useState("");
  const [extractedData, setExtractedData] = useState(null);
  const [extractedSegments, setExtractedSegments] = useState(null);
  const [isExtracting, setIsExtracting] = useState(false);

  useEffect(() => {
    if (!user || !tripId) return;
    const fetchData = async () => {
      try {
        const [tData, sData, dData] = await Promise.all([
          getTripById(user.uid, tripId),
          getTripStages(user.uid, tripId),
          getTripDocuments(user.uid, tripId)
        ]);
        setTrip(tData);
        setStages(sData);
        setDocs(dData);
      } catch (err) {
        console.error("Error fetching data for actions:", err);
      } finally {
        setLoadingData(false);
      }
    };
    fetchData();
  }, [user, tripId]);

  if (loading || loadingData) {
    return (
      <div className="min-h-screen bg-[var(--color-lumivi-bg)] flex items-center justify-center p-6">
        <Sparkles className="text-[var(--color-lumivi-copper)] animate-pulse" size={32} />
      </div>
    );
  }

  if (!trip) {
    return (
      <div className="min-h-screen bg-[var(--color-lumivi-bg)] p-6">
        <p>No se encontró el viaje.</p>
        <button onClick={() => router.back()} className="mt-4 text-[var(--color-lumivi-primary)] flex items-center gap-2">
          <ArrowLeft size={18} /> Volver
        </button>
      </div>
    );
  }

  const { displayCities } = calculateSmartRoute(trip, stages);
  const tasks = [];
  
  // 1. Detección de Transportes Faltantes
  for (let i = 0; i < displayCities.length - 1; i++) {
    const from = displayCities[i];
    const to = displayCities[i+1];
    const hasTransport = stages.some(s => 
       ["flight", "train", "bus"].includes(s.type) && 
       normalizeString(s.departureCity) === normalizeString(from) &&
       normalizeString(s.arrivalCity) === normalizeString(to)
    );
    tasks.push({
      id: `trans-${i}`,
      title: `Transporte ${from} → ${to}`,
      category: "Transporte",
      isDone: hasTransport,
      action: "transport",
      context: { from, to },
      description: hasTransport ? "¡Genial! Tienes el tiquete confirmado." : "Aún no tienes un tiquete registrado para este trayecto."
    });
  }

  // 2. Detección de Alojamientos
  displayCities.forEach((city, idx) => {
     const hasHotel = stages.some(s => 
       s.type === "hotel" && normalizeString(s.city || s.title) === normalizeString(city)
     );
     if (idx === 0 && displayCities.length > 1) return; 

     tasks.push({
       id: `hotel-${idx}`,
       title: `Alojamiento en ${city}`,
       category: "Hospedaje",
       isDone: hasHotel,
       action: "hotel",
       context: { city },
       description: hasHotel ? "Reserva de hotel confirmada." : "¿Dónde te quedarás? Añade tu reserva."
     });
  });

  // 3. Requisitos de Viaje
  const docRequirements = [
    { id: 'req-passport', title: "Pasaporte vigente", category: "Documentación" },
    { id: 'req-insurance', title: "Seguro de viaje", category: "Seguridad" },
    { id: 'req-checkin', title: "Check-in de vuelos", category: "Logística" }
  ];

  docRequirements.forEach(req => {
     const isDone = docs.some(d => normalizeString(d.name).includes(normalizeString(req.title)));
     tasks.push({ ...req, isDone, action: "docs", description: isDone ? "Documento verificado en el baúl." : "Asegúrate de tener este documento listo." });
  });

  const handleTaskAction = (task) => {
     if (task.isDone) return;
     switch (task.action) {
       case "transport":
         setShowPNRModal(true);
         break;
       case "hotel":
         router.push(`/project/detail?id=${tripId}`); // Por ahora redirigimos al detalle para añadir hotel o abrimos modal? 
         // El usuario pidió página aparte, quizás aquí abrimos el mismo modal de "Nueva Etapa" pero en esta página.
         setNewStageCity(task.context.city);
         setShowNewStage(true);
         break;
       case "docs":
         document.getElementById('ticket-upload-hidden')?.click();
         break;
     }
  };

  const handleTicketUpload = async (file) => {
    if (!file || !user || !tripId) return;
    setIsExtracting(true);
    try {
      await uploadDocument(user.uid, tripId, file, "documento", file.name);
      // Refresh docs
      const dData = await getTripDocuments(user.uid, tripId);
      setDocs(dData);
    } catch (err) {
      console.error("Error uploading doc:", err);
    } finally {
      setIsExtracting(false);
    }
  };

  return (
    <div className="min-h-screen bg-white pb-20 font-inter">
      <header className="px-6 pt-12 pb-6 sticky top-0 bg-white/80 backdrop-blur-md z-30 flex items-center justify-between">
         <button onClick={() => router.back()} className="w-10 h-10 flex items-center justify-center rounded-full bg-[var(--color-lumivi-bg)] text-[var(--color-lumivi-primary)]">
            <ArrowLeft size={20} />
         </button>
         <h1 className="text-lg font-semibold text-[var(--color-lumivi-primary)]">Tareas Zhi</h1>
         <div className="w-10"></div> {/* Spacer */}
      </header>

      <main className="px-6 max-w-2xl mx-auto">
        <div className="bg-gradient-to-br from-[var(--color-lumivi-primary)] to-[#152D4A] p-8 rounded-[40px] text-white shadow-2xl mb-8 relative overflow-hidden">
           <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 rounded-full -mr-24 -mt-24 blur-3xl"></div>
           <div className="relative z-10">
              <div className="flex items-center gap-3 mb-4">
                 <div className="p-2 bg-[var(--color-lumivi-copper)]/20 rounded-xl">
                    <Sparkles size={24} className="text-[var(--color-lumivi-copper)]" />
                 </div>
                 <span className="text-[12px] uppercase font-bold tracking-[0.2em] opacity-80">Asistente de Viaje</span>
              </div>
              <h2 className="text-2xl font-medium mb-2">Tu Plan de Preparación</h2>
              <p className="text-sm opacity-70 leading-relaxed font-light">Zhi ha analizado tu ruta a {trip.destination || "tu destino"} para asegurar que tengas todo listo antes de partir.</p>
           </div>
        </div>

        <div className="grid gap-4">
           {tasks.map((task, idx) => (
             <motion.div 
               key={task.id}
               initial={{ opacity: 0, y: 20 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ delay: idx * 0.05 }}
               onClick={() => handleTaskAction(task)}
               className={`p-5 rounded-3xl border transition-all ${
                 task.isDone 
                   ? "bg-gray-50 border-transparent opacity-60" 
                   : "bg-white border-[var(--color-lumivi-accent)]/20 shadow-sm cursor-pointer hover:border-[var(--color-lumivi-copper)]/30 hover:shadow-lg active:scale-[0.98]"
               }`}
             >
                <div className="flex items-start gap-5">
                   <div className={`mt-1.5 w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all ${
                     task.isDone 
                       ? "bg-green-500 border-green-500 text-white" 
                       : "border-[var(--color-lumivi-accent)] text-transparent"
                   }`}>
                      <Check size={16} strokeWidth={3} />
                   </div>
                   <div className="flex-1">
                      <div className="flex items-center justify-between mb-1.5">
                         <span className={`text-[11px] font-bold uppercase tracking-widest ${task.isDone ? "text-gray-400" : "text-[var(--color-lumivi-copper)]"}`}>
                            {task.category}
                         </span>
                      </div>
                      <h4 className={`text-[17px] font-medium leading-tight ${task.isDone ? "line-through text-gray-400 font-light" : "text-[#152D4A]"}`}>
                         {task.title}
                      </h4>
                      <p className="text-[13px] text-gray-400 mt-1 font-light italic">
                         {task.description}
                      </p>
                   </div>
                </div>
             </motion.div>
           ))}
        </div>
      </main>

      <input 
        type="file" 
        id="ticket-upload-hidden" 
        className="hidden" 
        onChange={(e) => {
          if (e.target.files?.[0]) handleTicketUpload(e.target.files[0]);
        }}
      />

      <AnimatePresence>
        {showPNRModal && (
          <AddFlightByPNR 
            tripId={tripId}
            onClose={() => setShowPNRModal(false)}
            onConfirm={(data) => {
              // En esta página, mostraríamos un éxito o recargaríamos
              setShowPNRModal(false);
              window.location.reload();
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {isExtracting && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-white/80 backdrop-blur-md"
          >
            <div className="flex flex-col items-center gap-4">
               <Sparkles size={40} className="text-[var(--color-lumivi-copper)] animate-pulse" />
               <p className="text-xs uppercase tracking-widest font-medium text-[var(--color-lumivi-primary)]">Subiendo a tu bóveda...</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showNewStage && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/20 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="w-full max-w-md bg-white rounded-[32px] p-8 shadow-2xl"
            >
               <div className="flex justify-between items-center mb-6">
                  <h3 className="text-xl font-semibold">Añadir Alojamiento</h3>
                  <button onClick={() => setShowNewStage(false)} className="text-gray-400 hover:text-black">
                     <X size={24} />
                  </button>
               </div>
               
               <p className="text-sm text-gray-500 mb-6">Vas a añadir una reserva de hotel en **{newStageCity}**.</p>
               
               <button
                 onClick={() => router.push(`/project/detail?id=${tripId}`)}
                 className="w-full bg-[var(--color-lumivi-primary)] text-white p-5 rounded-full font-medium shadow-xl flex items-center justify-center gap-2"
               >
                  Ir al itinerario para añadir detalles
                  <ArrowRight size={18} />
               </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function ActionsPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--color-lumivi-bg)]"></div>}>
      <ActionsClient />
    </Suspense>
  );
}
