"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plane, X, Check, ArrowRight, Loader2, Sparkles } from "lucide-react";

export default function SegmentsConfirmModal({ 
  segmentsData, 
  setSegmentsData, 
  onConfirm, 
  isActivating 
}) {
  const [segments, setSegments] = useState(segmentsData.segments);

  const toggleSegment = (idx) => {
    setSegments(prev => prev.map((s, i) => i === idx ? { ...s, selected: !s.selected } : s));
  };

  const selectedCount = segments.filter(s => s.selected).length;

  const handleConfirm = () => {
    onConfirm(segments.filter(s => s.selected));
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/40 backdrop-blur-sm"
    >
      <motion.div
        initial={{ y: 60, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 60, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="bg-white w-full sm:max-w-md rounded-t-[32px] sm:rounded-[32px] p-7 shadow-2xl relative overflow-hidden"
      >
        {/* Activating overlay */}
        <AnimatePresence>
          {isActivating && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/80 backdrop-blur-sm gap-4"
            >
              <motion.div
                initial={{ scale: 3, opacity: 0, rotate: -30 }}
                animate={{ scale: 1, opacity: 1, rotate: -8, transition: { type: "spring", stiffness: 260, damping: 20, delay: 0.2 } }}
                className="border-8 border-[var(--color-lumivi-primary)] text-[var(--color-lumivi-primary)] px-8 py-4 rounded-2xl font-bold text-3xl uppercase tracking-tighter bg-white shadow-2xl"
              >
                Vuelos Añadidos
              </motion.div>
              <motion.div
                className="absolute -top-2 -right-2"
                animate={{ scale: [0, 1.2, 0] }}
                transition={{ repeat: Infinity, duration: 1.5 }}
              >
                <Sparkles size={20} className="text-[var(--color-lumivi-sand)]" />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Header */}
        <div className="flex items-center justify-between mb-2">
          <div>
            <p className="text-[16px] font-semibold text-[var(--color-lumivi-primary)]">Vuelos detectados</p>
            <p className="text-[12px] text-[var(--color-lumivi-secondary)]">
              PNR <span className="font-mono font-bold">{segmentsData.reservationCode}</span>
              {segmentsData.passengerName && <> · {segmentsData.passengerName}</>}
            </p>
          </div>
          <button
            onClick={() => setSegmentsData(null)}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--color-lumivi-secondary)] hover:bg-gray-100 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <p className="text-[12px] text-[var(--color-lumivi-secondary)] mb-4 mt-1">
          Selecciona los tramos que deseas añadir al itinerario.
        </p>

        {/* Segments list */}
        <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
          {segments.map((seg, i) => (
            <motion.button
              key={i}
              onClick={() => toggleSegment(i)}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.05 }}
              className={`w-full text-left rounded-2xl p-4 border-2 transition-all ${
                seg.selected 
                  ? "border-[var(--color-lumivi-primary)] bg-[var(--color-lumivi-primary)]/5" 
                  : "border-gray-100 bg-gray-50"
              }`}
            >
              <div className="flex items-start gap-3">
                {/* Checkbox */}
                <div className={`mt-0.5 w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 transition-colors ${
                  seg.selected ? "border-[var(--color-lumivi-primary)] bg-[var(--color-lumivi-primary)]" : "border-gray-300"
                }`}>
                  {seg.selected && <Check size={11} className="text-white" strokeWidth={3} />}
                </div>

                <div className="flex-1 min-w-0">
                  {/* Airline + flight */}
                  <div className="flex items-center gap-2 mb-1">
                    <Plane size={13} className={`${seg.isConnection ? "text-[var(--color-lumivi-secondary)]" : "text-[var(--color-lumivi-primary)]"}`} />
                    <span className="text-[13px] font-semibold text-[var(--color-lumivi-primary)]">
                      {seg.airline} {seg.flightNumber}
                    </span>
                    {seg.isConnection && (
                      <span className="text-[10px] bg-amber-100 text-amber-600 px-2 py-0.5 rounded-full font-medium">Conexión</span>
                    )}
                  </div>

                  {/* Route */}
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-bold font-mono text-[var(--color-lumivi-primary)]">{seg.originCode || seg.departureCity}</span>
                    <ArrowRight size={13} className="text-[var(--color-lumivi-secondary)]" />
                    <span className="text-sm font-bold font-mono text-[var(--color-lumivi-primary)]">{seg.destinationCode || seg.arrivalCity}</span>
                  </div>

                  {/* Date + time */}
                  <p className="text-[12px] text-[var(--color-lumivi-secondary)] mt-1">
                    {seg.departureDate} · {seg.departureTime}
                    {seg.seat && <> · Asiento {seg.seat}</>}
                    {seg.class && <> · {seg.class}</>}
                  </p>
                </div>
              </div>
            </motion.button>
          ))}
        </div>

        {/* Actions */}
        <div className="flex gap-3 mt-5">
          <button
            disabled={isActivating}
            onClick={() => setSegmentsData(null)}
            className="flex-1 py-3.5 rounded-full border border-gray-100 text-sm text-[var(--color-lumivi-secondary)] hover:bg-gray-50 transition-colors disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            disabled={isActivating || selectedCount === 0}
            onClick={handleConfirm}
            className="flex-1 py-3.5 rounded-full bg-[var(--color-lumivi-primary)] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity disabled:opacity-40"
          >
            {isActivating ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <>
                <Check size={15} />
                Añadir {selectedCount} {selectedCount === 1 ? "vuelo" : "vuelos"}
              </>
            )}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
