// Firebase proje bilgileri — cloud.js tarafından kullanılır.
//
// DİKKAT: Bu dosya tarayıcıda doğrudan (derleme olmadan) yükleniyor.
// - `import ... from "firebase/app"` gibi paket adlı importlar tarayıcıda ÇALIŞMAZ
//   (sadece Vite/Webpack gibi bir derleyici varken çalışır). Firebase SDK'sı
//   cloud.js içinde gstatic.com adresinden yükleniyor.
// - Aynı dosyada ikinci kez `const firebaseConfig` yazmak SyntaxError verir ve
//   cloud.js hiç yüklenmez; site sessizce "yerel mod"a düşer.
// `node --test tests/*.test.mjs` bu iki hatayı yakalar.
//
// Not: Firebase web apiKey'i gizli değildir (her ziyaretçinin tarayıcısına gider).
// Veriyi koruyan şey Firestore Security Rules'tur.
export const firebaseConfig = {
  apiKey:            "AIzaSyBA0D_2AA8uZK81Qk9FnSR7iwCx-E43h24",
  authDomain:        "becyber-df37a.firebaseapp.com",
  projectId:         "becyber-df37a",
  storageBucket:     "becyber-df37a.firebasestorage.app",
  messagingSenderId: "590837675054",
  appId:             "1:590837675054:web:e0b1a3b1bdb3361c8a9bbf",
  measurementId:     "G-D0K2ZX4C7H"
};
