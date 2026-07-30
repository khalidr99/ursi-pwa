// تخزين محلي عبر IndexedDB - يشتغل من صفحة الويب ومن Service Worker بنفس الطريقة
const URSI_DB_NAME = 'ursi-store';
const URSI_DB_STORE = 'kv';

function ursiDbOpen() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(URSI_DB_NAME, 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(URSI_DB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function ursiDbGet(key) {
  const db = await ursiDbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(URSI_DB_STORE, 'readonly');
    const req = tx.objectStore(URSI_DB_STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function ursiDbSet(key, value) {
  const db = await ursiDbOpen();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(URSI_DB_STORE, 'readwrite');
    tx.objectStore(URSI_DB_STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

this.ursiDbGet = ursiDbGet;
this.ursiDbSet = ursiDbSet;
