// Synthetic demo reports for Kwara State. Coordinates and LGAs are approximate and illustrative.
// Run: npm run seed   (needs .env.local with Supabase + OpenAI keys)
import { adminClient } from "../src/lib/supabase";
import { processReport } from "../src/lib/pipeline";

type Seed = { d: string; lga: string; landmark: string; lat: number; lng: number };
const seeds: Seed[] = [
  // Drainage cluster (English, Pidgin, Yoruba) in one area: should merge into one issue
  { d: "The drainage channel beside our street has been blocked for months and now floods whenever it rains.", lga: "Ilorin West", landmark: "Tanke junction", lat: 8.4782, lng: 4.6021 },
  { d: "Gutter for our street don block, water dey enter house anytime rain fall. Na local drain.", lga: "Ilorin West", landmark: "near Tanke junction", lat: 8.4785, lng: 4.6024 },
  { d: "Koto ti o wa ni ẹgbẹ ọna wa ti di fun oṣu mẹta, omi si n kun ile wa ni gbogbo igba ti ojo ba rọ.", lga: "Ilorin West", landmark: "Tanke", lat: 8.4779, lng: 4.6019 },
  // Pothole cluster on a federal road
  { d: "Deep pothole on the federal highway near Fate roundabout. Motorbikes keep falling here.", lga: "Ilorin South", landmark: "Fate roundabout", lat: 8.4871, lng: 4.5612 },
  { d: "Fate road pothole don dey there since last year, accident dey happen. Na federal road.", lga: "Ilorin South", landmark: "Fate", lat: 8.4869, lng: 4.5609 },
  // Waste cluster
  { d: "Refuse at the market entrance has not been collected for two weeks and is spilling into the road.", lga: "Ilorin East", landmark: "Ipata market", lat: 8.4921, lng: 4.5532 },
  { d: "Overflowing bins at Ipata market, bad smell and flies everywhere.", lga: "Ilorin East", landmark: "Ipata market gate", lat: 8.4923, lng: 4.5535 },
  // Single issues
  { d: "No running water in our area for two weeks. We buy water from vendors.", lga: "Ilorin West", landmark: "Sango", lat: 8.4731, lng: 4.5331 },
  { d: "Streetlights on our street have been off for a month. People are afraid to walk at night.", lga: "Ilorin South", landmark: "Challenge", lat: 8.4541, lng: 4.5811 },
  { d: "Open manhole right beside the primary school gate. Children could fall in.", lga: "Ilorin East", landmark: "Primary school, Gaa Akanbi", lat: 8.4641, lng: 4.5452 },
  { d: "Our borehole has been broken for months. The whole village fetches water from the stream.", lga: "Pategi", landmark: "village square", lat: 8.7221, lng: 5.7502 },
  { d: "Someone is dumping refuse and burning it by the stream. The smoke and smell are making people sick.", lga: "Ilorin West", landmark: "Oke-Odo stream", lat: 8.4601, lng: 4.5101 },
  { d: "Road to the clinic has a big hole, ambulances cannot pass. Not sure if it is state or local road.", lga: "Asa", landmark: "clinic road", lat: 8.3201, lng: 4.6401 },
  { d: "Something is wrong with the thing near my house.", lga: "Offa", landmark: "", lat: 8.1491, lng: 4.7201 },
];

async function main() {
  const db = adminClient();
  for (const s of seeds) {
    const { data, error } = await db
      .from("reports")
      .insert({ client_id: crypto.randomUUID(), description: s.d, lga: s.lga, landmark: s.landmark || null, lat: s.lat, lng: s.lng })
      .select("id")
      .single();
    if (error || !data) { console.error("insert failed", error?.message); continue; }
    await processReport(data.id); // sequential, so later reports can match earlier clusters
    console.log("processed:", s.d.slice(0, 50));
  }
}
main();
