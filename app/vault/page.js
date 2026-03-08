"use client";

import { useAuth } from "../../hooks/useAuth";
import { useRouter } from "next/navigation";
import { useEffect, useState, useRef } from "react";
import { FileText, ArrowLeft, UploadCloud, Loader2, Plane, Building, Shield, MapPin, Trash2, Tag, Check, X, Sparkles, ChevronDown } from "lucide-react";
import Link from "next/link";
import { getUserProjects, getTripDocuments, uploadDocument, deleteDocument } from "../../firebase/firestoreUtils";
import { motion, AnimatePresence } from "framer-motion";
import FlightConfirmationForm from "../../components/FlightConfirmationForm";
import HotelConfirmationForm from "../../components/HotelConfirmationForm";
import { extractFlightInfo, extractHotelInfo } from "../../utils/aiUtils";

const DOC_TYPES = [
  { key: "all", label: "Todos", icon: FileText },
  { key: "vuelo", label: "Vuelos", icon: Plane },
  { key: "hotel", label: "Hoteles", icon: Building },
  { key: "identidad", label: "Identidad", icon: Shield },
  { key: "otro", label: "Otro", icon: Tag },
];

const getDocIcon = (type) => {
  const found = DOC_TYPES.find(d => d.key === type);
  return found ? found.icon : FileText;
};

