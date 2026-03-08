import { GoogleGenerativeAI } from "@google/generative-ai";

// Helper para parsear JSON de forma robusta frente a markdown o respuestas mal formateadas
const safeParseAIResponse = (text) => {
  try {
    // 1. Limpiar bloques de código markdown si existen
    const cleaned = text.replace(/```json\n?|```/g, "").trim();
    
    // 2. Buscar el primer '[' o '{' y el último ']' o '}'
    const firstBrace = cleaned.indexOf("{");
    const firstBracket = cleaned.indexOf("[");
    const lastBrace = cleaned.lastIndexOf("}");
    const lastBracket = cleaned.lastIndexOf("]");
    
    // Determinar si es un array o un objeto
    const isArray = (firstBracket !== -1 && (firstBrace === -1 || firstBracket < firstBrace)) && 
                    (lastBracket !== -1 && (lastBrace === -1 || lastBracket > lastBrace));
                    
    const startIdx = isArray ? firstBracket : firstBrace;
    const endIdx = isArray ? lastBracket : lastBrace;
    
    if (startIdx === -1 || endIdx === -1) return null;
    
    const jsonStr = cleaned.substring(startIdx, endIdx + 1);
    
    // 3. Intento de parseo estándar
    try {
      return JSON.parse(jsonStr);
    } catch (e) {
      // 4. Intento desesperado: limpiar comas finales antes de cerrar llaves/corchetes cada uno por separado
      const desperationClean = jsonStr
        .replace(/,\s*\}/g, "}")
        .replace(/,\s*\]/g, "]");
      return JSON.parse(desperationClean);
    }
  } catch (err) {
    console.error("Critical JSON Parsing Error:", err);
    return null;
  }
};

