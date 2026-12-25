/** Colours of the train lines, by the letters of a station's number. */
const LINES: Record<string, string> = {
  EW: '#009645', NS: '#d42e12', NE: '#9900aa', CC: '#fa9e0d', DT: '#005ec4', TE: '#9d5b25', CG: '#009645', CE: '#fa9e0d', BP: '#748477', SW: '#748477', SE: '#748477', PW: '#748477', PE: '#748477',
};
export const lineColour = (code: string): string => LINES[code.slice(0, 2)] ?? '#748477';