export default function DocumentVault() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [trips, setTrips] = useState([]);
  const [selectedTripId, setSelectedTripId] = useState("");
  const [docs, setDocs] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [activeFilter, setActiveFilter] = useState("all");
  const [uploadType, setUploadType] = useState("otro");
  const [deletingId, setDeletingId] = useState(null);
  const [extractedData, setExtractedData] = useState(null);
  const [isExtracting, setIsExtracting] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!loading && !user) router.push("/");
  }, [user, loading, router]);

  useEffect(() => {
    if (activeFilter !== "all") {
      setUploadType(activeFilter);
    }
  }, [activeFilter]);

  useEffect(() => {
    if (user) {
      getUserProjects(user.uid).then(fetchedTrips => {
        setTrips(fetchedTrips);
        if (fetchedTrips.length > 0) {
          setSelectedTripId(fetchedTrips[0].id);
        }
      });
    }
  }, [user]);

  const [error, setError] = useState(null);

  useEffect(() => {
    if (user && selectedTripId) {
      setError(null);
      getTripDocuments(user.uid, selectedTripId)
        .then(setDocs)
        .catch(err => {
          console.error("Error loading documents:", err);
          setError("Error al cargar documentos. Verifica tu conexión.");
        });
    }
  }, [user, selectedTripId]);

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file || !user || !selectedTripId) return;

    setError(null);
    setUploading(true);
    try {
      // 1. Regular Upload
      await uploadDocument(user.uid, selectedTripId, file, uploadType);
      
      // Refresh list immediately after upload
      const updatedDocs = await getTripDocuments(user.uid, selectedTripId);
      setDocs(updatedDocs);

      // 2. AI Extraction if it's a flight or looks like one
      if (uploadType === "vuelo" || activeFilter === "vuelo") {
        setIsExtracting(true);
        try {
          const data = await extractFlightInfo(file);
          if (data) {
            setExtractedData({
              type: "flight",
              airline: data.airline || "",
              flightNumber: data.flightNumber || "",
              departureCity: data.departureCity || "",
              arrivalCity: data.arrivalCity || "",
              originCode: data.originCode || "",
              destinationCode: data.destinationCode || "",
              departureDate: data.departureDate || "",
              departureTime: data.departureTime || "",
              arrivalDate: data.arrivalDate || "",
              arrivalTime: data.arrivalTime || "",
              terminal: data.terminal || "",
              gate: data.gate || "",
              seat: data.seat || "",
              class: data.class || "",
              reservationCode: data.reservationCode || "",
              baggage: data.baggage || "",
              fileId: file.name
            });
          } else {
            throw new Error("No data extracted");
          }
        } catch (e) {
          console.error("Gemini Extraction error (Flight):", e);
          setExtractedData({
            type: "flight",
            airline: "", flightNumber: "", departureCity: "", arrivalCity: "",
            originCode: "", destinationCode: "", departureDate: "", departureTime: "",
            arrivalDate: "", arrivalTime: "", terminal: "", gate: "", 
            seat: "", class: "", reservationCode: "", baggage: "",
            fileId: file.name
          });
        }
      } 
      // 3. AI Extraction if it's a hotel
      else if (uploadType === "hotel" || activeFilter === "hotel") {
        setIsExtracting(true);
        try {
          const data = await extractHotelInfo(file);
          if (data) {
            setExtractedData({
              type: "hotel",
              hotelName: data.hotelName || "",
              address: data.address || "",
              checkInDate: data.checkInDate || "",
              checkInTime: data.checkInTime || "",
              checkOutDate: data.checkOutDate || "",
              checkOutTime: data.checkOutTime || "",
              reservationCode: data.reservationCode || "",
              roomType: data.roomType || "",
              guests: data.guests || "",
              fileId: file.name
            });
          } else {
            throw new Error("No data extracted");
          }
        } catch (e) {
          console.error("Gemini Extraction error (Hotel):", e);
          setExtractedData({
            type: "hotel",
            hotelName: "", address: "", checkInDate: "", checkInTime: "",
            checkOutDate: "", checkOutTime: "", reservationCode: "", roomType: "",
            guests: "", fileId: file.name
          });
        }
      }
    } catch (error) {
      console.error("Error uploading file:", error);
      setError("Error al subir el archivo. Inténtalo de nuevo.");
    } finally {
      setUploading(false);
      setIsExtracting(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const [isActivating, setIsActivating] = useState(false);

  const confirmExtraction = async () => {
    if (!user || !selectedTripId || !extractedData) return;
    
    setIsActivating(true);
    try {
      let stageData;
      
      if (extractedData.type === "hotel") {
        stageData = {
          title: `Hospedaje en ${extractedData.hotelName}`,
          description: `Check-in: ${extractedData.checkInDate} | Check-out: ${extractedData.checkOutDate}`,
          type: "hotel",
          date: extractedData.checkInDate,
          time: extractedData.checkInTime || "15:00",
          details: {
            hotelName: extractedData.hotelName,
            address: extractedData.address,
            checkInDate: extractedData.checkInDate,
            checkInTime: extractedData.checkInTime,
            checkOutDate: extractedData.checkOutDate,
            checkOutTime: extractedData.checkOutTime,
            reservationCode: extractedData.reservationCode,
            roomType: extractedData.roomType,
            guests: extractedData.guests
          },
          order: 0 // Hotels usually go after flights
        };
      } else {
        stageData = {
          title: `Vuelo ${extractedData.airline} ${extractedData.flightNumber}`,
          description: `De ${extractedData.departureCity} (${extractedData.originCode}) a ${extractedData.arrivalCity} (${extractedData.destinationCode})`,
          type: "flight",
          date: extractedData.departureDate,
          time: extractedData.departureTime,
          details: {
            terminal: extractedData.terminal,
            gate: extractedData.gate,
            seat: extractedData.seat,
            class: extractedData.class,
            reservationCode: extractedData.reservationCode,
            baggage: extractedData.baggage,
            arrivalDate: extractedData.arrivalDate,
            arrivalTime: extractedData.arrivalTime
          },
          order: -100 // Flights should often be at the top or based on date
        };
      }
      
      const { addTripStage, updateTrip } = await import("../../firebase/firestoreUtils");
      await addTripStage(user.uid, selectedTripId, stageData);
      
      // Update trip status to 'active' (Travel Operating System mode)
      await updateTrip(user.uid, selectedTripId, { status: "active" });
      
      // Keep state for animation duration
      setTimeout(() => {
        setExtractedData(null);
        setIsActivating(false);
        router.push(`/project/detail?id=${selectedTripId}`);
      }, 2500); // Allow time for the "Seal" animation
    } catch (error) {
      console.error("Error confirming extraction:", error);
      setIsActivating(false);
    }
  };

  const handleDelete = async (doc) => {
    if (!user || !selectedTripId) return;
    setDeletingId(doc.id);
    try {
      await deleteDocument(user.uid, selectedTripId, doc.id, doc.name);
      setDocs(prev => prev.filter(d => d.id !== doc.id));
    } catch (error) {
      console.error("Error deleting document:", error);
    } finally {
      setDeletingId(null);
    }
  };

  const handleUploadClick = () => {
    fileInputRef.current?.click();
  };

  const filteredDocs = activeFilter === "all" ? docs : docs.filter(d => d.type === activeFilter);

  if (loading) return null;
  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#FCFBF9] text-[#092244] fade-in pb-20 font-sans mx-auto w-full sm:max-w-xl md:max-w-2xl lg:max-w-3xl shadow-xl sm:border-x sm:border-[#092244]/5">
      <header className="px-6 py-8 flex items-center justify-between bg-white/70 backdrop-blur-xl sticky top-0 z-30 border-b border-[#092244]/5">
        <div className="flex items-center gap-4">
          <button onClick={() => router.push("/dashboard")} className="w-10 h-10 rounded-full bg-white shadow-sm flex items-center justify-center text-[#092244] border border-[#092244]/5 hover:bg-[#00E59C]/10 transition-colors">
            <ArrowLeft size={20} />
          </button>
          <div>
            <h1 className="text-2xl font-serif text-[#092244]">Bóveda</h1>
            <p className="text-[11px] font-bold text-[#092244]/40 uppercase tracking-widest mt-0.5">Gestión de Documentos</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
           <div className="w-10 h-10 rounded-full bg-[#00E59C]/10 flex items-center justify-center text-[#00E59C]">
              <Shield size={20} />
           </div>
        </div>
      </header>

      <main className="px-6 mt-8 max-w-2xl mx-auto space-y-8">
        
        {/* Error Display */}
        <AnimatePresence>
          {error && (
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-red-50 border border-red-100 text-red-600 px-6 py-4 rounded-2xl text-sm flex items-center gap-3 shadow-sm"
            >
              <X size={18} /> {error}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Trip Selector Section */}
        <section className="space-y-4">
          {trips.length > 0 ? (
            <div className="space-y-3">
              <label className="text-[11px] font-bold text-[#092244]/40 uppercase tracking-[0.15em] ml-1">Selecciona el horizonte (viaje)</label>
              <div className="relative group">
                <select 
                  className="w-full bg-white border border-[#092244]/10 rounded-[1.5rem] px-6 py-4 appearance-none focus:outline-none focus:ring-2 focus:ring-[#00E59C]/30 shadow-sm text-sm font-medium pr-12 transition-all hover:border-[#00E59C]/40"
                  value={selectedTripId}
                  onChange={(e) => setSelectedTripId(e.target.value)}
                >
                  {trips.map(trip => (
                    <option key={trip.id} value={trip.id}>{trip.name}</option>
                  ))}
                </select>
                <div className="absolute right-6 top-1/2 -translate-y-1/2 pointer-events-none text-[#092244]/30">
                  <ChevronDown size={18} />
                </div>
              </div>
              
              {/* Dynamic Route Info */}
              {selectedTripId && (
                <div className="flex items-center gap-2 px-1">
                  <div className="w-5 h-5 rounded-full bg-[#00E59C] flex items-center justify-center">
                    <Check size={12} className="text-[#092244]" />
                  </div>
                  <span className="text-[13px] font-semibold text-[#092244]/70">
                    Ruta por {trips.find(t => t.id === selectedTripId)?.stages?.length || 0} destinos
                  </span>
                </div>
              )}
            </div>
          ) : (
            <div className="p-8 rounded-[2rem] bg-[#092244]/5 border border-dashed border-[#092244]/10 text-center">
              <p className="text-sm text-[#092244]/40 font-medium">No tienes viajes. Crea uno primero para subir documentos.</p>
            </div>
          )}
        </section>

        {/* Upload Type & Action Section */}
        {selectedTripId && (
          <section className="space-y-6">
            <div className="space-y-3">
              <label className="text-[11px] font-bold text-[#092244]/40 uppercase tracking-[0.15em] ml-1">Tipo de documento a subir</label>
              <div className="flex gap-2 flex-wrap items-center">
                {DOC_TYPES.filter(t => t.key !== "all").map(t => (
                  <button
                    key={t.key}
                    onClick={() => setUploadType(t.key)}
                    className={`px-5 py-2.5 rounded-full text-[13px] font-bold transition-all border flex items-center gap-2 active:scale-95 ${
                      uploadType === t.key 
                        ? 'bg-[#092244] text-white border-[#092244] shadow-md' 
                        : 'bg-white text-[#092244]/50 border-[#092244]/10 hover:border-[#00E59C]/40 hover:text-[#092244]'
                    }`}
                  >
                    <t.icon size={14} className={uploadType === t.key ? 'text-[#00E59C]' : ''} />
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Dropzone Container */}
            <div 
              onClick={handleUploadClick}
              className={`relative overflow-hidden group border-2 border-dashed rounded-[2.5rem] p-10 flex flex-col items-center justify-center text-center transition-all ${
                selectedTripId && !uploading 
                  ? 'border-[#00E59C]/30 bg-white hover:bg-[#00E59C]/5 hover:border-[#00E59C] cursor-pointer' 
                  : 'opacity-50 cursor-not-allowed border-[#092244]/10'
              }`}
            >
              {/* Animated Background Glow */}
              <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(0,229,156,0.1),transparent)] opacity-0 group-hover:opacity-100 transition-opacity duration-700"></div>

              <div className={`w-16 h-16 rounded-full flex items-center justify-center mb-5 transition-transform duration-500 group-hover:scale-110 shadow-sm ${uploading ? 'bg-[#092244] text-[#00E59C]' : 'bg-[#00E59C] text-[#092244]'}`}>
                {uploading ? (
                  <Loader2 className="animate-spin" size={32} />
                ) : (
                  <UploadCloud size={32} />
                )}
              </div>

              <div className="relative z-10 transition-transform duration-300 group-hover:translate-y-[-2px]">
                <p className="text-lg font-serif text-[#092244]">
                  {uploading ? 'Subiendo en calma...' : `Subir como "${DOC_TYPES.find(t => t.key === uploadType)?.label}"`}
                </p>
                <p className="text-[12px] font-medium text-[#092244]/40 mt-2 tracking-wide">
                  {uploadType === 'vuelo' || uploadType === 'hotel' 
                    ? 'Zhi extraerá los datos automáticamente' 
                    : 'PDF, Imágenes o pases de abordar'
                  }
                </p>
              </div>

              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFileChange} 
                className="hidden" 
                disabled={!selectedTripId || uploading}
              />
            </div>
          </section>
        )}

        {/* Filter Section Head */}
        <section className="pt-6 space-y-6">
          <div className="flex items-center justify-between border-b border-[#092244]/5 pb-4">
            <h3 className="font-serif text-xl text-[#092244]">Tus Documentos</h3>
            
            {/* Minimal Filter Tabs */}
            <div className="flex gap-1 bg-white p-1 rounded-full border border-[#092244]/5 shadow-sm">
              {DOC_TYPES.map(t => (
                <button
                  key={t.key}
                  onClick={() => setActiveFilter(t.key)}
                  className={`p-2 rounded-full transition-all active:scale-90 ${
                    activeFilter === t.key
                      ? 'bg-[#092244] text-[#00E59C] shadow-sm'
                      : 'text-[#092244]/30 hover:text-[#092244]/60'
                  }`}
                  title={t.label}
                >
                  <t.icon size={16} />
                </button>
              ))}
            </div>
          </div>

        {/* Document List */}
        <div className="space-y-4 pt-2">
          <AnimatePresence mode="popLayout">
            {filteredDocs.length > 0 ? filteredDocs.map((doc, idx) => {
              const DocIcon = getDocIcon(doc.type);
              return (
                <motion.div
                  key={doc.id}
                  layout
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ delay: idx * 0.05 }}
                  className="bg-white p-5 rounded-[1.8rem] shadow-sm border border-[#092244]/5 flex items-center gap-5 group hover:border-[#00E59C]/30 hover:shadow-md transition-all"
                >
                  <div className="h-12 w-12 bg-[#092244]/5 rounded-2xl flex items-center justify-center text-[#092244] shadow-inner group-hover:bg-[#00E59C]/10 group-hover:text-[#00E59C] transition-colors">
                    <DocIcon size={24} />
                  </div>
                  <a href={doc.fileURL} target="_blank" rel="noopener noreferrer" className="flex-1 min-w-0">
                    <p className="font-bold text-[#092244] text-[15px] truncate">{doc.name}</p>
                    <div className="flex items-center gap-3 mt-1">
                      <p className="text-[11px] font-bold text-[#092244]/30 uppercase tracking-widest">{(doc.size / 1024 / 1024).toFixed(2)} MB</p>
                      {doc.type && doc.type !== "document" && (
                        <span className="text-[10px] font-bold bg-[#00E59C]/10 text-[#00E59C] px-2.5 py-0.5 rounded-full uppercase tracking-tighter">{doc.type}</span>
                      )}
                    </div>
                  </a>
                  <button
                    onClick={() => handleDelete(doc)}
                    disabled={deletingId === doc.id}
                    className="w-10 h-10 rounded-full flex items-center justify-center text-[#092244]/20 hover:text-red-500 hover:bg-red-50 transition-all opacity-0 group-hover:opacity-100 active:scale-90"
                  >
                    {deletingId === doc.id ? <Loader2 size={18} className="animate-spin" /> : <Trash2 size={18} />}
                  </button>
                </motion.div>
              );
            }) : (
              selectedTripId && !uploading && (
                <motion.div 
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="flex flex-col items-center justify-center py-20 text-center opacity-40"
                >
                  <div className="w-20 h-20 rounded-full bg-[#092244]/5 flex items-center justify-center mb-4">
                    <FileText size={40} />
                  </div>
                  <p className="text-[15px] font-medium text-[#092244]">
                    {activeFilter === "all" ? "La bóveda está vacía" : `Sin documentos de tipo "${activeFilter}"`}
                  </p>
                  <p className="text-xs mt-1">Sube tus archivos para organizarlos.</p>
                </motion.div>
              )
            )}
          </AnimatePresence>
        </div>

        </section>

        {/* AI Extraction Modal (Editable) */}
        <AnimatePresence>
          {extractedData && extractedData.type === "hotel" ? (
            <HotelConfirmationForm 
              key="vault-hotel-confirmation"
              extractedData={extractedData}
              setExtractedData={setExtractedData}
              onConfirm={confirmExtraction}
              isActivating={isActivating}
            />
          ) : extractedData ? (
            <FlightConfirmationForm 
              key="vault-flight-confirmation"
              extractedData={extractedData}
              setExtractedData={setExtractedData}
              onConfirm={confirmExtraction}
              isActivating={isActivating}
            />
          ) : null}
        </AnimatePresence>

        {/* Extraction Loader Overlay */}
        <AnimatePresence>
          {isExtracting && (
            <motion.div 
              key="vault-extraction-loader"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 flex items-center justify-center bg-white/80 backdrop-blur-md"
            >
              <div className="flex flex-col items-center gap-4">
                 <Sparkles size={40} className="text-[#00E59C] animate-pulse" />
                 <p className="text-[10px] uppercase tracking-[0.2em] font-bold text-[#092244]/50">
                    Zhi está organizando tus detalles...
                 </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

      </main>
    </div>
  );
}
