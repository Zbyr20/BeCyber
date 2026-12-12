// ───────────────────────────────────────────────────────────
// Cloud storage (Firestore) — notlar ve ilerleme bulutta
// ───────────────────────────────────────────────────────────
// Yapı:
//   wikis/{certId__subId}     → { content, updatedAt }
//   progress/{certId}         → { done: { [subId]: true, ... } }
//
// Login yok: tüm ziyaretçiler aynı veriyi paylaşır.
// Çevrimdışı / geçersiz config → localStorage fallback.
// Her Firebase çağrısı max 4 saniye bekler, sonra çıkar.
// ───────────────────────────────────────────────────────────

import { initializeApp }  from "https://www.gstatic.com/firebasejs/12.13.0/firebase-app.js";
import {
  getFirestore, collection, doc, getDoc, getDocs, setDoc, deleteField,
  query, where, updateDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/12.13.0/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { mergeWikis, mergeProgress, readLocalWikis, writeLocalWiki } from "./sync.js";

const app = initializeApp(firebaseConfig);
const db  = getFirestore(app);

// Bellek içi cache — UI senkron çalışsın diye
const wikiCache     = new Map();   // key: `${certId}__${subId}` → content
const wikiTsCache   = new Map();   // key: aynı → updatedAt (ms)
const progressCache = new Map();   // key: certId → { [subId]: true }

function wkey(certId, subId) { return `${certId}__${subId}`; }

// ─── Timeout: Firebase askıda kalırsa çıkış ────────────────
function withTimeout(promise, ms = 4000) {
  let t;
  const timer = new Promise((_, reject) => {
    t = setTimeout(() => reject(new Error('timeout')), ms);
  });
  return Promise.race([promise, timer]).finally(() => clearTimeout(t));
}

// ─── localStorage yardımcıları — anlık fallback ────────────
function lsKey(certId) { return `progress_${certId}`; }

function saveProgressLocal(certId, done) {
  try { localStorage.setItem(lsKey(certId), JSON.stringify(done)); } catch {}
}

function loadProgressLocal(certId) {
  try { return JSON.parse(localStorage.getItem(lsKey(certId)) || '{}'); }
  catch { return {}; }
}

// ─── Önyükleme: bir cert için tüm wiki + progress'i çek ────
// Buluttaki veri yereldekiyle BİRLEŞTİRİLİR (bkz. sync.js): bulut çalışmazken
// yerelde yazılan notlar/ilerleme kaybolmaz, buluta yüklenir.
export async function preloadCert(certId) {
  // Progress — hata/timeout durumunda localStorage'a dön
  const localDone = loadProgressLocal(certId);
  try {
    const pSnap = await withTimeout(getDoc(doc(db, "progress", certId)));
    const cloudDone = pSnap.exists() ? (pSnap.data().done || {}) : {};
    const { merged, upload } = mergeProgress(localDone, cloudDone);
    progressCache.set(certId, merged);
    saveProgressLocal(certId, merged);    // index.html için de sync'le
    if (upload) {
      setDoc(doc(db, "progress", certId), { done: merged }, { merge: true })
        .catch(e => console.error("progress yüklenemedi (upload):", e));
    }
  } catch (e) {
    console.warn("progress yüklenemedi:", e.message);
    progressCache.set(certId, localDone);
  }

  // Wiki dokümanları — bu cert'e ait tüm notları çek
  const local = readLocalWikis(localStorage, certId);
  let cloud = null;
  try {
    const q    = query(collection(db, "wikis"), where("certId", "==", certId));
    const snap = await withTimeout(getDocs(q));
    cloud = {};
    snap.forEach(d => {
      const data = d.data();
      const subId = data.subId || d.id.slice(certId.length + 2);
      let ts = null;
      if (data.updatedAt) {
        ts = data.updatedAt.toMillis ? data.updatedAt.toMillis() : Date.parse(data.updatedAt);
      }
      cloud[subId] = { content: data.content || "", ts };
    });
  } catch (e) {
    console.warn("wiki'ler yüklenemedi:", e.message);
  }

  // Bulut okunamadıysa yereldekini göster (eskiden boş görünüyordu).
  const { merged, upload, backup } = cloud
    ? mergeWikis(local, cloud)
    : { merged: local, upload: [], backup: [] };

  for (const [subId, w] of Object.entries(merged)) {
    const k = wkey(certId, subId);
    wikiCache.set(k, w.content);
    if (w.ts) wikiTsCache.set(k, w.ts);
  }
  // Bulut kazandı ama yerelde farklı bir sürüm vardı → silme, yedekle.
  for (const subId of backup) {
    try { localStorage.setItem(`wiki_bak_${certId}__${subId}`, local[subId].content); } catch {}
  }
  for (const subId of upload) {
    saveWiki(certId, subId, merged[subId].content, merged[subId].ts);
  }
}

// ─── Wiki (notlar) ─────────────────────────────────────────
export function loadWiki(certId, subId) {
  return wikiCache.get(wkey(certId, subId)) || "";
}

export function getLastSavedTs(certId, subId) {
  return wikiTsCache.get(wkey(certId, subId)) || null;
}

export async function saveWiki(certId, subId, content, ts = Date.now()) {
  const k = wkey(certId, subId);
  wikiCache.set(k, content);
  wikiTsCache.set(k, ts);
  // Her zaman yerel kopya da tut: bulut yazması başarısız olursa not kaybolmaz.
  writeLocalWiki(localStorage, certId, subId, content, ts);
  try {
    await setDoc(doc(db, "wikis", k), {
      certId, subId, content,
      updatedAt: serverTimestamp()
    }, { merge: true });
    return true;
  } catch (e) {
    console.error("saveWiki hata:", e);
    return false;
  }
}

// ─── İlerleme ──────────────────────────────────────────────
export function getProgress(certId) {
  return progressCache.get(certId) || {};
}

export async function markDoneCloud(certId, subId) {
  const p = progressCache.get(certId) || {};
  p[subId] = true;
  progressCache.set(certId, p);
  saveProgressLocal(certId, p);              // anında localStorage'a yaz
  try {
    await setDoc(doc(db, "progress", certId), {
      done: { [subId]: true }
    }, { merge: true });
  } catch (e) { console.error("markDone hata:", e); }
}

export async function markUndoneCloud(certId, subId) {
  const p = progressCache.get(certId) || {};
  delete p[subId];
  progressCache.set(certId, p);
  saveProgressLocal(certId, p);              // anında localStorage'a yaz
  try {
    await updateDoc(doc(db, "progress", certId), {
      [`done.${subId}`]: deleteField()
    });
  } catch (e) { console.error("markUndone hata:", e); }
}
