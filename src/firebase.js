import { initializeApp } from "firebase/app";
import {
  initializeFirestore, persistentLocalCache, persistentMultipleTabManager, connectFirestoreEmulator,
} from "firebase/firestore";
import {
  initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, connectAuthEmulator,
} from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyBfNDzCqI7q2pO4Quq2-EpxQmb-RIGMTjg",
  authDomain: "isol-confort-mesures-dc0d5.firebaseapp.com",
  projectId: "isol-confort-mesures-dc0d5",
  storageBucket: "isol-confort-mesures-dc0d5.firebasestorage.app",
  messagingSenderId: "436757530847",
  appId: "1:436757530847:web:50f1864cd570a02d0ec16a"
};

// Compte unique partagé par l'équipe. Doit être identique dans firestore.rules.
export const TEAM_EMAIL = "equipe@isol-confort.invalid";

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(app, {
  ignoreUndefinedProperties: true,
  // Les fiches déjà vues restent consultables sans réseau.
  localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
});
export const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });

// Tests uniquement : REACT_APP_EMULATOR=1 npm run build
if (process.env.REACT_APP_EMULATOR) {
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
}
