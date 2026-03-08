"use server";

import { doc, getDoc, updateDoc } from 'firebase/firestore';
import { db } from '../../firebase/config';

/**
 * Función que calcula el desgaste matemático (Brain Logic).
 */
function calculateCognitiveLoad(state) {
  let stressScore = 0;

  // Asignamos pesos a cada factor que drena energía
  stressScore += (state.consecutive_travel_days || 0) * 10;
  stressScore += (state.high_intensity_activities || 0) * 15;
  stressScore += (state.transfers_last_48h || 0) * 20;

  // El descanso mitiga el estrés. Si el rest_score es bajo, penaliza más.
  if (state.rest_score < 50) {
    stressScore += 30; // Noches de mal sueño disparan la carga
  } else if (state.rest_score >= 80) {
    stressScore -= 20; // Buen descanso reduce la carga acumulada
  }

  // Determinamos el estado final de Zhi
  if (stressScore >= 80) return 'CRITICAL';  // Requiere intervención fuerte
  if (stressScore >= 55) return 'HIGH';      // Sugerir bajar el ritmo
  if (stressScore >= 30) return 'OPTIMAL';   // Flujo normal
  return 'LOW';                              // Mucha energía
}

/**
 * Server Action para actualizar el Guardian de Flujo.
 */
export async function updateTravelFlowGuardian(userId, tripId) {
  try {
    const tripRef = doc(db, 'users', userId, 'trips', tripId);
    const tripSnap = await getDoc(tripRef);

    if (!tripSnap.exists()) {
      throw new Error('Viaje no encontrado');
    }

    const tripData = tripSnap.data();
    const currentFlowState = tripData.flow_state || {
      consecutive_travel_days: 0,
      high_intensity_activities: 0,
      transfers_last_48h: 0,
      rest_score: 80
    };

    // Calculamos el nuevo estado de carga cognitiva
    const newStatus = calculateCognitiveLoad(currentFlowState);

    // Solo actualizamos Firebase si el estado cambió
    if (tripData.flow_state?.cognitive_load_status !== newStatus) {
      await updateDoc(tripRef, {
        'flow_state.cognitive_load_status': newStatus,
        last_flow_update: new Date().toISOString()
      });
      
      console.log(`[Zhi] Estado de flujo actualizado a: ${newStatus}`);
    }

    return { success: true, status: newStatus };

  } catch (error) {
    console.error('[Zhi] Error actualizando el Travel Flow:', error);
    return { success: false, error: 'Error interno en el Guardian' };
  }
}
