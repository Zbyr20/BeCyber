// Firebase proje bilgileri — cloud.js tarafından kullanılır
export const firebaseConfig = {
  apiKey:            "AIzaSyBA0D_2AA8uZK81Qk9FnSR7iwCx-E43h24",
  authDomain:        "becyber-df37a.firebaseapp.com",
  projectId:         "becyber-df37a",
  storageBucket:     "becyber-df37a.firebasestorage.app",
  messagingSenderId: "590837675054",
  appId:             "1:590837675054:web:e0b1a3b1bdb3361c8a9bbf",
  measurementId:     "G-D0K2ZX4C7H"
};
// firebaseConfig.js
import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth"; // Kullanıcı girişi kullanıyorsan

const firebaseConfig = {
  apiKey: "...",
  authDomain: "becyber-df37a.firebaseapp.com",
  projectId: "becyber-df37a",
  storageBucket: "becyber-df37a.appspot.com",
  messagingSenderId: "...",
  appId: "..."
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);