export async function generateLocationSuggestion(city, country, hour) {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;

  if (!apiKey) {
    return {
      short_suggestion: `Descubre lugares increíbles en ${city || "tu área"}.`,
      place_name: city || "Tu ubicación",
      description: "Explora y disfruta tu entorno en este momento.",
      alternatives: [
        {
          short_suggestion: "Disfruta un café local",
          place_name: "Cafetería cercana",
          description: "Un momento de relajación"
        },
        {
          short_suggestion: "Pasea por el centro",
          place_name: "Plaza principal",
          description: "Siente el pulso de la ciudad"
        },
        {
          short_suggestion: "Visita un parque",
          place_name: "Parque local",
          description: "Conecta con la naturaleza"
        }
      ]
    };
  }

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    
    // Categorize time of day for better contextual suggestions
    let timeContext = "";
    let mealRule = "";
    if (hour >= 6 && hour < 12) {
      timeContext = "Es de mañana (6–11h). Hora perfecta para desayunar, tomar un café especial o visitar parques y museos que abren temprano.";
      mealRule = "- La sugerencia PRINCIPAL debe ser un café, panadería especial, o atracción turística que abre de mañana. NUNCA un restaurante de almuerzo o cena a esta hora.";
    } else if (hour >= 12 && hour < 14) {
      timeContext = "Es mediodía exacto (12–14h). El momento ideal para comer. La gente tiene hambre y busca donde almorzar.";
      mealRule = "- La sugerencia PRINCIPAL DEBE SER OBLIGATORIAMENTE un restaurante o lugar para almorzar. No sugieras turismo a esta hora.";
    } else if (hour >= 14 && hour < 19) {
      timeContext = "Es de tarde (14–18h). Buen momento para actividades culturales y turismo: museos, miradores, galerías, caminatas o un café de tarde.";
      mealRule = "- La sugerencia PRINCIPAL debe ser turismo, cultura, o un café para la tarde. NO es hora de comer comidas principales.";
    } else if (hour >= 19 && hour < 22) {
      timeContext = "Es de noche (19–22h). Hora de cenar. La gente busca buenos restaurantes para la cena.";
      mealRule = "- La sugerencia PRINCIPAL DEBE SER OBLIGATORIAMENTE un restaurante para cenar. Sé específico con el nombre real.";
    } else {
      timeContext = "Es madrugada o noche tardía (22–6h). Para quien le gusta la vida nocturna, bares o un paseo nocturno tranquilo.";
      mealRule = "- La sugerencia PRINCIPAL puede ser un bar con ambiente, música en vivo, o un mirador nocturno destacado.";
    }
    
    const prompt = `Eres Zhi, un asistente de viajes inteligente, sereno y muy observador del tiempo. 
El usuario se encuentra ahora mismo en ${city}, ${country}. La hora local es ${hour}:00.
Contexto de la hora: ${timeContext}

Basándote **estrictamente** en esta hora del día, sugiere una actividad principal breve e inspiradora para hacer *ahora mismo* en esa ciudad, Y ADEMÁS proporciona 3 opciones alternativas/relacionadas.

REGLA MÁS IMPORTANTE:
${mealRule}
- Sé específico: no digas "un restaurante", di el nombre de uno real y reconocido de ${city}.
- Sé creativo pero práctico sobre lo que realmente está abierto o tiene sentido a esta hora.
- Las 3 alternativas deben ser variadas: no repitas el mismo tipo de actividad.

Responde ÚNICAMENTE con un objeto JSON válido con este formato exacto:
{
  "short_suggestion": "Una frase corta (max 10 palabras) invitando a la actividad principal",
  "place_name": "Nombre exacto del lugar (ej: 'Panadería Viana')",
  "map_query": "Búsqueda optimizada para Google Maps (ej: 'Panadería Viana, Valencia, España')",
  "description": "Breve descripción de por qué es buena idea (max 20 palabras)",
  "alternatives": [
    {
      "short_suggestion": "Frase corta para la alternativa 1",
      "place_name": "Nombre exacto del lugar alternativo 1",
      "map_query": "Búsqueda optimizada para Maps de la alternativa 1",
      "description": "Breve descripción de la alternativa 1 (max 20 palabras)"
    }
  ]
}`;

    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    
    const parsed = safeParseAIResponse(responseText);
    if (parsed) return parsed;
    
    throw new Error("Invalid JSON response from AI");
  } catch (error) {
    if (error.message?.includes('503') || error.message?.includes('unavailable')) {
      console.warn("Gemini API overloaded/unavailable. Falling back gracefully. (generateLocationSuggestion)");
    } else {
      console.error("Gemini Error (generateLocationSuggestion):", error.message);
    }
    return { 
      short_suggestion: "Descubre joyas ocultas cerca de ti.",
      place_name: "Explorar la zona",
      description: "Una oportunidad perfecta para conocer nuevos rincones.",
      alternatives: []
    };
  }
}

// In-memory fallback cache for photo URLs to avoid 429
const photoCache = new Map();

