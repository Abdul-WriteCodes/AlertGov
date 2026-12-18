# AlertGov AI evaluation: gpt-6-sol (newer, larger model) performance
Model: `gpt-6-sol` | Date: 2026-12-18 | Test reports: 40 (40 scored)

## Headline numbers
| Measure | Result | What it means |
|---|---|---|
| Routing correct | **100%** (40/40) | Ended in the right place: the right department, or human review when it should be |
| Category correct | 100% (40/40) | The AI understood what kind of problem it is |
| Road/drain owner read correctly | 100% (17/17) | Federal, state, local or "not stated" |
| Vague reports sent to a human | 100% (9/9) | It asked for help instead of guessing |
| Clear reports routed by itself correctly | 100% (31/31) | No human needed |
| **Confidently wrong** | **0** | Sent to the wrong department, or guessed when it should have asked. The mistake that matters most |
| Too cautious | 0 | Sent a clear report to a human. Safe, but costs staff time |
| Danger spotted | 100% (9/9) | Urgent reports given safety level 2 or 3, vague ones not |

## By language
| Language | Reports | Category correct | Routing correct |
|---|---|---|---|
| English | 14 | 100% | 100% |
| Pidgin | 10 | 100% | 100% |
| Yoruba | 8 | 100% | 100% |
| Hausa | 8 | 100% | 100% |

## Where it went wrong (0)
Nothing. Every report was categorised and routed as expected.

## What this does not measure
Duplicate merging, the priority score, the map and the citizen/staff screens. This tests the AI's reading of each report and the routing rules that follow it. The labels are written by the project author; Yoruba and Hausa cases should be checked by native speakers.
