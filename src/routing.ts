import { defineRouting } from "next-intl/routing";

export const locales = ["fr", "nl", "en"] as const;
export type Locale = (typeof locales)[number];
/** The chosen language is remembered in a cookie; the first visit follows the browser. */
export const routing = defineRouting({ locales, defaultLocale: "fr", localeCookie: { maxAge: 60 * 60 * 24 * 365 } });