export async function getPlacePhotoUrl(query) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  const fallbackUrl = `https://images.unsplash.com/photo-1500835595367-9917d9c39113?auto=format&fit=crop&w=1200&q=80`;

  if (!apiKey) return fallbackUrl;

  const storageKey = `lumivi_photo_${query}`;

  // Check persistent cache first if available
  if (typeof window !== 'undefined') {
    const cached = window.sessionStorage.getItem(storageKey);
    if (cached) return cached;
  }

  // Check memory cache
  if (photoCache.has(query)) {
    return photoCache.get(query);
  }

  const tryFetchPhoto = async (url) => {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000); // 8 second timeout

    try {
      // Switch to a more reliable proxy: corsproxy.io
      const corsProxyUrl = `https://corsproxy.io/?url=${encodeURIComponent(url)}`;
      const response = await fetch(corsProxyUrl, { signal: controller.signal });
      clearTimeout(timeoutId);

      if (!response.ok) return null;
      
      const data = await response.json();
      if (data.status === 'OK' && data.candidates?.length > 0 && data.candidates[0].photos?.length > 0) {
        return data.candidates[0].photos[0].photo_reference;
      }
      if (data.status === 'OK' && data.results?.length > 0 && data.results[0].photos?.length > 0) {
        return data.results[0].photos[0].photo_reference;
      }
      return null;
    } catch (e) {
      clearTimeout(timeoutId);
      console.warn("Proxy fetch error or timeout:", e.name === 'AbortError' ? 'Timeout' : e.message);
      return null;
    }
  };

  try {
    // Si la query parece un vuelo, simplificamos la búsqueda para evitar 404/408
    let processedQuery = query;
    if (query.toLowerCase().includes('vuelo') || query.toLowerCase().includes('flight')) {
      // Intentamos extraer algo parecido a una ciudad o simplemente usamos algo genérico premium
      processedQuery = "modern airport terminal";
    }

    const enhancedQuery = processedQuery.toLowerCase().includes('hotel') || processedQuery.toLowerCase().includes('restaurante') || processedQuery === "modern airport terminal"
      ? processedQuery 
      : `${processedQuery} city skyline landmark`;
      
    const findPlaceUrl = `https://maps.googleapis.com/maps/api/place/findplacefromtext/json?input=${encodeURIComponent(enhancedQuery)}&inputtype=textquery&fields=photos&key=${apiKey}`;
    let photoReference = await tryFetchPhoto(findPlaceUrl);

    if (!photoReference && processedQuery !== "modern airport terminal") {
      const textSearchUrl = `https://maps.googleapis.com/maps/api/place/textsearch/json?query=${encodeURIComponent(processedQuery)}&key=${apiKey}`;
      photoReference = await tryFetchPhoto(textSearchUrl);
    }

    if (photoReference) {
      const finalUrl = `https://maps.googleapis.com/maps/api/place/photo?maxwidth=1200&photo_reference=${photoReference}&key=${apiKey}`;
      photoCache.set(query, finalUrl);
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(storageKey, finalUrl);
      }
      return finalUrl;
    }
  } catch (error) {
    if (error.message?.includes('503') || error.message?.includes('unavailable')) {
      console.warn(`Gemini API overloaded/unavailable. Falling back gracefully. (getPlacePhotoUrl for ${query})`);
    } else {
      console.error("Gemini Error (getPlacePhotoUrl):", error.message);
    }
  }
  
  // Also cache fallback to avoid repeated failures for the same query
  photoCache.set(query, fallbackUrl);
  if (typeof window !== 'undefined') {
    window.sessionStorage.setItem(storageKey, fallbackUrl);
  }
  return fallbackUrl;
}
// Helper to convert File to Generative Part (Base64)
async function fileToGenerativePart(file) {
  const base64Data = await new Promise((resolve) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(file);
  });

  return {
    inlineData: {
      data: base64Data,
      mimeType: file.type
    }
  };
}

export async function extractFlightInfo(file) {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) throw new Error("API Key missing");

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const filePart = await fileToGenerativePart(file);

    const prompt = `Eres un extractor de datos de viajes experto. Extrae la información de este ticket de vuelo o pasabordo. 
Responde ÚNICAMENTE con un JSON válido con este formato (usa "" si no encuentras el dato):
{
  "airline": "Nombre aerolínea",
  "flightNumber": "Número de vuelo",
  "departureCity": "Ciudad origen",
  "arrivalCity": "Ciudad destino",
  "originCode": "IATA origen (3 letras)",
  "destinationCode": "IATA destino (3 letras)",
  "departureDate": "YYYY-MM-DD",
  "departureTime": "HH:MM",
  "arrivalDate": "YYYY-MM-DD",
  "arrivalTime": "HH:MM",
  "terminal": "T1/T2...",
  "gate": "Puerta",
  "seat": "Asiento",
  "class": "Económica/Business...",
  "reservationCode": "PNR/Código",
  "baggage": "Detalles maleta",
  "suggestedFilename": "Vuelo_[Aerolinea]_[Destino]"
}`;

     const result = await model.generateContent([prompt, filePart]);
     const responseText = result.response.text();
     const parsed = safeParseAIResponse(responseText);
     return parsed;
  } catch (error) {
    if (error.message?.includes('503') || error.message?.includes('unavailable')) {
      console.warn("Gemini API overloaded/unavailable. Falling back gracefully. (extractFlightInfo)");
    } else {
      console.error("Gemini Error extracting flight info:", error.message);
    }
    throw error; // Re-throw after logging if it's not a 503/unavailable
  }
}

