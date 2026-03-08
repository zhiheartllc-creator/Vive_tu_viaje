"use client";

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Plane, Search, X, Loader2, CheckCircle2, 
  AlertCircle, ArrowRight, ChevronDown, FileUp
} from "lucide-react";
import { airlines } from "../data/airlines";

export default function AddFlightByPNR({ onConfirm, onClose, onFallbackPDF }) {
  const [airlineQuery, setAirlineQuery] = useState("");
  const [selectedAirline, setSelectedAirline] = useState(null);
  const [showDropdown, setShowDropdown] = useState(false);
  const [pnr, setPnr] = useState("");
  const [lastName, setLastName] = useState("");
  const [status, setStatus] = useState("idle"); // idle | loading | found | not_found | not_supported
  const [flightData, setFlightData] = useState(null);
  const [notSupportedName, setNotSupportedName] = useState("");
  const dropdownRef = useRef(null);

  const filteredAirlines = airlineQuery.length > 1
    ? airlines.filter(a =>
        a.name.toLowerCase().includes(airlineQuery.toLowerCase()) ||
        a.iata.toLowerCase().includes(airlineQuery.toLowerCase())
      ).slice(0, 6)
    : [];

  // Cerrar dropdown al click fuera
  useEffect(() => {
    const handleClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const handleSelectAirline = (airline) => {
    setSelectedAirline(airline);
    setAirlineQuery(airline.name);
    setShowDropdown(false);
    setStatus("idle");
    setFlightData(null);
  };

  const handleSearch = async () => {
    if (!selectedAirline || !pnr.trim() || !lastName.trim()) return;
    setStatus("loading");
    setFlightData(null);

    // PNR lookup requires a server-side API which is not available in static export mode.
    // Show "not supported" message and direct user to PDF upload fallback.
    setTimeout(() => {
      setNotSupportedName(selectedAirline.name);
      setStatus("not_supported");
    }, 800);
  };

  const handleConfirm = () => {
    if (!flightData) return;
    onConfirm({
      airline: flightData.airline,
      flightNumber: flightData.flightNumber,
      departureCity: flightData.departureCity,
      arrivalCity: flightData.arrivalCity,
      originCode: flightData.originCode,
      destinationCode: flightData.destinationCode,
      departureDate: flightData.departureDate,
      departureTime: flightData.departureTime,
      arrivalDate: flightData.arrivalDate,
      arrivalTime: flightData.arrivalTime,
      terminal: flightData.terminal || "",
      gate: flightData.gate || "",
      seat: flightData.seat || "",
      class: flightData.class || "Economy",
      reservationCode: flightData.reservationCode,
      baggage: flightData.baggage || "",
    });
  };

  const canSearch = selectedAirline && pnr.trim().length >= 5 && lastName.trim().length >= 2;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6 bg-black/40 backdrop-blur-sm"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        initial={{ y: 60, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 60, opacity: 0 }}
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        className="bg-white w-full sm:max-w-md rounded-t-[32px] sm:rounded-[32px] p-7 shadow-2xl overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-center justify-between mb-7">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-[var(--color-lumivi-accent)]/30 flex items-center justify-center">
              <Plane size={18} className="text-[var(--color-lumivi-primary)]" />
            </div>
            <div>
              <p className="text-[15px] font-semibold text-[var(--color-lumivi-primary)]">Buscar por código</p>
              <p className="text-[11px] text-[var(--color-lumivi-secondary)]">Aerolínea + PNR + Apellido</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-[var(--color-lumivi-secondary)] hover:bg-gray-100 transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        {/* Form */}
        <div className="space-y-4">
          {/* Airline Autocomplete */}
          <div className="space-y-1.5" ref={dropdownRef}>
            <label className="text-[11px] uppercase tracking-wider text-[var(--color-lumivi-secondary)] ml-1 font-medium">
              Aerolínea
            </label>
            <div className="relative">
              <input
                type="text"
                value={airlineQuery}
                onChange={(e) => {
                  setAirlineQuery(e.target.value);
                  setSelectedAirline(null);
                  setShowDropdown(true);
                  setStatus("idle");
                  setFlightData(null);
                }}
                onFocus={() => airlineQuery.length > 1 && setShowDropdown(true)}
                placeholder="Buscar aerolínea..."
                className="w-full bg-gray-50 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-lumivi-primary)]/20 focus:bg-white transition-all pr-10"
              />
              <ChevronDown size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--color-lumivi-secondary)]" />

              <AnimatePresence>
                {showDropdown && filteredAirlines.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    className="absolute top-full mt-1 left-0 right-0 bg-white border border-gray-100 rounded-2xl shadow-xl z-20 overflow-hidden"
                  >
                    {filteredAirlines.map((airline) => (
                      <button
                        key={airline.iata}
                        onClick={() => handleSelectAirline(airline)}
                        className="w-full flex items-center gap-3 px-4 py-3 hover:bg-gray-50 transition-colors text-left"
                      >
                        <span className="w-9 text-center text-[11px] font-bold text-[var(--color-lumivi-primary)] bg-[var(--color-lumivi-accent)]/20 rounded-lg py-1">
                          {airline.iata}
                        </span>
                        <span className="text-sm text-[var(--color-lumivi-primary)]">{airline.name}</span>
                        {!airline.gds_supported && (
                          <span className="ml-auto text-[10px] text-orange-400 font-medium">Solo PDF</span>
                        )}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* PNR + Apellido */}
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider text-[var(--color-lumivi-secondary)] ml-1 font-medium">
                Código PNR
              </label>
              <input
                type="text"
                value={pnr}
                onChange={(e) => { setPnr(e.target.value.toUpperCase()); setStatus("idle"); setFlightData(null); }}
                placeholder="Ej. UGSK6U"
                maxLength={8}
                className="w-full bg-gray-50 rounded-xl px-4 py-3 text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-[var(--color-lumivi-primary)]/20 focus:bg-white transition-all uppercase"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[11px] uppercase tracking-wider text-[var(--color-lumivi-secondary)] ml-1 font-medium">
                Apellido
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => { setLastName(e.target.value); setStatus("idle"); setFlightData(null); }}
                placeholder="Ej. García"
                className="w-full bg-gray-50 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--color-lumivi-primary)]/20 focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Search Button */}
          <motion.button
            onClick={handleSearch}
            disabled={!canSearch || status === "loading"}
            whileTap={{ scale: 0.97 }}
            className="w-full bg-[var(--color-lumivi-primary)] text-white rounded-2xl py-3.5 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-40 transition-all"
          >
            {status === "loading" ? (
              <>
                <Loader2 size={17} className="animate-spin" />
                Buscando reserva...
              </>
            ) : (
              <>
                <Search size={17} />
                Buscar vuelo
              </>
            )}
          </motion.button>
        </div>

        {/* Results */}
        <AnimatePresence mode="wait">

          {/* FOUND */}
          {status === "found" && flightData && (
            <motion.div
              key="found"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-5"
            >
              {/* Flight Card */}
              <div className="bg-gradient-to-br from-[var(--color-lumivi-primary)] to-[var(--color-lumivi-primary)]/90 rounded-[24px] p-5 text-white shadow-lg shadow-[var(--color-lumivi-primary)]/20">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 bg-white/10 rounded-full px-3 py-1">
                    <CheckCircle2 size={13} />
                    <span className="text-[11px] font-bold tracking-wider uppercase">Vuelo encontrado</span>
                  </div>
                  <span className="text-[11px] opacity-60 font-mono">{flightData.reservationCode}</span>
                </div>

                <p className="text-[22px] font-semibold tracking-tight">
                  {flightData.airline} {flightData.flightNumber}
                </p>

                <div className="mt-3 flex items-center gap-3">
                  <div className="text-center">
                    <p className="text-2xl font-bold">{flightData.originCode}</p>
                    <p className="text-[11px] opacity-60 mt-0.5">{flightData.departureTime}</p>
                  </div>
                  <div className="flex-1 flex flex-col items-center gap-1">
                    <div className="w-full h-px bg-white/30 relative">
                      <Plane size={13} className="absolute -top-[7px] left-1/2 -translate-x-1/2 rotate-90" />
                    </div>
                    <p className="text-[10px] opacity-50">{flightData.departureDate}</p>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold">{flightData.destinationCode}</p>
                    <p className="text-[11px] opacity-60 mt-0.5">{flightData.arrivalTime}</p>
                  </div>
                </div>

                {/* Segments preview si hay escala */}
                {flightData.segments && flightData.segments.length > 1 && (
                  <div className="mt-3 pt-3 border-t border-white/20 space-y-1">
                    {flightData.segments.map((seg, i) => (
                      <div key={i} className="flex items-center gap-2 text-[12px] opacity-70">
                        <span className="font-mono">{seg.from}</span>
                        <ArrowRight size={11} />
                        <span className="font-mono">{seg.to}</span>
                        <span className="ml-auto">{seg.departure} – {seg.departure}</span>
                      </div>
                    ))}
                  </div>
                )}

                <p className="mt-2 text-[13px] opacity-70">
                  {flightData.class} · {flightData.baggage || "Equipaje por confirmar"}
                </p>
              </div>

              {/* Botones */}
              <div className="flex gap-3 mt-4">
                <button
                  onClick={onClose}
                  className="flex-1 py-3 rounded-full border border-gray-100 text-sm text-[var(--color-lumivi-secondary)] hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  onClick={handleConfirm}
                  className="flex-1 py-3 rounded-full bg-[var(--color-lumivi-primary)] text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-90 transition-opacity"
                >
                  <CheckCircle2 size={15} />
                  Confirmar vuelo
                </button>
              </div>
            </motion.div>
          )}

          {/* NOT SUPPORTED */}
          {status === "not_supported" && (
            <motion.div
              key="not_supported"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-5 bg-orange-50 rounded-2xl p-5 text-center space-y-3"
            >
              <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center mx-auto">
                <AlertCircle size={20} className="text-orange-400" />
              </div>
              <div>
                <p className="text-sm font-semibold text-[var(--color-lumivi-primary)]">
                  {notSupportedName} no permite consulta automática
                </p>
                <p className="text-[12px] text-[var(--color-lumivi-secondary)] mt-1">
                  Puedes subir el PDF del tiquete o reenviar el correo de confirmación.
                </p>
              </div>
              <button
                onClick={onFallbackPDF}
                className="flex items-center gap-2 mx-auto text-[13px] font-semibold text-[var(--color-lumivi-interactive)] hover:text-[var(--color-lumivi-primary)] transition-colors"
              >
                <FileUp size={14} /> Subir PDF en su lugar
              </button>
            </motion.div>
          )}

          {/* NOT FOUND */}
          {status === "not_found" && (
            <motion.div
              key="not_found"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="mt-5 bg-red-50 rounded-2xl p-5 text-center space-y-2"
            >
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center mx-auto">
                <AlertCircle size={20} className="text-red-400" />
              </div>
              <p className="text-sm font-semibold text-[var(--color-lumivi-primary)]">
                No encontramos esa reserva
              </p>
              <p className="text-[12px] text-[var(--color-lumivi-secondary)]">
                Verifica el código PNR y el apellido, o prueba subiendo el PDF del tiquete.
              </p>
              <button
                onClick={onFallbackPDF}
                className="flex items-center gap-2 mx-auto text-[13px] font-semibold text-[var(--color-lumivi-interactive)] hover:text-[var(--color-lumivi-primary)] transition-colors"
              >
                <FileUp size={14} /> Subir PDF en su lugar
              </button>
            </motion.div>
          )}

        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}
