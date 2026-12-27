import { cinematek } from "./cinematek";
import { palace } from "./palace";
import type { Connector } from "./types";
import { ugc } from "./ugc";

/** One entry per covered cinema. A cinema without a connector is shown as "not covered yet". */
export const connectors: Connector[] = [ugc("ugc-toison-dor", 1), palace, cinematek];
