"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Plus, ArrowRight, Plane } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export default function ActivationBlock({ tripId, onManualAdd, onTicketUpload }) {
  const router = useRouter();
  const [isExiting, setIsExiting] = useState(false);

  const handleStartWithZhi = () => {
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      navigator.vibrate(10);
    }
    setIsExiting(true);
    setTimeout(() => {
      router.push(`/explore/planner?tripId=${tripId}`);
    }, 200);
  };

  return (
    <AnimatePresence>
      {!isExiting && (
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.98 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="w-full bg-gradient-to-br from-[var(--color-lumivi-primary)] to-[var(--color-lumivi-primary)]/90 rounded-[32px] p-8 md:p-10 shadow-xl shadow-[var(--color-lumivi-primary)]/20 relative overflow-hidden group"
        >
          {/* Decorative patterns */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-[var(--color-lumivi-sand)]/10 rounded-full -mr-20 -mt-20 blur-3xl transition-transform group-hover:scale-110 duration-1000"></div>
          <div className="absolute bottom-0 left-0 w-48 h-48 bg-[var(--color-lumivi-copper)]/10 rounded-full -ml-20 -mb-20 blur-2xl"></div>

          <div className="relative z-10 flex flex-col items-center text-center space-y-6">
            <div className="w-16 h-16 rounded-full bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/20">
              <Sparkles size={32} className="text-[var(--color-lumivi-sand)]" />
            </div>

            <div className="space-y-2">
              <h2 className="text-[24px] md:text-[28px] font-medium text-white leading-tight">
                Tu viaje está en Modo Planificación
              </h2>
              <p className="text-[15px] md:text-[17px] text-white/70 font-light max-w-md mx-auto">
                Podemos empezar a darle forma paso a paso. Diseña tu ruta ideal hoy.
              </p>
            </div>

            <motion.div 
              variants={{
                hidden: { opacity: 0 },
                show: {
                  opacity: 1,
                  transition: {
                    staggerChildren: 0.1,
                    delayChildren: 0.2
                  }
                }
              }}
              initial="hidden"
              animate="show"
              className="flex flex-col gap-4 w-full max-w-lg pt-4"
            >
              {/* Main Ticket Action */}
              <motion.button 
                variants={{
                  hidden: { opacity: 0, y: 10 },
                  show: { opacity: 1, y: 0 }
                }}
                whileHover={{ 
                  scale: 1.02, 
                  backgroundColor: "rgba(255,255,255,0.15)",
                }}
                whileTap={{ scale: 0.98 }}
                onClick={() => document.getElementById('ticket-upload-activation')?.click()}
                className="w-full bg-white/10 backdrop-blur-md border border-white/20 text-white h-16 rounded-[20px] font-medium flex items-center justify-center gap-3 transition-all duration-150 cursor-pointer outline-none mb-2"
              >
                <div className="w-8 h-8 rounded-full bg-[var(--color-lumivi-sand)] flex items-center justify-center text-[var(--color-lumivi-primary)]">
                  <Plane size={18} />
                </div>
                <div className="text-left">
                  <p className="text-sm font-semibold">Subir ticket de avión</p>
                  <p className="text-[11px] opacity-60 font-light">Zhi activará tu viaje automáticamente</p>
                </div>
                <input 
                  type="file" 
                  id="ticket-upload-activation" 
                  className="hidden" 
                  onChange={(e) => onTicketUpload && onTicketUpload(e.target.files[0])}
                  accept=".pdf,image/*"
                />
              </motion.button>

              <div className="flex flex-col sm:flex-row gap-3">
                <motion.button 
                  variants={{
                    hidden: { opacity: 0, y: 10 },
                    show: { opacity: 1, y: 0 }
                  }}
                  whileHover={{ 
                    scale: 1.02, 
                    backgroundColor: "var(--color-lumivi-copper)"
                  }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleStartWithZhi}
                  className="flex-1 bg-[var(--color-lumivi-sand)] text-white h-14 rounded-full font-medium flex items-center justify-center gap-2 transition-all duration-150 shadow-none cursor-pointer border-none outline-none"
                >
                  Diseñar con Zhi <ArrowRight size={18} />
                </motion.button>
                
                <motion.button 
                  variants={{
                    hidden: { opacity: 0, y: 10 },
                    show: { opacity: 1, y: 0 }
                  }}
                  whileHover={{ 
                    scale: 1.02, 
                    backgroundColor: "rgba(255,255,255,0.1)"
                  }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => {
                    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(10);
                    onManualAdd();
                  }}
                  className="flex-1 bg-white/5 border border-white/10 text-white h-14 rounded-full font-medium flex items-center justify-center gap-2 transition-all duration-150 cursor-pointer outline-none"
                >
                  <Plus size={18} /> Etapa manual
                </motion.button>
              </div>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
