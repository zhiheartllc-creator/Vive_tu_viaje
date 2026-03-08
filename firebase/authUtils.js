import { signInWithPopup, signOut } from "firebase/auth";
import { auth, provider } from "./config";
import { getDoc, setDoc, doc } from "firebase/firestore";
import { db } from "./config";

export const signInWithGoogle = async () => {
  try {
    const result = await signInWithPopup(auth, provider);
    const user = result.user;

    // Check if user exists in DB, if not, create profile
    const userRef = doc(db, "users", user.uid);
    const snap = await getDoc(userRef);

    if (!snap.exists()) {
      await setDoc(userRef, {
        displayName: user.displayName,
        email: user.email,
        photoURL: user.photoURL,
        createdAt: new Date(),
        // AI Integration Placeholder: Emotional profile based on Zhi
        // Later we can link a "ZhiProfileId" or similar here.
      });
    }

    return user;
  } catch (error) {
    console.error("Error signing in with Google:", error);
    throw error;
  }
};

export const logout = async () => {
  try {
    await signOut(auth);
  } catch (error) {
    console.error("Error logging out:", error);
    throw error;
  }
};
