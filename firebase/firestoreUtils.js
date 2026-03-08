import { db, storage } from "./config";
import { collection, addDoc, getDocs, query, orderBy, doc, getDoc, updateDoc, deleteDoc, limit, serverTimestamp } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL, deleteObject } from "firebase/storage";

/*
  New Firestore Structural Schema:
  users/{userId}/trips/{tripId}
  users/{userId}/trips/{tripId}/documents/{docId}
*/

export const createPersonalProject = async (userId, projectData) => {
  try {
    const tripsCol = collection(db, "users", userId, "trips");
    const docRef = await addDoc(tripsCol, {
      ...projectData,
      createdAt: new Date(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Error creating project:", error);
    throw error;
  }
};

export const getUserProjects = async (userId) => {
  try {
    const tripsCol = collection(db, "users", userId, "trips");
    // We order by createdAt desc to show newest trips first (especially helpful if startDate is null)
    const q = query(tripsCol, orderBy("createdAt", "desc"));
    const querySnapshot = await getDocs(q);
    
    return querySnapshot.docs.map(doc => ({
      id: doc.id,
      ...doc.data()
    }));
  } catch (error) {
    console.error("Error fetching projects:", error);
    throw error;
  }
};

// Document Vault
export const getTripDocuments = async (userId, tripId) => {
  try {
    const docsCol = collection(db, "users", userId, "trips", tripId, "documents");
    const q = query(docsCol, orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    console.error("Error fetching documents:", error);
    throw error;
  }
};

export const uploadDocument = async (userId, tripId, file, type = "document", customName = null) => {
  try {
    // 1. Upload to Storage
    const storageRef = ref(storage, `users/${userId}/trips/${tripId}/${file.name}`);
    await uploadBytes(storageRef, file);
    const fileURL = await getDownloadURL(storageRef);

    // 2. Save metadata to Firestore
    const docsCol = collection(db, "users", userId, "trips", tripId, "documents");
    const docRef = await addDoc(docsCol, {
      name: customName || file.name,
      type,
      fileURL,
      size: file.size,
      createdAt: new Date()
    });
    
    return docRef.id;
  } catch (error) {
    console.error("Error uploading document:", error);
    throw error;
  }
};

// --- CHAT HISTORY (Phase 3) ---

export const saveTripChat = async (userId, tripId, role, content) => {
  if (!userId || !tripId) return;
  try {
    const chatsRef = collection(db, "users", userId, "trips", tripId, "chats");
    await addDoc(chatsRef, {
      role,
      content,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    console.error("Error saving chat:", error);
  }
};

export const getTripChats = async (userId, tripId) => {
  if (!userId || !tripId) return [];
  try {
    const chatsRef = collection(db, "users", userId, "trips", tripId, "chats");
    const q = query(chatsRef, orderBy("createdAt", "asc"));
    const querySnapshot = await getDocs(q);
    
    const chats = [];
    querySnapshot.forEach((doc) => {
      chats.push({ id: doc.id, ...doc.data() });
    });
    return chats;
  } catch (error) {
    console.error("Error fetching chats:", error);
    return [];
  }
};

export const getZhiHeartContext = async (userId) => {
  if (!userId) return null;
  try {
    const userDocRef = doc(db, "users", userId);
    const userDocSnap = await getDoc(userDocRef);
    let coreInsights = null;
    
    if (userDocSnap.exists()) {
      const data = userDocSnap.data();
      coreInsights = data.coreInsights || null;
    }

    const chatHistoryRef = collection(db, "users", userId, "chatHistory");
    const q = query(chatHistoryRef, orderBy("createdAt", "desc"), limit(10));
    const querySnapshot = await getDocs(q);
    
    const chats = [];
    querySnapshot.forEach((doc) => {
      chats.push({ id: doc.id, ...doc.data() });
    });
    
    const recentHistory = chats.reverse();

    return {
      coreInsights,
      recentHistory
    };
  } catch (error) {
    console.error("Error fetching ZhiHeart context:", error);
    return null;
  }
};

// --- TRIP DETAIL & STAGES (Phase 1) ---

export const getTripById = async (userId, tripId) => {
  if (!userId || !tripId) return null;
  try {
    const tripDocRef = doc(db, "users", userId, "trips", tripId);
    const tripSnap = await getDoc(tripDocRef);
    if (tripSnap.exists()) {
      return { id: tripSnap.id, ...tripSnap.data() };
    }
    return null;
  } catch (error) {
    console.error("Error fetching trip:", error);
    return null;
  }
};

export const updateTrip = async (userId, tripId, data) => {
  try {
    const tripDocRef = doc(db, "users", userId, "trips", tripId);
    await updateDoc(tripDocRef, { ...data, updatedAt: serverTimestamp() });
  } catch (error) {
    console.error("Error updating trip:", error);
    throw error;
  }
};

export const deleteTrip = async (userId, tripId) => {
  if (!userId || !tripId) return;
  try {
    const tripDocRef = doc(db, "users", userId, "trips", tripId);
    await deleteDoc(tripDocRef);
  } catch (error) {
    console.error("Error deleting trip:", error);
    throw error;
  }
};

// Stages subcollection: users/{userId}/trips/{tripId}/stages/{stageId}
export const getTripStages = async (userId, tripId) => {
  if (!userId || !tripId) return [];
  try {
    const stagesCol = collection(db, "users", userId, "trips", tripId, "stages");
    const q = query(stagesCol, orderBy("order", "asc"));
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (error) {
    console.error("Error fetching stages:", error);
    return [];
  }
};

export const addTripStage = async (userId, tripId, stageData) => {
  try {
    const stagesCol = collection(db, "users", userId, "trips", tripId, "stages");
    const docRef = await addDoc(stagesCol, {
      ...stageData,
      createdAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    console.error("Error adding stage:", error);
    throw error;
  }
};

export const updateTripStage = async (userId, tripId, stageId, data) => {
  try {
    const stageRef = doc(db, "users", userId, "trips", tripId, "stages", stageId);
    await updateDoc(stageRef, data);
  } catch (error) {
    console.error("Error updating stage:", error);
    throw error;
  }
};

export const deleteTripStage = async (userId, tripId, stageId) => {
  try {
    const stageRef = doc(db, "users", userId, "trips", tripId, "stages", stageId);
    await deleteDoc(stageRef);
  } catch (error) {
    console.error("Error deleting stage:", error);
    throw error;
  }
};

export const deleteDocument = async (userId, tripId, docId, fileName) => {
  try {
    // Delete from Storage
    const storageRef = ref(storage, `users/${userId}/trips/${tripId}/${fileName}`);
    try { await deleteObject(storageRef); } catch (e) { /* file may not exist */ }
    // Delete Firestore record
    const docRef = doc(db, "users", userId, "trips", tripId, "documents", docId);
    await deleteDoc(docRef);
  } catch (error) {
    console.error("Error deleting document:", error);
    throw error;
  }
};

/**
 * Obtiene todos los documentos de todos los viajes de un usuario.
 * Útil para la vista previa global de la Bóveda en el Dashboard.
 */
export const getAllUserDocuments = async (userId) => {
  if (!userId) return [];
  try {
    const trips = await getUserProjects(userId);
    const allDocsPromises = trips.map(trip => getTripDocuments(userId, trip.id));
    const docsArrays = await Promise.all(allDocsPromises);
    return docsArrays.flat().sort((a, b) => {
      const dateA = a.createdAt?.toDate ? a.createdAt.toDate() : new Date(a.createdAt);
      const dateB = b.createdAt?.toDate ? b.createdAt.toDate() : new Date(b.createdAt);
      return dateB - dateA;
    });
  } catch (error) {
    console.error("Error fetching all user documents:", error);
    throw error;
  }
};

/**
 * ARCHITECTURE AUDIT: Validation Metrics Logic
 * Calculates if a trip meets the minimum requirements to cleanly transition from "planning" to "active".
 */
export const calculateValidationMetrics = (trip, stages = []) => {
  const has_destinations = Array.isArray(trip?.cities) && trip.cities.length > 0;
  const has_dates = !!(trip?.startDate && trip?.endDate);
  
  // Future iteration: Check if there's actual transport/accommodation in stages
  const has_primary_transport = stages.some(s => s.type === 'flight' || s.type === 'train' || s.type === 'bus');

  // For now, ready means has destinations and dates
  const is_ready = has_destinations && has_dates;

  return {
    is_ready,
    has_destinations,
    has_dates,
    has_primary_transport
  };
};
