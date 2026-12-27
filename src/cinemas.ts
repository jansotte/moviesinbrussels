export type PassStatus = "accepted" | "not_accepted" | "unknown";
export type PassId = "cineville" | "ugc_unlimited";

export interface PassInfo {
  status: PassStatus;
  sourceUrl: string;
  checkedOn: string;
  /** Message keys under "passConditions". */
  conditions: string[];
}

export interface Cinema {
  id: string;
  name: string;
  website: string;
  address: string;
  /** "aggregator" sources are flagged in the interface. */
  source: "official" | "aggregator";
  /** Publishes its regular programme one Wednesday-Tuesday week at a time. */
  weekly: boolean;
  passes: Record<PassId, PassInfo>;
}

const CHECKED = "2026-12-28";
const CINEVILLE_LIST = "https://cinevillepass.be/fr-BE/cinemas";
const UGC_LIST = "https://www.ugc.be/cinemas-acceptant-uu.html";

const pass = (status: PassStatus, sourceUrl: string, ...conditions: string[]): PassInfo => ({
  status,
  sourceUrl,
  checkedOn: CHECKED,
  conditions,
});
/** Absent from the operator's own list of participating cinemas. */
const notListed = { cineville: pass("not_accepted", CINEVILLE_LIST), ugc_unlimited: pass("not_accepted", UGC_LIST) };
const ugcPasses = {
  cineville: notListed.cineville,
  ugc_unlimited: pass("accepted", UGC_LIST, "weekdayWeekendCards"),
};

export const cinemas: Cinema[] = [
  {
    id: "ugc-toison-dor",
    name: "UGC Toison d'Or",
    website: "https://www.ugc.be/cinema.html?id=1",
    address: "Avenue de la Toison d'Or 8, 1050 Bruxelles",
    source: "official",
    weekly: true,
    passes: ugcPasses,
  },
  {
    id: "ugc-de-brouckere",
    name: "UGC De Brouckère",
    website: "https://www.ugc.be/cinema.html?id=2",
    address: "Place de Brouckère 38, 1000 Bruxelles",
    source: "official",
    weekly: true,
    passes: ugcPasses,
  },
  {
    id: "flagey",
    name: "Flagey",
    website: "https://www.flagey.be/en/program/2-cinema",
    address: "Place Sainte-Croix, 1050 Ixelles",
    source: "official",
    weekly: false,
    passes: { cineville: pass("accepted", CINEVILLE_LIST), ugc_unlimited: notListed.ugc_unlimited },
  },
  {
    id: "vendome",
    name: "Vendôme",
    website: "http://www.cinema-vendome.be/",
    address: "Chaussée de Wavre 18, 1050 Ixelles",
    source: "official",
    weekly: true,
    passes: {
      cineville: pass("accepted", "http://www.cinema-vendome.be/pratique/cineville"),
      ugc_unlimited: notListed.ugc_unlimited,
    },
  },
  {
    id: "cinematek",
    name: "CINEMATEK",
    website: "https://cinematek.be/",
    address: "Rue Baron Horta 9, 1000 Bruxelles",
    source: "official",
    weekly: false,
    passes: {
      cineville: pass("accepted", "https://cinematek.be/programme/ticketinfo", "noAdvanceBooking"),
      ugc_unlimited: notListed.ugc_unlimited,
    },
  },
  {
    id: "nova",
    name: "Nova",
    website: "https://www.nova-cinema.org/",
    address: "Rue d'Arenberg 3, 1000 Bruxelles",
    source: "official",
    weekly: false,
    passes: {
      cineville: pass("accepted", "https://www.nova-cinema.org/spip.php?page=seances", "someScreeningsExcluded"),
      ugc_unlimited: notListed.ugc_unlimited,
    },
  },
  {
    id: "galeries",
    name: "Galeries",
    website: "https://galeries.be/",
    address: "Galerie de la Reine 26, 1000 Bruxelles",
    source: "official",
    weekly: true,
    passes: {
      cineville: pass("accepted", "https://galeries.be/fr/tarifs-et-abonnements/"),
      ugc_unlimited: pass(
        "accepted",
        "https://galeries.be/fr/tarifs-et-abonnements/",
        "belgianCardOnly",
        "onSiteOnly",
        "noCompanionRate",
      ),
    },
  },
  {
    id: "aventure",
    name: "Aventure",
    website: "https://cinema-aventure.be/",
    address: "Galerie du Centre 57, 1000 Bruxelles",
    source: "aggregator",
    weekly: true,
    passes: { cineville: pass("accepted", CINEVILLE_LIST), ugc_unlimited: notListed.ugc_unlimited },
  },
  {
    id: "palace",
    name: "Palace",
    website: "https://www.cinema-palace.be/",
    address: "Boulevard Anspach 85, 1000 Bruxelles",
    source: "official",
    weekly: true,
    passes: {
      cineville: pass(
        "accepted",
        "https://www.cinema-palace.be/lieu/les-infos-pratiques/",
        "boxOffice90Minutes",
        "someScreeningsExcluded",
      ),
      ugc_unlimited: notListed.ugc_unlimited,
    },
  },
  {
    id: "ritcs",
    name: "RITCS",
    website: "https://www.cinemaritcs.be/",
    address: "Rue Antoine Dansaert 70, 1000 Bruxelles",
    source: "official",
    weekly: false,
    passes: {
      cineville: pass("accepted", "https://www.cinemaritcs.be/info/ticket-info/", "freeReservation"),
      ugc_unlimited: notListed.ugc_unlimited,
    },
  },
  {
    id: "stockel",
    name: "Le Stockel",
    website: "https://lightsinthecity.be/stockel/",
    address: "Avenue de Hinnisdael 17, 1150 Woluwe-Saint-Pierre",
    source: "official",
    weekly: true,
    passes: { cineville: pass("accepted", CINEVILLE_LIST), ugc_unlimited: notListed.ugc_unlimited },
  },
];

export const cinemaById = new Map(cinemas.map((c) => [c.id, c]));
export const isUgc = (cinemaId: string) => cinemaId.startsWith("ugc-");
