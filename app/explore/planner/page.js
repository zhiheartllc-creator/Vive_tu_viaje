"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "../../../hooks/useAuth";
import { ArrowLeft, Sparkles, Check, ChevronRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { createPersonalProject, addTripStage, updateTrip, getTripById } from "../../../firebase/firestoreUtils";
import { AIRunPlanner } from "../../../utils/aiUtils";

export default function AIPlannerWizard() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--color-lumivi-bg)]" />}>
      <WizardContent />
    </Suspense>
  );
}

function WizardContent() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();
  const tripIdParam = searchParams.get("tripId");
  
  const [currentStep, setCurrentStep] = useState(1);
  const [isTyping, setIsTyping] = useState(false);
  const [projectId, setProjectId] = useState(null);
  const [zhiResponse, setZhiResponse] = useState({
    reply: "¡Hola! Soy Zhi. Veo que tienes planes increíbles. ¿Quieres que definamos las ciudades o prefieres que te sugiera una ruta?",
    options: [
      { label: "Sí, definamos ciudades", value: "definir_ciudades" },
      { label: "Sugiere una ruta para mí", value: "sugerir_ruta" },
      { label: "Aún no estoy seguro", value: "no_estoy_seguro" }
    ]
  });

  const [tripData, setTripData] = useState({
    name: "Nuevo Viaje",
    destinations: ["España", "Francia", "Italia"],
    cities: [],
    duration: {},
    focus: ""
  });

  // Load existing trip if param exists
  useEffect(() => {
    if (user && tripIdParam && !projectId) {
      const loadExisting = async () => {
        const existing = await getTripById(user.uid, tripIdParam);
        if (existing) {
          setProjectId(existing.id);
          setTripData(prev => ({
            ...prev,
            name: existing.name || prev.name,
            destinations: existing.cities?.length > 0 ? existing.cities : prev.destinations,
            cities: existing.cities || []
          }));
        }
      };
      loadExisting();
    }
  }, [user, tripIdParam, projectId]);

  // Handle choice
  const handleChoice = async (choiceValue) => {
    // Tactile vibration if available (PWA)
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(10);
    }

    setIsTyping(true);
    
    try {
      const chatHistory = [{ role: "ai", text: zhiResponse.reply }, { role: "user", text: choiceValue }];
      const data = await AIRunPlanner(choiceValue, tripData, chatHistory);

      if (data) {
        
        // Transition to next step logic
        setTimeout(() => {
          setZhiResponse(data);
          setCurrentStep(data.step || currentStep + 1);
          setIsTyping(false);

          // If step 1 is done and we have cities, sync with Firebase
          if (data.step === 2 && data.suggested_route) {
            handleInitialSync(data.suggested_route);
          }
        }, 600);
      }
    } catch (error) {
      console.error("Error in wizard choice:", error);
      setIsTyping(false);
    }
  };

  const handleInitialSync = async (routes) => {
    if (!user) return;
    try {
      const newProjectData = {
        name: tripData.name,
        status: "pre-planeado",
        startDate: null,
        endDate: null,
        cities: routes,
        objectives: { main: "" },
        confirmedItems: { flights: false, hotels: false, activities: false }
      };
      const id = await createPersonalProject(user.uid, newProjectData);
      setProjectId(id);
      setTripData(prev => ({ ...prev, cities: routes }));
      
      // Create stages for each city
      for (let i = 0; i < routes.length; i++) {
        await addTripStage(user.uid, id, {
          title: routes[i],
          subtitle: "Destino principal",
          type: "city",
          order: i,
          confirmed: true
        });
      }
    } catch (e) {
      console.error("Firebase sync error:", e);
    }
  };

  const finalizeTrip = async () => {
    if (!projectId || !user) return;
    try {
      await updateTrip(user.uid, projectId, {
        status: "en construcción",
        objectives: { main: tripData.focus || "Exploración asistida por Zhi" }
      });
      router.push(`/project/detail?id=${projectId}`);
    } catch (e) {
      console.error("Finalize error:", e);
    }
  };

  if (authLoading) return null;

  return (
    <div className="min-h-screen bg-[var(--color-lumivi-bg)] text-[var(--color-lumivi-primary)] flex flex-col font-sans overflow-hidden">
      
      {/* Header */}
      <header className="px-6 pt-10 pb-6 border-b border-[var(--color-lumivi-accent)]/10 bg-white/30 backdrop-blur-md relative">
        <button 
          onClick={() => projectId ? router.push(`/project/detail?id=${projectId}`) : router.push('/dashboard')}
          className="absolute left-6 top-6 flex items-center gap-2 text-[12px] font-medium text-[var(--color-lumivi-primary)]/60 hover:text-[var(--color-lumivi-primary)] transition-colors"
        >
          <ArrowLeft size={14} /> Volver
        </button>
        
        <div className="text-center mt-6">
          <h1 className="text-[18px] font-semibold tracking-tight">Vamos a diseñar tu ruta</h1>
          <div className="flex items-center justify-center gap-2 mt-1">
             <span className="text-[10px] text-[var(--color-lumivi-secondary)] uppercase tracking-widest font-medium">
               {tripData.destinations.join(" • ")}
             </span>
             <span className="w-1 h-1 rounded-full bg-[var(--color-lumivi-copper)]/40"></span>
             <span className="text-[10px] text-[var(--color-lumivi-copper)] font-bold uppercase tracking-widest">
               Pre-planeado
             </span>
          </div>
        </div>
      </header>

      {/* Main Wizard Area */}
      <main className="flex-1 flex flex-col items-center justify-center px-6 relative max-w-2xl mx-auto w-full">
        
        <AnimatePresence mode="wait">
          {!isTyping && (
            <motion.div 
              key={currentStep}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              className="w-full mb-12"
            >
              <div className="flex flex-col items-center text-center space-y-8">
                <motion.div 
                  initial={{ scale: 0.95, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.2, duration: 0.2 }}
                  className="w-12 h-12 rounded-full bg-white shadow-sm border border-[var(--color-lumivi-accent)]/20 flex items-center justify-center mb-2"
                >
                  <Sparkles size={24} className="text-[var(--color-lumivi-copper)]" />
                </motion.div>
                
                <h2 className="text-[26px] md:text-[32px] font-light leading-tight max-w-lg">
                  {zhiResponse.reply}
                </h2>

                <motion.div 
                  variants={{
                    hidden: { opacity: 0 },
                    show: {
                      opacity: 1,
                      transition: {
                        staggerChildren: 0.1
                      }
                    }
                  }}
                  initial="hidden"
                  animate="show"
                  className="w-full space-y-3 pt-6 max-w-md mx-auto"
                >
                  {currentStep < 4 ? (
                    zhiResponse.options?.map((opt, idx) => (
                      <motion.button
                        key={idx}
                        variants={{
                          hidden: { opacity: 0, y: 10 },
                          show: { opacity: 1, y: 0 }
                        }}
                        whileHover={{ 
                          scale: 1.01, 
                          boxShadow: "0 12px 20px -5px rgba(0,0,0,0.05)",
                          borderColor: "var(--color-lumivi-sand)"
                        }}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleChoice(opt.value)}
                        className="w-full bg-white/60 backdrop-blur-md border border-[var(--color-lumivi-accent)]/30 p-5 rounded-[24px] text-[16px] font-light transition-all duration-150 group flex justify-between items-center cursor-pointer"
                      >
                        {opt.label}
                        <ChevronRight size={18} className="text-[var(--color-lumivi-sand)] opacity-0 group-hover:opacity-100 transition-opacity" />
                      </motion.button>
                    ))
                  ) : (
                    <div className="space-y-8 w-full">
                       {/* Summary View for Final Step */}
                       <motion.div 
                        initial={{ opacity: 0, scale: 0.98 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.4, ease: "easeOut" }}
                        className="bg-white/60 backdrop-blur-md rounded-[28px] p-8 border border-[var(--color-lumivi-sand)]/20 shadow-sm text-left"
                       >
                          <h3 className="text-[12px] uppercase tracking-widest text-[var(--color-lumivi-sand)] font-bold mb-5">Tu ruta diseñada</h3>
                          <div className="space-y-5">
                            {tripData.cities.map((city, i) => (
                              <div key={i} className="flex justify-between items-center pb-4 border-b border-[var(--color-lumivi-accent)]/10 last:border-0 last:pb-0">
                                <span className="text-[17px] font-medium">{city}</span>
                                <span className="text-[13px] text-[var(--color-lumivi-secondary)] font-light">
                                  {zhiResponse.summary?.[city] || "A definir"}
                                </span>
                              </div>
                            ))}
                          </div>
                       </motion.div>

                       <motion.button
                        whileHover={{ scale: 1.02, boxShadow: "0 20px 25px -5px rgba(0,0,0,0.15)" }}
                        whileTap={{ scale: 0.98 }}
                        onClick={finalizeTrip}
                        className="w-full bg-[var(--color-lumivi-primary)] text-white p-6 rounded-full text-[17px] font-medium shadow-none hover:shadow-xl transition-all duration-300 flex items-center justify-center gap-3"
                      >
                        Crear estructura del viaje <Check size={20} />
                      </motion.button>
                    </div>
                  )}
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Custom Thinking Indicator */}
        <AnimatePresence>
          {isTyping && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute flex flex-col items-center gap-4 py-10"
            >
               <div className="w-10 h-10 flex items-center justify-center">
                  <Sparkles size={24} className="text-[var(--color-lumivi-copper)] animate-pulse" />
               </div>
               <p className="text-[12px] text-[var(--color-lumivi-primary)]/40 font-medium uppercase tracking-[0.25em] animate-pulse">
                 Zhi está organizando tu ruta...
               </p>
            </motion.div>
          )}
        </AnimatePresence>

      </main>

      {/* Progress Footer */}
      <footer className="px-6 py-10 flex flex-col items-center gap-4">
         <div className="flex gap-3">
            {[1, 2, 3, 4].map(s => (
              <motion.div 
                key={s} 
                className="h-1.5 rounded-full"
                animate={{ 
                  width: s === currentStep ? 32 : 6,
                  backgroundColor: s === currentStep ? "var(--color-lumivi-sand)" : "rgba(0,0,0,0.1)",
                  opacity: s === currentStep ? 1 : 0.4
                }}
                transition={{ duration: 0.3, ease: "easeInOut" }}
              ></motion.div>
            ))}
         </div>
         <p className="text-[11px] text-[var(--color-lumivi-primary)]/40 font-medium uppercase tracking-widest">
           Paso {currentStep} de 4
         </p>
      </footer>

    </div>
  );
}
