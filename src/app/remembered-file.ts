/*
 * The file the open song was last saved to or loaded from, kept in the browser's database so that
 * saving goes to the same file after the editor was closed. Its id must match the one kept with the
 * song: another tab may have opened another song in the meantime.
 */
interface Remembered {
  id: string;
  handle: FileSystemFileHandle;
}

const DATABASE = 'nguitar-notes';
const STORE = 'files';
const LAST = 'last';

let inMemory: Remembered | null = null;

function inStore<T>(mode: IDBTransactionMode, use: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const opening = indexedDB.open(DATABASE, 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(STORE);
    opening.onerror = () => reject(opening.error);
    opening.onsuccess = () => {
      const database = opening.result;
      const request = use(database.transaction(STORE, mode).objectStore(STORE));
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
      request.transaction!.oncomplete = () => database.close();
    };
  });
}

export async function rememberFile(id: string, handle: FileSystemFileHandle): Promise<void> {
  inMemory = { id, handle };
  // without the database, saving still works until the editor is closed
  await inStore('readwrite', (store) => store.put(inMemory, LAST)).catch(() => undefined);
}

export async function rememberedFile(id: string): Promise<FileSystemFileHandle | null> {
  if (inMemory?.id === id) return inMemory.handle;
  const last = await inStore<Remembered | undefined>('readonly', (store) => store.get(LAST)).catch(() => undefined);
  return last?.id === id ? last.handle : null;
}
