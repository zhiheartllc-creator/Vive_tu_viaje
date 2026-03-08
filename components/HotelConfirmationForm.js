"use client";

import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, Loader2, Building } from "lucide-react";

export default function HotelConfirmationForm({ 
  extractedData, 
  setExtractedData, 
  onConfirm, 
  isActivating,
  isAddMode = false
}) {
  if (!extractedData) return null;

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/40 backdrop-blur-sm"
    >
      <motion.div 
        initial={{ scale: 0.9, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="bg-white rounded-[32px] p-8 max-w-lg w-full shadow-2xl relative overflow-hidden"
      >
        {/* Activation Seal Animation */}
        <AnimatePresence>
          {isActivating && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 z-10 flex items-center justify-center pointer-events-none bg-white/60 backdrop-blur-[2px] overflow-hidden"
            >
              <motion.div 
                initial={{ scale: 3, opacity: 0, rotate: -30 }}
                animate={{ 
                  scale: 1, 
                  opacity: 1, 
                  rotate: -10,
                  transition: { 
                    type: "spring", 
                    stiffness: 260, 
                    damping: 20,
                    delay: 0.2
                  }
                }}
                className="border-8 border-[var(--color-lumivi-primary)] text-[var(--color-lumivi-primary)] px-8 py-4 rounded-2xl font-bold text-4xl uppercase tracking-tighter bg-white shadow-2xl relative"
              >
                {isAddMode ? "Hotel Añadido" : "Hospedaje Confirmado"}
                <motion.div 
                  className="absolute -top-2 -right-2"
                  animate={{ scale: [0, 1.2, 0] }}
                  transition={{ repeat: Infinity, duration: 1.5 }}
                >
                  <Sparkles size={20} className="text-[var(--color-lumivi-sand)]" />
                </motion.div>
              </motion.div>
              <motion.div 
                initial={{ x: "-100%" }}
                animate={{ x: "200%" }}
                transition={{ duration: 1.5, ease: "linear", repeat: Infinity }}
                className="absolute top-0 left-0 w-1/2 h-full bg-gradient-to-r from-transparent via-white/40 to-transparent skew-x-12"
              />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex flex-col items-center text-center space-y-2 mb-6">
          <div className="w-12 h-12 rounded-full bg-[var(--color-lumivi-accent)]/20 flex items-center justify-center">
            <Building size={24} className="text-[var(--color-lumivi-copper)]" />
          </div>
          <h3 className="text-xl font-medium">Confirma tu Hospedaje</h3>
          <p className="text-sm text-[var(--color-lumivi-secondary)] font-light">
            Revisa los detalles de tu alojamiento detectados por Zhi.
          </p>
        </div>

        <div className="space-y-4 max-h-[50vh] overflow-y-auto px-1 scrollbar-none">
          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-wider text-[var(--color-lumivi-secondary)] ml-1">Hotel / Alojamiento</label>
            <input 
              type="text" 
              value={extractedData.hotelName} 
              onChange={e => setExtractedData({...extractedData, hotelName: e.target.value})}
              placeholder="Ej. Hilton, Airbnb..."
              className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-sm focus:bg-white focus:ring-1 focus:ring-[var(--color-lumivi-primary)] border-none outline-none" 
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-wider text-[var(--color-lumivi-secondary)] ml-1">Dirección</label>
            <input 
              type="text" 
              value={extractedData.address} 
              onChange={e => setExtractedData({...extractedData, address: e.target.value})}
              placeholder="Ej. 123 Calle Principal, Ciudad"
              className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-sm focus:bg-white focus:ring-1 focus:ring-[var(--color-lumivi-primary)] border-none outline-none" 
            />
          </div>

          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-wider text-[var(--color-lumivi-secondary)] ml-1">Ciudad</label>
            <input 
              type="text" 
              value={extractedData.city} 
              onChange={e => setExtractedData({...extractedData, city: e.target.value})}
              placeholder="Ej. Madrid, Paris..."
              className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-sm focus:bg-white focus:ring-1 focus:ring-[var(--color-lumivi-primary)] border-none outline-none" 
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-[var(--color-lumivi-secondary)] ml-1">Check-in</label>
              <input 
                type="date" 
                value={extractedData.checkInDate} 
                onChange={e => setExtractedData({...extractedData, checkInDate: e.target.value})}
                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-sm border-none outline-none" 
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-[var(--color-lumivi-secondary)] ml-1">Hora Check-in</label>
              <input 
                type="time" 
                value={extractedData.checkInTime} 
                onChange={e => setExtractedData({...extractedData, checkInTime: e.target.value})}
                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-sm border-none outline-none" 
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-[var(--color-lumivi-secondary)] ml-1">Check-out</label>
              <input 
                type="date" 
                value={extractedData.checkOutDate} 
                onChange={e => setExtractedData({...extractedData, checkOutDate: e.target.value})}
                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-sm border-none outline-none" 
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-[var(--color-lumivi-secondary)] ml-1">Hora Check-out</label>
              <input 
                type="time" 
                value={extractedData.checkOutTime} 
                onChange={e => setExtractedData({...extractedData, checkOutTime: e.target.value})}
                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-sm border-none outline-none" 
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-[var(--color-lumivi-secondary)] ml-1">Reserva / Confirmación</label>
              <input 
                type="text" 
                value={extractedData.reservationCode} 
                onChange={e => setExtractedData({...extractedData, reservationCode: e.target.value})}
                placeholder="-- Ninguno --"
                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-sm border-none outline-none" 
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] uppercase tracking-wider text-[var(--color-lumivi-secondary)] ml-1">Tipo de Habitación</label>
              <input 
                type="text" 
                value={extractedData.roomType} 
                onChange={e => setExtractedData({...extractedData, roomType: e.target.value})}
                placeholder="-- Ninguno --"
                className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-sm border-none outline-none" 
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-[10px] uppercase tracking-wider text-[var(--color-lumivi-secondary)] ml-1">Huéspedes</label>
            <input 
              type="text" 
              value={extractedData.guests} 
              onChange={e => setExtractedData({...extractedData, guests: e.target.value})}
              placeholder="Ej. 2 Adultos"
              className="w-full bg-gray-50 border border-gray-100 rounded-xl px-4 py-2 text-sm border-none outline-none" 
            />
          </div>
        </div>

        <div className="mt-10 flex gap-3">
          <button 
            disabled={isActivating}
            onClick={() => setExtractedData(null)}
            className="flex-1 px-4 py-4 rounded-full border border-[var(--color-lumivi-accent)] text-sm font-medium hover:bg-gray-50 transition-colors disabled:opacity-50 cursor-pointer border-none outline-none bg-transparent"
          >
            Omitir
          </button>
          <button 
            disabled={isActivating}
            onClick={onConfirm}
            className="flex-1 px-4 py-4 rounded-full bg-[var(--color-lumivi-primary)] text-white text-sm font-medium shadow-lg shadow-[var(--color-lumivi-primary)]/20 active:scale-95 transition-all flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer border-none outline-none"
          >
            {isActivating ? <Loader2 size={18} className="animate-spin" /> : (isAddMode ? "Añadir alojamiento" : "Confirmar Alojamiento")}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
