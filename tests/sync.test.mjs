import { test } from "node:test";
import assert from "node:assert/strict";
import { mergeWikis, mergeProgress, readLocalWikis, writeLocalWiki } from "../js/sync.js";

// localStorage'ın küçük bir taklidi
function fakeStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    get length() { return m.size; },
    key: (i) => [...m.keys()][i] ?? null,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    _map: m,
  };
}

test("bulutta olmayan yerel not korunuyor ve yükleniyor", () => {
  const r = mergeWikis({ a: { content: "yerel not", ts: 100 } }, {});
  assert.equal(r.merged.a.content, "yerel not");
  assert.deepEqual(r.upload, ["a"]);
});

test("yerel daha yeniyse yerel kazanıyor ve yükleniyor", () => {
  const r = mergeWikis({ a: { content: "yeni", ts: 200 } }, { a: { content: "eski", ts: 100 } });
  assert.equal(r.merged.a.content, "yeni");
  assert.deepEqual(r.upload, ["a"]);
  assert.deepEqual(r.backup, []);
});

test("bulut daha yeniyse bulut kazanıyor, farklı yerel sürüm yedekleniyor", () => {
  const r = mergeWikis({ a: { content: "eski yerel", ts: 100 } }, { a: { content: "bulut", ts: 200 } });
  assert.equal(r.merged.a.content, "bulut");
  assert.deepEqual(r.upload, []);
  assert.deepEqual(r.backup, ["a"]);
});

test("aynı içerik: hiçbir şey yüklenmiyor veya yedeklenmiyor", () => {
  const r = mergeWikis({ a: { content: "x", ts: 999 } }, { a: { content: "x", ts: 1 } });
  assert.deepEqual([r.upload, r.backup], [[], []]);
});

test("boş yerel not buluttakini silmiyor", () => {
  const r = mergeWikis({ a: { content: "", ts: 999 } }, { a: { content: "bulut", ts: 1 } });
  assert.equal(r.merged.a.content, "bulut");
  assert.deepEqual(r.upload, []);
});

test("sadece bulutta olan notlar da duruyor", () => {
  const r = mergeWikis({}, { b: { content: "bulut", ts: 1 } });
  assert.equal(r.merged.b.content, "bulut");
});

test("ilerleme: bulut boşken yerel ilerleme SİLİNMİYOR (eski hata)", () => {
  const r = mergeProgress({ s1: true, s2: true }, {});
  assert.deepEqual(r.merged, { s1: true, s2: true });
  assert.equal(r.upload, true);
});

test("ilerleme: iki tarafın birleşimi, gereksiz yükleme yok", () => {
  assert.deepEqual(mergeProgress({ s1: true }, { s1: true, s2: true }), { merged: { s1: true, s2: true }, upload: false });
});

test("localStorage anahtarları learn.html yerel moduyla aynı biçimde okunuyor", () => {
  const st = fakeStorage({
    "wiki_ccna__1.1": "not 1", "wiki_ts_ccna__1.1": "1700000000000",
    "wiki_ccna__2.3": "eski not (zaman yok)",
    "wiki_scor__1.1": "başka sertifika",
    "progress_ccna": "{}",
  });
  assert.deepEqual(readLocalWikis(st, "ccna"), {
    "1.1": { content: "not 1", ts: 1700000000000 },
    "2.3": { content: "eski not (zaman yok)", ts: null },
  });
});

test("writeLocalWiki → readLocalWikis gidiş-dönüş", () => {
  const st = fakeStorage();
  writeLocalWiki(st, "ccna", "3.2", "**kalın**", 42);
  assert.deepEqual(readLocalWikis(st, "ccna"), { "3.2": { content: "**kalın**", ts: 42 } });
});
