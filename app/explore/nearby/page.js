"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { useGeolocated } from "react-geolocated";
import { 
  ArrowLeft, MapPin, Navigation, Star, Clock, 
  X, Briefcase, Camera, Coffee, Utensils, Sparkles
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import Script from "next/script";
import LottieAnimation from "../../../components/LottieAnimation";

// Map style definition (Modern Dark/Premium)
const mapStyles = [
  {
    "elementType": "geometry",
    "stylers": [{ "color": "#121d2e" }]
  },
  {
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#746855" }]
  },
  {
    "elementType": "labels.text.stroke",
    "stylers": [{ "color": "#121d2e" }]
  },
  {
    "featureType": "administrative.locality",
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#d59563" }]
  },
  {
    "featureType": "poi",
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#d59563" }]
  },
  {
    "featureType": "poi.park",
    "elementType": "geometry",
    "stylers": [{ "color": "#182a35" }]
  },
  {
    "featureType": "poi.park",
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#6b9a76" }]
  },
  {
    "featureType": "road",
    "elementType": "geometry",
    "stylers": [{ "color": "#233345" }]
  },
  {
    "featureType": "road",
    "elementType": "geometry.stroke",
    "stylers": [{ "color": "#1b2838" }]
  },
  {
    "featureType": "road",
    "elementType": "labels.text.fill",
    "stylers": [{ "color": "#9ca5b3" }]
  },
  {
    "featureType": "road.highway",
    "elementType": "geometry",
    "stylers": [{ "color": "#2f4858" }]
  },
  {
    "featureType": "water",
    "elementType": "geometry",
    "stylers": [{ "color": "#17263c" }]
  }
];

export default function NearbyMapPage() {
  const router = useRouter();
  const mapRef = useRef(null);
  const [map, setMap] = useState(null);
  const [places, setPlaces] = useState([]);
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [loading, setLoading] = useState(true);
  const [addressContext, setAddressContext] = useState(null);
  const markersRef = useRef([]);

  const { coords, isGeolocationAvailable, isGeolocationEnabled } = useGeolocated({
    positionOptions: { enableHighAccuracy: true },
    userDecisionTimeout: 5000,
  });

  const initMap = () => {
    if (!mapRef.current || !window.google) return;

    // Default center (Bogotá) if coords not yet available
    const center = coords ? { lat: coords.latitude, lng: coords.longitude } : { lat: 4.6097, lng: -74.0817 };
    
    const googleMap = new window.google.maps.Map(mapRef.current, {
      center,
      zoom: 15,
      styles: mapStyles,
      disableDefaultUI: true,
      zoomControl: false,
      gestureHandling: 'greedy'
    });

    setMap(googleMap);
    setLoading(false);
  };

  // Update center when coords arrive
  useEffect(() => {
    if (map && coords) {
      const pos = { lat: coords.latitude, lng: coords.longitude };
      map.setCenter(pos);
      
      // User Marker
      new window.google.maps.Marker({
        position: pos,
        map,
        title: "Tú estás aquí",
        icon: {
          path: window.google.maps.SymbolPath.CIRCLE,
          scale: 10,
          fillColor: "#00E59C",
          fillOpacity: 1,
          strokeWeight: 4,
          strokeColor: "white",
        }
      });

      fetchNearbyPlaces(pos);
    }
  }, [map, coords]);

  const fetchNearbyPlaces = async (pos) => {
    try {
      const { reverseGeocode, generateFullDiscoveriesList, getPlacePhotoUrl, geocode } = await import('../../../utils/aiUtils');
      
      // 1. Get city context
      const geoContext = await reverseGeocode(pos.lat, pos.lng);
      setAddressContext(geoContext);
      
      if (geoContext?.city) {
        // 2. Fetch recommendations from Gemini (Zhi)
        const hour = new Date().getHours();
        const results = await generateFullDiscoveriesList(geoContext.city, `actividades cerca de coordenadas ${pos.lat}, ${pos.lng}`, 6);
        
        // 3. Geocode and Place Markers
        const placesWithCoords = [];
        markersRef.current.forEach(m => m.setMap(null));
        markersRef.current = [];

        for (const place of results) {
          const loc = await geocode(place.map_query || `${place.place_name}, ${geoContext.city}`);
          if (loc) {
            const photoUrl = await getPlacePhotoUrl(place.map_query);
            const enrichedPlace = { ...place, lat: loc.lat, lng: loc.lng, photoUrl };
            placesWithCoords.push(enrichedPlace);

            const marker = new window.google.maps.Marker({
              position: loc,
              map,
              title: place.place_name,
              animation: window.google.maps.Animation.DROP,
              icon: {
                url: getIconPath(place.category),
                scaledSize: new window.google.maps.Size(40, 40)
              }
            });

            marker.addListener("click", () => {
              setSelectedPlace(enrichedPlace);
              map.panTo(loc);
            });

            markersRef.current.push(marker);
          }
        }
        setPlaces(placesWithCoords);
      }
    } catch (err) {
      console.error("Error fetching nearby Zhi places:", err);
    }
  };

  const getIconPath = (category) => {
    const cat = category?.toLowerCase() || "";
    if (cat.includes("restaurante") || cat.includes("comida")) return "https://maps.google.com/mapfiles/ms/icons/restaurant.png";
    if (cat.includes("museo") || cat.includes("cultura")) return "https://maps.google.com/mapfiles/ms/icons/art.png";
    if (cat.includes("parque") || cat.includes("naturaleza")) return "https://maps.google.com/mapfiles/ms/icons/parks.png";
    return "https://maps.google.com/mapfiles/ms/icons/blue-dot.png";
  };

  if (loading && !coords) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-[#121d2e] gap-4">
        <LottieAnimation width={120} height={120} />
        <p className="text-white font-medium animate-pulse tracking-widest uppercase text-[10px]">Ubicando tu posición...</p>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-full overflow-hidden bg-[#121d2e]">
      {/* Google Maps API Script */}
      <Script
        id="google-maps-script"
        src={`https://maps.googleapis.com/maps/api/js?key=${process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY}&libraries=places`}
        strategy="afterInteractive"
        onLoad={() => initMap()}
      />
      {/* Header Overlay */}
      <div className="absolute top-0 left-0 right-0 z-20 p-6 flex items-center justify-between pointer-events-none">
        <button 
          onClick={() => router.back()}
          className="w-12 h-12 flex items-center justify-center rounded-full bg-white/10 backdrop-blur-xl border border-white/10 text-white pointer-events-auto shadow-2xl"
        >
          <ArrowLeft size={24} />
        </button>
        <div className="text-center">
          <h2 className="text-white font-serif text-lg font-bold">Mapa Cercano</h2>
          <p className="text-[#00E59C] text-[9px] font-bold tracking-[0.2em] uppercase flex items-center justify-center gap-1">
            <Sparkles size={10} /> Zhi Intelligence
          </p>
        </div>
        <div className="w-12 h-12" />
      </div>

      {/* Map Container */}
      <div ref={mapRef} className="absolute inset-0 z-10" />

      {/* Place Detail Card */}
      <AnimatePresence>
        {selectedPlace && (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 25, stiffness: 200 }}
            className="absolute bottom-0 left-0 right-0 z-30 p-6 sm:max-w-md mx-auto"
          >
            <div className="bg-[#121d2e]/90 backdrop-blur-2xl rounded-[32px] border border-white/10 shadow-2xl overflow-hidden text-white">
              <div className="relative h-44 overflow-hidden">
                <img 
                  src={selectedPlace.photoUrl || "https://images.unsplash.com/photo-1503220317375-aaad61436b1b?auto=format&fit=crop&w=800&q=80"} 
                  className="w-full h-full object-cover"
                  alt={selectedPlace.place_name}
                />
                <button 
                  onClick={() => setSelectedPlace(null)}
                  className="absolute top-4 right-4 size-8 flex items-center justify-center rounded-full bg-black/40 backdrop-blur-md border border-white/20"
                >
                  <X size={16} />
                </button>
                <div className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 px-3 py-1 bg-[#00E59C] rounded-full text-[#121d2e] text-[10px] font-bold uppercase tracking-wider">
                  {selectedPlace.category}
                </div>
              </div>
              
              <div className="p-6">
                <div className="flex justify-between items-start mb-2">
                  <h3 className="font-serif text-2xl font-bold">{selectedPlace.place_name}</h3>
                  <div className="flex items-center gap-1 text-[#00E59C] font-bold text-sm">
                    <Star size={14} fill="#00E59C" /> 4.8
                  </div>
                </div>
                
                <p className="text-[#00E59C] text-xs font-semibold mb-4 uppercase tracking-wide">
                  {selectedPlace.short_description}
                </p>
                
                <p className="text-white/60 text-sm leading-relaxed mb-6 line-clamp-3">
                  {selectedPlace.long_description}
                </p>
                
                <div className="flex items-center gap-4 mb-6 text-xs text-white/40">
                  <div className="flex items-center gap-1.5">
                    <Clock size={14} /> {selectedPlace.estimated_duration || "1-2 horas"}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Navigation size={14} /> A { (Math.random() * 2 + 0.2).toFixed(1) } km
                  </div>
                </div>

                <button 
                  onClick={() => {
                    const query = encodeURIComponent(selectedPlace.map_query || `${selectedPlace.place_name}, ${addressContext?.city}`);
                    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
                  }}
                  className="w-full h-14 bg-[#00E59C] text-[#121d2e] rounded-full font-bold flex items-center justify-center gap-3 active:scale-95 transition-all shadow-xl shadow-[#00E59C]/20"
                >
                  <Navigation size={20} />
                  CÓMO LLEGAR
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Action for Location Refresh */}
      <button 
        onClick={() => {
          if (coords && map) {
            map.panTo({ lat: coords.latitude, lng: coords.longitude });
            map.setZoom(15);
          }
        }}
        className="absolute bottom-8 right-8 z-20 w-14 h-14 rounded-full bg-[#00E59C] text-[#121d2e] flex items-center justify-center shadow-2xl active:scale-90 transition-all"
      >
        <Navigation size={24} className="rotate-45" />
      </button>

      <style jsx global>{`
        .gm-style-iw {
          display: none !important;
        }
        .gm-style-cc {
          display: none !important;
        }
        button:focus {
          outline: none;
        }
      `}</style>
    </div>
  );
}