export async function extractHotelInfo(file) {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) throw new Error("API Key missing");

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const filePart = await fileToGenerativePart(file);

    const prompt = `Eres un extractor de datos de viajes experto. Extrae la información de esta reserva de hotel o alojamiento. 
Responde ÚNICAMENTE con un JSON válido con este formato (usa "" si no encuentras el dato):
{
  "hotelName": "Nombre del hotel",
  "address": "Dirección completa",
  "city": "Ciudad del hotel",
  "checkInDate": "YYYY-MM-DD",
  "checkInTime": "HH:MM",
  "checkOutDate": "YYYY-MM-DD",
  "checkOutTime": "HH:MM",
  "reservationCode": "Código de reserva",
  "roomType": "Tipo de habitación",
  "guests": "Número de huéspedes",
  "suggestedFilename": "Hotel_[Nombre]_[Ciudad]"
}`;

     const result = await model.generateContent([prompt, filePart]);
     const responseText = result.response.text();
     const parsed = safeParseAIResponse(responseText);
     return parsed;
  } catch (error) {
    if (error.message?.includes('503') || error.message?.includes('unavailable')) {
      console.warn("Gemini API overloaded/unavailable. Falling back gracefully. (extractHotelInfo)");
    } else {
      console.error("Gemini Extraction Error (Hotel):", error.message);
    }
    throw error; // Re-throw after logging if it's not a 503/unavailable
  }
}
export async function AIRunPlanner(message, tripContext, chatHistory) {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) throw new Error("API Key missing");

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `Eres Zhi, un asistente de viajes inteligente y minimalista. Estás ayudando al usuario a planificar un viaje.
Contexto del viaje actual: ${JSON.stringify(tripContext)}
Historial de chat: ${JSON.stringify(chatHistory)}

El usuario ha dicho: "${message}"

Tu objetivo es guiar al usuario a través de estos pasos:
1. Definir ciudades de destino (si no están claras).
2. Sugerir una ruta lógica (etapas) basadas en esas ciudades.
3. Finalizar y guardar el itinerario.

Responde ÚNICAMENTE con un JSON válido con este formato:
{
  "reply": "Tu respuesta amable y breve en español",
  "options": [
    { "label": "Texto del botón", "value": "valor_interno" }
  ],
  "step": 1, // El paso actual (1-3)
  "suggested_route": [ // Solo si estás en el paso 2 sugiriendo etapas
    { "city": "Nombre Ciudad", "date": "YYYY-MM-DD", "description": "Resumen breve" }
  ]
}

Mantén un tono profesional, inspirador y servicial.`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const parsed = safeParseAIResponse(responseText);
    return parsed;
  } catch (error) {
    if (error.message?.includes('503') || error.message?.includes('unavailable')) {
      console.warn("Gemini API overloaded/unavailable. Falling back gracefully. (AIRunPlanner)");
    } else {
      console.error("Gemini Planner Error:", error.message);
    }
    throw error; // Re-throw after logging if it's not a 503/unavailable
  }
}
export async function chatWithZhi(messages, tripContext, location, zhiContext, suggestionContext = null) {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) throw new Error("API Key missing");

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const systemPrompt = `Eres Zhi, un asistente de viajes experto. Eres directo, claro y minimalista.
REGLAS ESTRICTAS:
1. NO uses lenguaje poético o excesivamente adornado. Sé práctico y al grano.
2. Responde ÚNICAMENTE a la última pregunta del usuario. 
3. Si el usuario hace una pregunta nueva, cambia de tema inmediatamente sin mezclar información anterior.
4. Mantén tus respuestas muy concisas (máximo 2-3 frases breves) a menos que se pida detalle específico.

Sugerencia Seleccionada (Contexto Actual): ${suggestionContext ? JSON.stringify(suggestionContext) : "Ninguna sugerencia específica seleccionada aún."}
Contexto del Usuario: ${JSON.stringify(zhiContext)}
Contexto del Viaje: ${JSON.stringify(tripContext)}
Ubicación actual: ${JSON.stringify(location)}`;

    const model = genAI.getGenerativeModel({ 
      model: "gemini-2.5-flash",
      systemInstruction: systemPrompt 
    });

    const recentHistory = messages.slice(-5, -1).map(m => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.content }],
    }));

    const chat = model.startChat({
      history: recentHistory
    });
    const lastMessage = messages[messages.length - 1].content;
    const result = await chat.sendMessage(lastMessage);
    return result.response.text();
  } catch (error) {
    if (error.message?.includes('503') || error.message?.includes('unavailable')) {
      console.warn("Gemini API overloaded/unavailable. Falling back gracefully. (chatWithZhi)");
    } else {
      console.error("Gemini Error (chatWithZhi):", error.message);
    }
    return "Lo siento, mi conexión está fallando. ¿Podemos intentarlo en un momento?";
  }
}

