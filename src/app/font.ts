import { Urbanist } from "next/font/google";

/** The one typeface. globals.css uses it by this variable's name. */
export const font = Urbanist({
  subsets: ["latin", "latin-ext"],
  variable: "--font-urbanist",
});
