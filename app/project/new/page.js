"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "../../../hooks/useAuth";
import { createPersonalProject } from "../../../firebase/firestoreUtils";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import LocationAutocomplete from "../../../components/LocationAutocomplete";

const TRIP_TYPES = [
  { key: "turismo", label: "Turismo", emoji: "🏖️" },
  { key: "negocios", label: "Negocios", emoji: "💼" },
  { key: "descanso", label: "Descanso", emoji: "🌿" },
  { key: "aventura", label: "Aventura", emoji: "⛰️" },
  { key: "cultural", label: "Cultural", emoji: "🏛️" },
  { key: "mixto", label: "Mixto", emoji: "🔄" }
];

export default function NewProjectWizard() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [saving, setSaving] = useState(false);

  // Step 1: Destino
  const [currentCityInput, setCurrentCityInput] = useState("");
  const [cities, setCities] = useState([]);

  // Step 2: Fechas
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [noDatesDefined, setNoDatesDefined] = useState(false);

  // Step 3: Tipo
  const [selectedTypes, setSelectedTypes] = useState([]);

  // Step 4: Intención
  const [intention, setIntention] = useState("");

  if (loading) return null;
  if (!user) {
    router.push("/");
    return null;
  }

  const handleAddCity = (e) => {
    e.preventDefault();
    if (!currentCityInput.trim()) return;
    setCities([...cities, currentCityInput.trim()]);
    setCurrentCityInput("");
  };

  const handleRemoveCity = (indexToRemove) => {
    setCities(cities.filter((_, idx) => idx !== indexToRemove));
  };

  const handleToggleType = (key) => {
    setSelectedTypes(prev =>
      prev.includes(key) ? prev.filter(t => t !== key) : [...prev, key]
    );
  };

  const handleNext = () => setStep(prev => prev + 1);
  const handlePrev = () => setStep(prev => prev - 1);

  const handleSubmit = async () => {
    setSaving(true);
    try {
      // Default name based on cities or generic
      let tripName = cities.length > 0 
        ? (cities.length === 1 ? `Viaje a ${cities[0]}` : `Ruta por ${cities.length} destinos`) 
        : "Nuevo Viaje";

      const projectData = {
        name: tripName,
        cities: cities,
        // Status flexible si no hay fechas, sino pre-planeado
        status: noDatesDefined ? "flexible" : "pre-planeado", 
        type: selectedTypes,
        objectives: {
          main: intention,
          tags: selectedTypes
        },
        confirmedItems: { flights: false, hotels: false, activities: false },
      };

      if (!noDatesDefined && startDate && endDate) {
        projectData.startDate = new Date(startDate);
        projectData.endDate = new Date(endDate);
      } else {
        projectData.startDate = null;
        projectData.endDate = null;
      }

      await createPersonalProject(user.uid, projectData);
      router.push("/dashboard");
    } catch (error) {
      console.error("Error creating project:", error);
      setSaving(false);
    }
  };

  const isStep1Valid = cities.length > 0 || currentCityInput.trim() !== "";
  const isStep2Valid = noDatesDefined || (startDate !== "" && endDate !== "");
  const isStep3Valid = selectedTypes.length > 0;

  return (
    <div className="min-h-screen bg-[var(--color-lumivi-bg)] text-[var(--color-lumivi-primary)] flex flex-col selection:bg-[var(--color-lumivi-accent)] selection:text-[var(--color-lumivi-primary)]">
      
      {/* Header Minimalista */}
      <header className="px-6 py-8 flex items-center justify-between z-10">
        <div className="flex items-center gap-4">
          {step > 1 ? (
            <button 
              onClick={handlePrev} 
              className="text-[var(--color-lumivi-secondary)] hover:text-[var(--color-lumivi-primary)] transition-colors p-2 -ml-2 rounded-full hover:bg-black/5"
            >
              <ArrowLeft size={20} />
            </button>
          ) : (
            <Link 
              href="/dashboard" 
              className="text-[var(--color-lumivi-secondary)] hover:text-[var(--color-lumivi-primary)] transition-colors p-2 -ml-2 rounded-full hover:bg-black/5"
            >
              <X size={20} />
            </Link>
          )}
        </div>

        {/* Barra de progreso sutil */}
        <div className="flex gap-1.5 items-center">
          {[1, 2, 3, 4].map(s => (
            <div 
              key={s} 
              className={`h-1 rounded-full transition-all duration-500 ease-out ${
                s === step 
                  ? 'w-8 bg-[var(--color-lumivi-primary)] opacity-100' 
                  : s < step 
                    ? 'w-3 bg-[var(--color-lumivi-primary)] opacity-40' 
                    : 'w-2 bg-[var(--color-lumivi-secondary)] opacity-20'
              }`}
            />
          ))}
        </div>
      </header>

      <main className="flex-1 px-6 flex flex-col justify-center max-w-[500px] mx-auto w-full pb-32">
        <AnimatePresence mode="popLayout" initial={false}>
          
          {/* STEP 1: DESTINOS */}
          {step === 1 && (
            <motion.div
              key="step1"
              initial={{ opacity: 0, y: 15, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -15, filter: "blur(4px)" }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-12"
            >
              <h1 className="text-[36px] md:text-[42px] font-medium tracking-tight text-[var(--color-lumivi-primary)] leading-[1.1]">
                ¿A dónde te gustaría ir?
              </h1>

              <div className="space-y-6">
                <LocationAutocomplete
                  value={currentCityInput}
                  onChange={setCurrentCityInput}
                  onSelect={(location) => {
                    setCities([...cities, location]);
                    setCurrentCityInput("");
                  }}
                  placeholder="Escribe una ciudad o país"
                />

                <p className="text-[12px] text-[var(--color-lumivi-secondary)] italic font-light opacity-70 ml-1">
                  Puedes añadir varios destinos presionando <strong>Enter</strong> después de cada uno.
                </p>

                {cities.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2">
                    {cities.map((city, idx) => (
                      <div key={idx} className="bg-white border border-[var(--color-lumivi-accent)] rounded-[14px] px-5 py-2.5 flex items-center gap-3 text-[16px] shadow-sm animate-in zoom-in-95 duration-200">
                        {city}
                        <button onClick={() => handleRemoveCity(idx)} className="text-[var(--color-lumivi-secondary)] hover:text-red-400 transition-colors">
                          <X size={16} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4">
                <button
                  onClick={() => {
                    const trimmed = currentCityInput.trim();
                    if (trimmed && !cities.includes(trimmed)) {
                      setCities([...cities, trimmed]);
                      setCurrentCityInput("");
                      return; // Stay to let the user add more or then continue
                    }
                    if (cities.length > 0) handleNext();
                  }}
                  disabled={!isStep1Valid}
                  className="group flex items-center gap-2 text-[18px] font-medium text-[var(--color-lumivi-primary)] hover:opacity-70 transition-opacity disabled:opacity-30"
                >
                  Continuar 
                  <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 2: FECHAS */}
          {step === 2 && (
            <motion.div
              key="step2"
              initial={{ opacity: 0, y: 15, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -15, filter: "blur(4px)" }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-12"
            >
              <h1 className="text-[36px] md:text-[42px] font-medium tracking-tight text-[var(--color-lumivi-primary)] leading-[1.1]">
                ¿Cuándo comienza tu viaje?
              </h1>

              <div className="space-y-8">
                <div className={`grid grid-cols-2 gap-6 transition-all duration-300 ${noDatesDefined ? 'opacity-20 pointer-events-none grayscale' : 'opacity-100'}`}>
                  <div className="space-y-2">
                    <label className="text-[13px] uppercase tracking-wider font-semibold text-[var(--color-lumivi-secondary)]">Inicio</label>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => { setStartDate(e.target.value); setNoDatesDefined(false); }}
                      className="w-full bg-transparent border-b-2 border-[var(--color-lumivi-accent)] pb-3 text-[20px] font-light text-[var(--color-lumivi-primary)] focus:outline-none focus:border-[var(--color-lumivi-primary)] transition-colors"
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[13px] uppercase tracking-wider font-semibold text-[var(--color-lumivi-secondary)]">Fin</label>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => { setEndDate(e.target.value); setNoDatesDefined(false); }}
                      className="w-full bg-transparent border-b-2 border-[var(--color-lumivi-accent)] pb-3 text-[20px] font-light text-[var(--color-lumivi-primary)] focus:outline-none focus:border-[var(--color-lumivi-primary)] transition-colors"
                    />
                  </div>
                </div>

                <div className="pt-2">
                  <button 
                    onClick={() => {
                      setNoDatesDefined(!noDatesDefined);
                      if (!noDatesDefined) {
                        setStartDate("");
                        setEndDate("");
                      }
                    }}
                    className={`flex items-center gap-3 py-2 px-1 text-[16px] transition-colors ${
                      noDatesDefined ? 'text-[var(--color-lumivi-primary)] font-medium' : 'text-[var(--color-lumivi-secondary)] hover:text-[var(--color-lumivi-primary)]'
                    }`}
                  >
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${noDatesDefined ? 'border-[var(--color-lumivi-primary)]' : 'border-[var(--color-lumivi-accent)]'}`}>
                      {noDatesDefined && <div className="w-2.5 h-2.5 rounded-full bg-[var(--color-lumivi-primary)]" />}
                    </div>
                    Aún no lo tengo definido
                  </button>
                </div>
              </div>

              <div className="pt-4">
                <button
                  onClick={handleNext}
                  disabled={!isStep2Valid}
                  className="group flex items-center gap-2 text-[18px] font-medium text-[var(--color-lumivi-primary)] hover:opacity-70 transition-opacity disabled:opacity-30"
                >
                  Continuar 
                  <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 3: TIPO DE VIAJE */}
          {step === 3 && (
            <motion.div
              key="step3"
              initial={{ opacity: 0, y: 15, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -15, filter: "blur(4px)" }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-12"
            >
              <h1 className="text-[36px] md:text-[42px] font-medium tracking-tight text-[var(--color-lumivi-primary)] leading-[1.1]">
                ¿Qué tipo de viaje será?
              </h1>

              <div className="flex flex-wrap gap-4">
                {TRIP_TYPES.map(type => {
                  const isSelected = selectedTypes.includes(type.key);
                  return (
                    <button
                      key={type.key}
                      onClick={() => handleToggleType(type.key)}
                      className={`flex items-center gap-3 px-6 py-4 rounded-[20px] transition-all duration-300 ${
                        isSelected 
                          ? 'bg-[var(--color-lumivi-primary)] text-[var(--color-lumivi-bg)] scale-105 shadow-md' 
                          : 'bg-white border text-[var(--color-lumivi-primary)] border-[var(--color-lumivi-accent)]/60 hover:border-[var(--color-lumivi-primary)]/40 hover:bg-[var(--color-lumivi-accent)]/10'
                      }`}
                    >
                      <span className="text-2xl grayscale">{type.emoji}</span>
                      <span className="text-[17px] font-medium">{type.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="pt-4">
                <button
                  onClick={handleNext}
                  disabled={!isStep3Valid}
                  className="group flex items-center gap-2 text-[18px] font-medium text-[var(--color-lumivi-primary)] hover:opacity-70 transition-opacity disabled:opacity-30"
                >
                  Continuar 
                  <ArrowRight size={20} className="group-hover:translate-x-1 transition-transform" />
                </button>
              </div>
            </motion.div>
          )}

          {/* STEP 4: INTENCIÓN / OBJETIVO */}
          {step === 4 && (
            <motion.div
              key="step4"
              initial={{ opacity: 0, y: 15, filter: "blur(4px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: -15, filter: "blur(4px)" }}
              transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
              className="space-y-12"
            >
               <div className="space-y-4">
                <h1 className="text-[36px] md:text-[42px] font-medium tracking-tight text-[var(--color-lumivi-primary)] leading-[1.1]">
                  ¿Qué esperas vivir en este viaje?
                </h1>
                <p className="text-[17px] text-[var(--color-lumivi-secondary)]">
                  Puedes escribir lo que sientas, o seleccionar sugerencias.
                </p>
              </div>

              <div className="space-y-6">
                <textarea
                  value={intention}
                  onChange={(e) => setIntention(e.target.value)}
                  placeholder="Escucha tu interior..."
                  className="w-full bg-transparent border-b-2 border-[var(--color-lumivi-accent)] pb-4 min-h-[50px] focus:outline-none focus:border-[var(--color-lumivi-primary)] transition-colors resize-none text-[22px] md:text-[26px] font-light leading-snug placeholder-[var(--color-lumivi-secondary)]/30"
                />

                <div className="flex flex-wrap gap-3">
                  {[
                    "Desconectar", 
                    "Explorar nuevas culturas", 
                    "Cerrar un ciclo", 
                    "Reconectar conmigo"
                  ].map(idea => (
                    <button 
                      key={idea}
                      onClick={() => setIntention(Boolean(intention) ? `${intention} ${idea}` : idea)}
                      className="text-[14px] bg-white border border-[var(--color-lumivi-accent)] text-[var(--color-lumivi-secondary)] hover:text-[var(--color-lumivi-primary)] hover:border-[var(--color-lumivi-primary)]/50 px-5 py-2.5 rounded-[14px] transition-all"
                    >
                      {idea}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-8">
                <button
                  onClick={handleSubmit}
                  disabled={saving}
                  className="w-full bg-[var(--color-lumivi-primary)] text-[var(--color-lumivi-bg)] py-5 rounded-[24px] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-50 text-[18px] font-medium shadow-sm hover:shadow-md"
                >
                  {saving ? "Creando espacio..." : "Trazar viaje"}
                </button>
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </main>
    </div>
  );
}
