import type messages from "../messages/en.json";
import type { Locale } from "./routing";

/** Unknown message keys are type errors. */
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof messages;
  }
}
