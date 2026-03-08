"use client";

import { motion, AnimatePresence } from "framer-motion";
import { X, Bell, Plane, Hotel, Ticket, Lamp, Info, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

export default function NotificationPanel({ isOpen, onClose, projects = [], onAction = null }) {
  const [notifications, setNotifications] = useState([]);

  useEffect(() => {
    if (projects.length > 0) {
      const generateNotifications = () => {
        const alerts = [];
        const now = new Date();
        const fortyEightHoursLater = new Date(now.getTime() + 48 * 60 * 60 * 1000);

        // Encontrar el viaje más relevante (activo o el próximo)
        const relevantTrips = projects.filter(p => 
          p.status === "active" || p.status === "en curso" || p.status === "proximo" || !p.status
        ).sort((a, b) => {
          const dateA = a.startDate?.toDate ? a.startDate.toDate() : new Date(a.startDate || 0);
          const dateB = b.startDate?.toDate ? b.startDate.toDate() : new Date(b.startDate || 0);
          return dateA - dateB;
        });

        const trip = relevantTrips[0];
        if (trip && trip.stages) {
          trip.stages.forEach(stage => {
            const stageDate = stage.date?.toDate ? stage.date.toDate() : (stage.date ? new Date(stage.date) : null);
            
            if (stageDate) {
              const timeDiff = stageDate - now;
              const isUpcoming = timeDiff > 0 && stageDate < fortyEightHoursLater;
              const isToday = stageDate.toDateString() === now.toDateString();

              if (stage.type === "flight" && isUpcoming) {
                alerts.push({
                  id: `flight-${stage.id}`,
                  type: "flight",
                  title: "¡Hora de preparar las maletas!",
                  message: `Tu vuelo ${stage.flightNumber || ""} a ${stage.city || trip.destination} sale pronto.`,
                  time: "Próximamente",
                  icon: <Plane className="text-blue-500" size={20} />
                });
              } else if (stage.type === "hotel" && isToday) {
                alerts.push({
                  id: `hotel-${stage.id}`,
                  type: "hotel",
                  title: "Check-in hoy",
                  message: `Tu alojamiento en ${stage.title || "el hotel"} te espera en ${stage.city || trip.destination}.`,
                  time: "Hoy",
                  icon: <Hotel className="text-orange-500" size={20} />
                });
              } else if (isToday) {
                alerts.push({
                  id: `event-${stage.id}`,
                  type: "event",
                  title: "Momento de disfrutar",
                  message: `Te queda poco para tu actividad: ${stage.title} en ${stage.city || trip.destination}.`,
                  time: "Hoy",
                  icon: <Ticket className="text-purple-500" size={20} />
                });
              }
            }
          });
        }

        // Tips básicos si no hay muchas alertas
        if (trip && trip.destination) {
          alerts.push({
            id: `tip-${trip.id}`,
            type: "tip",
            title: "Tip de viaje Zhi",
            message: `¿Sabías que en ${trip.destination} la mejor forma de moverte es caminando por sus calles históricas?`,
            time: "Zhi AI",
            icon: <Sparkles className="text-[#00E59C]" size={20} />
          });
        }

        // Siempre una notificación de bienvenida o genérica
        if (alerts.length === 0) {
          alerts.push({
            id: 'welcome',
            type: 'info',
            title: '¡Todo listo!',
            message: 'No tienes eventos próximos programados para las próximas 48 horas. ¡Disfruta el camino!',
            time: 'Ahora',
            icon: <Bell className="text-gray-400" size={20} />
          });
        }

        setNotifications(alerts);
      };

      generateNotifications();
    }
  }, [projects]);

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-[150] flex justify-end">
          {/* Backdrop */}
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-[#092244]/20 backdrop-blur-sm"
          />

          {/* Panel */}
          <motion.div 
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            className="relative w-full max-w-[380px] h-full bg-[#FCFBF9] shadow-2xl flex flex-col border-l border-[#092244]/5"
          >
            {/* Header */}
            <div className="p-6 border-b border-[#092244]/5 flex justify-between items-center">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#092244]/5 flex items-center justify-center text-[#092244]">
                  <Bell size={20} />
                </div>
                <div>
                  <h2 className="font-serif text-xl text-[#092244]">Notificaciones</h2>
                  <p className="text-[10px] uppercase tracking-widest font-bold text-[#092244]/30">Zhi Intelligence</p>
                </div>
              </div>
              <button 
                onClick={onClose}
                className="w-10 h-10 rounded-full hover:bg-[#092244]/5 flex items-center justify-center text-[#092244]/40 transition-colors"
              >
                <X size={20} />
              </button>
            </div>

            {/* List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {notifications.map((notif, idx) => (
                <motion.div 
                  key={notif.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.05 }}
                  onClick={() => {
                    if (onAction) onAction(notif);
                    onClose();
                  }}
                  className="bg-white p-5 rounded-[24px] shadow-sm border border-[#092244]/5 hover:border-[#00E59C]/30 transition-colors cursor-pointer group active:scale-[0.98]"
                >
                  <div className="flex gap-4">
                    <div className="mt-1 w-10 h-10 shrink-0 rounded-2xl bg-[#092244]/5 flex items-center justify-center group-hover:bg-[#00E59C]/10 transition-colors">
                      {notif.icon}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between items-start mb-1">
                        <h4 className="font-bold text-[#092244] text-[15px]">{notif.title}</h4>
                        <span className="text-[10px] font-bold text-[#092244]/20 uppercase tracking-tighter">{notif.time}</span>
                      </div>
                      <p className="text-[#092244]/60 text-sm leading-relaxed">{notif.message}</p>
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Footer */}
            <div className="p-6 bg-[#092244]/5 text-center">
              <p className="text-[9px] text-[#092244]/30 font-bold uppercase tracking-[0.2em]">Powered by Gemini Google 2026</p>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
