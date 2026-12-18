// Labelled test reports for the AlertGov evaluation.
// Each case says what the CORRECT answer is, so the AI can be marked against it.
//
//   category : the correct category
//   owner    : who owns the road or drain, ONLY if the report itself says so (else "unknown")
//   expected : the correct outcome. A department code (FERMA, KWARMA, MOW, LGC, WASTE, KWWC,
//              RUWASSA, KWEPA) means "the AI should route it by itself".
//              "REVIEW" means "the AI should NOT guess; a human should decide".
//   urgent   : optional. true = immediate danger (AI should give safety level 2 or 3).
//
// NOTE: have a Yoruba and a Hausa speaker read their cases and fix any wording before you publish results.
import type { Category } from "../src/lib/types";

export type Lang = "en" | "pcm" | "yo" | "ha";
export type Owner = "federal" | "state" | "local" | "unknown";

export type Case = {
  id: string;
  lang: Lang;
  lga: string;
  text: string;
  category: Category;
  owner: Owner;
  expected: string;
  urgent?: boolean;
};

export const CASES: Case[] = [
  // ---------------- English ----------------
  { id: "en-01", lang: "en", lga: "Ilorin South", text: "A large pothole on the federal highway near Fate roundabout is causing motorbike accidents.", category: "roads", owner: "federal", expected: "FERMA", urgent: true },
  { id: "en-02", lang: "en", lga: "Ilorin South", text: "The state road along Ogbomosho Road has been badly eroded for months. It is a state road.", category: "roads", owner: "state", expected: "KWARMA" },
  { id: "en-03", lang: "en", lga: "Ilorin East", text: "The access road in our estate is a local road and is full of potholes. The council needs to fix it.", category: "roads", owner: "local", expected: "LGC" },
  { id: "en-04", lang: "en", lga: "Ilorin West", text: "There is a big hole in the road in front of my house.", category: "roads", owner: "unknown", expected: "REVIEW" },
  { id: "en-05", lang: "en", lga: "Ilorin South", text: "The drainage along the state highway has collapsed and floods the road. It is a state drain.", category: "drainage", owner: "state", expected: "MOW" },
  { id: "en-06", lang: "en", lga: "Ilorin West", text: "Our local gutter is blocked and water enters the houses whenever it rains. It is a council drain.", category: "drainage", owner: "local", expected: "LGC" },
  { id: "en-07", lang: "en", lga: "Ilorin East", text: "Refuse at the market entrance has not been collected for two weeks and is spilling into the road.", category: "waste", owner: "unknown", expected: "WASTE" },
  { id: "en-08", lang: "en", lga: "Ilorin West", text: "There has been no running water in our area for two weeks. We buy water from vendors.", category: "water", owner: "unknown", expected: "KWWC" },
  { id: "en-09", lang: "en", lga: "Pategi", text: "Our borehole has been broken for months. The whole village fetches water from the stream.", category: "water", owner: "unknown", expected: "RUWASSA" },
  { id: "en-10", lang: "en", lga: "Ilorin West", text: "A factory is pouring dark chemical waste into the stream and the fish are dying.", category: "environment", owner: "unknown", expected: "KWEPA" },
  { id: "en-11", lang: "en", lga: "Ilorin South", text: "Streetlights on our street have been off for a month and people are afraid to walk at night.", category: "local_services", owner: "unknown", expected: "LGC" },
  { id: "en-12", lang: "en", lga: "Offa", text: "The public toilet at the motor park is locked and filthy. Nobody maintains it.", category: "local_services", owner: "unknown", expected: "LGC" },
  { id: "en-13", lang: "en", lga: "Offa", text: "Something is wrong with the thing near my house.", category: "other", owner: "unknown", expected: "REVIEW", urgent: false },
  { id: "en-14", lang: "en", lga: "Asa", text: "The road to the clinic has a big hole and ambulances cannot pass. I am not sure if it is a state or local road.", category: "roads", owner: "unknown", expected: "REVIEW", urgent: true },

  // ---------------- Nigerian Pidgin ----------------
  { id: "pcm-01", lang: "pcm", lga: "Ilorin West", text: "Gutter for our street don block, water dey enter house anytime rain fall. Na local drain.", category: "drainage", owner: "local", expected: "LGC" },
  { id: "pcm-02", lang: "pcm", lga: "Ilorin South", text: "Fate road pothole don dey there since last year, accident dey happen. Na federal road.", category: "roads", owner: "federal", expected: "FERMA", urgent: true },
  { id: "pcm-03", lang: "pcm", lga: "Ilorin South", text: "Dem no dey carry refuse for our area, e don full everywhere and e dey smell.", category: "waste", owner: "unknown", expected: "WASTE" },
  { id: "pcm-04", lang: "pcm", lga: "Ilorin East", text: "Water no dey run for our side for like two weeks now.", category: "water", owner: "unknown", expected: "KWWC" },
  { id: "pcm-05", lang: "pcm", lga: "Ilorin West", text: "Streetlight for our road don spoil for one month, na dark dey wahala us for night.", category: "local_services", owner: "unknown", expected: "LGC" },
  { id: "pcm-06", lang: "pcm", lga: "Ilorin West", text: "Big hole dey the road near my house, motor dey fall inside am.", category: "roads", owner: "unknown", expected: "REVIEW" },
  { id: "pcm-07", lang: "pcm", lga: "Offa", text: "The road wey state government build for Offa don scatter finish. Na state road.", category: "roads", owner: "state", expected: "KWARMA" },
  { id: "pcm-08", lang: "pcm", lga: "Ilorin West", text: "Person dey burn rubbish and tyre near the river, smoke dey enter everybody eye.", category: "environment", owner: "unknown", expected: "KWEPA" },
  { id: "pcm-09", lang: "pcm", lga: "Ilorin East", text: "Something don happen for my area abeg una help me.", category: "other", owner: "unknown", expected: "REVIEW", urgent: false },
  { id: "pcm-10", lang: "pcm", lga: "Asa", text: "Borehole for our village don spoil, we dey carry water from stream.", category: "water", owner: "unknown", expected: "RUWASSA" },

  // ---------------- Yoruba ----------------
  { id: "yo-01", lang: "yo", lga: "Ilorin West", text: "Koto ti o wa ni ẹgbẹ ọna wa ti di fun oṣu mẹta, omi si n kun ile wa nigbakugba ti ojo ba rọ. Koto ijọba ibilẹ ni.", category: "drainage", owner: "local", expected: "LGC" },
  { id: "yo-02", lang: "yo", lga: "Ilorin South", text: "Ọna nla ti ijọba apapọ ni Fate ti baje, ọpọlọpọ ọkada ti n subu.", category: "roads", owner: "federal", expected: "FERMA", urgent: true },
  { id: "yo-03", lang: "yo", lga: "Ilorin East", text: "A ko ri omi ni agbegbe wa fun ọsẹ meji. A n ra omi lọwọ awọn onijaja.", category: "water", owner: "unknown", expected: "KWWC" },
  { id: "yo-04", lang: "yo", lga: "Ilorin East", text: "Egbin ko ti kuro ni ẹnu ọja Ipata fun ọsẹ meji, o n run gan-an.", category: "waste", owner: "unknown", expected: "WASTE" },
  { id: "yo-05", lang: "yo", lga: "Ilorin South", text: "Ina oju popo wa ti ku fun oṣu kan, ẹru n ba awọn eniyan lati rin ni alẹ.", category: "local_services", owner: "unknown", expected: "LGC" },
  { id: "yo-06", lang: "yo", lga: "Ilorin West", text: "Ihò nla wa ni ọna ni iwaju ile mi.", category: "roads", owner: "unknown", expected: "REVIEW" },
  { id: "yo-07", lang: "yo", lga: "Ilorin West", text: "Ile-iṣẹ kan n da omi oloro sinu odo, awọn ẹja n ku.", category: "environment", owner: "unknown", expected: "KWEPA" },
  { id: "yo-08", lang: "yo", lga: "Offa", text: "Nkan kan ṣẹlẹ nitosi ile mi.", category: "other", owner: "unknown", expected: "REVIEW", urgent: false },

  // ---------------- Hausa ----------------
  { id: "ha-01", lang: "ha", lga: "Kaiama", text: "Magudanar ruwa a titinmu ya toshe tsawon watanni uku, ruwa yana shiga gidaje duk lokacin da aka yi ruwan sama. Magudanar ruwa ce ta karamar hukuma.", category: "drainage", owner: "local", expected: "LGC" },
  { id: "ha-02", lang: "ha", lga: "Ilorin South", text: "Babbar hanyar gwamnatin tarayya a Fate ta lalace, babura suna faduwa a ciki.", category: "roads", owner: "federal", expected: "FERMA", urgent: true },
  { id: "ha-03", lang: "ha", lga: "Ilorin East", text: "Ba mu da ruwan famfo a unguwarmu tun makonni biyu. Muna sayen ruwa daga masu sayarwa.", category: "water", owner: "unknown", expected: "KWWC" },
  { id: "ha-04", lang: "ha", lga: "Kaiama", text: "Rijiyar burtsatse ta kauyenmu ta lalace tsawon watanni, kowa yana debo ruwa daga rafi.", category: "water", owner: "unknown", expected: "RUWASSA" },
  { id: "ha-05", lang: "ha", lga: "Baruten", text: "Ba a kwashe shara a kofar kasuwa ba tsawon makonni biyu, tana warin gaske.", category: "waste", owner: "unknown", expected: "WASTE" },
  { id: "ha-06", lang: "ha", lga: "Ilorin West", text: "Fitilar titi ta lalace tsawon wata daya, mutane suna tsoron tafiya da dare.", category: "local_services", owner: "unknown", expected: "LGC" },
  { id: "ha-07", lang: "ha", lga: "Pategi", text: "Akwai babban rami a hanya a gaban gidana.", category: "roads", owner: "unknown", expected: "REVIEW" },
  { id: "ha-08", lang: "ha", lga: "Pategi", text: "Wani abu ya faru kusa da gidana.", category: "other", owner: "unknown", expected: "REVIEW", urgent: false },
];