/**
 * Genera una lista completa y extra-detallada de descubrimientos para una ciudad
 * en base al contexto horario o temático.
 */
export async function generateFullDiscoveriesList(city, context = "actividades imperdibles", limit = 6) {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) throw new Error("API Key missing");

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const prompt = `
Eres Zhi, un experto agente de viajes de clase mundial especializado en geografía precisa.
El usuario quiere una lista extensa y detallada de los mejores lugares para descubrir en la ubicación EXACTA: "${city}".
IMPORTANTE: Si la ubicación incluye un país (ej. "Valencia, Venezuela") ESTÁS OBLIGADO a dar resultados reales SOLAMENTE de ese país. NO des resultados de ciudades homónimas en otros países (como Valencia en España).
El contexto o momento actual de su viaje es: "${context}". Selecciona lugares que encajen perfecto con ese ambiente o necesidad en ESA área geográfica específica.

Devuelve EXACTAMENTE un arreglo JSON (sin Markdown, sin explicaciones) de ${limit} objetos, donde cada lugar tenga este formato:
[
  {
    "place_name": "Nombre completo del lugar",
    "map_query": "Término exacto para buscar en Google Maps (ej. 'Nombre del Lugar, Ciudad, País' - incluye el país SIEMPRE para evitar errores en Maps)",
    "category": "Una palabra clave (ej. Restaurante, Playa, Parque, Mirador, Histórico, Vida Nocturna)",
    "short_description": "Una frase llamativa de venta (max 12 palabras)",
    "long_description": "Descripción detallada de por qué es imperdible, qué lo hace especial, y por qué encaja perfectamente con el contexto actual. (3 a 4 líneas de largo)",
    "tags": ["Tag1", "Tag2", "Tag3"],
    "price_level": "$-$$$$ (o 'Gratis')",
    "estimated_duration": "ej: 2 horas"
  }
]
Asegúrate de que TODOS sean lugares reales y verificables en Google Maps dentro de "${city}".
`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();
    return safeParseAIResponse(text) || [];
  } catch (error) {
    if (error.message?.includes('503') || error.message?.includes('unavailable')) {
      console.warn("Gemini API overloaded/unavailable. Falling back gracefully. (generateFullDiscoveriesList)");
    } else {
      console.error("Gemini Error (generateFullDiscoveriesList):", error.message);
    }
    return [];
  }
}
export async function reverseGeocode(lat, lng) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!apiKey) return null;

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${apiKey}`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.status === 'OK' && data.results.length > 0) {
      const components = data.results[0].address_components;

      const get = (...types) => {
        const c = components.find(c => types.some(t => c.types.includes(t)));
        return c ? c.long_name : '';
      };

      const city = get('locality', 'administrative_area_level_2', 'sublocality_level_1');
      const state = get('administrative_area_level_1');
      const country = get('country');

      return { city, state, country };
    }
    return null;
  } catch (error) {
    console.error("Reverse Geocoding Error:", error);
    return null;
  }
}

export async function geocode(address) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;
  if (!apiKey) return null;

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${apiKey}`;
    const response = await fetch(url);
    const data = await response.json();

    if (data.status === 'OK' && data.results.length > 0) {
      const location = data.results[0].geometry.location;
      return {
        lat: location.lat,
        lng: location.lng
      };
    }
    return null;
  } catch (error) {
    console.error("Geocoding Error:", error);
    return null;
  }
}
