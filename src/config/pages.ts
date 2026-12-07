/**
 * pages — the plan's DESIGNED public pages as data: ONE spec per page (`orchestrator/pagespec.py`), generated
 * from plan + structure. Its parts are in the plural (sources with their role, creates, selections,
 * counters, previews, extras); `src/config/entries.ts` and `src/config/lists.ts` are VIEWS of it.
 */
import type { PageSpec } from '@/lib/journey/pageSpec';

/** slug → the page's spec. Empty when the plan has no designed page shape. */
export const PAGES: Record<string, PageSpec> = {
  "hofladen-bestellen": {
    "slug": "hofladen-bestellen",
    "shape": "entry",
    "frame": {
      "link": null
    },
    "sources": [],
    "creates": [
      {
        "role": "main",
        "entity": "bestellungen",
        "fields": [
          {
            "key": "kunde_vorname",
            "required": true
          },
          {
            "key": "kunde_nachname",
            "required": true
          },
          {
            "key": "telefon",
            "required": true
          },
          {
            "key": "abholtag",
            "required": true
          },
          {
            "key": "bemerkung",
            "required": false
          }
        ],
        "systemFields": [],
        "deviceFields": [],
        "keyField": null,
        "linkRef": null,
        "shownRef": null,
        "customBlocks": [
          {
            "id": "abholtag_wahl",
            "kind": "input",
            "binds": "bestellungen.abholtag",
            "fields": [],
            "uses": [],
            "place": "after"
          }
        ]
      },
      {
        "role": "children",
        "entity": "bestellpositionen",
        "fields": [
          {
            "key": "artikel",
            "required": true,
            "pick": {
              "entity": "artikel",
              "title": "artikel_name"
            }
          },
          {
            "key": "menge",
            "required": true
          }
        ],
        "systemFields": [],
        "deviceFields": [],
        "keyField": null,
        "ref": "bestellung"
      }
    ],
    "selections": [],
    "counters": [],
    "previews": [],
    "extras": [],
    "reads": {
      "artikel": [
        "artikel_name"
      ]
    },
    "choices": []
  }
};
