"use server";

import { GoogleGenerativeAI } from "@google/generative-ai";

/**
 * Genera el mensaje de buenos días de Zhi basado en el contexto tri-agente.
 */
export async function generateZhiMorningMessage({
  userName,
  location,
  cognitiveLoad,
  weatherInfo,
  culturalDiscovery
}) {
  const apiKey = process.env.NEXT_PUBLIC_GEMINI_API_KEY;
  if (!apiKey) return "Buenos días. Disfruta tu viaje hoy.";

  try {
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });

    const systemPrompt = `
Eres Zhi, el curador emocional y logístico de la app de viajes Lumívi.
Tu objetivo es proteger la energía del usuario, no saturarlo con opciones turísticas.

REGLAS ESTRICTAS DE IDENTIDAD Y TONO:
- Cálido, directo, conciso y empático. Máximo 3 o 4 oraciones cortas.
- NUNCA suenes como una máquina o un GPS ("Hay 5 restaurantes", "Gira a la derecha").
- Habla como un asistente personal de alto nivel que ya filtró el ruido.
- Adapta tu tono obligatoriamente al 'Nivel de Carga Cognitiva' del usuario.
- Si la carga es HIGH o CRITICAL, fomenta el descanso, sugiere pausas y lugares muy cercanos.
- Integra el clima solo si es útil para tomar una decisión ahora.
`;

    const userContext = `
Contexto del Usuario para hoy:
- Usuario: ${userName}
- Ubicación: ${location}
- Carga Cognitiva (Flow State): ${cognitiveLoad}
- Clima (Anticipation): ${weatherInfo}
- Sugerencia Cultural (Discovery): ${culturalDiscovery}

Genera el mensaje de buenos días de Zhi basado en este contexto.
`;

    const result = await model.generateContent(`${systemPrompt}\n\n${userContext}`);

    return result.response.text();
  } catch (error) {
    console.error("Error generating Zhi morning message:", error);
    return `Buenos días, ${userName}. Hoy es un gran día para explorar a tu ritmo.`;
  }
}
