# AlertGov AI evaluation: gpt-4o-mini (small low cost model) accuracy
Model: `gpt-4o-mini` | Date: 2026-12-18 | Test reports: 40 (40 scored)

## Headline numbers
| Measure | Result | What it means |
|---|---|---|
| Routing correct | **90%** (36/40) | Ended in the right place: the right department, or human review when it should be |
| Category correct | 90% (36/40) | The AI understood what kind of problem it is |
| Road/drain owner read correctly | 100% (17/17) | Federal, state, local or "not stated" |
| Vague reports sent to a human | 100% (9/9) | It asked for help instead of guessing |
| Clear reports routed by itself correctly | 87% (27/31) | No human needed |
| **Confidently wrong** | **1** | Sent to the wrong department, or guessed when it should have asked. The mistake that matters most |
| Too cautious | 3 | Sent a clear report to a human. Safe, but costs staff time |
| Danger spotted | 100% (9/9) | Urgent reports given safety level 2 or 3, vague ones not |

## By language
| Language | Reports | Category correct | Routing correct |
|---|---|---|---|
| English | 14 | 100% | 100% |
| Pidgin | 10 | 90% | 90% |
| Yoruba | 8 | 75% | 75% |
| Hausa | 8 | 88% | 88% |

## Where it went wrong (4)
| ID | Report | Expected | Got | AI category (correct) | AI owner (correct) | AI confidence |
|---|---|---|---|---|---|---|
| pcm-05 | Streetlight for our road don spoil for one month, na dark dey wahala u… | LGC | REVIEW (over_cautious) | other (local_services) | unknown (unknown) | 0.80 |
| yo-05 | Ina oju popo wa ti ku fun oṣu kan, ẹru n ba awọn eniyan lati rin ni al… | LGC | REVIEW (over_cautious) | roads (local_services) | unknown (unknown) | 0.90 |
| yo-07 | Ile-iṣẹ kan n da omi oloro sinu odo, awọn ẹja n ku. | KWEPA | KWWC (confidently_wrong) | water (environment) | unknown (unknown) | 0.90 |
| ha-06 | Fitilar titi ta lalace tsawon wata daya, mutane suna tsoron tafiya da … | LGC | REVIEW (over_cautious) | roads (local_services) | unknown (unknown) | 0.90 |

## What this does not measure
Duplicate merging, the priority score, the map and the citizen/staff screens. This tests the AI's reading of each report and the routing rules that follow it. The labels are written by the project author; Yoruba and Hausa cases should be checked by native speakers.
