import { svg } from "lit";

/**
 * The "Assist" casita (house with a face) brand mark.
 *
 * Uses an 18x18 viewBox (not the 24x24 mdi grid), so render it directly rather
 * than through ha-svg-icon. Fill is `currentColor` so it inherits the text
 * color and can be themed by the consumer.
 */
export const assistCasitaPath =
  "M8.2041 0.328125C8.64165 -0.109425 9.35835 -0.109425 9.7959 0.328125L17.2041 7.7373C17.6415 8.17474 17.9998 9.03851 18 9.65723V16.4072C18 17.026 17.4937 17.5322 16.875 17.5322H1.125C0.50625 17.5322 0 17.026 0 16.4072V9.65723C0.000186915 9.03851 0.358463 8.17474 0.795898 7.7373L8.2041 0.328125ZM6 12.5C6 14.1569 7.34315 15.5 9 15.5C10.6569 15.5 12 14.1569 12 12.5H6ZM5 9C4.44772 9 4 9.44771 4 10C4 10.5523 4.44772 11 5 11C5.55228 11 6 10.5523 6 10C6 9.44771 5.55228 9 5 9ZM13 9C12.4477 9 12 9.44771 12 10C12 10.5523 12.4477 11 13 11C13.5523 11 14 10.5523 14 10C14 9.44771 13.5523 9 13 9Z";

// The eyes and mouth only, to fill them in a different color.
export const assistCasitaFacePath =
  "M6 12.5C6 14.1569 7.34315 15.5 9 15.5C10.6569 15.5 12 14.1569 12 12.5H6ZM5 9C4.44772 9 4 9.44771 4 10C4 10.5523 4.44772 11 5 11C5.55228 11 6 10.5523 6 10C6 9.44771 5.55228 9 5 9ZM13 9C12.4477 9 12 9.44771 12 10C12 10.5523 12.4477 11 13 11C13.5523 11 14 10.5523 14 10C14 9.44771 13.5523 9 13 9Z";

// For ha-svg-icon: pads the 18x18 mark to the weight of a 24x24 mdi icon.
export const ASSIST_CASITA_VIEWBOX = "-2 -2 22 22";

export const assistCasitaIcon = svg`<svg
  viewBox="0 0 18 18"
  fill="none"
  xmlns="http://www.w3.org/2000/svg"
>
  <path
    d=${assistCasitaPath}
    fill="currentColor"
  />
  <path
    d=${assistCasitaFacePath}
    fill="var(--white-color, #fff)"
  />
</svg>`;
