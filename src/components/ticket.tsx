import { dayColour } from "@/filters";

const TICKET = "M0 4h32v8a4 4 0 0 0 0 8v8H0v-8a4 4 0 0 0 0-8z";
const STUB = "M21 4h11v8a4 4 0 0 0 0 8v8H21z";

/** A ticket in the day's colour, its stub in the next day's; or dark with a white stub, to place on the day's colour. */
export const Ticket = ({ day, plain, className }: { day: string; plain?: boolean; className: string }) => (
  <svg aria-hidden viewBox="0 4 32 24" className={className}>
    <path d={TICKET} fill={plain ? "currentColor" : dayColour(day)} />
    <path d={STUB} fill={plain ? "#fff" : dayColour(day, 1)} />
  </svg>
);

/** The address of the same ticket, for the browser tab's icon. */
export function tabIcon(day: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="${TICKET}" fill="${dayColour(day)}"/><path d="${STUB}" fill="${dayColour(day, 1)}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
