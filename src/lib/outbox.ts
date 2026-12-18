// Offline outbox: reports are saved on the device first, then sent when possible.
export type OutboxItem = {
  client_id: string;
  fields: Record<string, string | number>;
  image: Blob | null;
  created: number;
};

const DB_NAME = "alertgov";
const STORE = "outbox";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "client_id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export const putItem = (i: OutboxItem) => run("readwrite", (s) => s.put(i));
export const delItem = (id: string) => run("readwrite", (s) => s.delete(id));
export const allItems = () => run<OutboxItem[]>("readonly", (s) => s.getAll());
