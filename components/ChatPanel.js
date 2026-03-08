"use client";

import { useState, useEffect, useRef } from "react";
import { Sparkles, Send, Loader2, ChevronDown, MessageSquareText } from "lucide-react";
import { getTripChats, saveTripChat, getZhiHeartContext } from "../firebase/firestoreUtils";
import { chatWithZhi } from "../utils/aiUtils";
import { motion, AnimatePresence } from "framer-motion";
import { useRouter } from "next/navigation";

export default function ChatPanel({ isOpen, setIsOpen, tripContext, location, user, hideFloatingButton = false, initialQuery = null, isExpandedDiscoveriesMode = false, suggestionContext = null }) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [zhiContext, setZhiContext] = useState(null);
  
  const endOfMessagesRef = useRef(null);
  const hasSentInitialRef = useRef(false);

  useEffect(() => {
    if (user?.uid) {
      const loadZhiContext = async () => {
        const ctx = await getZhiHeartContext(user.uid);
        if (ctx) setZhiContext(ctx);
      };
      loadZhiContext();
    }
  }, [user?.uid]);

  useEffect(() => {
    if (user?.uid && tripContext?.id) {
      const loadChats = async () => {
        const pastChats = await getTripChats(user.uid, tripContext.id);
        if (pastChats.length > 0) {
          setMessages(pastChats.map(c => ({ role: c.role, content: c.content })));
        }
      };
      loadChats();
    }
  }, [user?.uid, tripContext?.id]);

  useEffect(() => {
    // Scroll to bottom when messages update
    if (endOfMessagesRef.current) {
      endOfMessagesRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isOpen]);

  // Handle initial active query injection
  useEffect(() => {
    if (isOpen && initialQuery && !hasSentInitialRef.current) {
      hasSentInitialRef.current = true;
      sendMessage(initialQuery);
    }
    if (!isOpen) {
      hasSentInitialRef.current = false; // Reset when closed
    }
  }, [isOpen, initialQuery]);

  const sendMessage = async (presetMessage = null) => {
    const textToSubmit = presetMessage || message;
    if (!textToSubmit.trim()) return;

    const newMessages = [...messages, { role: "user", content: textToSubmit }];
    setMessages(newMessages);
    setMessage("");
    setLoading(true);

    if (user?.uid && tripContext?.id) {
      await saveTripChat(user.uid, tripContext.id, "user", textToSubmit);
    }

    try {
      const responseText = await chatWithZhi(newMessages, tripContext, location, zhiContext, suggestionContext);
      
      if (responseText) {
        setMessages([...newMessages, { role: "assistant", content: responseText }]);
        if (user?.uid && tripContext?.id) {
          await saveTripChat(user.uid, tripContext.id, "assistant", responseText);
        }
      }
    } catch (error) {
      console.error("Error sending message:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Botón flotante dinámico quando el chat está CERRADO */}
      <AnimatePresence>
        {!isOpen && !hideFloatingButton && (
          <motion.button 
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8 }}
            onClick={() => setIsOpen(true)}
            className="fixed bottom-6 right-6 bg-[#092244] text-[#00E59C] rounded-full p-4 shadow-xl z-40 group ai-glow"
            aria-label="Abrir Asistente Zhi"
          >
            <span className="material-symbols-outlined !text-3xl group-hover:rotate-12 transition-transform">auto_awesome</span>
            <div className="absolute -top-1 -right-1 w-4 h-4 bg-[#00E59C] rounded-full border-2 border-[#092244] animate-pulse" />
          </motion.button>
        )}
      </AnimatePresence>

      {/* Panel Deslizante (Bottom Sheet) Rediseñado */}
      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex flex-col justify-end bg-[#092244]/40 backdrop-blur-md"
          >
            {/* Overlay para cerrar al hacer click fuera */}
            <div className="absolute inset-0 z-0" onClick={() => setIsOpen(false)} />
            
            <motion.div 
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="glass-panel relative z-10 flex flex-col items-stretch rounded-t-[2.5rem] shadow-2xl border-t border-white/40 max-h-[92vh] overflow-hidden w-full md:max-w-2xl md:mx-auto"
            >
              {/* Handle / Cierre */}
              <button 
                onClick={() => setIsOpen(false)}
                className="flex h-10 w-full items-center justify-center group"
              >
                <div className="h-1.5 w-12 rounded-full bg-[#092244]/10 group-hover:bg-[#092244]/20 transition-colors"></div>
              </button>

              {/* Contenido con Scroll */}
              <div className="flex-1 overflow-y-auto px-6 pb-4">
                {messages.length === 0 ? (
                  <div className="flex flex-col items-center pt-8 pb-10 text-center">
                    {/* AI Icon Prominent */}
                    <div className="relative mb-6">
                      <div className="ai-glow absolute inset-0 bg-[#00E59C]/20 rounded-full blur-xl"></div>
                      <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-[#092244] text-[#00E59C]">
                        <span className="material-symbols-outlined !text-5xl">auto_awesome</span>
                      </div>
                    </div>
                    <h1 className="font-serif text-3xl font-bold tracking-tight text-[#092244]">Zhi — Tu Asistente</h1>
                    <p className="mt-2 text-[#092244]/60 font-medium tracking-wide text-[10px] uppercase">Gemini Google 2026 — Empatía by Zhi Heart Enterprise</p>
                    
                    {/* Sugerencias inteligentes */}
                    <div className="w-full mt-10 space-y-4">
                      <h4 className="text-[#092244]/40 text-[10px] font-bold tracking-[0.15em] uppercase text-left">Sugerencias inteligentes</h4>
                      <div className="flex gap-2.5 flex-wrap">
                        {[
                          { icon: "beach_access", text: "Mejores playas" },
                          { icon: "restaurant", text: "Cenas románticas" },
                          { icon: "museum", text: "Arte y Cultura" },
                          { icon: "hotel", text: "Hoteles con encanto" }
                        ].map((sug, idx) => (
                          <button 
                            key={idx}
                            onClick={() => sendMessage(sug.text)}
                            className="flex h-10 items-center justify-center gap-2 rounded-full border border-[#092244]/5 bg-white/50 px-5 hover:bg-[#00E59C]/10 hover:border-[#00E59C] transition-all group"
                          >
                            <span className="material-symbols-outlined !text-lg text-[#00E59C]">{sug.icon}</span>
                            <p className="text-[#092244] text-sm font-medium">{sug.text}</p>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6 pt-4 pb-10">
                    {messages.map((msg, i) => (
                      <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                        <div 
                          className={`max-w-[85%] px-6 py-4 text-sm leading-relaxed shadow-sm ${
                            msg.role === "user" 
                              ? "bg-[#092244] text-white rounded-[24px] rounded-br-[4px]" 
                              : "bg-white/70 border border-[#092244]/5 text-[#092244] rounded-[24px] rounded-bl-[4px]"
                          }`}
                        >
                          {msg.content}
                        </div>
                        
                        {/* ── BOTÓN DE DESCUBRIMIENTOS AMPLIADOS ── */}
                        {isExpandedDiscoveriesMode && msg.role === "assistant" && i === messages.length - 1 && !loading && (
                          <div className="w-full flex justify-start pl-4 mt-3 mb-2">
                             <button
                               onClick={() => {
                                 setIsOpen(false);
                                 router.push('/explore/discoveries');
                               }}
                               className="flex items-center gap-2 bg-[#00E59C]/10 text-[#00E59C] border border-[#00E59C]/50 px-5 py-2.5 rounded-full text-xs font-bold uppercase tracking-wider hover:bg-[#00E59C] hover:text-[#092244] transition-all shadow-sm active:scale-95 group/btn"
                             >
                               <span className="material-symbols-outlined !text-base group-hover/btn:animate-pulse">travel_explore</span>
                               Abrir contenido extra
                             </button>
                          </div>
                        )}
                        {/* ── FIN BOTÓN DESCUBRIMIENTOS ── */}

                      </div>
                    ))}
                    {loading && (
                      <div className="flex justify-start">
                        <div className="bg-white/70 border border-[#092244]/5 rounded-[24px] rounded-bl-[4px] px-6 py-4 shadow-sm flex items-center gap-3">
                          <div className="size-2 bg-[#00E59C] rounded-full animate-bounce" />
                          <div className="size-2 bg-[#00E59C] rounded-full animate-bounce [animation-delay:0.2s]" />
                          <div className="size-2 bg-[#00E59C] rounded-full animate-bounce [animation-delay:0.4s]" />
                        </div>
                      </div>
                    )}
                    <div ref={endOfMessagesRef} />
                  </div>
                )}
              </div>

              {/* Input Field Rectificado */}
              <div className="p-6 bg-white/40 border-t border-[#092244]/5 pb-10">
                <form 
                  onSubmit={(e) => { e.preventDefault(); sendMessage(); }}
                  className="relative flex items-center"
                >
                  <input 
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full h-14 pl-14 pr-16 rounded-full border-none bg-white shadow-sm ring-1 ring-[#092244]/5 focus:ring-2 focus:ring-[#00E59C] transition-all text-[#092244] placeholder:text-[#092244]/30 font-medium" 
                    placeholder="Pregúntale algo a Zhi..." 
                    type="text"
                  />
                  <div className="absolute left-5 text-[#092244]/40">
                    <span className="material-symbols-outlined">chat_bubble</span>
                  </div>
                  <button 
                    type="submit"
                    disabled={!message.trim() || loading}
                    className="absolute right-2 flex h-10 w-10 items-center justify-center rounded-full bg-[#092244] text-[#00E59C] shadow-lg active:scale-95 transition-transform disabled:opacity-50"
                  >
                    <span className="material-symbols-outlined">send</span>
                  </button>
                </form>
                <div className="flex justify-center mt-4">
                  <p className="text-[9px] text-[#092244]/30 font-bold uppercase tracking-[0.2em]">POWERED BY GEMINI GOOGLE 2026 · THE EMPATHETIC SOUL OF ZHI HEART ENTERPRISE</p>
                </div>
              </div>

            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
