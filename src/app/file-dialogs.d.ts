/** Parts of the file system functions that TypeScript does not describe yet. */
interface FilePickerOptions {
  suggestedName?: string;
  types?: { description: string; accept: Record<string, string[]> }[];
}
interface Window {
  showSaveFilePicker?(options: FilePickerOptions): Promise<FileSystemFileHandle>;
  showOpenFilePicker?(options: FilePickerOptions): Promise<FileSystemFileHandle[]>;
}
interface FileSystemFileHandle {
  requestPermission(options: { mode: 'readwrite' }): Promise<PermissionState>;
}
