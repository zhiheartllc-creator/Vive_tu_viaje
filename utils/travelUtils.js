/**
 * utilidades para el procesamiento de rutas y destinos
 */

export const normalizeString = (s) => 
  (s || "").toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/**
 * Calcula la ruta inteligente fusionando planes iniciales con datos reales de tiquetes.
 */
export const calculateSmartRoute = (trip, stages = []) => {
  if (!trip) return { displayCities: [], hasNewCity: false };
  
  const initialCities = trip.cities || [];
  const initialNormals = initialCities.map(normalizeString);
  
  const stageCities = [...stages]
    .filter(s => ["flight", "train", "bus"].includes(s.type))
    .sort((a, b) => {
      const dateA = (a.date || "9999-99-99") + (a.time || "00:00");
      const dateB = (b.date || "9999-99-99") + (b.time || "00:00");
      return dateA.localeCompare(dateB);
    })
    .reduce((acc, s) => {
      const citiesInStage = [s.departureCity, s.arrivalCity].filter(Boolean);
      citiesInStage.forEach(c => {
        if (!acc.find(already => normalizeString(already) === normalizeString(c))) {
          acc.push(c);
        }
      });
      return acc;
    }, []);
  
  const result = [];
  const usedNormals = new Set();

  stageCities.forEach(sc => {
    result.push(sc);
    usedNormals.add(normalizeString(sc));
  });

  initialCities.forEach(ic => {
    const nic = normalizeString(ic);
    if (!usedNormals.has(nic)) {
      result.push(ic);
      usedNormals.add(nic);
    }
  });

  const hasNewCity = stageCities.some(sc => !initialNormals.includes(normalizeString(sc)));

  return { displayCities: result, hasNewCity };
};

/**
 * Determina la "Siguiente Acción" o tarea pendiente recomendada para el usuario.
 */
export const getNextAction = (trip, stages = []) => {
  if (!trip) return null;
  const { displayCities } = calculateSmartRoute(trip, stages);
  const flights = stages.filter(s => ["flight", "train", "bus"].includes(s.type));
  const hotels = stages.filter(s => s.type === "hotel");
  const activities = stages.filter(s => s.type === "activity");

  if (stages.length === 0) {
    if (displayCities.length > 0) {
      return {
        title: `Busca cómo llegar a ${displayCities[0]}`,
        subtitle: "Tu viaje empieza aquí. Reserva tu primer tiquete.",
        icon: "flight_takeoff",
        actionText: "Buscar vuelos"
      };
    }
    return {
      title: "Planifica tus fechas",
      subtitle: "Aún no tienes fechas exactas ni reservas.",
      icon: "calendar_month",
      actionText: "Definir fechas"
    };
  }

  const destCities = flights.map(f => normalizeString(f.arrivalCity)).filter(Boolean);
  const hotelStages = stages.filter(s => 
    s.type === "hotel" || 
    normalizeString(s.title).includes("hotel") || 
    normalizeString(s.title).includes("alojamiento") ||
    normalizeString(s.title).includes("hospedaje")
  );

  for (let dest of destCities) {
    const hasHotel = hotelStages.some(s => {
      const stageCity = normalizeString(s.city || "");
      const stageTitle = normalizeString(s.title || "");
      return stageCity.includes(dest) || dest.includes(stageCity) || stageTitle.includes(dest);
    });
    
    if (!hasHotel) {
      const realName = displayCities.find(dc => normalizeString(dc) === dest) || dest;
      return {
        title: `Reserva tu hotel en ${realName}`,
        subtitle: `Ya tienes cómo llegar, pero te falta dónde dormir.`,
        icon: "hotel",
        actionText: "Ver opciones"
      };
    }
  }

  if (activities.length === 0 && hotels.length > 0) {
    const firstCity = displayCities.length > 0 ? displayCities[0] : "el destino";
    return {
      title: `Descubre qué hacer en ${firstCity}`,
      subtitle: "Ya tienes alojamiento. Planifica tus visitas.",
      icon: "attractions",
      actionText: "Explorar"
    };
  }

  return {
    title: "Revisa el clima y empaca",
    subtitle: "Tus reservas principales están completas.",
    icon: "luggage",
    actionText: "Ver clima"
  };
};

/**
 * Calcula el estado de flujo cognitivo (Travel Flow Guardian)
 */
export const calcCognitiveLoad = (stages = [], trip) => {
  const now = new Date();
  const dayInMs = 24 * 60 * 60 * 1000;
  const fortyEightHoursAgo = new Date(now.getTime() - (2 * dayInMs));

  let consecutive_travel_days = 0;
  if (trip?.createdAt) {
    const start = trip.createdAt.toDate ? trip.createdAt.toDate() : new Date(trip.createdAt);
    consecutive_travel_days = Math.max(0, Math.round((now - start) / dayInMs));
  }

  const high_intensity_keywords = ["tour", "parque", "aventura", "caminata", "hike", "museum", "museo", "largo", "full day"];
  const high_intensity_activities = stages.filter(s => 
    s.type === "activity" && 
    high_intensity_keywords.some(k => (s.title || "").toLowerCase().includes(k))
  ).length;

  const transfers_last_48h = stages.filter(s => {
    if (!["flight", "train", "bus"].includes(s.type)) return false;
    try {
      const stageDate = new Date(s.date + "T" + (s.time || "00:00"));
      return stageDate >= fortyEightHoursAgo && stageDate <= now;
    } catch(e) { return false; }
  }).length;

  let rest_score = 85; 
  rest_score -= (transfers_last_48h * 10);
  rest_score -= (high_intensity_activities * 5);
  
  const lateActivities = stages.filter(s => {
    if (!s.time) return false;
    const hour = parseInt(s.time.split(':')[0]);
    return hour >= 21 || hour <= 5;
  }).length;
  rest_score -= (lateActivities * 5);

  rest_score = Math.max(0, Math.min(100, rest_score));

  // 5. Cognitive Load Status (Brain Logic with weights)
  let stressScore = 0;
  stressScore += consecutive_travel_days * 10;
  stressScore += high_intensity_activities * 15;
  stressScore += transfers_last_48h * 20;

  if (rest_score < 50) {
    stressScore += 30; // Poor sleep spikes load
  } else if (rest_score >= 80) {
    stressScore -= 20; // Good rest mitigates load
  }

  let status = "LOW";
  if (stressScore >= 80) status = "CRITICAL";
  else if (stressScore >= 55) status = "HIGH";
  else if (stressScore >= 30) status = "OPTIMAL";
  else status = "LOW";

  return {
    consecutive_travel_days,
    high_intensity_activities,
    transfers_last_48h,
    rest_score,
    cognitive_load_status: status,
    stress_score: stressScore
  };
};

/**
 * Obtiene el clima actual para unas coordenadas dadas usando Open-Meteo.
 */
export async function getCurrentWeather(lat, lng) {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current_weather=true&timezone=auto`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.current_weather) {
      return {
        temp: Math.round(data.current_weather.temperature),
        condition: data.current_weather.weathercode,
        isDay: data.current_weather.is_day
      };
    }
    return null;
  } catch (error) {
    console.error("Weather Error:", error);
    return null;
  }
}
