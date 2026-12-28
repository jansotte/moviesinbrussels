/** One drawing per cinema, 48 x 48, after its name or its building. Not their logos. */
export const MARKS: Record<string, string> = {
  aventure: "M4 42L18 14l9 16 6-10 11 22zM36 5a5 5 0 1 0 .01 0z",
  cinematek: "M24 4a20 20 0 1 0 0 40 20 20 0 0 0 0-40zm0 5a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm-10 10a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm20 0a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM24 29a5 5 0 1 1 0 10 5 5 0 0 1 0-10z",
  flagey: "M16.2 0h1.6v2.6h-1.6zM15.5 2.6h3a0.5 0.5 0 0 1 0.5 0.5v1.6a0.5 0.5 0 0 1 -0.5 0.5h-3a0.5 0.5 0 0 1 -0.5 -0.5v-1.6a0.5 0.5 0 0 1 0.5 -0.5zM13.5 6h7a0.9 0.9 0 0 1 0.9 0.9v1.2a0.9 0.9 0 0 1 -0.9 0.9h-7a0.9 0.9 0 0 1 -0.9 -0.9v-1.2a0.9 0.9 0 0 1 0.9 -0.9zM12.4 10.1h9.2a0.9 0.9 0 0 1 0.9 0.9v1.2a0.9 0.9 0 0 1 -0.9 0.9h-9.2a0.9 0.9 0 0 1 -0.9 -0.9v-1.2a0.9 0.9 0 0 1 0.9 -0.9zM11.9 14.2h10.2a0.9 0.9 0 0 1 0.9 0.9v1.4a0.9 0.9 0 0 1 -0.9 0.9h-10.2a0.9 0.9 0 0 1 -0.9 -0.9v-1.4a0.9 0.9 0 0 1 0.9 -0.9zM2 23L11 20.9Q17 19.6 23 21.7L47 30.2V32.1L23 24.8Q17 23 11 24.1L2 25.9zM2 27.8L11 26.2Q17 25.2 23 26.8L47 33.3V35.2L23 29.9Q17 28.6 11 29.4L2 30.7zM2 32.6L11 31.5Q17 30.8 23 31.9L47 36.4V38.3L23 35Q17 34.2 11 34.7L2 35.5zM2 37.4L11 36.8Q17 36.4 23 37L47 39.6V41.5L23 40.1Q17 39.8 11 40L2 40.3zM2 42.4h45v3.4h-45z",
  galeries: "M4 44V24a20 20 0 0 1 40 0v20h-8V25a12 12 0 0 0-24 0v19zm15 0V27a5 5 0 0 1 10 0v17z",
  stockel: "M4 4h40v8H4zM4 15h12c0 14-4 22-12 27zM44 15H32c0 14 4 22 12 27zM19 36h10v8H19z",
  nova: "M24 2l5 14 14-7-7 14 10 5-12 4 3 14-13-9-13 9 3-14L2 28l10-5L5 9l14 7z",
  palace: "M4 18L24 4l20 14v4H4zM6 25h7v14H6zM20 25h8v14h-8zM35 25h7v14h-7zM4 41h40v4H4z",
  ritcs: "M4 4h18v18H4zM26 4h18v8H26zM26 16h18v28H26zM4 26h18v8H4zM4 38h18v6H4z",
  "ugc-de-brouckere": "M1 3L16 16.5V39L1 46zM1 12.5v3.5l15 7v-2.2zM1 23v3.5l15 3.5v-2.2zM1 33.5V37l15-1v-2.2zM47 3L32 16.5V39L47 46zM47 12.5v3.5l-15 7v-2.2zM47 23v3.5l-15 3.5v-2.2zM47 33.5V37l-15-1v-2.2zM18.5 9h11v5h-11zM20.5 14h1.4v2h-1.4zM26.1 14h1.4v2h-1.4zM20 16h8l1.5 4h-11zM19 21.5h10V39H19zM21 24v5h1.8v-5zM25.2 24v5h1.8v-5zM22.6 33v6h2.8v-6z",
  "ugc-toison-dor": "M2 20h17v26h-4V25H6v21H2zM23 3h23v43h-5.5V17a6 6 0 0 0-12 0v29H23z",
  vendome: "M19 2h10v5H19zM17 9h14v4H17zM19 15h10v22H19zM14 39h20v3H14zM9 43h30v3H9z",
};

export const Mark = ({ cinemaId, className }: { cinemaId: string; className: string }) => (
  <svg aria-hidden viewBox="0 0 48 48" fill="currentColor" fillRule="evenodd" className={`shrink-0 ${className}`}>
    <path d={MARKS[cinemaId]} />
  </svg>
);
