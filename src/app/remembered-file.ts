/*
 * The file the open song was last saved to or loaded from, kept in the browser's database so that
 * saving goes to the same file after the editor was closed. Its id must match the one kept with the
 * song: another tab may have opened another song in the meantime.
 */
export interface Remembered {
  id: string;
  handle: FileSystemFileHandle;
  /** When the editor last read or wrote it. A later time means that something else changed the file. */
  modified: number;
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

export async function rememberFile(file: Remembered): Promise<void> {
  inMemory = file;
  // without the database, saving still works until the editor is closed
  await inStore('readwrite', (store) => store.put(file, LAST)).catch(() => undefined);
}

export async function rememberedFile(id: string): Promise<Remembered | null> {
  if (inMemory?.id === id) return inMemory;
  const last = await inStore<Remembered | undefined>('readonly', (store) => store.get(LAST)).catch(() => undefined);
  return last?.id === id ? last : null;
}
