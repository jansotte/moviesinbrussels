import { config } from "../config";
import { aventure } from "./aventure";
import { cinematek } from "./cinematek";
import { flagey } from "./flagey";
import { galeries } from "./galeries";
import { nova } from "./nova";
import { palace } from "./palace";
import { ritcs } from "./ritcs";
import { stockel } from "./stockel";
import type { Connector } from "./types";
import { ugc } from "./ugc";
import { vendome } from "./vendome";

export const connectors: Connector[] = [
  ugc("ugc-toison-dor", 1), ugc("ugc-de-brouckere", 2),
  flagey, vendome, cinematek, nova, galeries, palace, ritcs, stockel,
  // Read from Cinebel, which allows personal use only.
  ...(config.hosted ? [] : [aventure]),
];
