// Tarayıcıya giden JS dosyalarının sözdizimi geçerli mi?
// Haziran 2026'da firebase-config.js'e ikinci bir `const firebaseConfig` eklendi;
// dosya SyntaxError verdi, cloud.js hiç yüklenmedi ve site 6 ay sessizce
// "yerel mod"da kaldı. Bu test aynı hatayı tekrar yakalar.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync, writeFileSync, mkdtempSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const jsDir = new URL("../js/", import.meta.url);
const modules = ["cloud.js", "firebase-config.js", "sync.js"];

for (const name of modules) {
  test(`${name} geçerli bir ES modülü`, () => {
    const dir = mkdtempSync(join(tmpdir(), "becyber-"));
    const copy = join(dir, name.replace(/\.js$/, ".mjs"));
    writeFileSync(copy, readFileSync(new URL(name, jsDir)));
    execFileSync(process.execPath, ["--check", copy], { stdio: "pipe" });
  });
}

test("tarayıcı modüllerinde paket adlı (bare) import yok", () => {
  for (const name of readdirSync(jsDir)) {
    if (!name.endsWith(".js")) continue;
    const src = readFileSync(new URL(name, jsDir), "utf8");
    const bare = [...src.matchAll(/^\s*import[^"']*["']([^"']+)["']/gm)]
      .map((m) => m[1])
      .filter((spec) => !/^(\.{1,2}\/|\/|https:\/\/)/.test(spec));
    assert.deepEqual(bare, [], `${name}: tarayıcı "${bare[0]}" adresini çözemez`);
  }
});

test("firebase-config.js projeyi doğru dışa aktarıyor", async () => {
  const { firebaseConfig } = await import("../js/firebase-config.js");
  assert.equal(firebaseConfig.projectId, "becyber-df37a");
  assert.match(firebaseConfig.apiKey, /^AIza/);
  assert.match(firebaseConfig.appId, /^1:\d+:web:/);
});
