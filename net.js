// Firebase ile konuşan tek dosya. Oyunun geri kalanı sadece buradaki fonksiyonları bilir.
import { initializeApp } from "./vendor/firebase-app.js";
import { getAuth, signInAnonymously } from "./vendor/firebase-auth.js";
import { getDatabase, ref, onValue, update as guncelleDb, set, get, runTransaction, onDisconnect, serverTimestamp } from "./vendor/firebase-database.js";
import { config } from "./config.js";

const app = initializeApp(config);
const auth = getAuth(app);
const db = getDatabase(app);
let fark = 0;
onValue(ref(db, ".info/serverTimeOffset"), s => { fark = s.val() || 0; });

export const ZAMAN = serverTimestamp();
export const simdi = () => Date.now() + fark;
export async function giris() {
  await auth.authStateReady();
  return (auth.currentUser || (await signInAnonymously(auth)).user).uid;
}
export const oku = async yol => (await get(ref(db, yol))).val();
export const yaz = (yol, deger) => set(ref(db, yol), deger);
export const guncelle = (yol, degerler) => guncelleDb(ref(db, yol), degerler);
export const islem = (yol, fn) => runTransaction(ref(db, yol), fn);
export const dinle = (yol, cb, hata) => onValue(ref(db, yol), s => cb(s.val()), hata);
export const baglanti = cb => onValue(ref(db, ".info/connected"), s => cb(!!s.val()));
export const kopunca = (yol, deger) => onDisconnect(ref(db, yol)).set(deger);
export const kopuncaIptal = yol => onDisconnect(ref(db, yol)).cancel();
