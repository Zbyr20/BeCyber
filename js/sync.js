// ───────────────────────────────────────────────────────────
// Yerel (localStorage) ve bulut (Firestore) verisini birleştirme
// ───────────────────────────────────────────────────────────
// Neden gerekli? Firebase bağlanamadığında learn.html notları ve ilerlemeyi
// localStorage'a yazıyor. Bulut tekrar çalışınca eski kod SADECE buluttaki
// veriyi gösteriyordu: yerelde yazılmış notlar ekrandan kayboluyor, ilerleme
// (bulutta boşsa) localStorage'da da siliniyordu.
//
// Bu dosya saf fonksiyonlardan oluşur (DOM, ağ yok) → `node --test` ile test edilir.

/**
 * Notları birleştirir. Her not için daha yeni olan (ts) kazanır.
 * @param {Record<string, {content: string, ts: number|null}>} local
 * @param {Record<string, {content: string, ts: number|null}>} cloud
 * @returns {{ merged: Record<string, {content: string, ts: number|null}>,
 *             upload: string[],   // buluta gönderilmesi gereken subId'ler
 *             backup: string[] }} // bulut kazandı ama yerel içerik farklıydı → yedekle
 */
export function mergeWikis(local, cloud) {
  const merged = { ...cloud };
  const upload = [];
  const backup = [];
  for (const [id, loc] of Object.entries(local)) {
    if (!loc || typeof loc.content !== "string" || loc.content === "") continue;
    const remote = cloud[id];
    if (!remote) {
      merged[id] = loc;
      upload.push(id);
      continue;
    }
    if (remote.content === loc.content) continue;
    const localNewer = (loc.ts ?? 0) > (remote.ts ?? 0);
    if (localNewer) {
      merged[id] = loc;
      upload.push(id);
    } else {
      backup.push(id);
    }
  }
  return { merged, upload, backup };
}

/**
 * İlerlemeyi birleştirir: iki tarafta "tamamlandı" olanların birleşimi.
 * @param {Record<string, true>} local
 * @param {Record<string, true>} cloud
 * @returns {{ merged: Record<string, true>, upload: boolean }}
 */
export function mergeProgress(local, cloud) {
  const merged = { ...cloud };
  let upload = false;
  for (const [id, done] of Object.entries(local || {})) {
    if (done && !merged[id]) {
      merged[id] = true;
      upload = true;
    }
  }
  return { merged, upload };
}

/**
 * localStorage'daki bir sertifikaya ait notları okur.
 * Anahtarlar learn.html'deki yerel mod ile aynı: wiki_<cert>__<sub>, wiki_ts_<cert>__<sub>
 * @param {Storage} storage
 * @param {string} certId
 */
export function readLocalWikis(storage, certId) {
  const prefix = `wiki_${certId}__`;
  const out = {};
  for (let i = 0; i < storage.length; i++) {
    const key = storage.key(i);
    if (!key || !key.startsWith(prefix)) continue;
    const subId = key.slice(prefix.length);
    const ts = parseInt(storage.getItem(`wiki_ts_${certId}__${subId}`) || "", 10);
    out[subId] = { content: storage.getItem(key) || "", ts: Number.isFinite(ts) ? ts : null };
  }
  return out;
}

export function writeLocalWiki(storage, certId, subId, content, ts) {
  try {
    storage.setItem(`wiki_${certId}__${subId}`, content);
    storage.setItem(`wiki_ts_${certId}__${subId}`, String(ts));
  } catch { /* depolama dolu / gizli mod: bulut yine de dener */ }
}
