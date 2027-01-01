// All pages opened from the disk share one storage. A freshly built page that is only being tried
// keeps its own song, away from the one in the installed editor.
export const KEY = `nguitar-notes${location.pathname.includes('/dist/') ? '-trial' : ''}`;
