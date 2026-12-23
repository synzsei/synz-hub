import { Instrument_Sans } from "next/font/google";

/** The one typeface. globals.css uses it by this variable's name. */
export const font = Instrument_Sans({
  subsets: ["latin", "latin-ext"],
  variable: "--font-instrument-sans",
});
