'use strict';
const ART={"1": "/app/kanab-quest/cards/botte-001-terreau-universel-v1.webp", "2": "/app/kanab-quest/cards/botte-002-chrysope-affamee-v1.webp", "3": "/app/kanab-quest/cards/botte-003-petit-ventilateur-v1.webp", "4": "/app/kanab-quest/cards/botte-004-loupe-inspection-v1.webp", "5": "/app/kanab-quest/cards/botte-005-arrosage-mesure-v1.webp", "6": "/app/kanab-quest/cards/botte-006-deuxieme-chance-v2.webp", "7": "/app/kanab-quest/cards/botte-007-hydroponie-recirculante-v2.webp", "8": "/app/kanab-quest/cards/botte-008-aeroponie-haute-pression-v2.webp", "9": "/app/kanab-quest/cards/botte-009-terre-vivante-v1.webp", "10": "/app/kanab-quest/cards/botte-010-coccinelle-sept-points-v1.webp", "11": "/app/kanab-quest/cards/botte-011-amblyseius-swirskii-v1.webp", "12": "/app/kanab-quest/cards/botte-012-aphidius-colemani-v1.webp", "13": "/app/kanab-quest/cards/botte-013-voile-ombrage-v1.webp", "14": "/app/kanab-quest/cards/botte-014-hygrometre-vintage-v1.webp", "15": "/app/kanab-quest/cards/botte-015-palissage-doux-v1.webp", "16": "/app/kanab-quest/cards/botte-016-sechage-patient-v1.webp", "17": "/kanab-quest/arene-v8/art/V4-017.webp", "18": "/app/kanab-quest/cards/botte-018-thermometre-infrarouge-v1.webp", "19": "/app/kanab-quest/cards/botte-019-minuteur-recale-v1.webp", "20": "/app/kanab-quest/cards/botte-020-nettoyage-placard-v1.webp", "21": "/app/kanab-quest/cards/botte-021-diagnostic-croise-v1.webp", "22": "/app/kanab-quest/cards/botte-022-phytoseiulus-persimilis-v1.webp", "23": "/app/kanab-quest/cards/botte-023-orius-laevigatus-v1.webp", "24": "/app/kanab-quest/cards/botte-024-reserve-eau-secours-v1.webp", "25": "/app/kanab-quest/cards/botte-025-plaque-engluee-suivi-v2.webp", "26": "/app/kanab-quest/cards/botte-026-extracteur-bien-regle-v2.webp", "27": "/app/kanab-quest/cards/botte-027-papiers-en-regle-v3.webp", "28": "/app/kanab-quest/cards/botte-028-branchement-illegal-v3.webp", "29": "/app/kanab-quest/cards/botte-029-effeuillage-mesure-v1.webp", "30": "/kanab-quest/arene-v8/art/V4-030.webp", "31": "/app/kanab-quest/cards/botte-031-charge-repartie-sylvain-v4.webp", "32": "/app/kanab-quest/cards/botte-032-loupe-trichomes-v2.webp", "33": "/app/kanab-quest/cards/botte-033-recolte-frais-v2.webp", "34": "/app/kanab-quest/cards/botte-034-gros-molosse-v3.webp", "35": "/app/kanab-quest/cards/botte-035-recolte-lots-v2.webp", "36": "/app/kanab-quest/cards/botte-036-secateur-propre-v2.webp", "37": "/app/kanab-quest/cards/botte-037-reprise-delicate-sylvain-v2.webp", "38": "/kanab-quest/arene-v8/art/V4-038.webp", "39": "/kanab-quest/arene-v8/art/V3-039.webp", "40": "/kanab-quest/arene-v8/art/V4-040.webp", "41": "/app/kanab-quest/cards/botte-041-equipe-recolte-sylvain-v2.webp", "42": "/kanab-quest/arene-v8/art/V4-042.webp"},SCENES=["/app/kanab-quest/situations/situation-SIT-001-depart-hesitant-v3.webp", "/app/kanab-quest/situations/situation-SIT-008-reserve-irreguliere-v3.webp", "/app/kanab-quest/situations/situation-SIT-023-branches-chargees-v3.webp", "/app/kanab-quest/situations/situation-SIT-010-canopee-trop-dense-v3.webp", "/app/kanab-quest/situations/situation-SIT-029-plateau-surcharge-sylvain-v2.webp", "/app/kanab-quest/situations/situation-SIT-050-poussiere-sechoir-v1.webp", "/app/kanab-quest/situations/situation-SIT-024-controle-ddtm-v3.webp"];
const PORTRAITS={"1": "/app/kanab-quest/buddies/hh2026-001-scene-v2.webp", "2": "/app/kanab-quest/buddies/hh2026-002-scene-v2.webp", "3": "/app/kanab-quest/buddies/hh2026-003-scene-v2.webp", "4": "/app/kanab-quest/buddies/hh2026-004-scene-v2.webp", "5": "/app/kanab-quest/buddies/hh2026-005-scene-v2.webp", "6": "/app/kanab-quest/buddies/hh2026-006-scene-v2.webp", "7": "/app/kanab-quest/buddies/hh2026-007-scene-v2.webp", "8": "/app/kanab-quest/buddies/hh2026-008-scene-v2.webp", "9": "/app/kanab-quest/buddies/hh2026-009-scene-v2.webp", "10": "/app/kanab-quest/buddies/hh2026-010-scene-v2.webp", "11": "/app/kanab-quest/buddies/hh2026-011-scene-v2.webp", "12": "/app/kanab-quest/buddies/hh2026-012-scene-v2.webp", "13": "/app/kanab-quest/buddies/hh2026-013-scene-v2.webp", "14": "/app/kanab-quest/buddies/hh2026-014-scene-v2.webp", "15": "/app/kanab-quest/buddies/hh2026-015-scene-v2.webp", "16": "/app/kanab-quest/buddies/hh2026-016-scene-v2.webp", "17": "/app/kanab-quest/buddies/hh2026-017-scene-v2.webp", "18": "/app/kanab-quest/buddies/hh2026-018-scene-v2.webp", "19": "/app/kanab-quest/buddies/hh2026-019-scene-v2.webp", "20": "/app/kanab-quest/buddies/hh2026-020-scene-v2.webp", "21": "/app/kanab-quest/buddies/hh2026-021-scene-v2.webp", "22": "/app/kanab-quest/buddies/hh2026-022-scene-v2.webp", "23": "/app/kanab-quest/buddies/hh2026-023-scene-v2.webp", "24": "/app/kanab-quest/buddies/hh2026-024-scene-v2.webp", "25": "/app/kanab-quest/buddies/hh2026-025-scene-v2.webp", "26": "/app/kanab-quest/buddies/hh2026-026-scene-v2.webp", "27": "/app/kanab-quest/buddies/hh2026-027-scene-v2.webp", "28": "/app/kanab-quest/buddies/hh2026-028-scene-v2.webp", "29": "/app/kanab-quest/buddies/hh2026-029-scene-v2.webp", "30": "/app/kanab-quest/buddies/hh2026-030-scene-v2.webp", "31": "/app/kanab-quest/buddies/hh2026-031-scene-v2.webp", "32": "/app/kanab-quest/buddies/hh2026-032-scene-v2.webp", "33": "/app/kanab-quest/buddies/hh2026-033-scene-v2.webp", "34": "/app/kanab-quest/buddies/hh2026-034-scene-v2.webp", "35": "/app/kanab-quest/buddies/hh2026-035-scene-v2.webp", "36": "/app/kanab-quest/buddies/hh2026-036-scene-v2.webp", "37": "/app/kanab-quest/buddies/hh2026-037-scene-v2.webp", "38": "/app/kanab-quest/buddies/hh2026-038-scene-v2.webp", "39": "/app/kanab-quest/buddies/hh2026-039-scene-v2.webp", "40": "/app/kanab-quest/buddies/hh2026-040-scene-v2.webp", "41": "/app/kanab-quest/buddies/hh2026-041-scene-v2.webp", "42": "/app/kanab-quest/buddies/hh2026-042-scene-v2.webp", "43": "/app/kanab-quest/buddies/hh2026-043-scene-v2.webp", "44": "/app/kanab-quest/buddies/hh2026-044-scene-v2.webp", "45": "/app/kanab-quest/buddies/hh2026-045-scene-v2.webp", "46": "/app/kanab-quest/buddies/hh2026-046-scene-v2.webp", "47": "/app/kanab-quest/buddies/hh2026-047-scene-v2.webp", "48": "/app/kanab-quest/buddies/hh2026-048-scene-v2.webp", "49": "/app/kanab-quest/buddies/hh2026-049-scene-v2.webp", "50": "/app/kanab-quest/buddies/hh2026-050-scene-v2.webp", "51": "/app/kanab-quest/buddies/hh2026-051-scene-v2.webp", "52": "/app/kanab-quest/buddies/hh2026-052-scene-v2.webp"},BUDDIES=[
  {
    "id": 1,
    "name": "L’Arbre Mère - Toutes Variétés",
    "version": 1,
    "buddieCode": "HH2026-001",
    "rarity": "legendary",
    "archetype": "yield",
    "yieldFactor": 1,
    "cannabinoidTargets": {
      "cbd": 9.5711,
      "cbg": 1.2792,
      "thc": 0.1104,
      "cbdv": 0.2715,
      "thcv": 0.0184,
      "cbc": 0.2347,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.6008,
    "terpeneNotes": [
      "Agrumes",
      "Bois"
    ],
    "total": 11.4853,
    "reference": 250
  },
  {
    "id": 2,
    "name": "Charlotte’s Web",
    "version": 1,
    "buddieCode": "HH2026-002",
    "rarity": "epic",
    "archetype": "balanced",
    "yieldFactor": 0.9145,
    "cannabinoidTargets": {
      "cbd": 12.0301,
      "cbg": 2.1206,
      "thc": 0.1427,
      "cbdv": 0.158,
      "thcv": 0.0306,
      "cbc": 0.2957,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.2953,
    "terpeneNotes": [
      "Pin",
      "Fleurs"
    ],
    "total": 14.7777,
    "reference": 228.6
  },
  {
    "id": 3,
    "name": "Cannatonic",
    "version": 1,
    "buddieCode": "HH2026-003",
    "rarity": "epic",
    "archetype": "expression",
    "yieldFactor": 0.8361,
    "cannabinoidTargets": {
      "cbd": 14.8837,
      "cbg": 1.308,
      "thc": 0.1804,
      "cbdv": 0.3721,
      "thcv": 0.0113,
      "cbc": 0.3665,
      "cbn": 0
    },
    "terpenePotentialPercent": 3.0052,
    "terpeneNotes": [
      "Fruits rouges",
      "Épices"
    ],
    "total": 17.122,
    "reference": 209
  },
  {
    "id": 4,
    "name": "Harlequin",
    "version": 1,
    "buddieCode": "HH2026-004",
    "rarity": "epic",
    "archetype": "yield",
    "yieldFactor": 0.9924,
    "cannabinoidTargets": {
      "cbd": 8.1977,
      "cbg": 1.6851,
      "thc": 0.164,
      "cbdv": 0.1731,
      "thcv": 0.0182,
      "cbc": 0.3279,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.5807,
    "terpeneNotes": [
      "Bois",
      "Menthe"
    ],
    "total": 10.566,
    "reference": 248.1
  },
  {
    "id": 5,
    "name": "ACDC",
    "version": 1,
    "buddieCode": "HH2026-005",
    "rarity": "gold",
    "archetype": "balanced",
    "yieldFactor": 0.9051,
    "cannabinoidTargets": {
      "cbd": 10.4938,
      "cbg": 0.9384,
      "thc": 0.1009,
      "cbdv": 0.3683,
      "thcv": 0.0303,
      "cbc": 0.3986,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.2683,
    "terpeneNotes": [
      "Fleurs",
      "Terre"
    ],
    "total": 12.3303,
    "reference": 226.3
  },
  {
    "id": 6,
    "name": "Sour Space Candy",
    "version": 1,
    "buddieCode": "HH2026-006",
    "rarity": "gold",
    "archetype": "expression",
    "yieldFactor": 0.8275,
    "cannabinoidTargets": {
      "cbd": 13.169,
      "cbg": 1.8079,
      "thc": 0.1339,
      "cbdv": 0.2511,
      "thcv": 0.0112,
      "cbc": 0.2455,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.9713,
    "terpeneNotes": [
      "Épices",
      "Agrumes"
    ],
    "total": 15.6186,
    "reference": 206.9
  },
  {
    "id": 7,
    "name": "Hawaiian Haze",
    "version": 1,
    "buddieCode": "HH2026-007",
    "rarity": "gold",
    "archetype": "yield",
    "yieldFactor": 0.9823,
    "cannabinoidTargets": {
      "cbd": 11.8988,
      "cbg": 0.631,
      "thc": 0.1262,
      "cbdv": 0.3606,
      "thcv": 0.018,
      "cbc": 0.2299,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.5606,
    "terpeneNotes": [
      "Menthe",
      "Pin"
    ],
    "total": 13.2645,
    "reference": 245.6
  },
  {
    "id": 8,
    "name": "Lifter",
    "version": 1,
    "buddieCode": "HH2026-008",
    "rarity": "gold",
    "archetype": "balanced",
    "yieldFactor": 0.9047,
    "cannabinoidTargets": {
      "cbd": 9.0758,
      "cbg": 1.4017,
      "thc": 0.1613,
      "cbdv": 0.2622,
      "thcv": 0.0303,
      "cbc": 0.2924,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.2636,
    "terpeneNotes": [
      "Terre",
      "Fruits rouges"
    ],
    "total": 11.2237,
    "reference": 226.2
  },
  {
    "id": 9,
    "name": "Elektra",
    "version": 1,
    "buddieCode": "HH2026-009",
    "rarity": "gold",
    "archetype": "expression",
    "yieldFactor": 0.8271,
    "cannabinoidTargets": {
      "cbd": 11.6005,
      "cbg": 2.3201,
      "thc": 0.2008,
      "cbdv": 0.1339,
      "thcv": 0.0112,
      "cbc": 0.3625,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.9666,
    "terpeneNotes": [
      "Agrumes",
      "Bois"
    ],
    "total": 14.629,
    "reference": 206.8
  },
  {
    "id": 10,
    "name": "Suver Haze",
    "version": 1,
    "buddieCode": "HH2026-010",
    "rarity": "silver",
    "archetype": "yield",
    "yieldFactor": 0.9722,
    "cannabinoidTargets": {
      "cbd": 10.5257,
      "cbg": 1.0347,
      "thc": 0.0892,
      "cbdv": 0.2631,
      "thcv": 0.0178,
      "cbc": 0.3211,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.5406,
    "terpeneNotes": [
      "Pin",
      "Fleurs"
    ],
    "total": 12.2516,
    "reference": 243.1
  },
  {
    "id": 11,
    "name": "Cherry Wine",
    "version": 1,
    "buddieCode": "HH2026-011",
    "rarity": "silver",
    "archetype": "balanced",
    "yieldFactor": 0.8953,
    "cannabinoidTargets": {
      "cbd": 13.173,
      "cbg": 1.8462,
      "thc": 0.1198,
      "cbdv": 0.1547,
      "thcv": 0.0299,
      "cbc": 0.3942,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.2368,
    "terpeneNotes": [
      "Fruits rouges",
      "Épices"
    ],
    "total": 15.7178,
    "reference": 223.8
  },
  {
    "id": 12,
    "name": "Ringo’s Gift",
    "version": 1,
    "buddieCode": "HH2026-012",
    "rarity": "silver",
    "archetype": "expression",
    "yieldFactor": 0.8185,
    "cannabinoidTargets": {
      "cbd": 9.9352,
      "cbg": 1.0266,
      "thc": 0.1545,
      "cbdv": 0.3643,
      "thcv": 0.011,
      "cbc": 0.2429,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.9329,
    "terpeneNotes": [
      "Bois",
      "Menthe"
    ],
    "total": 11.7345,
    "reference": 204.6
  },
  {
    "id": 13,
    "name": "Remedy",
    "version": 1,
    "buddieCode": "HH2026-013",
    "rarity": "silver",
    "archetype": "yield",
    "yieldFactor": 0.9717,
    "cannabinoidTargets": {
      "cbd": 9.2708,
      "cbg": 1.4441,
      "thc": 0.1426,
      "cbdv": 0.1694,
      "thcv": 0.0178,
      "cbc": 0.2273,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.536,
    "terpeneNotes": [
      "Fleurs",
      "Terre"
    ],
    "total": 11.272,
    "reference": 242.9
  },
  {
    "id": 14,
    "name": "Sour Tsunami",
    "version": 1,
    "buddieCode": "HH2026-014",
    "rarity": "silver",
    "archetype": "balanced",
    "yieldFactor": 0.8949,
    "cannabinoidTargets": {
      "cbd": 11.769,
      "cbg": 0.6982,
      "thc": 0.1795,
      "cbdv": 0.364,
      "thcv": 0.0299,
      "cbc": 0.2892,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.2321,
    "terpeneNotes": [
      "Épices",
      "Agrumes"
    ],
    "total": 13.3298,
    "reference": 223.7
  },
  {
    "id": 15,
    "name": "Harle-Tsu",
    "version": 1,
    "buddieCode": "HH2026-015",
    "rarity": "silver",
    "archetype": "expression",
    "yieldFactor": 0.818,
    "cannabinoidTargets": {
      "cbd": 14.5639,
      "cbg": 1.5336,
      "thc": 0.1103,
      "cbdv": 0.2482,
      "thcv": 0.011,
      "cbc": 0.3586,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.9282,
    "terpeneNotes": [
      "Menthe",
      "Pin"
    ],
    "total": 16.8256,
    "reference": 204.5
  },
  {
    "id": 16,
    "name": "Stephen Hawking Kush",
    "version": 1,
    "buddieCode": "HH2026-016",
    "rarity": "silver",
    "archetype": "yield",
    "yieldFactor": 0.9712,
    "cannabinoidTargets": {
      "cbd": 8.0176,
      "cbg": 1.8529,
      "thc": 0.1069,
      "cbdv": 0.3563,
      "thcv": 0.0178,
      "cbc": 0.3207,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.5313,
    "terpeneNotes": [
      "Terre",
      "Fruits rouges"
    ],
    "total": 10.6722,
    "reference": 242.8
  },
  {
    "id": 17,
    "name": "Pennywise",
    "version": 1,
    "buddieCode": "HH2026-017",
    "rarity": "silver",
    "archetype": "balanced",
    "yieldFactor": 0.8944,
    "cannabinoidTargets": {
      "cbd": 10.3666,
      "cbg": 1.1563,
      "thc": 0.1396,
      "cbdv": 0.2592,
      "thcv": 0.0299,
      "cbc": 0.3937,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.2274,
    "terpeneNotes": [
      "Agrumes",
      "Bois"
    ],
    "total": 12.3453,
    "reference": 223.6
  },
  {
    "id": 18,
    "name": "Sweet and Sour Widow",
    "version": 1,
    "buddieCode": "HH2026-018",
    "rarity": "silver",
    "archetype": "expression",
    "yieldFactor": 0.8176,
    "cannabinoidTargets": {
      "cbd": 13.0124,
      "cbg": 2.0401,
      "thc": 0.1764,
      "cbdv": 0.1323,
      "thcv": 0.011,
      "cbc": 0.2426,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.9236,
    "terpeneNotes": [
      "Pin",
      "Fleurs"
    ],
    "total": 15.6148,
    "reference": 204.4
  },
  {
    "id": 19,
    "name": "Special Sauce",
    "version": 1,
    "buddieCode": "HH2026-019",
    "rarity": "silver",
    "archetype": "yield",
    "yieldFactor": 0.9708,
    "cannabinoidTargets": {
      "cbd": 11.7514,
      "cbg": 0.8279,
      "thc": 0.1602,
      "cbdv": 0.2626,
      "thcv": 0.0178,
      "cbc": 0.227,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.5267,
    "terpeneNotes": [
      "Fruits rouges",
      "Épices"
    ],
    "total": 13.2469,
    "reference": 242.7
  },
  {
    "id": 20,
    "name": "Strawberry CBD",
    "version": 1,
    "buddieCode": "HH2026-020",
    "rarity": "common",
    "archetype": "balanced",
    "yieldFactor": 0.8851,
    "cannabinoidTargets": {
      "cbd": 8.8771,
      "cbg": 1.5979,
      "thc": 0.0986,
      "cbdv": 0.1529,
      "thcv": 0.0296,
      "cbc": 0.286,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.2008,
    "terpeneNotes": [
      "Bois",
      "Menthe"
    ],
    "total": 11.0421,
    "reference": 221.3
  },
  {
    "id": 21,
    "name": "Amnesia Haze CBD",
    "version": 1,
    "buddieCode": "HH2026-021",
    "rarity": "common",
    "archetype": "expression",
    "yieldFactor": 0.809,
    "cannabinoidTargets": {
      "cbd": 11.349,
      "cbg": 0.7639,
      "thc": 0.131,
      "cbdv": 0.3601,
      "thcv": 0.0109,
      "cbc": 0.3547,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.89,
    "terpeneNotes": [
      "Fleurs",
      "Terre"
    ],
    "total": 12.9696,
    "reference": 202.3
  },
  {
    "id": 22,
    "name": "White Widow CBD",
    "version": 1,
    "buddieCode": "HH2026-022",
    "rarity": "common",
    "archetype": "yield",
    "yieldFactor": 0.9607,
    "cannabinoidTargets": {
      "cbd": 10.3942,
      "cbg": 1.2244,
      "thc": 0.1233,
      "cbdv": 0.1674,
      "thcv": 0.0176,
      "cbc": 0.3171,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.5069,
    "terpeneNotes": [
      "Épices",
      "Agrumes"
    ],
    "total": 12.244,
    "reference": 240.2
  },
  {
    "id": 23,
    "name": "Skywalker OG CBD",
    "version": 1,
    "buddieCode": "HH2026-023",
    "rarity": "common",
    "archetype": "balanced",
    "yieldFactor": 0.8846,
    "cannabinoidTargets": {
      "cbd": 13.0122,
      "cbg": 2.0504,
      "thc": 0.1577,
      "cbdv": 0.3598,
      "thcv": 0.0296,
      "cbc": 0.3894,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.1962,
    "terpeneNotes": [
      "Menthe",
      "Pin"
    ],
    "total": 15.9991,
    "reference": 221.2
  },
  {
    "id": 24,
    "name": "Bubba Kush CBD",
    "version": 1,
    "buddieCode": "HH2026-024",
    "rarity": "common",
    "archetype": "expression",
    "yieldFactor": 0.8085,
    "cannabinoidTargets": {
      "cbd": 9.8161,
      "cbg": 1.2652,
      "thc": 0.1963,
      "cbdv": 0.2454,
      "thcv": 0.0109,
      "cbc": 0.2399,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.8854,
    "terpeneNotes": [
      "Terre",
      "Fruits rouges"
    ],
    "total": 11.7738,
    "reference": 202.1
  },
  {
    "id": 25,
    "name": "OG Kush CBD",
    "version": 1,
    "buddieCode": "HH2026-025",
    "rarity": "common",
    "archetype": "yield",
    "yieldFactor": 0.9602,
    "cannabinoidTargets": {
      "cbd": 9.155,
      "cbg": 1.6285,
      "thc": 0.088,
      "cbdv": 0.3521,
      "thcv": 0.0176,
      "cbc": 0.2245,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.5023,
    "terpeneNotes": [
      "Agrumes",
      "Bois"
    ],
    "total": 11.4657,
    "reference": 240.1
  },
  {
    "id": 26,
    "name": "Gelato CBD",
    "version": 1,
    "buddieCode": "HH2026-026",
    "rarity": "common",
    "archetype": "balanced",
    "yieldFactor": 0.8842,
    "cannabinoidTargets": {
      "cbd": 11.6253,
      "cbg": 0.9162,
      "thc": 0.1182,
      "cbdv": 0.2562,
      "thcv": 0.0296,
      "cbc": 0.2857,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.1915,
    "terpeneNotes": [
      "Pin",
      "Fleurs"
    ],
    "total": 13.2312,
    "reference": 221.1
  },
  {
    "id": 27,
    "name": "Gorilla Glue CBD",
    "version": 1,
    "buddieCode": "HH2026-027",
    "rarity": "common",
    "archetype": "expression",
    "yieldFactor": 0.8081,
    "cannabinoidTargets": {
      "cbd": 14.3893,
      "cbg": 1.766,
      "thc": 0.1526,
      "cbdv": 0.1308,
      "thcv": 0.0109,
      "cbc": 0.3543,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.8808,
    "terpeneNotes": [
      "Fruits rouges",
      "Épices"
    ],
    "total": 16.8039,
    "reference": 202
  },
  {
    "id": 28,
    "name": "Blue Dream CBD",
    "version": 1,
    "buddieCode": "HH2026-028",
    "rarity": "common",
    "archetype": "yield",
    "yieldFactor": 0.972,
    "cannabinoidTargets": {
      "cbd": 8.055,
      "cbg": 0.6265,
      "thc": 0.1432,
      "cbdv": 0.264,
      "thcv": 0.0179,
      "cbc": 0.3222,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.62,
    "terpeneNotes": [
      "Bois",
      "Menthe"
    ],
    "total": 9.4288,
    "reference": 243
  },
  {
    "id": 29,
    "name": "Pineapple Express CBD",
    "version": 1,
    "buddieCode": "HH2026-029",
    "rarity": "common",
    "archetype": "balanced",
    "yieldFactor": 0.8837,
    "cannabinoidTargets": {
      "cbd": 10.24,
      "cbg": 1.3686,
      "thc": 0.1772,
      "cbdv": 0.1526,
      "thcv": 0.0295,
      "cbc": 0.3889,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.1869,
    "terpeneNotes": [
      "Fleurs",
      "Terre"
    ],
    "total": 12.3568,
    "reference": 220.9
  },
  {
    "id": 30,
    "name": "Lemon Haze CBD",
    "version": 1,
    "buddieCode": "HH2026-030",
    "rarity": "common",
    "archetype": "expression",
    "yieldFactor": 0.8076,
    "cannabinoidTargets": {
      "cbd": 12.8563,
      "cbg": 2.2662,
      "thc": 0.109,
      "cbdv": 0.3595,
      "thcv": 0.0109,
      "cbc": 0.2397,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.8762,
    "terpeneNotes": [
      "Épices",
      "Agrumes"
    ],
    "total": 15.8416,
    "reference": 201.9
  },
  {
    "id": 31,
    "name": "Critical Mass CBD",
    "version": 1,
    "buddieCode": "HH2026-031",
    "rarity": "common",
    "archetype": "yield",
    "yieldFactor": 0.9715,
    "cannabinoidTargets": {
      "cbd": 11.8064,
      "cbg": 1.0375,
      "thc": 0.1073,
      "cbdv": 0.1699,
      "thcv": 0.0179,
      "cbc": 0.2281,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.6154,
    "terpeneNotes": [
      "Menthe",
      "Pin"
    ],
    "total": 13.3671,
    "reference": 242.9
  },
  {
    "id": 32,
    "name": "Super Lemon Haze CBD",
    "version": 1,
    "buddieCode": "HH2026-032",
    "rarity": "common",
    "archetype": "balanced",
    "yieldFactor": 0.8832,
    "cannabinoidTargets": {
      "cbd": 8.8563,
      "cbg": 1.8205,
      "thc": 0.1378,
      "cbdv": 0.3592,
      "thcv": 0.0295,
      "cbc": 0.2854,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.1823,
    "terpeneNotes": [
      "Terre",
      "Fruits rouges"
    ],
    "total": 11.4887,
    "reference": 220.8
  },
  {
    "id": 33,
    "name": "Skunk CBD",
    "version": 1,
    "buddieCode": "HH2026-033",
    "rarity": "common",
    "archetype": "expression",
    "yieldFactor": 0.8072,
    "cannabinoidTargets": {
      "cbd": 11.325,
      "cbg": 1.0127,
      "thc": 0.1742,
      "cbdv": 0.245,
      "thcv": 0.0109,
      "cbc": 0.3539,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.8715,
    "terpeneNotes": [
      "Agrumes",
      "Bois"
    ],
    "total": 13.1217,
    "reference": 201.8
  },
  {
    "id": 34,
    "name": "Afghan CBD",
    "version": 1,
    "buddieCode": "HH2026-034",
    "rarity": "common",
    "archetype": "yield",
    "yieldFactor": 0.9711,
    "cannabinoidTargets": {
      "cbd": 10.5474,
      "cbg": 1.448,
      "thc": 0.1609,
      "cbdv": 0.3575,
      "thcv": 0.0179,
      "cbc": 0.3218,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.6108,
    "terpeneNotes": [
      "Pin",
      "Fleurs"
    ],
    "total": 12.8535,
    "reference": 242.8
  },
  {
    "id": 35,
    "name": "Cheese CBD",
    "version": 1,
    "buddieCode": "HH2026-035",
    "rarity": "common",
    "archetype": "balanced",
    "yieldFactor": 0.8828,
    "cannabinoidTargets": {
      "cbd": 12.9817,
      "cbg": 0.6884,
      "thc": 0.0983,
      "cbdv": 0.2557,
      "thcv": 0.0295,
      "cbc": 0.3885,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.1777,
    "terpeneNotes": [
      "Fruits rouges",
      "Épices"
    ],
    "total": 14.4421,
    "reference": 220.7
  },
  {
    "id": 36,
    "name": "Mango Haze CBD",
    "version": 1,
    "buddieCode": "HH2026-036",
    "rarity": "common",
    "archetype": "expression",
    "yieldFactor": 0.8067,
    "cannabinoidTargets": {
      "cbd": 9.7953,
      "cbg": 1.5128,
      "thc": 0.1306,
      "cbdv": 0.1306,
      "thcv": 0.0109,
      "cbc": 0.2394,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.8669,
    "terpeneNotes": [
      "Bois",
      "Menthe"
    ],
    "total": 11.8196,
    "reference": 201.7
  },
  {
    "id": 37,
    "name": "Dinamed CBD",
    "version": 1,
    "buddieCode": "HH2026-037",
    "rarity": "common",
    "archetype": "yield",
    "yieldFactor": 0.9706,
    "cannabinoidTargets": {
      "cbd": 9.29,
      "cbg": 1.858,
      "thc": 0.1251,
      "cbdv": 0.2635,
      "thcv": 0.0179,
      "cbc": 0.2278,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.6062,
    "terpeneNotes": [
      "Fleurs",
      "Terre"
    ],
    "total": 11.7823,
    "reference": 242.7
  },
  {
    "id": 38,
    "name": "Baox",
    "version": 1,
    "buddieCode": "HH2026-038",
    "rarity": "common",
    "archetype": "balanced",
    "yieldFactor": 0.8823,
    "cannabinoidTargets": {
      "cbd": 11.598,
      "cbg": 1.1401,
      "thc": 0.1573,
      "cbdv": 0.1523,
      "thcv": 0.0295,
      "cbc": 0.285,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.1731,
    "terpeneNotes": [
      "Épices",
      "Agrumes"
    ],
    "total": 13.3622,
    "reference": 220.6
  },
  {
    "id": 39,
    "name": "Berry Blossom",
    "version": 1,
    "buddieCode": "HH2026-039",
    "rarity": "common",
    "archetype": "expression",
    "yieldFactor": 0.8062,
    "cannabinoidTargets": {
      "cbd": 14.3588,
      "cbg": 2.0124,
      "thc": 0.1958,
      "cbdv": 0.359,
      "thcv": 0.0109,
      "cbc": 0.3535,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.8623,
    "terpeneNotes": [
      "Menthe",
      "Pin"
    ],
    "total": 17.2904,
    "reference": 201.6
  },
  {
    "id": 40,
    "name": "The Wife",
    "version": 1,
    "buddieCode": "HH2026-040",
    "rarity": "common",
    "archetype": "yield",
    "yieldFactor": 0.9702,
    "cannabinoidTargets": {
      "cbd": 8.0342,
      "cbg": 0.8302,
      "thc": 0.0893,
      "cbdv": 0.1696,
      "thcv": 0.0179,
      "cbc": 0.3214,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.6015,
    "terpeneNotes": [
      "Terre",
      "Fruits rouges"
    ],
    "total": 9.4626,
    "reference": 242.6
  },
  {
    "id": 41,
    "name": "Therapy CBD",
    "version": 1,
    "buddieCode": "HH2026-041",
    "rarity": "common",
    "archetype": "balanced",
    "yieldFactor": 0.8818,
    "cannabinoidTargets": {
      "cbd": 10.216,
      "cbg": 1.5913,
      "thc": 0.1179,
      "cbdv": 0.3585,
      "thcv": 0.0295,
      "cbc": 0.388,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.1685,
    "terpeneNotes": [
      "Agrumes",
      "Bois"
    ],
    "total": 12.7012,
    "reference": 220.5
  },
  {
    "id": 42,
    "name": "Dancehall",
    "version": 1,
    "buddieCode": "HH2026-042",
    "rarity": "common",
    "archetype": "expression",
    "yieldFactor": 0.8058,
    "cannabinoidTargets": {
      "cbd": 12.8291,
      "cbg": 0.761,
      "thc": 0.1522,
      "cbdv": 0.2446,
      "thcv": 0.0109,
      "cbc": 0.2392,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.8577,
    "terpeneNotes": [
      "Pin",
      "Fleurs"
    ],
    "total": 14.237,
    "reference": 201.5
  },
  {
    "id": 43,
    "name": "Frank’s Gift",
    "version": 1,
    "buddieCode": "HH2026-043",
    "rarity": "common",
    "archetype": "yield",
    "yieldFactor": 0.9697,
    "cannabinoidTargets": {
      "cbd": 11.7759,
      "cbg": 1.24,
      "thc": 0.1427,
      "cbdv": 0.3568,
      "thcv": 0.0178,
      "cbc": 0.2275,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.5969,
    "terpeneNotes": [
      "Fruits rouges",
      "Épices"
    ],
    "total": 13.7607,
    "reference": 242.4
  },
  {
    "id": 44,
    "name": "Valentine X",
    "version": 1,
    "buddieCode": "HH2026-044",
    "rarity": "common",
    "archetype": "balanced",
    "yieldFactor": 0.8814,
    "cannabinoidTargets": {
      "cbd": 8.8356,
      "cbg": 2.042,
      "thc": 0.1767,
      "cbdv": 0.2552,
      "thcv": 0.0295,
      "cbc": 0.2847,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.1638,
    "terpeneNotes": [
      "Bois",
      "Menthe"
    ],
    "total": 11.6237,
    "reference": 220.4
  },
  {
    "id": 45,
    "name": "Carmagnola",
    "version": 1,
    "buddieCode": "HH2026-045",
    "rarity": "common",
    "archetype": "expression",
    "yieldFactor": 0.8053,
    "cannabinoidTargets": {
      "cbd": 11.301,
      "cbg": 1.2605,
      "thc": 0.1087,
      "cbdv": 0.1304,
      "thcv": 0.0109,
      "cbc": 0.3532,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.8531,
    "terpeneNotes": [
      "Fleurs",
      "Terre"
    ],
    "total": 13.1647,
    "reference": 201.3
  },
  {
    "id": 46,
    "name": "Cherry Abacus",
    "version": 1,
    "buddieCode": "HH2026-046",
    "rarity": "common",
    "archetype": "yield",
    "yieldFactor": 0.9692,
    "cannabinoidTargets": {
      "cbd": 10.5202,
      "cbg": 1.6493,
      "thc": 0.107,
      "cbdv": 0.263,
      "thcv": 0.0178,
      "cbc": 0.321,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.5923,
    "terpeneNotes": [
      "Épices",
      "Agrumes"
    ],
    "total": 12.8783,
    "reference": 242.3
  },
  {
    "id": 47,
    "name": "Magic Bullet",
    "version": 1,
    "buddieCode": "HH2026-047",
    "rarity": "common",
    "archetype": "balanced",
    "yieldFactor": 0.8809,
    "cannabinoidTargets": {
      "cbd": 12.9512,
      "cbg": 0.9125,
      "thc": 0.1374,
      "cbdv": 0.1521,
      "thcv": 0.0294,
      "cbc": 0.3876,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.1592,
    "terpeneNotes": [
      "Menthe",
      "Pin"
    ],
    "total": 14.5702,
    "reference": 220.2
  },
  {
    "id": 48,
    "name": "Otto II",
    "version": 1,
    "buddieCode": "HH2026-048",
    "rarity": "common",
    "archetype": "expression",
    "yieldFactor": 0.8048,
    "cannabinoidTargets": {
      "cbd": 9.7745,
      "cbg": 1.7594,
      "thc": 0.1738,
      "cbdv": 0.3584,
      "thcv": 0.0109,
      "cbc": 0.2389,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.8485,
    "terpeneNotes": [
      "Terre",
      "Fruits rouges"
    ],
    "total": 12.3159,
    "reference": 201.2
  },
  {
    "id": 49,
    "name": "Swiss Dream CBD",
    "version": 1,
    "buddieCode": "HH2026-049",
    "rarity": "common",
    "archetype": "yield",
    "yieldFactor": 0.9688,
    "cannabinoidTargets": {
      "cbd": 9.266,
      "cbg": 0.6237,
      "thc": 0.1604,
      "cbdv": 0.1693,
      "thcv": 0.0178,
      "cbc": 0.2272,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.5877,
    "terpeneNotes": [
      "Agrumes",
      "Bois"
    ],
    "total": 10.4644,
    "reference": 242.2
  },
  {
    "id": 50,
    "name": "CB Dream",
    "version": 1,
    "buddieCode": "HH2026-050",
    "rarity": "common",
    "archetype": "balanced",
    "yieldFactor": 0.8805,
    "cannabinoidTargets": {
      "cbd": 11.5708,
      "cbg": 1.363,
      "thc": 0.0981,
      "cbdv": 0.3579,
      "thcv": 0.0294,
      "cbc": 0.2844,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.1546,
    "terpeneNotes": [
      "Pin",
      "Fleurs"
    ],
    "total": 13.7036,
    "reference": 220.1
  },
  {
    "id": 51,
    "name": "CBD Kush",
    "version": 1,
    "buddieCode": "HH2026-051",
    "rarity": "common",
    "archetype": "expression",
    "yieldFactor": 0.8044,
    "cannabinoidTargets": {
      "cbd": 14.3283,
      "cbg": 2.2578,
      "thc": 0.1303,
      "cbdv": 0.2442,
      "thcv": 0.0109,
      "cbc": 0.3528,
      "cbn": 0
    },
    "terpenePotentialPercent": 2.8438,
    "terpeneNotes": [
      "Fruits rouges",
      "Épices"
    ],
    "total": 17.3243,
    "reference": 201.1
  },
  {
    "id": 52,
    "name": "Diesel CBD",
    "version": 1,
    "buddieCode": "HH2026-052",
    "rarity": "common",
    "archetype": "yield",
    "yieldFactor": 0.9683,
    "cannabinoidTargets": {
      "cbd": 8.0135,
      "cbg": 1.0328,
      "thc": 0.1247,
      "cbdv": 0.3562,
      "thcv": 0.0178,
      "cbc": 0.3205,
      "cbn": 0
    },
    "terpenePotentialPercent": 1.5831,
    "terpeneNotes": [
      "Bois",
      "Menthe"
    ],
    "total": 9.8655,
    "reference": 242.1
  }
],CATALOG={
  "1": ["Terreau horticole", "Sécurisait les semis.", "Au carnet. La sécurité des semis appartenait au choix du substrat."],
  "2": ["Chrysope affamée", "Contre pucerons ou thrips, le premier 1, 2 ou 3 passe à 4.", "Défi ravageurs. Sa force tient au choix entre deux cibles."],
  "3": ["Brassage ajusté", "Annule un danger et laisse le 1 sur la table.", "Le 1 reste visible même quand le brassage écarte le danger."],
  "4": ["Loupe d’inspection", "Identifie, bloque un danger et rend 1 XP au premier combo.", "Défi ravageurs. L’inspection doit guider le choix d’un auxiliaire."],
  "5": ["Arrosage mesuré", "Relance le premier 2 ou 3.", "L’arrosage peut remplacer un dé neutre par un 1 et faire perdre l’étape."],
  "6": ["Deuxième chance", "Relance les deux plus petits dés.", "En réserve. Relancer deux dés rompt le tirage commun et peut effacer une réussite."],
  "7": ["Hydroponie recirculante", "Permettait une relance liée au système de culture.", "Au carnet. Cette relance dépendait d’une installation absente de la table."],
  "8": ["Aéroponie haute pression", "Permettait une conversion avec un risque de coupure.", "Au carnet. Sans panne à gérer, la conversion perd sa contrepartie."],
  "9": ["Sol vivant", "Protégeait le sol en permanence.", "Au carnet. Le sol vivant est déjà commun aux deux joueurs."],
  "10": ["Coccinelle à sept points", "Pucerons. Le premier dé faible passe à 6. Gain de 1 XP.", "Défi ravageurs. Sa spécialisation sur les pucerons justifie sa puissance."],
  "11": ["Amblyseius swirskii", "Contre les thrips, un 2 ou un 3 passe à 5.", "Défi ravageurs. Utile face aux thrips lorsque le dé à corriger vaut 2 ou 3."],
  "12": ["Aphidius colemani", "Pucerons. Premier dé faible à 4 et 1 XP rendu en cas de succès.", "Défi ravageurs. Son remboursement le distingue de la coccinelle."],
  "13": ["Voile d’ombrage", "Transforme un 1 en 3 et augmente la pression.", "La pression augmente même sans 1 à corriger et peut relever le seuil."],
  "14": ["Hygromètre vintage", "Réduit la pression de 1 et change un éventuel 3 en 4.", "À pression nulle et sans 3, le joueur dépense 2 XP à vide."],
  "15": ["Palissage doux", "Transforme le premier dé neutre en 4.", "Un 1 peut encore compromettre la réussite malgré le dé corrigé."],
  "16": ["Séchage patient", "Réduit la pression de 1 et ajoute 1 en qualité en cas de succès.", "Le gain global de qualité ne dit rien du profil aromatique préservé."],
  "17": ["Main verte", "Lance quatre dés et garde les trois meilleurs.", "Disponible dans les 50 situations, elle concurrence chaque spécialiste."],
  "18": ["Thermomètre infrarouge", "Relance le plus petit dé et rend 1 XP si sa valeur augmente.", "Même après un critique, le joueur risque de faire baisser son dé."],
  "19": ["Minuteur recalé", "Change un 1 en 2 ou, à défaut, un 2 en 4.", "Dans son unique situation, la priorité au 1 prive parfois le joueur du passage de 2 à 4."],
  "20": ["Nettoyage du placard", "Si un 1 sort, le change en 3 et baisse la pression de 1.", "Les deux effets disparaissent ensemble quand aucun 1 ne sort."],
  "21": ["Diagnostic croisé", "Deux succès et un neutre donnent un 6, un critique et 1 XP.", "En réserve. Le cumul de trois récompenses favorise les jets déjà forts."],
  "22": ["Phytoseiulus persimilis", "Contre les acariens, un 1 passe à 4 et un danger est annulé.", "Défi ravageurs. L’intervention dépend à la fois des acariens et du 1."],
  "23": ["Orius laevigatus", "Thrips. Premier dé faible à 4 et pression réduite de 1.", "Défi ravageurs. Il complète Amblyseius lorsque la pression des thrips monte."],
  "24": ["Réserve d’eau de secours", "Change un 1 en 4 et augmente la pression.", "La hausse du seuil peut annuler le bénéfice du sauvetage."],
  "25": ["Plaque engluée de suivi", "Identifie la cible et rend aussitôt 1 XP.", "Défi ravageurs. L’identification doit aussi ouvrir le combo avec un auxiliaire."],
  "26": ["Extracteur bien réglé", "Annule jusqu’à deux dangers.", "Le deuxième danger évité modifie surtout la pression transmise à l’étape suivante."],
  "27": ["Papiers en règle", "Fixe les trois dés à 4 au contrôle administratif.", "En réserve. Sans contrôle à passer, trois 4 suppriment le choix."],
  "28": ["Branchement illégal", "En surcharge, les deux plus petits dés passent à 4. Pression +2.", "En réserve. La surcharge électrique et sa pénalité ont disparu du duel."],
  "29": ["Effeuillage mesuré", "Relance un neutre et garde la meilleure face. Pression +1.", "La pénalité tombe avant le verdict, même sans dé neutre à relancer."],
  "30": ["Sonde d’humidité", "Change un 3 en 5 ou, à défaut, un 2 en 4.", "La priorité au 3 peut surprendre quand le 1 dangereux reste en place."],
  "31": ["Charge répartie", "Abaisse de 1 le seuil de surcharge, avec un minimum de 1.", "En réserve. Sans seuil électrique à franchir, la réduction perd sa cible."],
  "32": ["Loupe à trichomes", "Garde trois dés sur quatre et ajoute 1 en qualité si succès.", "Le reçu affiche « Main verte » et masque l’identité de la loupe."],
  "33": ["Récolte au frais", "Bloque un danger et baisse la pression si un 1 subsiste.", "En réserve. Une seule situation de chaleur sur 50 justifiait sa place."],
  "34": ["Gros molosse", "Empêche le vol d’une partie de la récolte.", "Le jury ignorait le poids. Les grammes sauvés ne changeaient aucun critère."],
  "35": ["Tri et isolement", "Transforme un 1 en 3.", "Dans la situation 050, passer le 1 à 3 ne changeait aucun verdict."],
  "36": ["Sécateur propre", "Bloque un danger et rend 1 XP si l’étape réussit.", "Le remboursement fonctionne même quand la carte n’a bloqué aucun danger."],
  "37": ["Reprise délicate", "Transforme un 2 ou un 3 en 4 au départ.", "La reprise ne corrige jamais le dé le plus faible, le 1."],
  "38": ["Humidité rééquilibrée", "Retire 1 de pression et annule un danger.", "Pour 1 XP, la carte cumule deux protections sans arbitrage."],
  "39": ["Reprise experte", "Monte jusqu’à deux dés faibles à 4 et bloque un danger restant.", "Les 4 XP demandés dès le départ avantagent les joueurs au Buddie légendaire."],
  "40": ["Réglage d’urgence", "Monte jusqu’à deux dés faibles à 4 et annule la pression.", "Même sur un critique, la carte reste jouable pour la seule pression."],
  "41": ["Équipe de récolte", "Corrige jusqu’à deux dés en 6 puis 4. Qualité +1 si succès.", "Deux corrections et un bonus de qualité se cumulent sur la même action."],
  "42": ["Séchage sous contrôle", "Monte tous les dés faibles à 4 au séchage.", "Le succès critique devient certain et la dernière étape perd son suspense."]
}
,REVIEW={
"1":["Garder", "La pelle verte dans le sac de terreau identifie bien le substrat.", "Garder le sac en hauteur et le petit pot au premier plan dans la vignette du carnet."],
"2":["Retoucher", "La larve sur la nervure se fond dans le vert de la feuille.", "Éclaircir le dos de la larve et détourer ses pinces devant les pucerons."],
"3":["Retoucher", "Le ventilateur au sol est relégué dans le coin inférieur droit.", "Rapprocher le ventilateur et faire passer les courbes d’air entre les feuilles."],
"4":["Garder", "Le jardinier observe directement une feuille à la loupe.", "Conserver le geste à hauteur du visage et le bord doré de la loupe."],
"5":["Garder", "L’arrosoir incliné et la petite pousse racontent le geste.", "Cadrer ensemble le bec, le filet d’eau et la pousse. Garder le pot complet."],
"6":["Garder", "Les deux dés qui rebondissent sur le plateau signalent la relance.", "Conserver l’élan des deux dés au-dessus du plateau orange dans la version de réserve."],
"7":["Garder", "Le réservoir vitré et l’arrivée d’eau sur le dessus sont nets.", "Garder le tuyau en boucle et le niveau d’eau bleu dans la vue du carnet."],
"8":["Retoucher", "Les racines éclairées en bleu rappellent la cuve de la carte 007.", "Accentuer la silhouette verticale et éclairer les jets de brume sur les racines suspendues."],
"9":["Garder", "Les vers et les racines occupent le cœur de la coupe de sol.", "Garder les galeries au premier plan et le feuillage qui déborde du bac."],
"10":["Garder", "Le dos rouge à points noirs se repère instantanément.", "Garder la coccinelle au centre, avec les pucerons visibles juste sous sa tête."],
"11":["Retoucher", "La loupe domine les acariens et rappelle les cartes 004 et 032.", "Grossir un acarien ambré face à un thrips allongé et recadrer le bord de la loupe."],
"12":["Retoucher", "La guêpe noire disparaît dans les feuilles à petite taille.", "Éclairer les ailes et placer la guêpe au-dessus d’un puceron doré bien distinct."],
"13":["Retoucher", "Le voile et le panneau lumineux se confondent sous la lampe.", "Teinter le voile d’ocre et projeter son ombre sur une rangée de jeunes pousses."],
"14":["Garder", "Le cadran rond entre pluie et soleil est reconnaissable sans le titre.", "Garder le cadran turquoise et la limite entre les deux ambiances derrière l’aiguille."],
"15":["Retoucher", "Le filet de palissage disparaît dans le feuillage à petite taille.", "Épaissir ses mailles et faire ressortir la tige courbée sous la main du jardinier."],
"16":["Garder", "La branche suspendue et le séchoir sombre expriment bien l’attente.", "Conserver le jardinier face aux branches du séchoir. Déplacer le cadran vers lui."],
"17":["Redessiner", "Les quatre dés correspondent encore à l’ancienne règle de Main verte.", "Montrer trois dés sur quatre cases. Dans la case libre, une pousse s’éclaire sous la main ouverte."],
"18":["Garder", "Le thermomètre en forme de pistolet et son rayon rouge se lisent bien.", "Conserver le rayon pointé vers une feuille et la silhouette turquoise de l’appareil."],
"19":["Garder", "La prise et le cadran blanc distinguent le minuteur de l’hygromètre.", "Conserver le boîtier vertical, le cadran cranté et la prise juste en dessous."],
"20":["Garder", "Le balai, le chiffon et le sac noir cadrent le placard vidé.", "Maintenir le fond clair du placard et les trois accessoires groupés devant la porte."],
"21":["Retoucher", "La loupe sur le carnet évoque encore l’inspection de la carte 004.", "Ouvrir deux pages côte à côte et relier visuellement deux indices identiques."],
"22":["Retoucher", "Les quatre grands acariens rouges attirent le regard à parts égales.", "Isoler un prédateur rouge vif au premier plan face à un acarien clair et une toile fine."],
"23":["Garder", "Les ailes noires et crème se détachent du fond turquoise.", "Garder la silhouette en diagonale et rendre visible le thrips devant le rostre."],
"24":["Garder", "Le gros bidon et la goutte dorée font immédiatement penser à la réserve.", "Conserver la poignée, le bec incliné et la goutte dorée dans le cadre."],
"25":["Garder", "Le rectangle jaune suspendu demeure visible dans une toute petite main.", "Garder la plaque jaune, le crochet et quelques silhouettes sombres bien espacées."],
"26":["Garder", "La grille carrée en hauteur distingue l’extracteur du ventilateur au sol.", "Conserver la grille murale et les filets d’air convergeant vers le centre."],
"27":["Garder", "Le classeur tendu entre deux visiteurs rend le contrôle lisible.", "Conserver les intercalaires colorés et les deux visiteurs de part et d’autre du dossier."],
"28":["Retoucher", "Les étincelles ressortent, mais les câbles occupent presque tout le bas.", "Resserrer le cadre sur la multiprise et les étincelles pour signaler le danger."],
"29":["Retoucher", "Le jardinier au bras levé ressemble à celui de Main verte en miniature.", "Montrer une feuille détachée et une trouée de lumière sur la fleur désormais visible."],
"30":["Redessiner", "La sonde souriante flotte devant des branches déjà au séchoir.", "Montrer les électrodes plantées dans la motte en coupe et un cadran lumineux au-dessus des racines."],
"31":["Retoucher", "Le jardinier masque une partie du tableau électrique.", "Placer deux circuits de couleur bien séparés au centre, devant le jardinier."],
"32":["Garder", "Les trichomes grossis sous la loupe de poche identifient la carte.", "Garder la loupe pliante en gros plan et les têtes rondes visibles à travers le verre."],
"33":["Retoucher", "Le soleil haut et éclatant suggère la chaleur en pleine journée.", "Passer à une aube bleutée avec la rosée sur le panier et la lame du sécateur."],
"34":["Garder", "Le chien imposant devant la grange et le voleur en fuite racontent la garde.", "Garder le chien devant l’ensemble des caisses de récolte, avec le voleur en fuite à l’arrière-plan."],
"35":["Retoucher", "Les paniers multicolores montrent le tri, mais aucun lot ne semble isolé.", "Écarter un petit panier de fleurs abîmées des lots sains regroupés au premier plan."],
"36":["Garder", "La lame claire sur le linge plié donne au sécateur une silhouette nette.", "Conserver la lame ouverte, le linge immaculé et un seul reflet sur le métal."],
"37":["Garder", "Les deux mains entourent la petite motte juste au-dessus du pot.", "Conserver le plant fragile dans les mains. Réserver la grande coupe des racines à la 039."],
"38":["Redessiner", "Le geste du jardinier sur un bouton ressemble à celui de la carte 040.", "Cadrer une grande feuille perlée, un voile de brume turquoise et des gouttes nettes sur sa pointe."],
"39":["Garder", "La nouvelle coupe du pot et les racines ivoire distinguent enfin la 039.", "Conserver la coupe dominante et la petite pousse dans le même axe. Laisser le jardinier en retrait."],
"40":["Redessiner", "Le ventilateur et le geste de réglage reprennent la composition de la 038.", "Placer un levier de secours rouge sous un voyant allumé. Montrer les branches du séchoir derrière."],
"41":["Retoucher", "Les coéquipiers se réduisent à des mains coupées au bord du cadre.", "Montrer deux personnes autour d’une même caisse, l’une coupe, l’autre trie."],
"42":["Redessiner", "Le jardinier qui inspecte une branche suspendue fait doublon avec la 016.", "Dessiner le séchoir en coupe, sans personnage, avec un flux turquoise et deux cadrans en zone verte."]
}
,OLDART={"17": "/app/kanab-quest/cards/botte-017-main-verte-v1.webp", "30": "/app/kanab-quest/cards/botte-030-sonde-humidite-v2.webp", "38": "/app/kanab-quest/cards/botte-038-humidite-reequilibree-sylvain-v2.webp", "40": "/app/kanab-quest/cards/botte-040-reglage-urgence-sylvain-v2.webp", "42": "/app/kanab-quest/cards/botte-042-sechage-controle-sylvain-v2.webp"};
const KQ=(()=>{
const profiles=BUDDIES;
const profile=id=>profiles[id-1];

const shieldBonus=3;
const skill=[null,
 ['Relancer','Relance un dé. Tu obtiens 4, 5 ou 6. Le résultat est définitif, même si tu retrouves la même face.','Nouveau lancer de 4 à 6'],
 ['Retourner','Retourne un dé sur sa face opposée. Le 1 devient 6, le 2 devient 5, le 3 devient 4 et inversement.','1 ↔ 6 · 2 ↔ 5 · 3 ↔ 4'],
 ['Ajouter 4','Ajoute 4 à un dé inférieur à 6. Sa face ne peut pas dépasser 6.','+4, maximum 6'],
 ['Dupliquer','Copie un dé dans la case vide. La copie vaut 4 au maximum. Le dé original reste en place.','Copie ce tour, maximum 4'],
 ['Garder','Joue ton dé normalement. Sa copie remplit ta case vide au tour suivant. La copie vaut 4 au maximum.','Copie au tour suivant, maximum 4'],
 ['Bouclier','Bloque une attaque en floraison ou un vol à la récolte. Une perte bloquée ajoute 3 crans à la case protégée.','Perte bloquée et +3 crans'],
 ['Botte en plus','Joue gratuitement une autre Botte de cette étape si tu remplis sa condition. Tu peux aussi jouer celle de ton deck.','Une autre Botte sans jeton']
];
// Les anciens parcours conservent leurs choix possibles. Le premier pouvoir,
// déjà celui par défaut, devient la signature permanente de chaque Buddie.
const packs=[
 [0],[4,5,2,1,3,6,7],[5,4,7,6],[2,1,3,4],[6,3,4,7],
 [2,4,6],[3,1,2],[5,7,4],[1,7,5],[7,6,3],
 [5,4],[7,2],[2,1],[1,5],[3,4],[6,5],[5,6],[6,3],[4,7],[7,1],
 ...[2,5,6,4,1,3,7,4,5,2,1,7,3,6,3,7,2,1,3,2,4,1,4,2,6,7,3,5,4,5,7,1,6].map(k=>[k])];
const pool=id=>packs[id].slice();
const signature=id=>packs[id]?.[0]??0;

// La relance ne dépend ni du tour, ni du placement, ni du dé choisi.
// La graine détermine une seule face par joueur. Aucun résultat anticipé dans g.
function reroll(g,i){
 if(i===0&&g.rerollFace)return g.rerollFace;
 let x=(g.seed>>>0)^(i?0xb5297a4d:0x68e31da4);
 x=Math.imul(x^(x>>>16),0x7feb352d);
 x=Math.imul(x^(x>>>15),0x846ca68b);
 return 4+Math.floor(((x^(x>>>16))>>>0)*3/4294967296);
}
function aim(g,i){
 const q=g.totals[1-i].slice(0,3);
 return q.indexOf(Math.max(...q));
}
function moves(g,i,d){
 if(g.over||g.spent[i])return [];
 const s=g.skills[i];
 if(s>=1&&s<=5){
  if(s===5&&g.at===5)return [];
  return d.filter(x=>x>0&&(s!==3||x<6)).sort((a,b)=>a-b);
 }
 if(s===6)return score(g,i,d,0,0)?[0]:[];
 if(s===7)return stages[g.at][1].filter(n=>n!==g.decks[i][g.at]&&score(g,i,d,0,n));
 return [];
}
function enabled(g,i,d,z){return z===-1||moves(g,i,d).includes(z)}

const axes=['Terpènes','Cannabinoïdes','Visuel','Rendement'];
const stages=[
 ['Germination',[5,17,24,13],'Mise sur le potentiel de ta graine.'],
 ['Enracinement',[30,37,39,20],'Consolide ton point faible ou prends de l’avance.'],
 ['Croissance',[3,15,38,19],'Choisis la qualité adverse que tu attaqueras en Floraison.'],
 ['Floraison',[29,26,18,35],'Le dé sur la qualité attaquée perd 2, sans descendre sous 1.'],
 ['Récolte',[34,32,36,41],'Vol annoncé · Plus grand dé sur Rendement ou perte de 25 g.'],
 ['Séchage',[16,14,42,40],'Dernier choix avant le jury.']
];
const first=(d,i)=>d[i]===Math.max(...d);
const weak=(d,i)=>d[i]>0&&d[i]===Math.min(...d.filter(Boolean));
const base=[0,0,0,0];
// Toutes les variations sont en crans, dans l’ordre des quatre axes.
// Les cartes de la récolte sont appliquées avant le calcul des grammes perdus.
const C={
 5:['Arrosage mesuré','+1 Visuel et +1 Rendement si les deux ont un dé.',d=>d[2]&&d[3]?[0,0,1,1]:null],
 17:['Main verte','+2 crans sur la case sans dé.',d=>d.includes(0)?d.map(x=>x?0:2):null],
 24:['Réserve d’eau de secours','+3 Rendement si tu y places le plus petit dé.',d=>weak(d,3)?[0,0,0,3]:null],
 13:['Voile d’ombrage','+3 Visuel si tu laisses le Rendement vide.',d=>!d[3]?[0,0,3,0]:null],
 30:['Sonde d’humidité','+2 Terpènes et +1 Rendement si le grand dé est en Rendement.',d=>first(d,3)?[2,0,0,1]:null],
 37:['Reprise délicate','+3 crans au plus petit dé s’il est sur une qualité. À égalité, la première qualité gagne.',d=>{const j=d.findIndex((x,k)=>k<3&&weak(d,k));return j<0?null:d.map((_,k)=>j===k?3:0)}],
 39:['Reprise experte','+2 Rendement et +1 Visuel si le grand dé est en Visuel.',d=>first(d,2)?[0,0,1,2]:null],
 20:['Nettoyage du placard','+1 cran sur les trois qualités si le Rendement reste vide.',d=>!d[3]?[1,1,1,0]:null],
 3:['Brassage ajusté','+1 Terpènes et +1 Visuel si les deux ont un dé.',d=>d[0]&&d[2]?[1,0,1,0]:null],
 15:['Palissage doux','+3 Rendement si le grand dé est en Visuel.',d=>first(d,2)?[0,0,0,3]:null],
 38:['Humidité rééquilibrée','+3 Terpènes si tu y places le plus petit dé.',d=>weak(d,0)?[3,0,0,0]:null],
 19:['Minuteur recalé','+2 Cannabinoïdes si tu y places un dé.',d=>d[1]?[0,2,0,0]:null],
 29:['Effeuillage mesuré','+3 Visuel et −1 Rendement. Il faut un dé en Rendement.',d=>d[3]?[0,0,3,-1]:null],
 26:['Extracteur bien réglé','+2 Terpènes si tu y places un dé.',d=>d[0]?[2,0,0,0]:null],
 18:['Thermomètre infrarouge','+2 Cannabinoïdes et +1 Terpènes si le grand dé est en Terpènes.',d=>first(d,0)?[1,2,0,0]:null],
 35:['Tri et isolement','+2 Terpènes et +1 Visuel si tu laisses les Cannabinoïdes vides.',d=>!d[1]?[2,0,1,0]:null],
 34:['Gros molosse','Protège toute ta récolte du vol, jusqu’à 25 g.',d=>!first(d,3)?base.slice():null],
 32:['Loupe à trichomes','+3 Cannabinoïdes si tu y places le plus petit dé.',d=>weak(d,1)?[0,3,0,0]:null],
 36:['Sécateur propre','+2 Visuel si tu y places un dé.',d=>d[2]?[0,0,2,0]:null],
 41:['Équipe de récolte','+1 Visuel et +2 Rendement si le grand dé est en Rendement.',d=>first(d,3)?[0,0,1,2]:null],
 16:['Séchage patient','+3 Terpènes et −1 Rendement. Il faut un dé en Rendement.',d=>d[3]?[3,0,0,-1]:null],
 14:['Hygromètre vintage','+2 Visuel et +1 Terpènes si le grand dé est en Terpènes.',d=>first(d,0)?[1,0,2,0]:null],
 42:['Séchage sous contrôle','+1 Terpènes et +1 Cannabinoïdes si les deux ont un dé.',d=>d[0]&&d[1]?[1,1,0,0]:null],
 40:['Réglage d’urgence','+3 crans sur la qualité sans dé si le grand dé est en Rendement.',d=>first(d,3)&&d.includes(0)?d.map(x=>x?0:3):null]
};
const models=[
 ['Gardien',[13,39,15,26,34,42]],
 ['Parfumeur',[24,30,38,35,36,40]],
 ['Analyste',[17,37,19,18,32,14]],
 ['Esthète',[5,20,3,29,41,16]]
];
const sizes=[.1,.2,2,5];
function unit(i,x){return i<2?(x*sizes[i]).toFixed(1).replace('.',',')+' %':i===2?(x*2)+'/100':x*5+' g'}
function deckOK(d){return Array.isArray(d)&&d.length===6&&stages.slice(0,6).every((s,i)=>s[1].includes(d[i]))}
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
function jets(seed){
 const r=rng(seed);
 return Array.from({length:6},()=>{

  const a=[1,2,3,4,5,6];
  return Array.from({length:3},()=>a.splice(Math.floor(r()*a.length),1)[0]);
 });
}
function permutations([a,b,c]){return [[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]]}
function lays(faces){
 const all=[];
 for(const a of permutations(faces))for(let i=0;i<=3;i++){const d=a.slice();d.splice(i,0,0);all.push(d)}
 return all;
}
function game(seed,d1,d2,id1=0,id2=0,s1,s2){
 if(![id1,id2].every(id=>Number.isInteger(id)&&id>=0&&id<=52)||!id1!==!id2) throw Error('Buddie invalide');
 const buddies=[id1,id2],skills=[s1,s2].map((s,i)=>s===undefined?packs[buddies[i]][0]:s);
 if(!skills.every((s,i)=>packs[buddies[i]].includes(s)))throw Error('Pouvoir non disponible pour ce Buddie');
 if(!deckOK(d1)||!deckOK(d2))throw Error('Deck incomplet ou carte hors étape');
 return {seed,buddies,skills,spent:[false,false],saved:[0,0],targets:[-1,-1],rolls:jets(seed),decks:[d1.slice(),d2.slice()],totals:[base.slice(),base.slice()],tokens:[3,3],at:0,log:[],over:false,winner:null}
}
// Les deux premiers jetons sont libres. Le dernier est réservé aux deux derniers tours.
// La Botte supplémentaire d'un Buddie reste gratuite, même pendant la réserve.
function legal(g,i){return g.at>=6||!g.tokens[i]||(g.at<4&&g.tokens[i]===1)||g.over?0:g.decks[i][g.at]}
function option(g,i,d,n=0,boost=-1){
 if(g.over||!enabled(g,i,d,boost)||(n!==0&&n!==legal(g,i)))return null;
 return score(g,i,d,n,boost);
}
// Les dés d'origine restent intacts. On traite dans l'ordre le dé gardé,
// le pouvoir, l'attaque, les deux Bottes éventuelles, puis le vol.
function score(g,i,orig,n,boost){
 const d=orig.slice(),s=boost===-1?0:g.skills[i];
 const save=s===5?Math.min(4,boost):0,shield=s===6,extra=s===7?boost:0;
 if(g.saved[i])d[d.indexOf(0)]=g.saved[i];
 if(s===1)d[d.indexOf(boost)]=reroll(g,i);
 if(s===2)d[d.indexOf(boost)]=7-boost;
 if(s===3)d[d.indexOf(boost)]=Math.min(6,boost+4);
 if(s===4)d[d.indexOf(0)]=Math.min(4,boost);
 const target=g.targets[i];
 // En championnat, le jury compare deux parties scellées à la fin.
 // En floraison, il faut préserver les faces et le droit d'activer une Botte.
 const deferred=g.cup===true&&g.at===3;
 const threatened=!deferred&&g.at===3&&target>=0&&d[target]>1;
 let hit=0;
 if(threatened&&!shield){
  hit=Math.min(2,d[target]-1);
  d[target]-=hit;
 }
 const primary=n?C[n][2](d):base;
 const second=extra?C[extra][2](d):base;
 if(!primary||!second)return null;
 const bonus=primary.map((x,j)=>x+second[j]);
 const total=g.totals[i].map((x,j)=>x+d[j]+bonus[j]);
 const danger=g.at===4&&!first(d,3)?Math.min(total[3],5):0;
 const dog=n===34||extra===34;
 if(dog&&(!danger||shield))return null;
 if(shield&&!deferred){
  if(!danger&&!threatened)return null;
  // Le montant du vol est fixé avant le gain du Bouclier.
  const protectedAxis=danger?3:target;
  bonus[protectedAxis]+=shieldBonus;
  total[protectedAxis]+=shieldBonus;
 }
 const loss=dog||shield?0:danger;
 total[3]-=loss;
 return {dice:orig.slice(),faces:d,id:n,bonus,boost,danger,loss,total,extra,save,hit,shield};
}
function options(g,i){
 if(g.over)return [];
 const id=legal(g,i),a=[];
 for(const d of lays(g.rolls[g.at])){
  for(const z of [-1,...moves(g,i,d)]){
   const only=score(g,i,d,0,z);
   if(only)a.push(only);
   if(id){const v=score(g,i,d,id,z);if(v)a.push(v)}
  }
 }
 return a;
}
function lock(g,i,d,n=0,boost=-1){
 if(g.over||![0,1].includes(i))throw Error('Tour indisponible');
 if(!Array.isArray(d)||d.length!==4||!d.includes(0)||!g.rolls[g.at].every(x=>d.includes(x)))throw Error('Attribue une fois chaque dé');
 if(n!==0&&legal(g,i)!==n)throw Error('Carte indisponible');
 const o=option(g,i,d,n,boost);
 if(!o)throw Error('Condition non remplie');
 return o;
}
function jury([a,b],edition=9){
 const signs=a.map((x,i)=>Math.sign(x-b[i]));
 const points=[signs.filter(x=>x>0).length,signs.filter(x=>x<0).length];
 const verdict=Math.sign(points[0]-points[1]);
 const floor=[Math.min(...a),Math.min(...b)];
 // La première différence gagne, sans jamais inverser un verdict V8.
 const sorted=[a,b].map(row=>row.slice().sort((x,y)=>x-y));
 const tieIndex=verdict?-1:sorted[0].findIndex((n,i)=>(edition!==8||i===0)&&n!==sorted[1][i]);
 const winner=verdict||(tieIndex<0?0:Math.sign(sorted[0][tieIndex]-sorted[1][tieIndex]));
 return {signs,points,verdict,floor,winner,tieIndex,sorted};
}
function resolve(g,first,second){
 const a=lock(g,0,first.dice,first.id,first.boost), b=lock(g,1,second.dice,second.id,second.boost);
 const at=g.at,result=jury([a.total,b.total],g.edition);
 const targets=[-1,-1],saved=[a.save,b.save];
 if(at===2&&g.buddies[0]){
  for(const [i,input,play] of [[0,first,a],[1,second,b]]){
   const axis=input.aim===undefined?aim(g,i):input.aim;
   if(![0,1,2].includes(axis))throw Error('Choisis une des trois qualités adverses');
   targets[1-i]=axis;
   play.aim=axis;
  }
 }
 const totals=[a.total,b.total];
 const tokens=g.tokens.map((x,i)=>x-Number(Boolean([a,b][i].id)));
 const spent=g.spent.map((s,i)=>s||[a,b][i].boost!==-1);
 const over=at===5;
 return {...g,spent,saved,targets,at:at+1,over,winner:over?result.winner:null,totals,tokens,log:g.log.concat({a,b,at,...result,tokens})}
}
return {profile,pool,signature,skill,shieldBonus,moves,enabled,aim,axes,stages,C,models,unit,game,legal,deckOK,rng,jets,lays,option,options,jury,lock,resolve}
})();


const Rival=((K)=>{
// Aucun coup en attente ni lancer futur dans la vue du joueur automatique.
// Les deux réserves de dés et les cibles de l'attaque ont déjà été révélées.
function publicTurn(g){
 const {at,buddies,skills,spent,saved,targets,decks,totals,tokens}=g,rolls=[];
 rolls[at]=g.rolls[at];
 return {at,buddies,skills,spent,saved,targets,decks,totals,tokens,rolls,cup:g.cup===true,over:false};
}
// La décision précède toute demande de résultat au moteur. Une fois la valeur choisie,
// seules les répartitions qui conservent cette relance sont proposées.
function commitReroll(trio,left,r){
 const low=Math.min(...trio);
 if(low===1)return 1;
 if(low===2&&(left<=1||r()<.50))return 2;
 return low===3&&!left?3:-1;
}
function fixedOptions(state,i,z){
 const id=K.legal(state,i),out=[];
 for(const raw of K.lays(state.rolls[state.at])){
  out.push(K.option(state,i,raw,0,z));
  if(id){
   const variant=K.option(state,i,raw,id,z);
   if(variant)out.push(variant);
  }
 }
 return out;
}
function play(g,side,r,naif=false){
 if(g.over||![0,1].includes(side))throw Error('Tour indisponible');
 const pub=publicTurn(g),left=5-pub.at,opp=1-side;
 const mineRoll=pub.skills[side]===1&&!pub.spent[side];
 const z=mineRoll?commitReroll(pub.rolls[pub.at],left,r):-1;
 // Le moteur utilise sa graine privée seulement pour matérialiser une décision prise.
 const mine=mineRoll?fixedOptions(z===-1?pub:g,side,z):K.options(pub,side);
 const finish=o=>pub.at===2&&pub.buddies[side]?{...o,aim:K.aim(pub,side)}:o;
 if(naif)return finish(mine[Math.floor(r()*mine.length)]);
 // La prévision énumère uniquement les actions possibles depuis les données publiques.
 // Pour un adversaire qui a Relancer, la prévision reste sur le trio commun.
 const theirs=pub.skills[opp]===1?fixedOptions(pub,opp,-1):K.options(pub,opp);
 const rate=Math.min(1,pub.tokens[opp]/(left+1));
 const call=pub.spent[opp]||pub.skills[opp]===1?0:1/(left+1);
 const category=a=>(a.id?1:0)+(a.boost!==-1?2:0);
 const count=[0,0,0,0];for(const o of theirs)count[category(o)]++;
 const weights=[(1-rate)*(1-call),rate*(1-call),(1-rate)*call,rate*call];
 const sum=count.reduce((t,v,i)=>t+(v?weights[i]:0),0);
 const odds=theirs.map(v=>sum?weights[category(v)]/count[category(v)]/sum:1/theirs.length);
 const gains=Array.from({length:121},(_,i)=>left?Math.tanh((i-60)/(2.2*Math.sqrt(left))):Math.sign(i-60));
 const cost=pub.tokens[side]>left?0:.46/Math.sqrt(left)*(1.25-pub.tokens[side]/(left+1));
 // Garder cesse d'être possible à la dernière étape. Bouclier n'a plus de cible après la récolte.
 const horizon=[5,6].includes(pub.skills[side])?4:5;
 const reserve=pub.at<horizon?.40+.012*left:0;
 const vals=mine.map(a=>{
   let v=(a.id?-cost:0)-(a.boost===-1?0:reserve);
   // Une copie gardée remplit la case vide du tour suivant. Estimation prudente :
   // aucune information sur le prochain trio ou sur la case qui sera laissée vide.
   if(a.save)v+=a.save*.16;
   const p=a.total;
   for(let k=0;k<theirs.length;k++){
     if(!odds[k])continue;
     const q=theirs[k].total;
     const gap=gains[60+p[0]-q[0]]+gains[60+p[1]-q[1]]+gains[60+p[2]-q[2]]+gains[60+p[3]-q[3]];
     v+=odds[k]*(left?gap:(Math.sign(gap)||Math.sign(Math.min(...p)-Math.min(...q))));
   }
   return v;
 });
 const max=Math.max(...vals),temp=left?.064:.055;
 const w=vals.map(v=>Math.exp((v-max)/temp));
 let draw=r()*w.reduce((a,b)=>a+b,0);
 for(let i=0;i<mine.length;i++){draw-=w[i];if(draw<=0)return finish(mine[i])}
 return finish(mine[mine.length-1]);
}
return {play};
})(KQ);



// Le témoin hors concours est commun. Le résultat de deux dépôts ne dépend pas de leur ordre.
const Cup=((K,R)=>{
 const edition=9;
 const formatFor=day=>day<'2026-12-20'?8:9;
 const refDeck=K.models[3][1];
 const clone=o=>JSON.parse(JSON.stringify(o));
 function check(value,msg){if(!value)throw new Error(msg)}
 // Loïc joue en premier avec des données publiques fictives. Son score sert de repère.
 function reference(seed){
  let g={...K.game(seed,refDeck,refDeck,3,3,2,2),cup:true};
  const r=K.rng(seed^39156123),out=[];
  for(let t=0;t<6;t++){
   const p=R.play(g,0,r);
   if(t===2)p.aim=Math.floor(r()*3);
   g=K.resolve(g,p,p);
   out.push({dice:p.dice.slice(),id:p.id,boost:p.boost,...(t===2?{aim:p.aim}:{})});
  }
  return out
 }
 function start(seed,deck,id,skill,rules=edition){
  check(Number.isInteger(seed)&&seed>=0&&seed<=4294967295,'Journée invalide');
  return {...K.game(seed,deck,refDeck,id,3,skill,2),cup:true,edition:rules,model:reference(seed)}
 }
 function step(g,own){
  check(g.cup&&!g.over,'Parcours terminé');
  const next=K.resolve(g,own,g.model[g.at]);
  // Les cibles des inscrits seront évaluées séparément pour chaque paire.
  next.targets=[-1,-1];
  return next
 }
 function entry(g,id=0){
  check(g.over&&g.cup&&g.log.length===6,'Parcours incomplet');
  return {id,name:'Joueur',edition:g.edition??edition,seed:g.seed,buddie:g.buddies[0],skill:g.skills[0],deck:g.decks[0].slice(),plays:g.log.map(e=>clone(e.a))}
 }
 function witness(g){
  check(g.over&&g.cup,'Parcours incomplet');
  return {id:-1,name:'Loïc',edition:g.edition??edition,seed:g.seed,buddie:g.buddies[1],skill:g.skills[1],deck:g.decks[1].slice(),plays:g.log.map(e=>clone(e.b))}
 }
 function match(a,b){
  check(a.id!==b.id&&a.seed===b.seed&&[8,9].includes(a.edition)&&b.edition===a.edition,'Parcours incompatibles');
  check([a,b].every(e=>e.plays?.length===6&&[0,1,2].includes(e.plays[2].aim)),'Parcours manquant');
  const correction=(me,them)=>{
   const j=them.plays[2].aim,fl=me.plays[3],risk=Math.max(0,Math.min(2,fl.faces[j]-1));
   const hit=fl.shield?0:risk,gain=fl.shield&&risk?K.shieldBonus:0;
   return me.plays.map((orig,t)=>{
    const o={...orig,dice:orig.dice.slice(),faces:orig.faces.slice(),total:orig.total.slice(),bonus:orig.bonus.slice()};
    if(t>=3)o.total[j]+=gain-hit;
    if(t===3){o.bonus[j]+=gain;o.hit=hit;o.shieldGain=gain;o.risk=risk;o.target=j}
    return o
   })
  };
  const ap=correction(a,b),bp=correction(b,a);
  const log=ap.map((o,t)=>({at:t,a:o,b:bp[t],...K.jury([o.total,bp[t].total],a.edition)}));
  const totals=[ap[5].total,bp[5].total];
  return {a,b,log,totals,...K.jury(totals,a.edition)}
 }
 // Fractions exactes : au plus cinq journées de tailles différentes.
 // Aucune fraction BigInt ne sort dans le JSON du navigateur.
 const fraction=(n,d=1)=>[BigInt(n),BigInt(d)];
 const cmp=([a,b],[c,d])=>a*d===c*b?0:a*d<c*b?-1:1;
 const plus=([a,b],[c,d])=>[a*d+c*b,b*d];
 const value=([a,b],digits)=>Number((a<0n?-1n:1n)*((2n*(a<0n?-a:a)*BigInt(digits)+b)/(2n*b)))/digits;
 const compare=(a,b)=>cmp(b.score,a.score)||cmp(b.net,a.net);
 function week(days){
  const all=new Map();
  for(const rows of days.slice(-7))for(const r of rows){
   const scores=all.get(r.id)?.scores||[];
   if(r.pts!=null){
    const games=r.w+r.l+r.d;
    const exact=games>0&&r.edition===9;
    scores.push({pts:r.pts,score:exact?fraction((2*r.w+r.d)*50,games):fraction(Math.round(r.pts*10),10),
     net:exact?fraction(r.balance||0,games):fraction(0)});
   }
   all.set(r.id,{row:r,scores});
  }
  const rankings=[...all.values()].map(({row,scores})=>{
   const best=scores.slice().sort(compare).slice(0,5);
   const score=best.reduce((n,r)=>plus(n,r.score),fraction(best.length?0:-1));
   const [n,d]=best.reduce((n,r)=>plus(n,r.net),fraction(0));
   return {row,scores,best,score,net:[n,d*BigInt(best.length||1)]};
  }).sort((a,b)=>compare(a,b)||a.row.id-b.row.id);
  let prev=null,rank=0;
  return rankings.map(x=>{
   if(!prev||compare(prev,x))rank++;
   prev=x;
   return {...x.row,rank:x.best.length?rank:null,scores:x.scores.map(r=>r.pts),best:x.best.map(r=>r.pts),
    pts:x.best.length?value(x.score,10):null,average:value(x.net,100)};
  })
 }
 return {edition,formatFor,start,step,entry,witness,match,week}
})(KQ,Rival);


// La rareté et la finition n'entrent jamais dans le moteur ni dans les commandes de jeu.
const ranksB10=[
 ['Commune',[3,5,13,17,19,24,29,36,37,38]],
 ['Argent',[14,15,18,20,26,35]],
 ['Or',[16,30,32]],
 ['Épique',[39,40,41,42]],
 ['Légendaire',[34]]
];
const tierB10=n=>ranksB10.findIndex(([,ids])=>ids.includes(n));
let collectionB10=null,requestB10=null,retryB10=0;
function inventoryB10(){
 return collectionB10?.owner===ligue?.me?.id?collectionB10:null
}
function packLabel10(){
 const count=inventoryB10()?.available||0;
 return count?'Mes packs · '+count:'Mes packs'
}
const packBtn10=(style='mini green')=>btn('packs10',packLabel10(),style);
function markB10(n,full=false){
 const rank=tierB10(n);
 if(rank<0)return '';
 const name=ranksB10[rank][0],data=edit?null:inventoryB10();
 const state=!data?'':data.foil.has(n)?'Dorée':data.album.has(n)?'Obtenue':'Prêtée';
 const symbol=state==='Dorée'?'✦':state==='Obtenue'?'✓':state?'○':'';
 return `<em data-botte10="${n}" class="b10 b10-${rank}${full?' detail10':''}${state==='Dorée'?' or10':''}" aria-label="${name}${state?' · '+state:''}">${name}${state?(full?' · '+state:' '+symbol):''}</em>`
}
function collectionNote10(){
 const data=edit?null:inventoryB10();
 return data?'Ton album · '+data.album.size+'/24. Toutes les Bottes sont jouables, même celles qui te sont prêtées.':'24 Bottes jouables pour tous. La rareté et la dorure ne changent aucun effet.'
}
function updateLabelsB10(){
 // Ne remplacer ni les boutons ni le plateau en cours de manipulation.
 for(const node of document.querySelectorAll('[data-botte10]')){
  node.outerHTML=markB10(Number(node.dataset.botte10),node.classList.contains('detail10'))
 }
 for(const node of document.querySelectorAll('[data-act="packs10"]'))node.textContent=packLabel10();
 const note=document.querySelector('[data-note10]');
 if(note)note.textContent=collectionNote10();
 const legend=document.querySelector('[data-legend10]');
 if(legend)legend.hidden=!!edit||!inventoryB10()
}
function clearB10(){
 requestB10?.controller.abort();requestB10=null;collectionB10=null;retryB10=0
}
async function readB10(){
 const owner=ligue?.me?.id;
 if(!owner||edit||inventoryB10()||requestB10?.owner===owner||retryB10>Date.now())return;
 clearB10();
 const controller=new AbortController(),token={owner,controller};
 requestB10=token;
 const timer=setTimeout(()=>controller.abort(),9000);
 try{
  const res=await fetch('/api/arena/placard/bottes-v10',{method:'GET',cache:'no-store',credentials:'same-origin',signal:controller.signal});
  if(!res.ok)throw Error();
  const data=await res.json();
  if(requestB10!==token||ligue?.me?.id!==owner)return;
  if(!Array.isArray(data?.album)||!Array.isArray(data.foil))throw Error();
  const album=new Set(data.album.filter(n=>tierB10(n)>=0));
  const foil=new Set(data.foil.filter(n=>album.has(n)));
  const available=Number.isSafeInteger(data.available)&&data.available>0?data.available:0;
  collectionB10={owner,album,foil,available};
  updateLabelsB10();
 }catch{
  // En cas d'indisponibilité, garder les 24 cartes jouables sans inventer leur statut.
  if(requestB10===token)retryB10=Date.now()+30000;
 }finally{clearTimeout(timer);if(requestB10===token)requestB10=null}
}
window.addEventListener('pageshow',event=>{
 if(!event.persisted)return;
 clearB10();updateLabelsB10();
 if(screen==='setup'||screen==='book')readB10()
});


const FR={common:'Commune',silver:'Argent',gold:'Or',epic:'Épique',legendary:'Légendaire'};
const ARCH={yield:'Rendement',expression:'Expression',balanced:'Équilibre'};
const fam=[0,1,3],short=['Terpènes','Cannabinoïdes','Visuel','Poids'];
const fmt=(x,n=2)=>Number(x).toLocaleString('fr-FR',{maximumFractionDigits:n});
const keyB='kanab.arene.v6.buddie';
const buddies=[3,1];
try{let id=Number(localStorage.getItem(keyB));if(Number.isInteger(id)&&id>=1&&id<=52)buddies[0]=id}catch{}
const pp=KQ.profile, strid=id=>String(id).padStart(3,'0');
const portrait=id=>`<img class="portrait" src="${PORTRAITS[id]}" alt="">`;

const bname=id=>id===1?'L’Arbre Mère':pp(id).name;
const specialty=id=>ARCH[pp(id).archetype];
const chip=id=>`<span class="rank ${pp(id).rarity}">${FR[pp(id).rarity]}</span>`;
const pstats=id=>[fmt(pp(id).terpenePotentialPercent,4)+' %',fmt(pp(id).total,4)+' %','—',fmt(pp(id).reference,1)+' g/m²'];
const skills=buddies.map(id=>KQ.signature(id)),pow=k=>KQ.skill[k][0],desc=k=>KQ.skill[k][1],brief=k=>KQ.skill[k][2];
let legacyPrepSkill9=0;
try{legacyPrepSkill9=Number(localStorage.getItem(keyB+'skill'))||0}catch{}
const preset=id=>KQ.signature(id);
function selectBuddy(id){
 const k=KQ.signature(id);if(!k)return;
 buddies[edit]=id;skills[edit]=k;
 if(!edit)try{localStorage.setItem(keyB,String(id));localStorage.setItem(keyB+'skill',String(k))}catch{}
 setup()
}
let sortB='number',rarB='all',filterText='',boost=-1,bookPage='deck',filterSkill=0;
// Les favoris ne font que restaurer un choix dans l’éditeur.
// Les contrôles d’appartenance et de repos restent ceux de la partie en ligne.
const duoBadge9 = id=> {
 const marks=v9Read('badges.'+id,[]);
 return Array.isArray(marks)?KQ.pool(id).filter(k=>marks.includes(k)):[];
};
function badgeIcon9(id){
 const marks=duoBadge9(id),full=marks.length===KQ.pool(id).length;
 return marks.length?'<span class="seal9'+(full?' complete9':'')+'" aria-label="'+marks.length+(marks.length>1?' défis réussis':' défi réussi')+'">'+(full?'★':'✦')+' '+marks.length+'</span>':'';
}
const buddyRelays9=(id,k)=>BUDDIES.filter(p=>p.id!==id&&eligible9(p.id)&&KQ.signature(p.id)===k);
function duoLibrary9(){
 const data=v9Read('duos',[]);
 return Array.isArray(data)?data.filter(f=>f&&Number.isInteger(f.id)&&f.id>=1&&f.id<=52&&KQ.pool(f.id).includes(f.k)&&KQ.deckOK(f.cards)):[];
}
const asDuo9=()=>({id:buddies[0],k:skills[0],cards:deck.slice()});
const currentDuo9=f=>f.id===buddies[0]&&f.cards.every((n,i)=>n===deck[i]);
function duoCard9(f){
 const priorities=typeof priorities9==='function'?priorities9(f.cards,0):[];
 return '<div class="duoCard9 '+pp(f.id).rarity+'"><div class="duoTop9">'+portrait(f.id)+'<div><b>'+bname(f.id)+'</b><span>'+pow(KQ.signature(f.id))+' · '+(eligible9(f.id)?'Disponible':restIds().includes(f.id)?'Au repos':'Entraînement')+'</span></div></div><div class="duoStrip9">'+f.cards.map((n,i)=>'<span class="'+(priorities.includes(i)?'pref9':'')+'">'+img(n,C[n][0])+'</span>').join('')+'</div></div>';
}
function showDuos9(notice=''){
 const saved=duoLibrary9(),f=asDuo9(),exists=saved.some(currentDuo9);
 const star=app.querySelector('.goDuos9 [aria-hidden]');if(star)star.textContent=exists?'★':'☆';
 const items=saved.map((row,i)=>{
  const available=eligible9(row.id),relays=buddyRelays9(row.id,KQ.signature(row.id));
  return '<div class="fav9">'+duoCard9(row)+'<div class="duoBtns9">'+
   (currentDuo9(row)?'<strong>Équipé</strong>':btn('loadDuo9-'+i,available?'Équiper':'Équiper en local','mini'))+btn('dropDuo9-'+i,'Retirer','mini paperbtn')+'</div>'+
   (!available?(relays.length?btn('relays9-'+i,'Remplacer avec le même pouvoir','wide green mini'):'<p class="small">Aucun autre Buddie disponible avec ce pouvoir.</p>'):'')+'</div>';
 }).join('');
 sheet('Mes duos favoris','<div class="savedDuos9">'+
  '<p class="small">Retrouve sur cet appareil tes six Bottes avec leur Buddie et son pouvoir. Ta partie en cours reste inchangée.</p>'+
  (notice?'<div role="status" class="ruleB">'+notice+'</div>':'')+
  (exists?'':'<div class="fav9 current9">'+duoCard9(f)+btn('saveDuo9','Enregistrer ce duo','wide')+'</div>')+
  (items?'<h3>Duos enregistrés</h3>'+items:'')+'</div>');
}
function showRelays9(index){
 const f=duoLibrary9()[index];if(!f)return showDuos9();
 const relays=buddyRelays9(f.id,KQ.signature(f.id));
 sheet('Changer de Buddie','<p>Tu conserves tes six Bottes et le pouvoir <b>'+pow(KQ.signature(f.id))+'</b>. Le favori de départ reste enregistré.</p>'+
 relays.map(p=>btn('loadDuo9-'+index+'-'+p.id,portrait(p.id)+'<div><b>'+bname(p.id)+'</b>Disponible · '+FR[p.rarity]+'</div>','choice')).join('')+btn('duos9','Mes favoris','wide green'));
}
function duoAction9(a,i,v){
 if(edit)return false;
 switch(a){
  case 'duos9':showDuos9();break;
  case 'saveDuo9':{
   const saved=duoLibrary9();
   if(!saved.some(currentDuo9))v9Write('duos',[asDuo9(),...saved]);
   showDuos9(duoLibrary9().some(currentDuo9)?'Duo enregistré.':'Sauvegarde indisponible sur cet appareil.');
   break;
  }
  case 'dropDuo9':{
   const saved=duoLibrary9();
   if(saved[i])v9Write('duos',saved.filter((_,idx)=>idx!==i));
   showDuos9(duoLibrary9().length<saved.length?'Duo retiré.':'Impossible de retirer le duo.');break;
  }
  case 'loadDuo9':{
   const f=duoLibrary9()[i];if(!f){showDuos9();break}
   const id=Number.isInteger(v)?v:f.id;
   if(id!==f.id&&!buddyRelays9(f.id,KQ.signature(f.id)).some(p=>p.id===id)){showDuos9();break}
   if(f.cards.some((n,j)=>n!==deck[j]))change(f.cards);
   selectBuddy(id);say('Duo équipé · '+bname(id)+' · '+pow(KQ.signature(id)));break;
  }
  case 'relays9':showRelays9(i);break;
  default:return false;
 }
 return true;
}

function banner(id){
 const k=skills[edit],saved=!edit&&duoLibrary9().some(currentDuo9);
 return `<div class="buddyBanner ${pp(id).rarity}">${btn('buddy-'+id,portrait(id)+`<div class="identity">${chip(id)}${badgeIcon9(id)}<b>${bname(id)}</b><span>${['','Relancer · 4 à 6','Retourner · 1 ↔ 6','Ajouter 4 · max. 6','Copier un dé','Copier au tour suivant','Bloquer une perte','Botte gratuite'][k]}</span></div>`,'mybuddy')}<div class="pickBuddy">${btn('album',edit?'52 Buddies':'Mes Buddies','mini paperbtn')}${edit?'':btn('duos9','<span aria-hidden="true">'+(saved?'★':'☆')+'</span><span class="duoLabel9"> Favoris</span>','mini goDuos9')}</div></div>`
}
function infoTable(id,compare=0){
 const d=pstats(id),other=compare?pstats(compare):null;
 return `<div class="statsB"><div><small>Potentiel</small><small>N° ${strid(id)}</small><small>${compare?'N° '+strid(compare):'En duel'}</small></div>${fam.map(j=>`<div><span>${axes[j]}</span><b>${d[j]}</b><b>${other?other[j]:'Dés'}</b></div>`).join('')}</div>
 ${other?`<p class="small">N° ${strid(compare)} · ${bname(compare)} · ${pow(preset(compare))}</p>`:''}`
}
function bDetails(id){
 const k=preset(id),p=pp(id),was=buddies[edit],pool=KQ.pool(id),marks=duoBadge9(id),relays=buddyRelays9(id,k);
 sheet('Buddie n° '+strid(id),`<div class="bPortrait ${p.rarity} ${marks.length===pool.length?'mastered9':''}">${portrait(id)}<div>${chip(id)}${badgeIcon9(id)}<h3>${p.name}</h3><span>${specialty(id)}</span><p>${p.terpeneNotes.join(' · ')}</p></div></div>
 ${!edit&&restIds().includes(id)?'<p><b>Au repos en championnat.</b> Jouable en duel libre.</p>':''}
  ${!edit&&!ligue.owned.includes(id)?'<p>Ce Buddie est disponible uniquement à l’entraînement.</p>':''}
 <h3>Son pouvoir de départ</h3>
 <div class="ruleB"><b>${pow(k)}</b> · ${desc(k)}<br><small>Une seule fois dans le duel, avant ta Botte.</small></div>
 ${btn('adopt-'+id,was===id?'Garder ce Buddie':'Équiper ce Buddie','wide')}
 <div class="pairTry9">${btn('lab-'+k+'-'+id,'Tester le pouvoir','mini paperbtn')}${btn('badgeStart9-'+id+'-'+k,marks.includes(k)?'✦ Défi réussi':'Défi · '+marks.length+'/'+pool.length,'mini green')}</div>
 ${pool.length>1?`<details><summary>Défis historiques · ${marks.length}/${pool.length}</summary><p class="small">Ces essais et leurs badges sont conservés sans changer ton pouvoir de départ.</p>${pool.filter(j=>j!==k).map(j=>btn('badgeStart9-'+id+'-'+j,(marks.includes(j)?'✦ ':'')+pow(j),'mini paperbtn')).join('')}</details>`:''}
 <p class="small">${marks.length===pool.length?'Tous les défis réussis. Cadre doré débloqué sur cet appareil.':'Réussis les défis pour décorer la fiche d’un cadre doré sur cet appareil.'} Aucun avantage en duel.</p>
 <details><summary>Potentiels de collection ${id===was?'':'· Comparer'}</summary>${infoTable(id,id===was?0:was)}
 <p class="small">Ces valeurs fictives décrivent la variété. En duel, les deux camps partent à zéro et gagnent leurs taux avec les dés et les Bottes. Chaque Buddie a son propre pouvoir de départ, indépendamment de son rang.</p>
 <div class="components">${Object.entries(p.cannabinoidTargets).map(([key,v])=>`<span>${key.toUpperCase()} <b>${fmt(v,4)} %</b></span>`).join('')}</div><p class="small">Total des sept cibles du jeu, CBD inclus. Rendement de référence calculé sur 250 g/m² × ${fmt(p.yieldFactor,4)}.</p></details>
 ${edit?'':'<details '+(!eligible9(id)?'open':'')+'><summary>Remplaçants disponibles · '+relays.length+'</summary>'+(relays.length?'<p class="small">Ces Buddies de ta collection peuvent jouer '+pow(k)+' aujourd’hui.</p>'+relays.map(q=>btn('spec-'+q.id+'-'+k,portrait(q.id)+'<div><b>'+bname(q.id)+'</b>'+FR[q.rarity]+' · '+pow(k)+'</div>','choice')).join(''):'<p class="small">Aucun autre Buddie disponible avec ce pouvoir dans ta collection.</p>')+'</details>'}
 ${btn(screen==='album'?'close':'album',screen==='album'?'Retour au catalogue':'Voir les 52 Buddies','wide paperbtn')}`)
}

const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]/g,'');
function album(){

 screen='album';
 const opt=(key,name,val)=>`<option value="${key}" ${val===key?'selected':''}>${name}</option>`;
 paint(`<section class="shelf"><header class="row"><div><div class="eyebrow">KANAB QUEST · ARÈNE</div><h1 tabindex="-1">Les Buddies</h1></div>${btn('toDeck','Mon deck','mini')}</header>
 <p class="notice">Touche un portrait pour voir son pouvoir de départ. Seuls tes Buddies disponibles peuvent participer au championnat.</p>
 <div class="controls"><input id="needle" type="search" placeholder="Nom, numéro ou arôme" aria-label="Rechercher une variété"><select id="rar" aria-label="Rareté">${opt('all','Toute rareté',rarB)}${Object.entries(FR).map(([k,n])=>opt(k,n,rarB)).join('')}</select>
 <select id="sort" aria-label="Trier par potentiel">${[['number','Numéro'],['t','Terpènes ↓'],['c','Cannabinoïdes ↓'],['r','Rendement ↓']].map(([k,n])=>opt(k,n,sortB)).join('')}</select><select id="skillFilter" aria-label="Filtrer par pouvoir">${opt(0,'Tous les pouvoirs',filterSkill)}${KQ.skill.slice(1).map((s,i)=>opt(i+1,s[0],filterSkill)).join('')}</select></div>
 <div class="row"><p id="found" aria-live="polite"></p>${btn('unfilter','Tout voir','link')}</div><div id="gridB" class="gridB"></div></section>`)
 el('skillFilter').onchange=e=>{filterSkill=Number(e.target.value);renderList()};
 el('needle').value=filterText;
 el('needle').oninput=e=>{filterText=e.target.value;renderList()};
 el('sort').onchange=e=>{sortB=e.target.value;renderList()};
 el('rar').onchange=e=>{rarB=e.target.value;renderList()};
 renderList()
}
function renderList(){
 const q=norm(filterText);
 const results=BUDDIES.filter(p=>(!filterSkill||KQ.signature(p.id)===filterSkill)&&(rarB==='all'||rarB===p.rarity)&&norm([p.name,p.buddieCode,...p.terpeneNotes,pow(KQ.signature(p.id)),ARCH[p.archetype]].join(' ')).includes(q));
 const order={t:'terpenePotentialPercent',c:'total',r:'yieldFactor'}[sortB];
 if(order)results.sort((a,b)=>b[order]-a[order]);
 if(!order&&!edit)results.sort((a,b)=>Number(eligible9(b.id))-Number(eligible9(a.id))||Number(ligue.owned.includes(b.id))-Number(ligue.owned.includes(a.id)));
 el('found').textContent=results.length+' / 52 · '+(order?'Potentiels':'Collection');
 el('gridB').innerHTML=results.map(p=>{
 const j={t:0,c:1,r:3}[sortB];
 return btn('spec-'+p.id+'-'+(filterSkill||preset(p.id)),`<div class="tall ${duoBadge9(p.id).length===KQ.pool(p.id).length?'mastered9':''}">${portrait(p.id).replace('<img ','<img loading="lazy" decoding="async" ')}<span>${strid(p.id)} ${buddies[edit]===p.id?'✓':''}</span>${badgeIcon9(p.id)}</div>${chip(p.id)}<b>${bname(p.id)}</b><small>${!edit&&!ligue.owned.includes(p.id)?'Entraînement':!edit&&restIds().includes(p.id)?'Au repos':order?pstats(p.id)[j]:pow(filterSkill||preset(p.id))}</small>`,'portraitBtn '+p.rarity+(p.id===buddies[edit]?' picked':''))
 }).join('')||'<p>Aucun résultat.</p>'
}

const bookGroup=n=>C[n]?'deck':[1,7,8,9].includes(n)?'memo':[2,4,10,11,12,22,23,25].includes(n)?'pest':'out';
const sections={all:'Toutes les Bottes',deck:'Jouables',edit:'Redessinées',pest:'Défi proposé',out:'Réserve',memo:'Archives'};
function book(){
 screen='book';
 const ids=Object.keys(CATALOG).map(Number).filter(n=>bookPage==='all'||(bookPage==='edit'?OLDART[n]:bookGroup(n)===bookPage));
 paint(`<section class="shelf"><header class="row"><div><div class="eyebrow">KANAB QUEST · ALBUM</div><h1 tabindex="-1">Les 42 Bottes</h1></div>${btn('toDeck','Mon deck','mini')}</header>
 <div class="b10Summary"><p class="notice" data-note10>${collectionNote10()}</p>${edit?'':packBtn10('mini')}</div>
 <div class="row fbook"><select id="listFilter" aria-label="Filtrer les Bottes">${Object.entries(sections).map(([key,v])=>`<option value="${key}" ${bookPage===key?'selected':''}>${v}</option>`).join('')}</select><b>${ids.length} / 42</b></div>
 <div class="gridB">${ids.map(n=>btn('art-'+n,`<div class="tall">${img(n)}<span>${strid(n)} ${OLDART[n]?'✦':''}</span></div>${markB10(n,true)}<b>${CATALOG[n][0]}</b><small>${C[n]?title(stages.findIndex(x=>x[1].includes(n))):sections[bookGroup(n)]}</small>`,'portraitBtn artCard')).join('')}</div></section>`)
 readB10();
 el('listFilter').onchange=e=>{bookPage=e.target.value;book()}
}
function artInfo(n){
 const i=stages.findIndex(x=>x[1].includes(n));
 const prior=OLDART[n], a=REVIEW[n], now=prior?'Redessinée':a[0]==='Retoucher'?'Retouche proposée':'Illustration conservée';
 const old=CATALOG[n];
 sheet('Botte nº '+strid(n),`<h3>${old[0]}</h3>${markB10(n,true)}<div class="beforeAfter">${prior?`<div><img src="${prior}" alt="">Avant</div>`:''}<div>${img(n)}${prior?'Dessin révisé':now}</div></div>
 <div class="ruleB">${i<0?old[2]:`<b>${title(i)}</b> · ${explanation(n)}`}</div>
 <p class="small"><b>Ancien effet</b> · ${old[1]}</p>
 <p class="small"><b>Illustration</b> · ${a[1]} ${a[2]}</p>
 ${i>=0?btn('equip-'+i+'-'+n,current()[i]===n?'Déjà dans le deck · Voir':'Ajouter au deck · '+title(i),'wide'):''}
 ${btn('close','Retour aux cartes','wide paperbtn')}`)
}

const signs6=[
 '',
 '<path d="M4 10a8 8 0 0 1 13.8-3.8L20 9m-4.8 0H20V4m0 10a8 8 0 0 1-13.8 3.8L4 15m4.8 0H4v5"/>',
 '<rect x="6" y="6" width="12" height="12" rx="3"/><path d="M3 9Q6 1 15 3m6 12q-3 8-12 6"/><path d="M12 12h.05" stroke-width="4"/>',
 '<path d="M2 12h8M6 8v8M19 5l-6 10h9M19 5v14"/>',
 '<rect x="3" y="3" width="13" height="13" rx="3"/><path d="M20 8q1 .6 1 3v7q0 3-3 3h-7q-2.5 0-3-1M7 7h.1m5 5h.1"/>',
 '<rect x="4" y="10" width="16" height="11" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 5v2"/>',
 '<path d="M12 2 3.5 6v5Q4 19 12 22q8-3 8.5-11V6Z"/><path d="m8 12 3 3 5-6"/>',
 '<rect x="3" y="5" width="12" height="16" rx="2" transform="rotate(-10 9 13)"/><path d="m12 2 8 2q2 .5 1.5 2l-3 13M6 13h6m-3-3v6"/>'
];
const glyph=k=>`<svg class="glyph" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${signs6[k]}</svg>`;
const miniName=KQ.skill.map(s=>s?s[0]:'');
// Préférence explicite limitée aux gestes de la table ; l'accessibilité système reste le défaut.
const tableMotionKey='kq.table.motion.v141';
let tableMotionMode='auto';
try{const saved=localStorage.getItem(tableMotionKey);if(['full','reduced'].includes(saved))tableMotionMode=saved}catch{}
document.documentElement.dataset.kqTableMotion=tableMotionMode;
const motionOff=()=>tableMotionMode==='reduced'||(tableMotionMode!=='full'&&matchMedia('(prefers-reduced-motion: reduce)').matches);
const motionLabel141=()=>tableMotionMode==='auto'?(motionOff()?'Auto · réduites (système)':'Auto · complètes'):tableMotionMode==='full'?'Complètes':'Réduites';
function motionMenu141(){return sheet('Animations des dés et des cartes',(window.TableSon15?.speed()||'')+'<p>Choisis les animations pendant tes parties. Par défaut, le jeu respecte ton réglage système.</p>'+[['auto','Suivre mon appareil'],['full','Animations complètes'],['reduced','Animations réduites']].map(([value,label])=>btn('motion141-'+['auto','full','reduced'].indexOf(value),label+(tableMotionMode===value?' · ✓':''),'wide '+(tableMotionMode===value?'green':'paperbtn'))).join('')+btn('close','Retour à la partie','wide'))}
function setMotion141(value){if(!['auto','full','reduced'].includes(value))return;tableMotionMode=value;document.documentElement.dataset.kqTableMotion=value;try{localStorage.setItem(tableMotionKey,value)}catch{}killFX();if(modal.open)modal.close();if(screen==='plan'){plan(false);if(!motionOff())championnat11.show('deal')}say('Animations : '+motionLabel141())}
function tableFeedback141(gesture,index,other){
 if(motionOff())return false;
 const board=app.querySelector('.play7');if(!board)return false;
 const card=board.querySelector('.self .print'),dice=Array.from(board.querySelectorAll('.lane .dpos .cube')),power=board.querySelector('.boostBox');
 const nodes=gesture==='deal'?[card,...dice.filter(el=>!el.classList.contains('hole'))]:gesture==='activate'?[card]:gesture==='power'?[power,dice[other]]:gesture==='swap'?[dice[index],dice[other]]:[dice[index]];
 let attached=false;
 nodes.filter(Boolean).forEach((el,i)=>{el.classList.remove('kq-fx141');void el.offsetWidth;el.classList.add('kq-fx141');el.dataset.kqGesture141=gesture;el.style.setProperty('--kq-fx-delay',Math.min(140,i*38)+'ms');attached=true;const clean=()=>{el.classList.remove('kq-fx141');delete el.dataset.kqGesture141;el.style.removeProperty('--kq-fx-delay')};el.addEventListener('animationend',clean,{once:true});setTimeout(clean,1000)});
 return attached;
}
const spins=[null,[0,0],[0,-90],[-90,0],[90,0],[0,90],[0,180]];
const xy=(x,y)=>`rotateX(${x}deg) rotateY(${y}deg)`;
let fxGeneration=0;
/* KQ-GESTES15 */
let gestureKit15=null,dragCommit15=false;
function table15(action,...args){
 try{return window.KQTouch15?.[action]?.(gestureKit15,...args)}
 catch(error){console.warn('Animation de table',action,error);return false}
}

/* Table15:gestes */
function signTable15(kind,status,from=null,to=null,why='',attempted=-1){
 try {
  if(typeof window.Signatures15?.play!=='function'||!g||screen!=='plan')return false;
  const id=kind==='card'?g.decks[side][g.at]:g.buddies[side];
  const delta=from&&to?to.total.map((v,j)=>v-from.total[j]):[0,0,0,0];
  const skill=g.skills[side],basis=status==='off'?from:to;
  const targets=delta.flatMap((v,i)=>v?[i]:[]);
  const addTarget=i=>{if(Number.isInteger(i)&&i>=0&&i<4&&!targets.includes(i))targets.push(i)};
  if(status==='blocked'&&attempted>=0)addTarget(attempted);
  if(kind==='buddy'&&basis&&basis.boost!==-1){
   if(skill>=1&&skill<=3||skill===5)addTarget(basis.dice.indexOf(basis.boost));
   if(skill===4){addTarget(basis.dice.indexOf(basis.boost));addTarget(basis.dice.indexOf(0))}
  }
  const effect={targets,armed:kind==='buddy'&&skill===6&&status==='on'&&!delta.some(Boolean),
    cardRemoved:kind==='buddy'&&Boolean(from?.id&&!to?.id),
    beforeFaces:from?.faces?.slice()||null,afterFaces:to?.faces?.slice()||null,
    save:basis?.save||0,extra:basis?.extra||0};
  return window.Signatures15.play({
    kind,status,id,why,skill,buddy:g.buddies[side],
    delta,labels:delta.map((v,i)=>gain10(i,v)),effect,
    extra:to?.extra||0,noMotion:motionOff(),
    illustration:kind==='card'?ART[id]:PORTRAITS[id],
    raw:KQ
  })
 }catch{return false}
}
function blockTable15(kind,result){
 signTable15(kind,'blocked',null,null,'condition');
 return result
}
/* KQ-TRANSITION152 */
let pendingDeal152=0,dealViewport152=null;
let warmTimer152=0,warmTimerKind152='',warmBusy152=false,warmRequest152=null;
let warmInput152=0;
const warmContacts152=new Set(),warmAssets152=new Map();
function traceTransition152(kind,ms,extra={}){
 if(window.KQTransition152Trace)window.dispatchEvent(new CustomEvent('kq152:transition',{detail:{kind,ms,...extra}}))
}
function cancelDeal152(){
 if(pendingDeal152)cancelAnimationFrame(pendingDeal152);
 pendingDeal152=0;dealViewport152=null
}
function queueDeal152(){
 cancelDeal152();
 const at=g.at,player=side,game=g,board=app.querySelector('.play7'),since=performance.now();
 dealViewport152=[scrollX,scrollY,innerWidth,innerHeight];
 pendingDeal152=requestAnimationFrame(()=>{
  pendingDeal152=0;dealViewport152=null;
  // La décision est déjà visible ; aucun effet différé sur une autre table.
  if(!board?.isConnected||app.querySelector('.play7')!==board||document.hidden||modal.open||
     screen!=='plan'||busy9||app.inert||app.hasAttribute?.('aria-busy')||g!==game||g.at!==at||side!==player)return;
  const begin=performance.now();
  if(!table15('deal')&&!championnat11.show('deal'))dealFX(preview().faces,g.saved[side]);
  else if(g.saved[side])flash(atDie(3),'Dé gardé',620);
  traceTransition152('lancer-préparation',performance.now()-begin,{attente:begin-since})
 })
}
function clearWarmTimer152(){
 if(!warmTimer152)return;
 if(warmTimerKind152==='idle')window.cancelIdleCallback?.(warmTimer152);
 else clearTimeout(warmTimer152);
 warmTimer152=0;warmTimerKind152=''
}
function warmValid152(r){
 return !!r&&!document.hidden&&g===r.game&&side===r.player&&!duo&&
   (screen==='plan'||screen==='reveal')&&r.stage>=g.at&&r.stage<=g.at+1
}
function scheduleWarm152(delay=0){
 if(warmTimer152||warmBusy152||!warmValid152(warmRequest152))return;
 if(delay||typeof window.requestIdleCallback!=='function'){
  warmTimerKind152='timer';
  warmTimer152=setTimeout(()=>{warmTimer152=0;warmTimerKind152='';pumpWarm152(null)},delay||240)
 }else{
  warmTimerKind152='idle';
  warmTimer152=window.requestIdleCallback(deadline=>{
    warmTimer152=0;warmTimerKind152='';pumpWarm152(deadline)
  })
 }
}
function pumpWarm152(deadline){
 const r=warmRequest152;
 if(warmBusy152||!warmValid152(r))return;
 // Pas de décompression volontaire en parallèle avec la pose, le lancer,
 // les signatures de cartes ou un geste en cours.
 if(warmContacts152.size||performance.now()-warmInput152<230||
    pendingDeal152||document.querySelector('.kq-roll15,.kq-impact118,#kq118,[data-kq-signature15]')||
    (deadline&&deadline.timeRemaining()<5)){
  scheduleWarm152(180);return
 }
 const src=r.assets.find(u=>!warmAssets152.has(u));
 if(!src){warmRequest152=null;return}
 // Deux illustrations proches uniquement : scène et Botte de mon deck.
 // On conserve une petite fenêtre d'images décodées, pas toute la collection.
 while(warmAssets152.size>=3)warmAssets152.delete(warmAssets152.keys().next().value);
 const image=new Image(),record={image,ready:false};warmAssets152.set(src,record);
 warmBusy152=true;image.decoding='async';image.loading='eager';
 const since=performance.now();let complete=false,timeout;
 function done(ok){
  if(complete)return;complete=true;clearTimeout(timeout);
  image.onload=image.onerror=null;record.ready=!!ok;
  if(!ok){image.removeAttribute?.('src');record.image=null} // pas de boucle de retentatives au même tour
  warmBusy152=false;traceTransition152('image-proche',performance.now()-since,{ok:!!ok});
  scheduleWarm152(90)
 }
 timeout=setTimeout(()=>done(false),2400);
 image.onerror=()=>done(false);
 if(typeof image.decode!=='function')image.onload=()=>done(true);
 try{image.src=src;
  if(typeof image.decode==='function')Promise.resolve(image.decode()).then(()=>done(true),()=>done(false))
 }catch{done(false)}
}
function warmStage152(at){
 // Le duel local garde son passage de téléphone intact : aucune image du
 // prochain joueur ne part en avance. Les autres modes ne lisent que mon deck.
 if(document.hidden||duo||!g||g.over||!Number.isInteger(at)||at<0||at>5)return;
 const urls=[SCENES[at],ART[g.decks?.[side]?.[at]]].filter(Boolean).filter(src=>{
  try{const u=new URL(src,document.baseURI);return u.protocol==='blob:'||u.protocol==='data:'||u.origin===location.origin}catch{return false}
 });
 warmRequest152={game:g,player:side,stage:at,assets:[...new Set(urls)]};
 scheduleWarm152()
}
document.addEventListener('pointerdown',e=>{
 warmInput152=performance.now();warmContacts152.add(e.pointerId);
 if(e.target.closest?.('.play7'))cancelDeal152()
},{capture:true,passive:true});
for(const k of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(k,e=>{
 warmInput152=performance.now();warmContacts152.delete(e.pointerId);scheduleWarm152(180)
},{capture:true,passive:true});
document.addEventListener('keydown',()=>{warmInput152=performance.now();cancelDeal152()},{capture:true,passive:true});
window.addEventListener('scroll',()=>{
 if(dealViewport152&&(Math.abs(scrollX-dealViewport152[0])>1||Math.abs(scrollY-dealViewport152[1])>1))cancelDeal152()
},{passive:true});
for(const k of ['resize','orientationchange','blur','pagehide'])window.addEventListener(k,()=>{
 cancelDeal152();warmContacts152.clear();if(k==='pagehide'){warmRequest152=null;clearWarmTimer152()}
},{passive:true});
window.visualViewport?.addEventListener('resize',cancelDeal152,{passive:true});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){cancelDeal152();warmContacts152.clear();warmRequest152=null;clearWarmTimer152()}
});
function killFX(){
 cancelDeal152();
 window.Signatures15?.stop();
 table15('stop');
 championnat11.reset();
 ++fxGeneration;
 document.querySelectorAll('.flyFx').forEach(e=>e.remove());
 document.querySelectorAll('.concealed').forEach(e=>e.classList.remove('concealed'));
}
function boxOf(node){
 const r=node.getBoundingClientRect();
 return {cx:r.left+r.width/2,cy:r.top+r.height/2,w:node.offsetWidth||r.width};
}
function overlay(parent,html,where,size){
 const el=document.createElement('span');
 el.className='flyFx '+parent;
 el.setAttribute('aria-hidden','true');
 el.style.cssText=`--edgeSize:${size}px;left:${where.cx-size/2}px;top:${where.cy-size/2}px`;
 el.innerHTML=html;document.body.appendChild(el);return el
}
function flash(target,txt='',delay=0){
 if(!target||!target.isConnected||motionOff())return;
 if(target.closest('.play7 .lane'))txt='';
 const b=boxOf(target),sz=Math.max(b.w,36);
 const fx=overlay('burstFx',`<i></i>${txt?`<b>${txt}</b>`:''}`,b,sz);
 fx.style.setProperty('--wait',delay+'ms');
 setTimeout(()=>fx.remove(),delay+930);
}
function faceHTML(i){
 const [x,y]=spins[i];
 return `<i aria-hidden="true" class="cube n${i}" style="transform:rotateY(${-y}deg) rotateX(${-x}deg) translateZ(calc(var(--edgeSize) / 2))">${Array.from({length:9},(_,j)=>`<u class="p${j}"></u>`).join('')}</i>`
}
function rollTo(target,a,b,style='roll',origin=null,wait=0,txt='',onLand=null){
 if(!target||!a||!b)return;
 if(motionOff()||!target.animate){if(onLand)onLand();return}
 const gen=fxGeneration,
 dst=boxOf(target),src=origin?boxOf(origin):dst,sz=dst.w,
 dx=src.cx-dst.cx,dy=src.cy-dst.cy,
 arc=style==='copy'?Math.min(72,Math.max(28,Math.hypot(dx,dy)*.26)):style==='roll'?42:26;
 const fx=overlay('flight',`<span class="throwShell"><span class="solid">${[1,2,3,4,5,6].map(faceHTML).join('')}</span></span>`,dst,sz);
 const duration=style==='roll'?630:style==='flip'?300:style==='add'?390:style==='copy'?500:490;
 target.classList.add('concealed');
 const [ax,ay]=spins[a], [bx,by]=spins[b];
 const offsetX=style==='roll'?720:0;
 const offsetY=(style==='roll'||(style==='add'&&ay===by))?360:0;
 const endX=bx+offsetX,endY=by+offsetY;
 const tr=(x,y)=>`translateZ(${-sz/2}px) ${xy(x,y)}`;
 const spinning=fx.querySelector('.solid').animate([
  {transform:tr(ax,ay)},
  {transform:tr(endX,endY)}
 ],{duration,delay:wait,fill:'both',easing:'cubic-bezier(.27,.12,.19,1)'});
 const pose=(x,y,t,s)=>`translate3d(${x}px,${y}px,0) rotate(${t}deg) scale(${s})`;
 fx.querySelector('.throwShell').animate(style==='flip'?[
  {transform:pose(0,0,-4,1)},
  {transform:pose(0,-4,0,1.12),offset:.5},
  {transform:pose(0,0,4,1)}
 ]:[
  {transform:pose(dx,dy,-5,src.w/sz)},
  {transform:pose(dx*.64,dy*.64-arc,-13,1.24),offset:.36},
  {transform:pose(dx*.07,dy*.07-6,9,1.09),offset:.74},
  {transform:pose(0,3,-2,.94),offset:.87},
  {transform:pose(0,0,3,1)}
 ],{duration,delay:wait,fill:'both',easing:'ease-in-out'});
 let done=false;
 const finish=()=>{
  if(done)return;done=true;
  fx.remove();target.classList.remove('concealed');
  if(fxGeneration!==gen||!target.isConnected)return;
  if(onLand)onLand();else if(style!=='deal')flash(target,txt);
 };
 spinning.onfinish=finish;setTimeout(finish,duration+wait+120);
}
function atDie(j){return app.querySelector(`[data-die="${j}"] .cube`)}
// Les quatre premiers pouvoirs n’agissent que sur une case. Si les autres faces
// n’ont pas changé, l’éventuel malus de floraison s’applique à cette même case.
function poweredFace(o,j){
 const targeted=o.hit&&o.dice.every((v,n)=>n===j||v===o.faces[n]);
 return o.faces[j]+(targeted?o.hit:0)
}
function powerFX(k,before,after,z,deferred=false){
 killFX();
 if(motionOff())return;
 powerScoreFX9(k,before,after);
 const i=after.dice.indexOf(z),dst=atDie(i),a=before.faces,b=after.faces;
 if(k>=1&&k<=4){
  const j=k===4?after.dice.indexOf(0):i,dieNode=atDie(j);
  const x=poweredFace(after,j),style=['','roll','flip','add','copy'][k];
  const label=k===4?'Copie '+x:x===z?'Identique':`${z} → ${x}`;
  // Montrer d’abord le résultat réel du pouvoir, puis la réduction adverse.
  const strike=x===b[j]?null:()=>rollTo(dieNode,x,b[j],'guard',null,220,'−'+after.hit);
  rollTo(dieNode,z,x,style,k===4?dst:null,0,label,strike);
 }else if(k===5){
  const dest=app.querySelector('.reserve .cube');
  flash(dst,'Copie '+after.save);rollTo(dest,z,after.save,'copy',dst);
 }else if(k===6){
  // Sans cible connue, on arme le Buddie. Aucun dé ni bonus ne change encore.
  const j=after.danger?3:a.findIndex((v,j)=>v!==b[j]);
  const node=deferred?app.querySelector('.boostBox img'):atDie(j);
  if(!node)return;
  if(!deferred&&j>=0&&a[j]!==b[j])rollTo(node,a[j],b[j],'guard');
  const box=boxOf(node),fx=overlay('shieldFx',glyph(6),box,box.w*1.6);
  setTimeout(()=>fx.remove(),1000);
  flash(node,deferred?'Armé':shortGain(KQ.shieldBonus,j),300);
 }else if(k===7){
  const src=app.querySelector('.extraArt')||app.querySelector('.boostBox img');
  const now=after.bonus.map((v,j)=>v-before.bonus[j]);
  if(!now.some(Boolean))flash(atDie(3),'Protégé');
  now.forEach((v,j)=>{
   if(!v)return;
   const node=atDie(j);if(!node)return;
   if(src&&src.isConnected&&!motionOff()&&src.animate){
    const from=boxOf(src),to=boxOf(node);
    const fx=overlay('cardFx',img(z),to,40);
    fx.animate([{transform:`translate(${from.cx-to.cx}px,${from.cy-to.cy}px) rotate(-17deg)`},{transform:'scale(1.1) rotate(8deg)',offset:.75},{transform:'scale(.33)',opacity:0}],{duration:570,fill:'both',easing:'ease-out'});
    setTimeout(()=>fx.remove(),590)
   }
   flash(node,shortGain(v,j),410)
  });
 }
}
function dealFX(values,carried=0){
 killFX();
 values.forEach((x,i)=>{if(x)rollTo(atDie(i),7-x,x,'deal',null,40*i)});
 if(carried)flash(atDie(values.indexOf(carried,3)),'Dé gardé',620);
}
window.addEventListener('orientationchange',killFX);
window.addEventListener('pagehide',killFX);

// Chaque delta porte sur les deux aperçus du même placement. Les bonus
// conditionnels, pertes de récolte et retraits de Botte sont déjà compris.
function flyScore9(j,delta,wait=0){
 if(!delta||motionOff())return;
 const lane=app.querySelector(`.play7 [data-act="slot-${j}"]`),start=atDie(j),end=lane?.querySelector('.after9');
 if(!start||!end?.animate)return;
 const a=boxOf(start),b=boxOf(end);
 if(!a.w||!b.w)return;
 const pos=(n,y,s)=>`translate3d(${(a.cx-b.cx)*n}px,${(a.cy-b.cy)*n+y}px,0) scale(${s})`;
 const fx=overlay('scoreFlight9'+(delta<0?' loss9':''),`<b>${shortGain(delta,j)}</b>`,b,44);
 const travel=fx.animate([
   {transform:pos(1,0,.4),opacity:0},
   {transform:pos(.78,-7,.88),opacity:1,offset:.21},
   {transform:pos(.51,-8,1),opacity:1,offset:.51},
   {transform:pos(.29,-5,.97),opacity:1,offset:.69},
   {transform:pos(0,0,.55),opacity:0}
 ],{duration:540,delay:wait,fill:'both',easing:'ease-in-out'});
 travel.onfinish=()=>fx.remove();setTimeout(()=>fx.remove(),wait+750);
 end.animate([{transform:'scale(1)'},{transform:'scale(1.09)',backgroundColor:delta>0?'#99edbb':'#ffc097',offset:.27},{transform:'scale(1)'}],{duration:480,delay:wait+420,easing:'ease-out'});
}
function botteScoreFX9(o){
 if(motionOff()||!o.id)return;
 const plain=KQ.option(g,side,o.dice,0,o.boost);
 if(!plain)return;
 o.total.forEach((v,j)=>flyScore9(j,v-plain.total[j],455));
 const token=app.querySelector('.play7 .self .sideLabel small');
 token?.animate?.([{transform:'scale(1)'},{transform:'scale(1.25)',color:'#ffdd65'},{transform:'scale(1)'}],{duration:440});
}
function powerScoreFX9(k,before,after){
 if(motionOff()||!app.querySelector('.play7'))return;
 const delay=[0,630,300,390,500,0,500,500][k];
 if(!window.Signatures15)after.total.forEach((v,j)=>flyScore9(j,v-before.total[j],delay));
 const el=app.querySelector('.unlocked9 .hand7.self');
 if(!el?.animate)return;
 el.animate([{transform:'scale(1)'},{transform:'scale(1.024)',offset:.28},{transform:'scale(1)'}],{duration:500,delay,easing:'ease-out'});
}

let trial=null;
const trialNames=['','Relance un dé','Retourne un dé','Ajoute 4 à un dé','Duplique un dé','Garde un dé','Bloque l’attaque','Joue une Botte en plus'];
const trialHints=['','Tu obtiens un 4, un 5 ou un 6. Tu peux retomber sur la même face.','Le dé montre sa face opposée. Le 1 devient 6, le 2 devient 5 et le 3 devient 4.','Le dé gagne 4 points sans dépasser 6.','La copie remplit ta case libre. Elle vaut 4 au maximum. L’original reste en place.','Ton dé compte ce tour. Sa copie vaut 4 au maximum et joue au tour suivant.','Ton rival attaque le Visuel. Bloque la perte et gagne 3 crans, soit 6 points de visuel.','Brassage ajusté ajoute 0,1 point de terpènes et 2 en visuel sans dépenser de jeton.'];
const instructional=['','Touche un dé pour le relancer.','Touche le 1 pour le retourner.','Touche un dé inférieur à 6.','Touche le dé que tu veux copier.','Touche le dé à conserver.','Protège le dé du Visuel.','Le bonus s’ajoute aux dés.'];
const freeSeed=()=>Math.floor(Math.random()*4294967296);
function lab(k,chosen,raw=[1,3,6,0]){
 const candidates=BUDDIES.filter(p=>KQ.pool(p.id).includes(k));
 const id=chosen&&KQ.pool(chosen).includes(k)?chosen:KQ.pool(buddies[edit]).includes(k)?buddies[edit]:candidates.find(p=>p.rarity==='common').id;
 const model=models[0][1].slice();
 let state=KQ.game(freeSeed(),model,model,id,1,k,2);
 const t=k===6?3:k===7?2:0;
 for(let j=0;j<t;j++){
  const play={dice:[...state.rolls[j],0],id:0,aim:2};
  state=KQ.resolve(state,play,play);
 }
 if(k===6&&raw[2]<3)raw=[1,3,6,0];
 state.rolls[t]=raw.filter(Boolean);
 const base=KQ.lock(state,0,raw);
 trial={k,id,state,raw,base,result:base,z:-1,following:false};
 const first=screen!=='lab';screen='lab';practiceView(first);
 if(first)dealFX(base.faces)
}
function labMessage(){
 const {k,z,result:r,raw,base,following}=trial,j=raw.indexOf(z);
 if(following)return `La copie de ${r.faces[3]} rejoint le lancer. Tu joues quatre dés.`;
 if(z===-1){
  if(k===2)return `Touche le ${Math.min(...raw.filter(Boolean))} ou un autre dé pour le retourner.`;
  return instructional[k]
 }
 switch(k){
  case 1:return r.faces[j]===z?`Encore un ${z} ! La relance est définitive en duel.`:`Le ${z} devient ${r.faces[j]}. En duel, la relance est définitive.`;
  case 2:case 3:return `${axes[j]} · ${z} devient ${r.faces[j]}. ${unit(j,z)} → ${unit(j,r.faces[j])}`;
  case 4:return `Ton ${z} reste en place. La copie de ${r.faces[3]} rapporte ${unit(3,r.faces[3])}.`;
  case 5:return `Copie gardée · ${z} → ${r.save}. Lance les dés du tour suivant.`;
  case 6:return `Attaque bloquée · ${base.faces[2]} → ${raw[2]}. Bonus de ${r.bonus[2]*2} en visuel.`;
  case 7:return 'La Botte ajoute 0,1 point de terpènes et 2 points de visuel.';
 }
}
function practiceView(first=false){
 const {id,k,raw,base,result:r,z,following}=trial,used=z!==-1;
 const buttons=miniName.slice(1).map((name,i)=>`<button data-act="lab-${i+1}" class="spell ${i+1===k?'chosen6':''}" aria-pressed="${i+1===k}">${glyph(i+1)}<span>${name}</span></button>`).join('');
 const cells=axes.map((name,j)=>{
  const x=r.faces[j],val=x+r.bonus[j],valid=!following&&k<6&&KQ.moves(trial.state,0,raw).includes(raw[j]);
  const active=following?j===3:used&&(x!==base.faces[j]||r.bonus[j]||z===raw[j]&&k<=5);
  const marker=k===6&&j===2&&!used?'−2':r.bonus[j]?shortGain(r.bonus[j],j):active&&k===5?'✓':'';
  return `<button type="button" class="labDie c${j} ${active?'landed':''} ${!used&&k===6&&j===2?'danger':''}" data-act="try-${j}" ${valid||!used&&((k===6&&j===2)||(k===7&&[0,2].includes(j)))?'':'disabled'} aria-label="${name} · ${x?'Dé '+x:'Case vide'}"><b>${j===1?'<span class="longC">Cannabinoïdes</span><span class="shortC">Cannab.</span>':name}</b><span data-die="${j}" class="socket ${active?'trans':''}">${die(x)}${marker?`<strong>${marker}</strong>`:''}</span><small>${x?unit(j,val):'Libre'}</small></button>`
 }).join('');
 const extra=k===5&&used&&!following?`<div class="reserve">${die(r.save)}<span>Copie</span></div>`:k===7?`<div class="trialCard extraArt">${img(3)}</div>`:'';
 const cmd=following?btn('resetLab','Recommencer','mini'):used&&k===5?btn('nextTrial','Tour suivant','mini'):k>=6&&!used?btn('activateLab',k===6?'Protéger':'Jouer','mini'):used?btn('resetLab','Annuler','mini paperbtn'):btn('shuffle','Relancer les 3','mini paperbtn');
 paint(`<section class="workshop">
 <header class="row"><div><div class="eyebrow">KANAB QUEST <em>✦</em> ARÈNE V9.1</div><h1 tabindex="-1">Les pouvoirs des Buddies</h1></div>${btn('toDeck','Mon deck','mini paperbtn')}</header>
 <div class="training6">
 <div class="felt">
 <div class="hero6 ${pp(id).rarity}"><div class="badge6">${portrait(id)}</div><div class="heroText"><div class="heroName">${bname(id)} <small>${FR[pp(id).rarity]}</small></div><h2>${trialNames[k]}</h2><p>${trialHints[k]}</p></div>${extra}</div>
 <div class="inlay"><div class="labTitle"><span>${following?'Tour suivant':k===6?'Floraison':k===7?'Croissance':'Essai libre'}</span><span>${k===6&&!used?'Attaque adverse':used?'Après le pouvoir':'Dés de départ'}</span></div>
 <div class="throws">${cells}</div></div>
 <div class="strip6"><span role="status">${labMessage()}</span>${cmd}</div>
 </div>
 <div class="bench"><div class="row"><h3>Choisis un pouvoir</h3>${btn('help','Règles','link')}</div>
 <nav class="toolbelt" aria-label="Les sept pouvoirs">${buttons}</nav>
 <div class="tryActions">${btn("badgeStart9-"+id+"-"+k,duoBadge9(id).includes(k)?"✦ Rejouer le défi":"Défi · "+pow(k),"wide green mini")}${edit?btn('takePair','Équiper pour le joueur 2','wide'):btn('playTrial','Jouer contre le rival','wide')}
 <div class="base">${btn('takePair',edit?'Équiper le Buddie et revenir':'Équiper le Buddie et voir le deck','link')}${!edit?btn('twoTrial','Jouer à deux','link'):''}</div></div></div>
 </div></section>`,first)
}
function doTrial(i){
 const p=trial,{k,raw,state,following}=p;
 if(following)return;
 const z=k===6?0:k===7?3:raw[i];
 if(!KQ.enabled(state,0,raw,z))return;
 if(k===1){state.seed=freeSeed()}
 const result=KQ.lock(state,0,raw,0,z);
 p.result=result;p.z=z;
 practiceView();powerFX(k,p.base,result,z);say(labMessage());
}
function nextTrial(){
 if(trial.k!==5||!trial.result.save)return;
 const p=trial,g=KQ.resolve(p.state,p.result,p.base);
 const d=[...g.rolls[g.at],0];
 p.result=KQ.lock(g,0,d);p.following=true;
 practiceView();dealFX(p.result.faces,g.saved[0]);say(labMessage());
}
function labAction(a,i){
 if(screen!=='lab')return;
 switch(a){
  case 'try':case 'activateLab':doTrial(i);break;
  case 'shuffle':{
   const d=[...KQ.jets(freeSeed())[0],0];
   if(trial.k===6&&d[2]<3){const j=d.indexOf(Math.max(...d));[d[j],d[2]]=[d[2],d[j]]}
   lab(trial.k,trial.id,d);dealFX(trial.base.faces);break
  }
  case 'nextTrial':nextTrial();break;
  case 'resetLab':lab(trial.k,trial.id,trial.raw);break;
  case 'playTrial':case 'takePair':case 'twoTrial':
   selectBuddy(trial.id);
   if(a==='playTrial')openPrep9('solo');
   if(a==='twoTrial')chooseSide();
   break;
 }
}




// Scènes d’entraînement locales, indépendantes du parcours et des dés du jour.
// Le même moteur vérifie l’effet de la Botte, le coût et le pouvoir.
const badgePlans9=[
 null,
 [0,17,[6,4,0,2],'Relance le 2 en Terpènes. Laisse le Visuel vide pour que Main verte lui donne 4 points.',
  o=>o.boost===2&&o.dice[0]===2&&o.faces[0]>=4&&o.bonus[2]===2],
 [5,14,[6,5,0,1],'Place le 6 en Rendement. Obtiens un deuxième 6 en Terpènes pour activer l’Hygromètre.',
  o=>o.dice[3]===6&&o.faces[0]===6&&o.boost===1],
 [2,19,[3,0,5,2],'Monte le 2 à 6 en Cannabinoïdes. Avec le Minuteur, atteins 8 crans sur ce critère.',
  o=>o.dice[1]===2&&o.faces[1]===6&&o.bonus[1]===2],
 [0,5,[0,6,2,4],'Copie 4 crans dans le Rendement. Garde un dé en Visuel pour activer Arrosage mesuré.',
  o=>o.boost!==-1&&!o.dice[3]&&o.faces[3]===4&&o.bonus[2]===1],
 [4,34,[6,5,0,1],'Sauve 25 g avec Gros molosse. Garde le 6 en Terpènes pour en copier 4 au séchage.',
  o=>o.dice[0]===6&&o.boost===6&&o.save===4&&o.danger===5&&!o.loss],
 [4,32,[6,5,0,1],'Place le 1 en Cannabinoïdes pour la Loupe. Bloque le vol de 25 g et gagne 15 g de bonus.',
  o=>o.dice[1]===1&&o.shield&&o.danger===5&&!o.loss&&o.bonus[3]===3],
 [4,34,[6,5,0,1],'Sauve 25 g avec Gros molosse et offre-toi la Loupe. Vise 4 crans de Cannabinoïdes.',
  o=>o.extra===32&&o.danger===5&&!o.loss&&o.dice[1]===1&&o.bonus[1]===3]
];
const badgeFinish9=[5,42,[6,5,0,1],'Laisse la copie de 4 en Visuel. Place le 6 en Rendement et marque au moins 2 crans sur chaque qualité.',
 o=>o.faces[2]===4&&!o.dice[2]&&o.faces[3]===6&&o.faces.slice(0,3).every((v,j)=>v+o.bonus[j]>=2)];
let badgePlay9=null;
function beginBadge9(id,k){
 if(!pp(id)||!KQ.pool(id).includes(k))return;
 const plan=badgePlans9[k],model=models[0][1].slice();
 model[plan[0]]=plan[1];
 if(k===5)model[5]=42;
 let state=KQ.game(35,model,model,id,1,k,2);
 while(state.at<plan[0]){
  const [a,b,c]=state.rolls[state.at].slice().sort((x,y)=>x-y),p={dice:[a,b,0,c],id:0,aim:2};
  state=KQ.resolve(state,p,p)
 }
 badgePlay9={id,k,state,plan,d:plan[2].slice(),z:-1,pick:-1,arm:false};
 screen='badge9';renderBadge9('',true)
}
function renderBadge9(note='',first=false){
 const {id,k,state,plan,d,z,pick,arm}=badgePlay9,carry=!!state.saved[0];
 const [,card,,goal]=plan,used=z!==-1,preview=KQ.option(state,0,d,0,z);
 const cells=axes.map((name,j)=>{
  const x=preview.faces[j],val=x+preview.bonus[j];
  const mark=x!==d[j]||preview.bonus[j]||z===d[j]&&k<=5;
  return `<button class="labDie c${j} ${mark?'landed':''}" data-act="badgeDie9-${j}" aria-label="${name} · ${x?'Dé '+x:'Case vide'}" aria-pressed="${pick===j}" ${arm&&!KQ.moves(state,0,d).includes(d[j])?'disabled':''}><b>${j===1?'Cannab.':name}</b><span data-die="${j}" class="socket ${mark?'trans':''}">${die(x)}</span><small>${val?unit(j,val):'Libre'}</small></button>`
 }).join('');
 const hint=note||(arm?'Touche le dé qui reçoit le pouvoir.':pick!==-1?axes[pick]+' · Choisis la destination.':carry?'La copie suit la case libre. Échange deux cases.':used?'Pouvoir actif. Joue ta Botte pour vérifier le défi.':'Échange deux cases, puis utilise ton pouvoir.');
 const power=carry?'<div class="ruleB">Copie gardée · 4 crans</div>':btn('badgePower9',arm?'Annuler':used?k===1?'Relance jouée':'Retirer le pouvoir':k===7?'Offrir la Loupe':pow(k),'wide green');
 const extra=k===7?'<div class="trialCard extraArt">'+img(32,'Loupe à trichomes')+'</div>':k===5&&used?'<div class="reserve">'+die(preview.save)+'<span>Copie</span></div>':'';
 paint(`<section class="quest9">
 <header class="row"><div><div class="eyebrow">Défi · Hors classement</div><h1 tabindex="-1">${title(state.at)}${k===5?(carry?' 2/2':' 1/2'):''}</h1></div>${btn('toDeck','Mon deck','mini paperbtn')}</header>
 <div class="felt">
  <div class="hero6 ${pp(id).rarity}"><div class="badge6">${portrait(id)}</div><div class="heroText"><div class="heroName">${bname(id)}</div><h2>${pow(k)}</h2><p>${goal}</p></div>${extra}</div>
  <div class="inlay"><div class="labTitle"><span>Ton placement</span><span>Avant la Botte</span></div><div class="throws">${cells}</div></div>
  <div role="status" class="questTip9">${hint}</div>
  ${power}
  <div class="questCard9 paper">${img(card,C[card][0])}<div><b>${C[card][0]}</b><span>${explanation(card)}</span>${btn('badgeCheck9','Jouer · 1 jeton','wide mini')}</div></div>
 </div>
 <div class="base">${btn('badgeStart9-'+id+'-'+k,'Recommencer','mini green')}${btn('buddy-'+id,'Fiche Buddie','mini paperbtn')}</div>
 </section>`,first)
}
function badgePower9(z){
 const p=badgePlay9,{k,d,state}=p;
 if(state.spent[0])return;
 p.arm=false;p.pick=-1;
 if(!KQ.enabled(state,0,d,z))return renderBadge9(k===6?'Place le grand dé hors du Rendement pour risquer le vol.':k===7?'La Loupe demande le plus petit dé sur les Cannabinoïdes.':'Choisis un autre dé.');
 const before=KQ.lock(state,0,d),after=KQ.lock(state,0,d,0,z);
 p.z=z;renderBadge9();
 if(z!==-1)powerFX(k,before,after,z)
}
function badgeCheck9(){
 const p=badgePlay9,{id,k,d,z,state,plan}=p;
 if(z===-1&&!state.spent[0])return renderBadge9('Utilise ton pouvoir avant de valider la Botte.');
 const out=KQ.option(state,0,d,plan[1],z);
 if(!out)return renderBadge9('Botte inactive. '+fiche[plan[1]][1]);
 if(!plan[4](out))return renderBadge9(k===1&&z!==2?'Il faut relancer le 2. Recommence le défi pour changer le dé.':'La Botte fonctionne. Ajuste ton placement pour atteindre l’objectif.');
 if(k===5&&state.at===4){
  const next=KQ.resolve(state,out,{dice:d,id:0,boost:-1});
  badgePlay9={id,k,state:next,plan:badgeFinish9,d:badgeFinish9[2].slice(),z:-1,pick:-1,arm:false};
  renderBadge9('25 g sauvés. Ta copie arrive dans la case libre.',true);
  dealFX(KQ.lock(next,0,badgePlay9.d).faces,4);return
 }
 const marks=duoBadge9(id);
 if(!marks.includes(k))v9Write('badges.'+id,[...marks,k]);
 const active=duoBadge9(id),pool=KQ.pool(id),next=pool.find(v=>!active.includes(v));
 const scores=out.faces.map((v,j)=>unit(j,v+out.bonus[j])).join(' · ');
 const result=out.shield?'25 g protégés · +15 g avec Bouclier · '+gain(out.id,out):gain(out.id,out)+(out.extra?' · '+gain(out.extra,out):'');
 p.done=true;
 paint(`<section class="quest9 medal9"><div class="felt">
 <div class="badge6 ${pp(id).rarity}">${portrait(id)}</div><div class="eyebrow">${bname(id)} · ${pow(k)}</div>
 <h1 tabindex="-1">Défi réussi !</h1>
 <p>${result}</p>
 <div class="ruleB">${out.danger?'Récolte après protection<br><b>'+unit(3,out.total[3])+'</b>':'Gains de l’étape<br><b>'+scores+'</b>'}</div>
 <div class="medals9" aria-label="Défis réussis">${pool.map(v=>'<span class="'+(active.includes(v)?'won9':'')+'" title="'+pow(v)+'">'+glyph(v)+'</span>').join('')}</div>
 <p>${active.includes(k)?(active.length===pool.length?'Cadre doré débloqué':'Fiche décorée')+' · '+active.length+' / '+pool.length+' sur cet appareil':'Sauvegarde indisponible sur cet appareil.'}</p>
 ${next?btn('badgeStart9-'+id+'-'+next,'Défi suivant · '+pow(next),'wide'):''}
 ${btn('buddy-'+id,'Voir la fiche','wide paperbtn')}${btn('toDeck','Mon deck','wide green')}</div></section>`)
}
function buddyAction9(a,i,v){
 if(duoAction9(a,i,v))return true;
 if(a==='badgeStart9'){beginBadge9(i,v);return true}
 const p=badgePlay9;
 if(screen!=='badge9'||!p||p.done)return false;
 if(a==='badgeDie9'){
  if(p.arm)badgePower9(p.d[i]);
  else if(p.pick<0){p.pick=i;renderBadge9()}
  else{
   [p.d[i],p.d[p.pick]]=[p.d[p.pick],p.d[i]];p.pick=-1;
   if(!KQ.enabled(p.state,0,p.d,p.z)){p.z=-1;renderBadge9('Pouvoir retiré. Replace tes dés pour le réactiver.')}
   else renderBadge9()
  }
 }else if(a==='badgePower9'){
  if(p.z!==-1){
   if(p.k===1)renderBadge9('Relance définitive. Recommence le défi pour essayer un autre dé.');
   else badgePower9(-1)
  }else if(p.k>=6)badgePower9(p.k===6?0:32);
  else{p.arm=!p.arm;p.pick=-1;renderBadge9()}
 }else if(a==='badgeCheck9')badgeCheck9();
 else return false;
 return true
}

let targeting=false,aimPick=0;
const rerolled=()=>g.skills[side]===1&&boost!==-1;
const awaitingAttack=()=>g.cup===true&&g.at===3;
function playTitle(o,k){
 if(o.extra)return 'Botte offerte · '+C[o.extra][0];
 if(o.shield){
  if(o.danger)return `${o.danger*5} g sauvés · bonus ${shortGain(KQ.shieldBonus,3)}`;
  if(g?.cup===true&&o.risk===undefined)return 'Bouclier armé pour le jury';
  return o.risk===0?'Aucune perte à bloquer':`Attaque bloquée · +${KQ.shieldBonus} crans`;
 }
 if(o.save)return `Copie de ${o.save} gardée`;
 if(k>=1&&k<=4&&o.boost!==-1){
  const j=o.dice.indexOf(k===4?0:o.boost),x=poweredFace(o,j);
  const move=k===4?`copie du ${o.boost} → ${x}`:k===1&&x===o.boost?`encore ${x}`:`${o.boost} → ${x}`;
  return `${short[j]} · ${move}${x!==o.faces[j]?`, puis ${o.faces[j]} après attaque`:''}`
 }
 return o.dice.map((x,j)=>x===o.faces[j]?'':`${short[j]} ${x||'vide'} → ${o.faces[j]}`).filter(Boolean).join(' · ');
}
function advice(id){
 const k=skills[edit],t=stages.findIndex(x=>x[1].includes(id));
 let text='';
 if(k===4&&[17,13,20,35,40].includes(id))text='Dupliquer remplit la case vide. Joue cette Botte à un autre tour que le pouvoir.';
 if(k===5&&[17,13,20,35,40].includes(id)&&t>0)text='Un dé gardé au tour précédent remplit la case vide.';
 if(k===6&&id===34)text='Le chien et le Bouclier bloquent le même vol. Tu peux réserver le chien pour la récolte et le Bouclier pour la floraison.';
 if(k===7)text='Une autre Botte de cette étape pourra se jouer gratuitement.';
 return text?`<p class="barred">${text}</p>`:'';
}
function boostPanel(){
 const k=g.skills[side],id=g.buddies[side],active=boost!==-1,spent=g.spent[side],ok=KQ.moves(g,side,dice).length;
 const armed=k===6&&awaitingAttack(),play=active?preview():null;
 const txt=spent?'Déjà joué':active?(rerolled()?'Relance définitive':playTitle(play,k)):targeting?'Choisis un dé en surbrillance.':!ok?(k===6?'Attaque ou vol uniquement':k===5?'Dernier tour':'Déplace tes dés'):armed?'Si attaqué, bloque et gagne 3 crans':brief(k);
 const label=spent||!ok||rerolled()?'Détails':active?'Retirer':targeting?'Annuler':armed?'Armer':k===6?'Bloquer':'Jouer';
 return btn('power',`${active&&k===7?'<span class="extraArt">'+img(boost)+'</span>':portrait(id)}<div><b>${pow(k)} · ${spent?'utilisé':active?'actif':'1 fois'}</b><small>${txt}</small></div>${active&&k===5?`<span class="reserve">${die(play.save)}</span>`:''}<strong>${label}</strong>`, 'boostBox '+(active||targeting?'boostOn':''))
}
function powerSheet(){
 const k=g.skills[side],id=g.buddies[side],moves=KQ.moves(g,side,dice);
 if(g.spent[side]||rerolled()||!moves.length){
  const msg=g.spent[side]?'Tu as déjà joué ton pouvoir.':rerolled()?'Tu peux déplacer le dé relancé. Sa nouvelle valeur est définitive.':k===6?'Aucune perte à annuler ici.':k===5?'Il n’y a plus de tour après le séchage.':'Aucune autre Botte compatible avec ces dés. Essaie un autre placement.';
  return blockTable15('buddy',sheet(pow(k),`<div class="case"><div>${portrait(id)}</div><div><h3>${bname(id)}</h3><p>${desc(k)}</p></div></div><div class="ruleB">${msg}</div>${btn('close','Revenir au duel','wide')}`));
 }
 if(boost!==-1){const before15=preview();boost=-1;targeting=false;if(!readyOption())on=false;plan(false,'Pouvoir retiré. Tu pourras encore le jouer.');signTable15('buddy','off',before15,preview());return}
 if(k===7){
  return sheet('Une Botte gratuite',`<p>Choisis ta Botte supplémentaire. Tu peux aussi activer celle de ton deck.</p>`+
  moves.map(n=>btn('target-'+n,`${img(n)}<div><b>${C[n][0]}</b><span>${explanation(n)}</span></div>`,'choice')).join('')+btn('close','Annuler','wide paperbtn'))
 }
 if(k===6)return applyBoost(0);
 targeting=!targeting;pick=-1;plan();
 if(!targeting)signTable15('buddy','off',null,null,'cancel');
 if(targeting)app.querySelector('.mat')?.scrollIntoView({block:'nearest'});
}
function applyBoost(z){
 if(g.cup&&g.skills[side]===1&&g.rerollFace===undefined&&KQ.enabled(g,side,dice,z))return reroll9(z);
 if(!KQ.enabled(g,side,dice,z)||rerolled()){signTable15('buddy','blocked',null,null,'invalid',dice.indexOf(z));const h15=app.querySelector('.play7 .hint');if(h15)h15.textContent='Pouvoir indisponible sur ce dé. Choisis une autre case.';say('Pouvoir indisponible sur ce dé.');return;}
 const prev=preview(),k=g.skills[side],oldCard=on;
 boost=z;targeting=false;pick=-1;
 if(on&&!readyOption())on=false;
 const p=preview();
 const note=oldCard&&!on?'Botte retirée. Jeton conservé.':k===1?'Relance définitive. '+playTitle(p,k):'';
 plan(false,note);
 const lane=k===1?p.dice.indexOf(z):k===6&&g.at===4&&p.danger?3:k===7?p.total.findIndex((v,i)=>v!==prev.total[i]):-1;
 if(lane===-1||!championnat11.show('power',k,lane))powerFX(k,prev,p,z,awaitingAttack());
 else powerScoreFX9(k,prev,p);
 signTable15('buddy','on',prev,p);
 say(pow(k)+' · '+playTitle(p,k)+'. '+note+(readyOption()&&!on?' Botte prête pour un jeton.':''))
}
function aimPanel(){
 return `<div class="aimPanel"><b>Quel dé adverse affaiblir en floraison ?</b><div>${axes.slice(0,3).map((a,j)=>`<button data-act="aim-${j}" aria-pressed="${j===aimPick}" class="${j===aimPick?'armed':''}">${a}</button>`).join('')}</div></div>`
}
function stageHint(t,p){
 const k=g.skills[side];
 if(targeting)return k===1?'Touche un dé. Tu obtiens 4, 5 ou 6. Relance définitive.':k===2||k===3?'Touche un dé pour le changer. La flèche montre sa nouvelle face.':trialHints[k];
 if(g.saved[side]&&t===5)return `Le ${g.saved[side]} gardé remplit ta case libre. Dernier tour !`;
 if(t===3){
  if(g.cup===true){
   if(p.shield)return 'Bouclier armé. Au jury, chaque perte bloquée vaut +3 crans.';
   if(k===6&&!g.spent[side])return 'Arme le Bouclier à l’aveugle ou garde-le pour la récolte.';
   return 'Cible secrète. Au jury, l’attaque retire jusqu’à 2 crans sans annuler ta Botte.';
  }
  const j=g.targets[side];
  if(![0,1,2].includes(j))return 'Aucune attaque à cette étape.';
  if(p.shield)return `Attaque bloquée · ${axes[j]} ${shortGain(KQ.shieldBonus,j)} en bonus.`;
  return `Attaque · ${axes[j]} · ${p.hit?`dé ${p.faces[j]+p.hit} réduit à ${p.faces[j]} (−${p.hit})`:'aucune perte ici'}.`
 }
 if(t===4){
  if(p.shield)return `Bouclier · ${p.danger*5} g sauvés et ${shortGain(KQ.shieldBonus,3)} en bonus.`;
  if(p.id===34||p.extra===34)return `Gros molosse protège ${p.danger*5} g du vol.`;
  if(!p.total[3]&&!p.loss)return 'Rendement à 0 g. Place le plus grand dé ici pour récolter.';
  return p.loss?`Vol de ${p.loss*5} g ! Place le grand dé en Rendement.`:'Ta récolte est à l’abri du vol.';
 }
 if(g.saved[side])return `Ton ${g.saved[side]} gardé remplit la case libre. Tu joues quatre dés.`;
 if(t===0)return p.faces.includes(0)?'Répartis les trois dés et laisse une case vide.':'Tu joues quatre dés. Vérifie ta Botte.';
 if(t===2)return 'Au prochain tour, le dé adverse ciblé perdra 2, jusqu’à 1.';
 if(t===5)return g.cup&&ligue.edition===8?'Si le score est à égalité, le meilleur minimum gagne.':'En cas d’égalité, le jury compare les notes des plus faibles aux plus fortes.';
 return stages[t][2]
}

// Les options affichées viennent du placement courant. Ne pas prévisualiser
// la face d’une relance tant que le serveur ne l’a pas confirmée.
function dieEffect9(p,j,moves,bonus){
 if(targeting&&moves.includes(dice[j])){
  const n=dice[j],k=g.skills[side];
  const next=k===1?'4–6':k===2?7-n:k===3?Math.min(6,n+4):Math.min(4,n);
  const title=k===1?'Résultat possible':k===4?'Copie':k===5?'Tour suivant':'Nouvelle face';
  return `<span class="future9" aria-label="${title} ${next}">${k===4||k===5?glyph(k):'→'} ${next}</span>`
 }
 if(targeting)return '';
 const guard=j===3&&p.danger&&!p.loss;
 const token=bonus?`<span class="extra9 ${bonus<0?'malus9':''}" aria-label="${bonus>0?'Bonus':'Malus'} · ${gain10(j,bonus)}">${gain10(j,bonus)}</span>`:'';
 return (guard?jauge(p,j,bonus):'')+token
}
function gain10(i,v){
 return v?(v<0?'−':'+')+unit(i,Math.abs(v)).replace('/100','').replace(' %',' pt'):'—'
}
function scoreEffect9(p,j,bonus,gain){
 const cls=bonus>0?'plus':bonus<0?'neg':'';
 const amount=gain10(j,gain);
 return `<strong class="after9 ${cls}">${unit(j,p.total[j])}<small aria-label="${gain?amount:'Aucun changement'} ce tour">${gain10(j,gain)}</small></strong>`
}
function cardImpact9(p){
 if(targeting||!readyOption())return {css:''};
 if(on)return {css:'used9',cost:'✓ Activée · 1 jeton à la validation'};
 const n=KQ.legal(g,side);
 if(boost===-1||KQ.option(g,side,dice,n,-1))return {css:'ready9'};
 const max=Math.max(...p.faces),same=p.faces.filter(v=>v===max).length;
 const why=same>1&&[14,15,18,30,39,40,41].includes(n)?`Les ${same} dés de ${max} comptent. `:'';
 return {css:'ready9 unlocked9',cost:'✓ Botte débloquée',hint:g.at>=2&&g.at<=4?'':why+'Ta Botte est prête !'}
}
function showCardImpact9(state,decisionInfo){
 const card=app.querySelector('.play7 .hand7.self');
 if(!card)return;
 const law=card.querySelector('.law'),action=card.querySelector('[data-act="use"]');
 if(!action)return;
 if(!on)action.textContent='Activer · 1 jeton';
 action.setAttribute('aria-pressed',String(on));
 action.setAttribute('aria-label',on?'Retirer ma Botte et conserver le jeton':'Jouer ma Botte pour un jeton');
 if(state.cost&&law)law.textContent=state.cost;
 else if(law&&!targeting){const p=decisionInfo||decisionCurrent13(preview());if(p.valid&&p.reason)law.textContent=p.reason;}
}

// Les faces changent avec les pouvoirs. Les conditions sont lues après ces changements.
const fiche={
 5:['+2 visuel · +5 g','Un dé en Visuel et un en Rendement.'],
 17:['+2 crans','La case vide reçoit le bonus.'],
 24:['+15 g','Le plus petit dé en Rendement.'],
 13:['+6 visuel','Laisse le Rendement vide.'],
 30:['+0,2 terpènes · +5 g','Le plus grand dé en Rendement.'],
 37:['+3 crans','Le plus petit dé sur une qualité.'],
 39:['+2 visuel · +10 g','Le plus grand dé en Visuel.'],
 20:['+1 par qualité','Laisse le Rendement vide.'],
 3:['+0,1 terpènes · +2 visuel','Un dé en Terpènes et un en Visuel.'],
 15:['+15 g','Le plus grand dé en Visuel.'],
 38:['+0,3 terpènes','Le plus petit dé en Terpènes.'],
 19:['+0,4 cannabinoïdes','Un dé en Cannabinoïdes.'],
 29:['+6 visuel · −5 g','Un dé en Rendement.'],
 26:['+0,2 terpènes','Un dé en Terpènes.'],
 18:['+0,4 cannabinoïdes · +0,1 terpènes','Le plus grand dé en Terpènes.'],
 35:['+0,2 terpènes · +2 visuel','Laisse les Cannabinoïdes vides.'],
 34:['Jusqu’à 25 g sauvés','Protège ta récolte en cas de vol.'],
 32:['+0,6 cannabinoïdes','Le plus petit dé en Cannabinoïdes.'],
 36:['+4 visuel','Un dé en Visuel.'],
 41:['+2 visuel · +10 g','Le plus grand dé en Rendement.'],
 16:['+0,3 terpènes · −5 g','Un dé en Rendement.'],
 14:['+0,1 terpènes · +4 visuel','Le plus grand dé en Terpènes.'],
 42:['+0,1 terpènes · +0,2 cannabinoïdes','Un dé en Terpènes et un en Cannabinoïdes.'],
 40:['+3 crans','Grand dé en Rendement et une qualité vide.']
};
const fullTips={
 17:'Ta case vide reçoit deux crans. Le gain dépend de la case choisie.',
 20:'Laisse le Rendement vide pour gagner 0,1 point de terpènes, 0,2 point de cannabinoïdes et 2 en visuel.',
 37:'Place le plus petit dé sur une qualité. Elle gagne trois crans. En cas d’égalité, la première qualité de la liste gagne.',
 40:'Place le plus grand dé en Rendement. La qualité sans dé gagne trois crans.'
};
function shortGain(v,j){
 return delta(j,v).split(' ')[0]+(j===3?' g':j<2?' pt':'')
}
function jauge(o,j,v){
 if(j===3&&o.danger&&!o.loss)return '<b class="guard7" aria-label="Vol bloqué">'+glyph(6)+'</b>';
 return helpColor(v,j)
}
const zoomIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="M10 7v6M7 10h6m2 2 6 6"/></svg>';
function delta(j,v){
 const part=(Math.abs(v)*[.1,.2,2,5][j]).toFixed(j<2?1:0).replace('.',',');
 return (v<0?'−':'+')+part+[' terpènes',' cannabinoïdes',' visuel',' g'][j]
}
function gain(n,o){
 if(!o)return fiche[n][0];
 if(n===34)return `${o.danger*5} g sauvés`;
 if(n===20)return fiche[n][0];
 return C[n][2](o.faces)?.map((v,j)=>v?delta(j,v):'').filter(Boolean).join(' · ')||fiche[n][0]
}
function summaryGain9(n,o){
 return gain(n,o).replace('cannabinoïdes','<span class="dkCann" aria-label="cannabinoïdes">cannab<span>inoïdes</span></span>')
}
function artwork(n){
 return `<span class="print faceB${n}">${img(n).replace('loading="lazy"','loading="eager"')}<i>${zoomIcon}</i></span>`
}
function zoom(n,back){
 sheet(C[n][0],`<div class="bigPrint">${img(n)}<div><b>${explanation(n)}</b>${back?btn(back,'Retour au choix','wide green'):btn('close','Retour au duel','wide green')}</div></div>`)
}
// Les priorités sont des repères locaux. Elles n'entrent jamais dans le coup envoyé au serveur.
const memoDeck9=new Map();
const priorityKey9=list=>'priorites.'+list.join('.');
const priorityLocal9=(key,player)=>[ligue?.me?.id||0,player,key].join('.');
function inheritPriorities9(previous,list,player){
 if(previous.filter((id,i)=>list[i]!==id).length!==1)return;
 const key=priorityKey9(list);
 if(memoDeck9.has(priorityLocal9(key,player))||(!player&&v9Read(key,null)!==null))return;
 savePriorities9(list,priorities9(previous,player),player);
}
function priorities9(list,player=0){
 const key=priorityKey9(list),local=priorityLocal9(key,player);
 const model=models.findIndex(([,d])=>list.every((v,i)=>d[i]===v));
 const suggested=[[1,2,4],[1,3,5],[2,3,4],[0,3,4]][model]||[];
 const saved=memoDeck9.get(local)??(player?null:v9Read(key,null));
 if(!Array.isArray(saved)||saved.length>3||new Set(saved).size!==saved.length||
   saved.some(i=>!Number.isInteger(i)||i<0||i>5)||saved.filter(i=>i<4).length>2)return suggested;
 return saved;
}
function savePriorities9(list,marks,player=0){
 const key=priorityKey9(list),local=priorityLocal9(key,player);
 memoDeck9.set(local,marks.slice());
 if(!player)v9Write(key,marks)
}
function priorityDialog9(adding=-1){
 const list=current(),marks=priorities9(list,edit),pending=adding>=0;
 const allowed=j=>marks.includes(j)&&(adding>=4||j<4||marks.filter(t=>t<4).length<2);
 const note=pending?'Pour prévoir « '+C[list[adding]][0]+' », touche une priorité à remplacer.':'Touche une Botte pour ajouter ou retirer sa priorité.';
 sheet('Mes priorités · '+marks.length+'/3',`<section class="dkPriorities">
 <p>${note}</p><div class="dkSchedule">${list.map((id,j)=>{
  const checked=marks.includes(j),off=pending&&!allowed(j);
  return `<button class="flat dkDay" data-act="${pending?'dkReplace-'+adding+'-'+j:'dkMark-'+j}" aria-pressed="${checked}" ${off?'disabled':''}>
   ${img(id)}<span><small>${title(j)}</small>${C[id][0]}</span><b>${pending&&j===adding?'★':checked?'✓':'+'}</b></button>`
 }).join('')}</div>
 <p class="dkHint">Deux jetons libres, le dernier pour la récolte ou le séchage. Seule l’activation dépense un jeton.</p>
 ${btn(pending?'dkPriorities':'close',pending?'Annuler le remplacement':'Retour au deck','wide')}</section>`)
}
function markStage9(i,remove=-1,fromCard=false){
 const list=current(),marks=priorities9(list,edit).filter(t=>t!==remove);
 if(marks.includes(i))marks.splice(marks.indexOf(i),1);
 else if(marks.length===3||(i<4&&marks.filter(t=>t<4).length===2))return priorityDialog9(i);
 else marks.push(i);
 savePriorities9(list,marks.sort((a,b)=>a-b),edit);
 setup(false);
 if(fromCard)choose(i);else priorityDialog9();
 modal.querySelector('[data-act="'+(fromCard?'dkStar-':'dkMark-')+i+'"]')?.focus?.({preventScroll:true});
 say(title(i)+(marks.includes(i)?' prévue.':' retirée des priorités.'))
}
// L'essai est indépendant du tirage classé, du stock de jetons et de la partie active.
let workshop9;
function tryCard9(at,n){
 const list=current().slice();list[at]=n;
 const game=KQ.game(35,list,list,26,26,7,7);
 game.at=at;game.cup=true;
 if(at===4)game.totals[0][3]=14;
 const d=KQ.lays(game.rolls[at]).find(a=>KQ.option(game,0,a,n));
 workshop9={at,n,game,d,d0:d.slice(),picked:-1,extra:0};
 trialView9()
}
function conflict9(a,b){
 const ids=[a,b];
 if(ids.includes(13))return 'Voile d’ombrage demande un Rendement vide. L’autre Botte y exige un dé.';
 if(ids.includes(30)&&ids.includes(20))return 'La Sonde demande le plus grand dé en Rendement. Nettoyage exige une case vide au même endroit.';
 if(ids.includes(34))return 'Équipe de récolte empêche le vol. Gros molosse ne peut alors sauver aucun gramme.';
 return 'Ces deux Bottes exigent le plus grand dé sur deux cases différentes.'
}
function trialView9(action=''){
 const {at,n,game,d,picked,extra}=workshop9;
 const choices=stages[at][1],paired=extra>0;
 game.decks[0][at]=n;
 const plain=KQ.option(game,0,d),first=KQ.option(game,0,d,n),second=paired&&KQ.option(game,0,d,0,extra);
 const played=paired?KQ.option(game,0,d,n,extra):first;
 const compatible=id=>KQ.lays(game.rolls[at]).some(a=>KQ.option(game,0,a,n,id));
 const possible=!paired||compatible(extra);
 const active=played||plain;
 const effect=played?active.total.map((v,j)=>v-plain.total[j]):[0,0,0,0];
 const desc=id=>id===34?'Le plus grand dé doit quitter le Rendement.':fiche[id][1];
 const status=!possible?conflict9(n,extra):!first?desc(n):paired&&!second?desc(extra):
   [gain(n,played),paired?gain(extra,played):''].filter(Boolean).join(' · ');
 const cost=paired?'1 jeton + pouvoir':'1 jeton';
 const title9=!possible?'Duo impossible':!played?'Placement à modifier':(paired?'Duo prêt':'Botte prête')+' · '+cost;
 const hint=picked<0?'Touche deux cases pour échanger les dés.':axes[picked]+' · Choisis la destination.';
 const cards=choices.map(id=>{
  const selected=id===n||id===extra;
  const key=paired?'dkSecond-'+id:'dkFirst-'+id;
  const label=id===n?'1':id===extra?'2':paired&&!compatible(id)?'×':'';
  return `<button class="variant flat" data-act="${key}" aria-pressed="${selected}" ${paired&&n===id?'disabled':''}>${img(id)}${label?'<i>'+label+'</i>':''}<span>${C[id][0]}</span></button>`
 }).join('');
 const body=axes.map((name,j)=>{
  const add=effect[j],saved=add&&j===3&&played?.danger&&!played.loss;
  return `<button class="lane c${j} ${picked===j?'marked':''}" data-act="dkDie-${j}" aria-pressed="${picked===j}"><b>${name}</b>${die(d[j])}<span>${unit(j,plain.total[j])}</span><strong>${played?unit(j,active.total[j]):'—'}${add?'<small class="'+(add>0?'plus':'neg')+'">'+shortGain(add,j)+(saved?' sauvés':'')+'</small>':''}</strong></button>`
 }).join('');
 const focus=action||'dkFirst-'+n;
 const scroll=modal.scrollTop;
 sheet('Essai · '+title(at),`<div class="dkTrial">
  <div class="dkCompare">
   <div class="dkMode"><b>${paired?'Choisis la 2ᵉ Botte':'Compare les Bottes'}</b>${btn('dkPair',paired?'Une seule Botte':'Botte en plus','mini green')}</div>
   <div class="variants">${cards}</div>
   <div class="dkSignal ${played?'ok':''}" role="status"><b>${title9}</b><span>${status}</span></div>
   <p class="dkHint">${paired?'Essai avec Gelato. Seule la Botte 1 va dans le deck.':'Change de Botte pour comparer le même lancer.'}</p>
  </div>
  <div class="dkBoard">
   <p class="dkHint">${hint}</p>
   <div class="dkHeads"><span>Critère</span><span>Dé</span><span>Sans</span><span>Avec</span></div>${body}
   <p class="dkHint">Dés fictifs${at===4?' · 70 g au départ'+(active.loss?' · −'+active.loss*5+' g':''):at===3?' · Avant attaque':''} · Essai gratuit</p>
   <div class="dkMode">${btn('dkReset','Rétablir','mini paperbtn')}${btn('dkBack-'+at+'-'+n,'Revoir la Botte','mini green')}</div>
  </div></div>`);
 if(action)modal.scrollTop=scroll;
 modal.querySelector('[data-act="'+focus+'"]')?.focus?.({preventScroll:true});
}
function deckAction9(a,i,v){
 if(screen!=='setup')return;
 if(a==='dkPriorities')return priorityDialog9();
 if(a==='dkMark')return markStage9(i);
 if(a==='dkReplace')return markStage9(i,v);
 if(a==='dkStar')return markStage9(i,-1,true);
 if(a==='dkTry')return tryCard9(i,v);
 if(a==='dkBack')return choose(i,v);
 const o=workshop9;
 if(!o)return;
 switch(a){
  case 'dkFirst':o.n=i;break;
  case 'dkSecond':if(i!==o.n)o.extra=i;break;
  case 'dkPair':{
   const ids=stages[o.at][1].filter(id=>id!==o.n);
   o.extra=o.extra?0:ids.find(id=>KQ.option(o.game,0,o.d,o.n,id))||ids.find(id=>KQ.lays(o.game.rolls[o.at]).some(d=>KQ.option(o.game,0,d,o.n,id)))||ids[0];
   break
  }
  case 'dkDie':
   if(o.picked<0)o.picked=i;
   else{[o.d[i],o.d[o.picked]]=[o.d[o.picked],o.d[i]];o.picked=-1}
   break;
  case 'dkReset':o.d=o.d0.slice();o.picked=-1;break;
  default:return
 }
 trialView9(a+(Number.isInteger(i)?'-'+i:''))
}
function choose(i,n=current()[i]){
 if(!stages[i][1].includes(n))return;
 const now=current()[i],marked=priorities9(current(),edit).includes(i);
 sheet(title(i),`<div class="chooser">
 <div class="focusCard">${btn('zoom-'+n+'-'+i,`<span class="sr">Agrandir ${C[n][0]}</span>`+artwork(n),'flat')}<div><span class="badge7">${n===now?'✓ Dans ton deck':'Botte au choix'}</span><h3>${C[n][0]}</h3>${markB10(n,true)}<p>${explanation(n)}</p></div></div>
 <div class="compareTitle">Compare les 4 Bottes</div>
 <div class="variants">${stages[i][1].map(id=>`<button class="flat variant" data-act="inspect-${i}-${id}" aria-pressed="${n===id}">${img(id)}${id===now?'<i>✓</i>':''}<span>${C[id][0]}</span></button>`).join('')}</div>
 <div class="dkCompareActions">${btn('dkTry-'+i+'-'+n,'Essayer les dés','mini green')}${n===now?btn('dkStar-'+i,marked?'★ Retirer la priorité':'Prévoir','mini paperbtn'):''}</div>
 ${btn(n===now?'close':'swap-'+i+'-'+n,n===now?'Garder cette Botte':'Équiper cette Botte','wide')}${advice(n)}</div>`)
}
function setup(reset=true){
 screen='setup';
 if(cardsOnly91)return renderCards91(reset);
 const list=current(),marks=priorities9(list,edit),name=models.find(([,d])=>d.every((n,i)=>n===list[i]))?.[0]||'Sur mesure';
 paint(`<section class="home v16-setup">
 <header class="row"><div><div class="eyebrow">ARÈNE <em>✦</em> ${edit?'JOUEUR 2':'V9.1 · '+date9(ligue.liveDay)}</div><h1 tabindex="-1">${edit?'La Botte du Chanvrier':'Championnat'}</h1></div><div class="setupNav8">${!edit?btn('leagueMenu','Menu','mini green'):''}${btn('help','Règles','paperbtn mini')}</div></header>
 ${edit?"":soiree121.archive()}
 <div class="actions kq15start">${edit?btn('ready','Valider et passer')+btn('home','Retour','paperbtn'):btn('cup',ligue.entries.length?'Voir mes duels':ligue.game?'Reprendre la partie':'Partie du jour')+btn('free','Entraînement','paperbtn')}</div>
 <div class="sides">${banner(buddies[edit])}<div class="deckhalf"><div class="row tools dkTools">${undo?btn('undo','Annuler','link'):'<b>Mes Bottes</b>'}${btn('dkPriorities','★ Priorités '+marks.length+'/3','mini')}${btn('models',name+'  ▾','green model')}</div>
 <div class="rack">${list.map((id,i)=>btn('pick-'+i,`<div class="ribbon">${title(i)}</div><div class="face">${img(id)}${markB10(id)}<i>${i+1}</i>${marks.includes(i)?'<span class="sr">Priorité</span>':''}</div><strong>${C[id][0]}</strong>`,'tile'+(marks.includes(i)?' dkGold':''))).join('')}</div>
 ${edit?'':`<div class="b10Legend" data-legend10 ${inventoryB10()?'':'hidden'}>✓ Obtenue · ○ Prêtée · ✦ Dorée</div>`}
 <div class="instruction">${edit?'Touche une carte pour la changer.':homeTip()}</div></div></div>
 <details class="v16-setup-tools"${setup16tools?' open':''}><summary>Outils et collection</summary><div class="base b10Base">${btn('lab-'+skills[edit]+'-'+buddies[edit],'Pouvoirs','mini green')}${btn('book','Les 42 Bottes','mini green')}${edit?'':packBtn10('mini')}</div></details></section>`,reset);
 const tools16=app.querySelector(".v16-setup-tools");
 tools16?.addEventListener("toggle",()=>{if(tools16.isConnected)setup16tools=tools16.open});
 readB10()
}
function renderCards91(reset=true){
 const recorded=ligue.game?.decks?.[0]??ligue.entries?.[0]?.deck;
 const fixed=KQ.deckOK(recorded),list=fixed?recorded:current();
 const cards=list.map((id,i)=>btn((fixed?'zoom-'+id:'pick-'+i),'<div class="ribbon">'+escape9(title(i))+'</div><div class="face">'+img(id)+markB10(id)+'</div><strong>'+escape9(C[id][0])+'</strong>','tile')).join('');
 paint('<section class="home v16-setup"><header class="row"><h1 tabindex="-1">Mes cartes</h1>'+btn('exit9','Retour à l’Arène','mini paperbtn')+'</header><p>'+(fixed?'Les six cartes enregistrées pour ta partie du jour.':'Tes six Bottes équipées. Touche une carte pour la modifier.')+'</p><div class="deckhalf"><div class="rack">'+cards+'</div><div class="b10Legend" data-legend10 '+(inventoryB10()?'':'hidden')+'>✓ Obtenue · ○ Prêtée · ✦ Dorée</div></div><div class="actions kq15start">'+packBtn10('wide')+btn('album10','Mon album','paperbtn')+'</div><details class="v16-setup-tools"><summary>Outils et collection</summary><div class="base b10Base">'+btn('book','Les 42 Bottes','mini green')+(fixed?'':btn('models','Modèles de deck','mini green')+btn('dkPriorities','Priorités','mini'))+'</div></details></section>',reset);
 readB10()
}
function nextCard9(i,t){
 if(t>=5)return '';
 const id=g.decks[i][t+1],remaining=g.tokens[i]-Number(on);
 const note=remaining<=0?'Aucun jeton restant après ce coup.':remaining===1&&t+1<4?'Le dernier jeton reste réservé à la récolte ou au séchage.':remaining+' jeton'+(remaining>1?'s':'')+' après ce coup.';
 const mark=priorities9(g.decks[i],i).includes(t+1)?'★ ':'';
 return `<details class="dkNext"><summary>${img(id)}<span><small>Ensuite · ${title(t+1)}</small>${mark}${C[id][0]}</span></summary><p>${explanation(id)}</p><p><b>${note}</b></p></details>`
}
function inspectCard(i,t){
 const n=g.decks[i][t],e=g.log[t],o=e?(i===0?e.a:e.b):null;
 const me=!e&&i===side,k=g.skills[i],id=g.buddies[i];
 const status=e?o.id?'Jouée · '+gain(n,o):'Non jouée':t<4&&g.tokens[i]===1?'Dernier jeton réservé à la récolte ou au séchage':!g.tokens[i]?'Plus de jeton pour cette Botte':me?on?'Activée · '+gain(n,preview()):readyOption()?'Prête à jouer':'Condition à remplir':g.cup?'Exemple hors classement':'Son choix est secret';
 const act=me&&g.tokens[i]?cardAction(true):btn('close','Retour au duel','wide');
 const spell=e?o.boost===-1?'Non joué à cette étape':'Joué · '+playTitle(o,k):g.spent[i]?'Déjà joué':'Encore disponible';
 sheet(me?'Ma Botte':e?'Botte · '+who(i):g.cup?'Loïc · repère':'Botte du rival',`<div class="focusCard zoomed">${btn('zoom-'+n,`<span class="sr">Agrandir ${C[n][0]}</span>`+artwork(n),'flat')}<div><span class="badge7">${status}</span><h3>${C[n][0]}</h3>${i===0?markB10(n,true):''}<p>${explanation(n)}</p></div></div>
 ${act}${me?nextCard9(i,t):''}<div class="case enemySpell"><div>${portrait(id)}</div><div><small>${bname(id)} · ${spell}</small><h3>${pow(k)}</h3><p>${desc(k)}</p></div></div>`)
}
function cardAction(wide=false){
 const n=g.decks[side][g.at],available=!!readyOption(),safe=n===34&&!available;
 if(g.at<4&&g.tokens[side]===1)return '<div class="noplay">Jeton réservé</div>';
 if(!g.tokens[side])return '<div class="noplay">Jetons épuisés</div>';
 const s=on?'Retirer ma Botte':available?'Activer · 1 jeton':safe?preview().total[3]?'À l’abri du vol':'Aucun gramme à sauver':'Comprendre la condition';
 return btn(on||available?'use':safe?'dogInfo':'assist',s,(wide?'wide ':'')+'mini '+(on?'green':available?'':'paperbtn'))
}
function pairCard(i){
 const t=g.at,n=g.decks[i][t],mine=i===side,count=g.tokens[i],lit=mine&&on;
 const o=mine?readyOption():null;
 const law=t<4&&count===1?'Jeton gardé pour les deux derniers tours.':!count?'Botte indisponible ce tour.':lit?'✓ Botte activée pour ce tour.':fiche[n][1];
 const remaining=count-Number(lit),priority=mine&&priorities9(g.decks[i],i).includes(t);
 const action=mine?cardAction():btn(`fold-${i}-${t}`,`<span>Voir son pouvoir</span>`,'mini intel green');
 return `<div class="hand7 ${mine?'self':'theirs'} ${lit?'lit':''} ${!count?'depleted':''}">
 <button class="flat showCard" data-act="fold-${i}-${t}"><span class="sideLabel"><b>${mine?(priority?'<span class="dkStar" aria-label="Priorité">★</span> Ma Botte':'Ma Botte'):duo?'Botte de J'+(i+1):g.cup?'Loïc · repère':'Botte du rival'}</b><small aria-label="${remaining} jetons sur 3"><i class="token" aria-hidden="true"></i>${remaining}/3${mine&&g.cup?' jetons':''}</small></span>
 <span class="cardBody">${artwork(n)}<span class="summary7"><b>${C[n][0]}</b><span>${summaryGain9(n,o)}</span></span></span>
 <span class="law">${law}</span></button>${action}</div>`
}
function recap(o,t,i){
 const n=g.decks[i][t],played=!!o.id;
 const detail=o.hit?`Attaque subie, −${o.hit}`:o.aim!==undefined?`Cible · ${axes[o.aim]}`:o.loss?`−${o.loss*5} g volés`:o.shield&&t===4?`${o.danger*5} g sauvés`:'';
 return `<div class="hand7 summaryCard ${played?'lit':'passed'}">
 <button class="flat showCard" data-act="fold-${i}-${t}"><span class="sideLabel"><b>${g.cup&&i===0?'Ma Botte':who(i)}</b><small>${played?'✓ Jouée':'Non jouée'}</small></span>
 <span class="cardBody">${artwork(n)}<span class="summary7"><b>${C[n][0]}</b>${played?`<span>${summaryGain9(n,o)}</span>`:''}</span></span></button>
 ${o.extra?btn('zoom-'+o.extra,`${img(o.extra)}<span>Botte offerte<br>${C[o.extra][0]}<br>${gain(o.extra,o)}</span>`,'flat bonusCard'):o.boost!==-1?`<div class="spellNote">${pow(g.skills[i])} · ${playTitle(o,g.skills[i])}</div>`:''}
 ${detail?`<div class="spellNote">${detail}</div>`:''}</div>`
}
function botteFX(o){
 if(typeof botteScoreFX9==='function')botteScoreFX9(o);
 const source=app.querySelector('.self .print img');
 const dif=C[o.id][2](o.faces);
 if(o.id===34)dif[3]=o.danger;
 dif.forEach((v,j)=>{
  if(!v)return;
  const target=atDie(j);
  if(!target)return;
  const txt=o.id===34?v*5+' g sauvés':shortGain(v,j);
  if(motionOff()||!source?.animate)return;
  const a=boxOf(source),b=boxOf(target),fx=overlay('cardFx',img(o.id),b,46);
  fx.animate([{transform:`translate(${a.cx-b.cx}px,${a.cy-b.cy}px) rotate(-8deg) scale(1.45)`},{transform:'scale(1) rotate(6deg)',offset:.75},{transform:'scale(.42)',opacity:0}],{duration:480,easing:'ease-in-out',fill:'both'});
  setTimeout(()=>fx.remove(),490);flash(target,txt,330);
 })
}

const endpoint9='/api/arena/placard/competition-v8';
const home9='/arene/placard?view=competition',public9='/kanab-quest/arene-v9/index.html';
let ligue=null,busy9=false,next9=0,offset9=0,offline9=false,pending9=0,weekView=false,page9=0,tablePage9=0,watchFrom9=false;
const escape9=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;");
const date9=d=>String(d).slice(5).split('-').reverse().join('/');
function v9Read(key,fallback){
 try{const id=ligue?.me?.id;return (id&&JSON.parse(localStorage.getItem('kq.v9.'+id+'.'+key)))??fallback}catch{return fallback}
}
function v9Write(key,value){
 try{const id=ligue?.me?.id;if(!id)return false;localStorage.setItem('kq.v9.'+id+'.'+key,JSON.stringify(value));return true}
 catch{return false}
}
let suspenseChoice9;
const soiree121=(function soireeLocale122(makeLedger,context,select){
 const invalid=Object.freeze({invalid:true});
 const readLedger=(key,fallback)=>{
  const id=ligue?.me?.id;if(!id)return invalid;
  try{const raw=localStorage.getItem('kq.v9.'+id+'.'+key);return raw===null?fallback:JSON.parse(raw)}catch{return invalid}
 };
 const state=makeLedger(readLedger,v9Write,()=>ligue?.me?.id);
 const pref=()=>{
  if(suspenseChoice9!==undefined)return suspenseChoice9;
  try{const id=ligue?.me?.id;if(!id)return true;const raw=localStorage.getItem('kq.v9.'+id+'.suspense');return raw===null?false:JSON.parse(raw)!==false}catch{return true}
 };
 const ids=(day=ligue?.day)=>{
  if(day===ligue?.day){
   const entries=ligue.entries||[],found=entries.slice(1).map(e=>e.id);
   return (!entries.length||entries[0]?.id===ligue.me.id)&&found.every(id=>Number.isSafeInteger(id)&&id>0&&id!==ligue.me.id)&&new Set(found).size===found.length?found:null
  }
  const history=ligue?.history?.find(h=>h.day===day);
  if(!history||!Array.isArray(ligue.encounters))return null;
  const found=ligue.encounters.filter(e=>e.day===day).map(e=>e.id);
  if(!found.every(id=>Number.isSafeInteger(id)&&id>0&&id!==ligue.me.id)||new Set(found).size!==found.length)return null;
  if(history.total!==undefined&&(!Number.isSafeInteger(history.total)||history.total-1!==found.length))return null;
  if(history.pts===null&&history.rank===null&&!found.length)return [];
  if(!found.length||!Number.isFinite(history.pts)||history.pts<0||history.pts>100||!Number.isSafeInteger(history.rank)||history.rank<1||history.rank>found.length+1)return null;
  return found
 };
 const days=()=>ligue?[...new Set([ligue.liveDay,ligue.day,...(ligue.history||[]).map(h=>h.day)])]:[];
 const protectedDay=d=>!!ligue&&state.locked(d,pref(),ids(d));
 const protectedNow=()=>protectedDay(ligue?.day);
 const protectedDays=()=>days().filter(protectedDay);
 const planned=(day=ligue?.day)=>state.reserved(day)&&!state.isAll(day);
 const visible=()=>!protectedNow();
 const masked=(day,id)=>protectedDay(day)&&!(Number.isSafeInteger(id)&&state.seen(day,id));
 const count=()=>Math.max(0,ligue.entries.length-1);
 const remaining=()=>Math.max(0,count()-state.seenCount(ligue.day,ids()||[]));
 const previous=()=>days().filter(d=>d<ligue.liveDay&&d!==ligue.day&&planned(d)&&
  (protectedDay(d)||ids(d)?.length===0)).sort().reverse()[0];
 const weeklyDays=()=>protectedDays().filter(d=>d<ligue.liveDay).sort().reverse();
 const weekly=()=>weeklyDays().length>0;
 const clubHidden=()=>protectedNow()||weekly();
 function change(save){
  if(save)return state.hold(ligue.day,true);
  state.hold(ligue.day,false);return state.reveal(ligue.day)
 }
 function prepare(){state.prepare(ligue.day)}
 function view(){} // Ouvrir ou interrompre ne signifie pas voir le verdict.
 function normal(){}
 function archive(){
  const day=previous();if(!day)return '';
  return btn('soirRetour121','Rendez-vous du '+date9(day)+' · 21 h','wide green ticket121')
 }
 function card(){
  const day=ligue.day,done=archived9(),held=planned();
  const key=state.dayKey(day,'affiche'),savedPin=state.get(key,null),pinned=Number.isSafeInteger(savedPin)&&savedPin>0?savedPin:null;
  let x=select(ligue,Cup.match,revenge9(),pinned,protectedDays());
  if(x&&pinned===null)state.put(key,x.other.id);
  // A poster describes exactly the unseen rival opened by its CTA, even
  // when suspense was enabled automatically rather than explicitly held.
  if(x&&state.seen(day,x.other.id)&&remaining()>0){
   const pending=ligue.entries.filter((e,j)=>j===0||!state.seen(day,e.id));
   const alternate=select({...ligue,entries:pending},Cup.match,revenge9(),null,protectedDays());
   if(alternate){
    const i=ligue.entries.findIndex(e=>e.id===alternate.other.id);
    x={...alternate,i,nextIndex:i,missing:x.missing};
   }
  }
  const first=x&&!state.seen(day,x.other.id)?x:null;
  const available=count(),still=remaining();
  const next=still?first?.i:x?.i;
  const canLaunch=Number.isSafeInteger(next)&&next>0;
  const date=date9(day);
  const title=x?escape9(bname(x.other.buddie))+' · '+escape9(alias9(x.other)):
      available?'Rencontres à vérifier':done?'Journée sans adversaire':'Partie enregistrée';
  const claim=!x?available?'Les dépôts attendent une vérification.':done?'Aucun point perdu.':'Dès qu’un autre joueur termine, son duel est disponible.':
    (x.chosen?'Ta revanche':x.times?'Rivalité':'Duel à l’affiche')+' · Six étapes';
  const label=done?'Voir le duel du soir':'Voir le duel maintenant';
  const info=held?'<p style="font:600 13px/1.3 S,system-ui;color:#b9ffdf;margin:3px 0">'+
    (state.localOnly()?'Gardé sur cette page uniquement.':done?'Résultats masqués jusqu’à ton choix.':'Surprise gardée sur cet appareil. Reviens après 21 h, heure de Paris.')+'</p>':'';
  const counter=available&&!canLaunch?'<p>Rencontres à actualiser · vérification des dépôts en attente.</p>':'<p>'+available+' rencontre'+(available!==1?'s':'')+' disponible'+(available!==1?'s':'')+' · '+still+' encore à voir</p>';
  const main=!available?btn(done?'free':'solo120',done?'Jouer en entraînement':'Défi du jour','wide'):!canLaunch?btn('refresh9','Actualiser les rencontres','wide'):(held&&!done?btn('solo120','Jouer un défi en attendant 21 h','wide'):btn('soirLancer121-'+next,still?(x?.nextIndex?'Voir un autre duel':label):'Revoir le duel','wide'));
  return '<article class="match10 soiree121" style="overflow-wrap:anywhere;min-width:0;background:#073d36;border:1.5px solid #f6c56a;padding:13px;border-radius:20px;margin-block:5px 10px">'+
    '<div style="font:800 13px/1.2 B,system-ui;color:#ffdd85">'+(done?'JOURNÉE CLOSE · '+date:'RENDEZ-VOUS · '+date+' À 21 H')+'</div>'+
    '<div class="head10" style="margin-block:9px">'+(x?portrait(x.other.buddie):'')+
     '<div style="min-width:0"><strong style="display:block;font:800 22px/1.08 B,system-ui;color:#fff4d7">'+title+'</strong>'+
     '<small style="font:600 13px/1.28 S,system-ui;display:block;margin-top:3px;color:#d4ede6">'+claim+'</small></div></div>'+
     counter+'<p class="foot10">Vos parties sont enregistrées séparément. Nul besoin de jouer à la même heure.</p>'+(x?.missing?'<p>L’adversaire annoncé n’est plus disponible. Une autre rencontre réelle est proposée.</p>':'')+info+main+
     (held&&!done&&canLaunch?btn('soirLancer121-'+next,'Voir maintenant','mini green'):'')+
     (!done&&!held?btn('soirGarder121','Garder la surprise pour 21 h','mini green'):'')+
     (done&&(protectedNow()||held)?btn('soirMontrer121',x?'Afficher les résultats sans le duel':'Terminer le rendez-vous','flat suspense9'):'')+
     (!done&&((available&&!held)||protectedNow()||held)?'<details class="v16revealOptions"><summary>Deux autres choix</summary><div class="v16optionButtons">'+
     (available&&!held?btn('solo120','Défi du jour','mini green'):'')+
     (protectedNow()||held?btn('soirMontrer121',x?'Afficher les résultats sans le duel':'Annuler le rendez-vous','flat suspense9'):'')+'</div></details>':'')+
     '</article>'
 }
 // Each blocked date has its own choices. Revealing one day never changes another.
 function veil(kind='day'){
  const dates=kind==='week'?weeklyDays():kind==='club'?[...new Set([...weeklyDays(),...(protectedNow()?[ligue.day]:[])])]:protectedNow()?[ligue.day]:[];
  return '<div class="waiting10 wait8"><b>Résultats masqués</b><p>Choisis comment découvrir '+(dates.length>1?'ces résultats.':'ce résultat.')+'</p>'+
   dates.map(d=>{
    const n=Number(d.replaceAll('-',''));
    return '<section class="v17suspenseDay" aria-label="Résultat protégé du '+date9(d)+'"><b>'+date9(d)+'</b><p>Surprise choisie · aucun score affiché.</p>'+
      btn('soirVoirJour121-'+n,'Revoir ce duel','wide')+btn('soirRevelerJour121-'+n,'Révéler ce résultat','mini green')+btn('soirGarderJour121-'+n,'Garder la surprise','mini paperbtn')+'</section>'
   }).join('')+'</div>'
 }
 function dateChoice(n){
  const s=String(n),d=s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8);
  return /^\d{8}$/.test(s)&&days().includes(d)&&protectedDay(d)?d:null
 }
 function launch(match){
  const src=ligue,me=src.me.id,day=src.day;
  const data=context(src,match,protectedDays(),false);
  // Getter vivant : pas de rang dans le lecteur avant le verdict ET les autres
  // rencontres vues ; le callback à l'ouverture ne fait aucune acquisition.
  Object.defineProperty(data,'ranking',{enumerable:true,get(){
    if(ligue.me.id!==me||ligue.day!==day||protectedNow())return null;
    return context(src,match,protectedDays(),true).ranking
  }});
  Object.defineProperty(data,'owner',{value:me});
  return Object.defineProperty({...match},'soiree121',{value:data})
 }
 function verdict(match){
  if(!ligue||match.soiree121?.day!==ligue.day||match.soiree121.owner!==ligue.me?.id)return false;
  const me=ligue.me.id,op=match.a.id===me?match.b.id:match.b.id===me?match.a.id:null;
  if(!ids()?.includes(op))return false;
  state.mark(ligue.day,op);
  if(archived9()&&!remaining())state.hold(ligue.day,false);
  return !protectedNow()
 }
 function action(a,i){
  if(['soirVoirJour121','soirRevelerJour121','soirGarderJour121'].includes(a)){
   const d=dateChoice(i);if(!d)return true;
   if(a==='soirVoirJour121'){
    const next=ids(d)?.find(id=>!state.seen(d,id));
    const back=weekView||screen==='division';
    if(d===ligue.day&&next){const index=ligue.entries.findIndex(e=>e.id===next);if(index>0){returnWeekAfterReplay9=back;replayOf(index);return true}}
    returnWeekAfterReplay9=back&&Boolean(next);
    load9(d,next??'duels');
   }else if(a==='soirRevelerJour121'){
    state.hold(d,false);state.reveal(d);if(onBoard91())board8(false);
   }else{
    state.hold(d,true);if(onBoard91())board8(false);say('Surprise gardée pour le '+date9(d)+'.');
   }
  }else if(a==='soirRetour121'){const d=previous();if(d)load9(d,'duels')}
  else if(a==='soirGarder121'){
   if(!archived9()&&ligue.entries.length){const ok=change(true);board8(false);say(ok?'Surprise gardée sur cet appareil.':'Stockage indisponible. Garde cette page ouverte.')}
  }else if(a==='soirMontrer121'){
   change(false);if(onBoard91())board8(false);
  }else if(a==='soirLancer121')replayOf(i);
  else if(a==='maskPref121'){
   suspenseChoice9=!pref();v9Write('suspense',suspenseChoice9);if(onBoard91())board8(false);
   say(suspenseChoice9?'Suspense des prochaines journées activé':'Suspense des prochaines journées désactivé')
  }else return false;
  return true
 }
 window.addEventListener('storage',e=>{
  if(ligue&&e.key?.startsWith('kq.v9.'+ligue.me.id+'.')){
   if(e.key==='kq.v9.'+ligue.me.id+'.suspense')suspenseChoice9=undefined;
   if(onBoard91()&&!modal.open&&!busy9)board8(false);
  }
 });
 return {archive,card,change,prepare,action,launch,view,planned,protectedNow,protectedDay,masked,weekly,clubHidden,veil,previous,visible,normal,verdict,remaining,pref};
})(function ledger121(read,write,owner) {
 const temp=new Map();
 function get(k,defaultValue){
  const key=owner()+':'+k,marker={};
  const v=read(k,marker);
  return temp.has(key)?temp.get(key):v===marker?defaultValue:v
 }
 function put(k,v){
  const key=owner()+':'+k,ok=write(k,v);
  if(ok)temp.delete(key);else temp.set(key,v);
  return ok
 }
 const dayKey=(day,k)=>'soir122.'+day+'.'+k;
 const flag=(day,k,v)=>v===undefined?get(dayKey(day,k),false):put(dayKey(day,k),v);
 const seen=(day,id)=>flag(day,'seen.'+id)===true;
 const seenCount=(day,ids)=>ids.filter(id=>seen(day,id)).length;
 function reserved(day){
  const v=get(dayKey(day,'hold'),null);
  if(v===true||v===false)return v;
  if(v!==null&&v!==undefined)return true;
  const old=get('soiree121',[]);
  if(!Array.isArray(old)||!old.every(d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)))return true;
  return old.includes(day)
 }
 return {get,put,flag,reserved,seen,seenCount,dayKey,hold:(day,v)=>flag(day,'hold',v),
  prepare:day=>flag(day,'prepared',true),mark: (day,id)=>seen(day,id)||flag(day,'seen.'+id,true),
  reveal:day=>flag(day,'all',true),isAll:day=>flag(day,'all')===true,
  locked:(day,preference,ids)=>flag(day,'all')!==true&&(reserved(day)||preference)&&
    (ids===null||ids.some(id=>!seen(day,id))),
  localOnly:()=>[...temp.keys()].some(k=>k.startsWith(owner()+':'))}
},function context122(board,match,protectedDays=[],allowRank=true){
 const day=board.day,closed=day<board.liveDay,me=board.me?.id;
 const data={day,closed,prior:null,series:null,ranking:null};
 const people=[match?.a,match?.b],side=people.findIndex(x=>x?.id===me);
 const known=new Set(board.entries?.filter(e=>e.id>0&&e.plays?.length===6).map(e=>e.id));
 if(side<0||!me||people[0]?.id===people[1]?.id||!people.every(p=>known.has(p?.id)))return data;
 const rival=people[1-side].id,history=board.history||[],rows=board.rows||[];
 const before=(board.encounters||[]).filter(e=>e.id===rival&&e.day<day&&!protectedDays.includes(e.day)).sort((a,b)=>a.day.localeCompare(b.day));
 if(Array.isArray(board.encounters)&&before.every(e=>[1,0,-1].includes(e.winner)&&history.some(d=>d.day===e.day))&&new Set(before.map(e=>e.day)).size===before.length){
  const counts=[0,0,0];for(const e of before)counts[1-e.winner]++;
  data.prior=side===0?counts:counts.reverse();
  // Une série n'est prouvée que si aucun résultat masqué ne peut la couper.
  const unknown=protectedDays.some(d=>d<day);
  if(!unknown&&before.length){
   const last=before.at(-1),count=before.slice().reverse().findIndex(e=>e.winner!==last.winner);
   const length=count<0?before.length:count;
   if(last.winner&&length>=2)data.series={side:last.winner===1?side:1-side,length}
   if(/^\d{4}-\d{2}-\d{2}$/.test(last.day)&&Array.isArray(last.points)&&last.points.length===2&&last.points.every(x=>Number.isSafeInteger(x)&&x>=0&&x<=4)&&last.points[0]+last.points[1]<=4)data.memory14={day:last.day,points:side===0?[...last.points]:[...last.points].reverse(),winner:side===0?last.winner:-last.winner}
  }
 }
 const rank=rows.find(r=>r.id===me)?.rank;
 const ranked=v=>Number.isSafeInteger(v)&&v>0;
 if(!allowRank||!ranked(rank)||rank>known.size||known.size<2||rows.length!==known.size||
   new Set(rows.map(r=>r.id)).size!==known.size||!rows.every(r=>known.has(r.id)&&ranked(r.rank)&&r.rank<=rows.length&&Number.isFinite(r.pts)))return data;
 const last=closed&&!protectedDays.some(d=>d<day)?
    history.filter(d=>d.day<day&&ranked(d.rank)&&Number.isFinite(d.pts)).sort((a,b)=>b.day.localeCompare(a.day))[0]:null;
 const fromTotal=ranked(last?.total)&&last.total>=last.rank?last.total:null;
 data.ranking={side,from:last?.rank??null,fromTotal,to:rank,total:rows.length,day,previousDay:last?.day??null,
   tied:rows.some(r=>r.id!==me&&r.rank===rank),fromTied:last?.tied===true,first:!last&&history.every(d=>d.day>=day||!ranked(d.rank))};
 return data
},function select122(board,match,pin,pinnedId,hiddenDays=[]){
 const entries=board.entries||[],me=entries[0];
 if(me?.id!==board.me?.id||me.plays?.length!==6)return null;
 const n=new Map();
 for(const h of board.encounters||[])if(h.day<board.day&&!hiddenDays.includes(h.day))n.set(h.id,(n.get(h.id)||0)+1);
 let best=null,stable=null;
 for(const [j,other] of entries.slice(1).entries()){
  if(!(other?.id>0)||other.id===me.id||other.edition!==me.edition||other.plays?.length!==6)continue;
  try{match(me,other)}catch{continue}
  const times=n.get(other.id)||0,chosen=pin?.id===other.id&&pin?.day<board.day&&
   !(board.encounters||[]).some(h=>h.id===other.id&&h.day>pin.day&&h.day<board.day);
  const x={i:j+1,other,times,chosen,priority:(chosen?100:0)+times};
  if(other.id===pinnedId)stable=x;
  // Jamais les notes ou le vainqueur pour choisir l'affiche.
  if(!best||x.priority>best.priority||x.priority===best.priority&&other.id<best.other.id)best=x
 }
 return stable||best&&{...best,missing:pinnedId!=null};
});
function v9Suspense(){return soiree121.protectedNow()}
function explain9(e){
 if(!e.winner)return 'Match nul. Les quatre notes triées sont identiques.';
 const i=e.tieIndex??0,p=e.sorted||[[e.floor[0]],[e.floor[1]]];
 return 'Départage · '+['1re','2e','3e','4e'][i]+' note la plus faible · '+p[0][i]+' contre '+p[1][i]+' crans.'
}
const restIds=()=>ligue?.rest||[];
const eligible9=id=>ligue.owned.includes(id)&&!restIds().includes(id);
const my9=r=>r.id===ligue.me.id;
const alias9=r=>my9(r)?'Toi':r.name.replace(/^Chanvrier /,'#');
const list9=r=>({...r,name:alias9(r)});
const archived9=()=>ligue.day!==ligue.liveDay;
const rang=r=>!r?.rank?'—':r.rank+(r.rank===1?'er':'e');
async function api9(command){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),20000);
 try{
  const read=command.action==='board'||command.action==='pulse';
  const owner=ligue?.me?.id;
  if(!read&&(!Number.isSafeInteger(owner)||owner<=0))throw Object.assign(new Error('Actualise le compte avant de confirmer.'),{status:409});
  const suffix=read?'?'+new URLSearchParams({action:command.action,...(command.day?{day:command.day}:{})}):'';
  const res=await fetch(endpoint9+suffix,{method:read?'GET':'POST',credentials:'same-origin',cache:'no-store',signal:controller.signal,...(read?{}:{headers:{'Content-Type':'application/json','X-Kq-Arena-Player':String(owner)},body:JSON.stringify(command)})});
  const data=await res.json().catch(()=>null);
  if(!res.ok||!data)throw Object.assign(new Error(data?.error||'Le serveur ne répond pas. Réessaie dans un instant.'),{status:res.status});
  return data
 }finally{clearTimeout(timeout)}
}
function fail9(e){
 const login=e.status===401;
 const txt=e.status?escape9(e.message):'Connexion interrompue. Actualise pour retrouver le dernier coup enregistré.';
 if(!ligue||login){
  screen='connection';
  paint(`<section class="pass"><div class="eyebrow">KANAB QUEST · ARÈNE V9.1</div><h1 tabindex="-1">${login?'Connexion au jeu':'Championnat en ligne'}</h1><p>${txt}</p>${login?btn('login9','Me connecter','wide'):btn('refresh9','Réessayer','wide')}${btn('exit9','Retour au jeu','wide paperbtn')}</section>`);
 }else sheet('Championnat en ligne',`<p>${txt}</p>${btn('refresh9','Actualiser ma partie','wide')}${btn('close','Fermer','wide paperbtn')}`)
}
async function request9(command,success){
 if(busy9)return;
 busy9=true;pending9++;clearTimeout(next9);
 app.setAttribute('aria-busy','true');say('Connexion au championnat…');
 try{
  const data=await api9(command);
  busy9=false;app.removeAttribute('aria-busy');
  say('');await success(data)
 }catch(e){busy9=false;app.removeAttribute('aria-busy');fail9(e)}
}
// The scoreboard uses the same authenticated board as the game. It never
// starts an attempt or exposes the current day's entries before submission.
const boardViews91=['classement','semaine','duels','division'];
const opening91=()=>new URLSearchParams(window.location?.search||'').get('vue');
const practiceViews91=['entrainement','duel-local'];
const entryViews91=['preparation','reprise','cartes','loic','defi',...boardViews91,...practiceViews91];
let returnWeekAfterReplay9=false;
let cardsOnly91=false;
const onBoard91=()=>['hub','ranks','division'].includes(screen);
const view91=()=>screen==='division'?'division':screen==='hub'?'duels':weekView?'semaine':'classement';
function switch91(view,reset=true){
 screen=view==='duels'?'hub':view==='division'?'division':'ranks';
 weekView=view==='semaine';
 tablePage9=page9=divisionFilter9=0;
 board8(reset)
}
function load9(day='',target='auto'){
 return request9({action:'board',...(day?{day}:{})},d=>{
  const priorOwner=ligue?.me?.id;
  const resumeAfterLost=priorOwner===d.me?.id&&ligue?.day===d.day&&ligue?.game&&!d.game&&d.entries.length;
  if(ligue?.me?.id!==d.me?.id){clearB10();suspenseChoice9=undefined;divisionFilter9=0;returnWeekAfterReplay9=false}
  restorePractice9();prep9=null;
  ligue=d;
  if(priorOwner!==d.me?.id){
   if(priorOwner){deck=models[0][1].slice();buddies[0]=3;skills[0]=KQ.signature(3)}
   const equipped=v9Read('equippedDeck',null),buddy=v9Read('equippedBuddy',null);
   if(KQ.deckOK(equipped))deck=equipped.slice();
   if(Number.isSafeInteger(buddy)&&buddy>0&&buddy<=52){buddies[0]=buddy;skills[0]=KQ.signature(buddy)}
  }
  suiviRang116.note(d);offset9=d.now-Date.now();offline9=false;if(resumeAfterLost)soiree121.prepare();
  g=null;duo=false;side=edit=0;undo=null;held=[];page9=tablePage9=0;weekView=false;
  cardsOnly91=target==='cartes';
  if(boardViews91.includes(target))return switch91(target);
  if(cardsOnly91)return setup();
  if(target==='preparation'||target==='reprise'){
   if(d.entries.length)return hub();
   if(d.game)return resume9();
   return openPrep9('ranked')
  }
  if(target==='entrainement')return openPrep9('solo');
  if(target==='duel-local')return chooseSide();
  if(target!=='setup'&&!practiceViews91.includes(target)){
   if(d.entries.length){
    if(typeof target==='number'){
     const idx=d.entries.findIndex(e=>e.id===target);if(idx>0){screen='hub';return replayOf(idx)}
    }
    return hub()
   }
   if(d.game)return resume9()
  }
  setup()
 })
}
function resume9(){
 g=ligue.game;side=edit=0;duo=false;held=[];targeting=false;pick=-1;on=false;aimPick=KQ.aim(g,0);
 if(g.rerollDice){
  dice=g.rerollDice.slice();boost=g.rerollValue;screen='plan';plan(true,'Relance enregistrée. Place tes dés pour continuer.')
 }else stage()
}
function submit9(o){
 const cmd={action:'step',day:ligue.day,revision:ligue.revision,dice:o.dice,id:o.id,boost:o.boost,...(g.at===2?{aim:o.aim}:{})};
 return request9(cmd,r=>{
  ligue.revision=r.revision;ligue.game=r.game;
  if(r.finished){soiree121.prepare();clearB10();return load9(r.day)}
  g=r.game;reveal()
 })
}
function reroll9(value){
 return request9({action:'reroll',day:ligue.day,revision:ligue.revision,dice,value},r=>{
  ligue.revision=r.revision;g=ligue.game=r.game;applyBoost(value)
 })
}
function beginCup(){void championnat11.load();return openPrep9('ranked')}
function homeTip(){
 if(ligue.entries.length)return 'Partie inscrite. Tu peux t’entraîner sans changer tes résultats.';
 if(ligue.game)return 'Partie en cours. Les dés et le deck sont conservés.';
 if(!ligue.owned.length)return 'Un Buddie de ta collection est nécessaire pour jouer en ligne.';
 if(!eligible9(buddies[0]))return 'Ce Buddie est réservé à l’entraînement. Choisis-en un disponible.';
 return 'Touche une Botte pour la changer. ★ = priorité.'
}
const championnat11=(function liaison11(url){
  let loaded,loading,viewer,serial=0;
  function load(){
    return loading??=import(url).catch(()=>import('./champion-v11-f6492aeae888.js')).catch(()=>import('./champion-v11-b8baf904a2ab.js')).catch(()=>import('./champion-v11-39e70773c4e4.js')).catch(()=>import('./champion-v11-2e346c520513.js')).catch(()=>import('./champion-v11-7b70981ad8cc.js')).catch(()=>import('./champion-v11-71eb041486e4.js')).catch(()=>import('./champion-v11-98d31ea64c05.js')).then(mod=>loaded=mod).catch(()=>{loading=null;return null});
  }
  function stop(){
    ++serial;
    const previous=viewer;
    viewer=null;
    try{previous?.destroy()}catch{}
  }
  async function duel(match){
    match=soiree121.launch(match);
    // Le verdict du match est déjà calculé avec la règle de sa journée.
    if(![8,9].includes(match.a.edition))return replay8.open(match);
    stop();
    const round=serial;
    screen='duel11';
    paint('<section class="pass"><h1 tabindex="-1">Duel du championnat</h1><p role="status">Ouverture du duel…</p>'+
          btn('quitDuel11','Retour au classement','wide paperbtn')+'</section>');
    let timer;
    try{
      const mod=await Promise.race([load(),new Promise(resolve=>{timer=setTimeout(()=>resolve(null),4500)})]);
      if(round!==serial||screen!=='duel11')return;
      if(!mod?.mountDuel)throw Error('Module du championnat indisponible');
      viewer=mod.mountDuel({
        match,KQ,me:ligue.me.id,art:ART,portraits:PORTRAITS,scene:'./table-joueur-estran-v1.webp',
        modeKey:ligue.me?.id?'kq.v9.'+ligue.me.id+'.pace13':undefined,
        onVerdict(){if(round===serial&&screen==='duel11')soiree121.verdict(match)},
        onClose(){if(round===serial&&screen==='duel11')leaveReplay()}
      });
    }catch{
      if(round===serial&&screen==='duel11'){stop();replay8.open(match)}
    }finally{clearTimeout(timer)}
  }
  window.addEventListener('pagehide',()=>{
    if(screen!=='duel11')return;
    stop();screen=watchFrom9?'ranks':'hub';board8();clearTimeout(next9);
  });
  window.addEventListener('pageshow',e=>{if(e.persisted&&onBoard91()&&!archived9())tick9()});

  // Le DOM de la table classée porte déjà les vraies faces et les valeurs finales.
  // On donne au moteur d'effets les nœuds correspondants, sans second plateau.
  function reset(){
    try{loaded?.tableFX?.stop()}catch{}
  }
  function show(gesture,index,other){
    const fx=loaded?.tableFX;
    if(!g||screen!=='plan'||motionOff())return false;
    if(!fx||!Element.prototype.animate){void load();return tableFeedback141(gesture,index,other)}
    try{
      const board=app.querySelector('.play7');
      if(!board)return false;
      const diceNodes=Array.from(board.querySelectorAll('.lane .dpos .cube'));
      const art=board.querySelector('.hand7.self .print img');
      if(diceNodes.length!==4||!art)return tableFeedback141(gesture,index,other);
      const p=preview();
      const plain=gesture==='activate'&&on?KQ.option(g,side,p.dice,0,p.boost):null;
      const lanes=[...board.querySelectorAll('button.lane')].map((lane,i)=>({
        children:lane.children,
        querySelector(key){
          if(key==='.die')return diceNodes[i];
          if(key==='em'&&plain&&p.total[i]!==plain.total[i])return {textContent:String(p.total[i]-plain.total[i])};
          return null;
        }
      }));
      const page={
        querySelectorAll(key){return key==='.lane .die'?diceNodes:lanes},
        querySelector(key){
          if(key==='.power .portrait')return board.querySelector('.boostBox img');
          if(key==='.cardline h2')return board.querySelector('.hand7.self .summary7 b');
          return art;
        }
      };
      switch(gesture){
        case 'deal':fx.deal(page);break;
        case 'activate':fx.activate(page,on,on?{KQ,id:p.id,buddy:g.buddies[side],portrait:board.querySelector(".boostBox .portrait")}:null);break;
        case 'pick':fx.pick(page,index);break;
        case 'swap':fx.swap(diceNodes[index],diceNodes[other]);break;
        case 'power':fx.power(page,index,other);break;
        default:return false;
      }
      return (fx.active?.()??true)||tableFeedback141(gesture,index,other);
    }catch{reset();return tableFeedback141(gesture,index,other)}
  }
  return {load,duel,stop,show,reset};
})("./champion-v11-ac723cdaa83c.js");
const club115=(function clubInterface115(url){
 let active=false;
 const visible=()=>ligue?.bilan115&&!archived9();
 function button(){
   return visible()?btn('club115','Mon club','mini green'):'';
 }
 async function open(reveal=false){
   if(active||busy9||!visible())return;
   if(soiree121.clubHidden()){sheet('Mon club · résultats masqués',soiree121.veil('club'));return;}
   const prep=screen==='prep9'&&prep9?.mode==='ranked';
   if(!prep&&!onBoard91()&&screen!=='setup')return;
   const src=ligue,selected=prep?prep9.players[0].id:
       src.entries[0]?.buddie??src.game?.buddies?.[0]??buddies[0];
   if(!reveal&&v9Suspense()&&src.bilan115.rivals.length){
     sheet('Mode suspense','<p>Le club montre les résultats de tes rivalités. Ton réglage de suspense restera actif dans le championnat.</p>'+
       btn('clubReveal115','Afficher les résultats du club','wide'));
     return;
   }
   const focus=document.activeElement,wasInert=app.inert;
   active=true;app.inert=true;pending9++;clearTimeout(next9);
   let timer;
   function close(){
     if(!active)return;
     active=false;app.inert=wasInert;
     if(onBoard91())tick9();
     if(focus?.isConnected)focus.focus({preventScroll:true});
   }
   function choose(id){
     if(!active||!prep||busy9||screen!=='prep9'||prep9?.mode!=='ranked'||
       ligue!==src||src.entries.length||src.game||!eligible9(id))return false;
     const rail=app.querySelector('#prep9-buddy');
     const choice=rail?.querySelector('[data-prep-choice="'+id+'"]');
     if(!choice||choice.getAttribute('aria-disabled')==='true')return false;
     prepSelect9(rail,choice);positionPrepRail9(rail);
     return prep9.players[0].id===id;
   }
   try{
     const {ouvrirClub}=await Promise.race([
       import(url),new Promise((_,no)=>{timer=setTimeout(()=>no(Error('Chargement')),6500)})
     ]);
     clearTimeout(timer);
     if(ligue!==src)return close();
     const view=ouvrirClub({
       bilan:src.bilan115,
       buddies:src.owned.map(id=>({id,name:bname(id),rarity:KQ.profile(id).rarity,
          skill:KQ.signature(id),rest:!eligible9(id),selected:id===selected})),
       names:Object.fromEntries(Object.keys(PORTRAITS).map(id=>[id,bname(Number(id))])),
       portraits:PORTRAITS,scene:'./table-joueur-estran-v1.webp',
       onClose:close,onSelect:prep?choose:undefined
     });
     try{await view?.ready}catch(e){view?.destroy?.();throw e}
   }catch{
     clearTimeout(timer);close();
     sheet('Mon club','<p>Le club n’a pas pu se charger. Ta partie reste disponible.</p>'+btn('close','Continuer','wide'));
   }
 }
 return {button,open};
})("./club115-314840808bff.js");
const suiviRang116=(function suivi116(url){
 let last=null,change=null;
 function note(board){
   if(board?.day!==board?.liveDay)return;
   const {day,me,rows,entries,now}=board;
   if(last&&(last.day!==day||last.me!==me?.id)){last=null;change=null}
   if(!me||!(me.id>0)||!Number.isFinite(now)||!Array.isArray(rows)||
     !Array.isArray(entries)||rows.length!==entries.length||(entries.length&&entries[0]?.id!==me.id)){
      change=last=null;return;
   }
   if(last&&now<last.now)return;
   if(rows.length<2){
     const only=rows[0];
     if(!only||(only.id===me.id&&only.rank===null&&entries[0].plays?.length===6)){
       // Une partie en cours ne donne accès à aucun résultat de la journée.
       // Si le joueur attend seul son premier adversaire, il n'a pas encore de rang.
       last={me:me.id,day,rank:null,now,rows:only?[{id:me.id,name:'Toi',buddie:only.buddie,rank:null,pts:null,w:0,d:0,l:0}]:[]};
     }else last=null;
     change=null;return;
   }
   const ids=new Set(entries.filter(e=>e.id>0&&e.plays?.length===6).map(e=>e.id));
   if(rows.length!==ids.size||new Set(rows.map(r=>r.id)).size!==ids.size||
      rows.some(r=>!ids.has(r.id)||!Number.isSafeInteger(r.rank)||r.rank<1||r.rank>rows.length||
        !Number.isFinite(r.pts)||r.pts<0||r.pts>100||r.w+r.d+r.l!==rows.length-1)){
      change=last=null;return;
   }
   const rank=rows.find(r=>r.id===me.id).rank;
   const fresh={day,me:me.id,rank,now,rows:rows.map(r=>({
     id:r.id,rank:r.rank,name:r.id===me.id?'Toi':String(r.name||'#'+r.id).replace(/^Chanvrier /,'#'),
     buddie:r.buddie,pts:r.pts,w:r.w,d:r.d,l:r.l
   }))};
   if(last){
     const retained=last.rows.every(r=>ids.has(r.id));
     if(!retained||last.rows.length!==rows.length||last.rank!==rank){
       change=retained&&last.rows.length<rows.length&&last.rank!==rank&&now>last.now?
         {day,me:me.id,before:last.rows,after:fresh.rows,from:last.rank,to:rank}:null;
     }
   }
   last=fresh;
 }
 const can=()=>change&&!archived9()&&change.day===ligue.day&&change.me===ligue.me.id&&
   screen==='ranks'&&!weekView&&!divisionFilter9&&!v9Suspense()&&
   ligue.rows.some(row=>row.id===change.me&&row.rank===change.to);
 const button=()=>can()?btn('move116','Voir mon évolution','wide green'):'';
 const load=src=>new Promise(resolve=>{
   if(!src)return resolve(null);
   const img=new Image();
   const done=x=>{clearTimeout(timer);img.onload=img.onerror=null;resolve(x)};
   const timer=setTimeout(()=>done(null),3500);
   img.onload=()=>done(img);img.onerror=()=>done(null);img.src=src;
 });
 async function open(){
   if(!can()||modal.open)return;
   const saved=change,prevLabel=modal.getAttribute('aria-label'),prevCss=modal.style.cssText;
   const cancel=new AbortController(),listen=(el,k,fn)=>el.addEventListener(k,fn,{signal:cancel.signal});
   const motion=matchMedia('(prefers-reduced-motion: reduce)');
   let raf=0,timer=0,ended=false,elapsed=0,previous=0,running=false,draw=null;
   pending9++;clearTimeout(next9);
   modal.setAttribute('aria-label','Évolution de mon classement du jour');
   modal.style.cssText='width:100dvw;max-width:100%;height:100dvh;max-height:100%;background:#062825;overflow:hidden;margin:auto;padding:0';
   modal.innerHTML='<div style="position:absolute;inset:env(safe-area-inset-top,0) env(safe-area-inset-right,0) env(safe-area-inset-bottom,0) env(safe-area-inset-left,0);display:grid;grid-template-rows:minmax(0,1fr) auto">'+
   '<canvas id="rang116" aria-hidden="true" style="display:block;width:100%;height:100%;min-height:0"></canvas>'+
   '<div style="display:flex;align-items:center;justify-content:center;gap:8px;padding:5px"><span role="status" style="color:#fff4d5;font:700 14px S,system-ui">Chargement…</span>'+
   '<button type="button" class="mini green" style="min-height:44px" hidden>Pause</button>'+
   '<button type="button" class="mini" style="min-height:44px">Fermer</button></div></div>';
   const [pause,close]=modal.querySelectorAll('button'),status=modal.querySelector('[role=status]'),canvas=modal.querySelector('canvas');
   function clean(){
     if(ended)return;
     ended=true;clearTimeout(timer);cancelAnimationFrame(raf);cancel.abort();
     if(modal.open)modal.close();
     modal.replaceChildren();modal.style.cssText=prevCss;
     if(prevLabel===null)modal.removeAttribute('aria-label');else modal.setAttribute('aria-label',prevLabel);
     if(onBoard91())board8(false);
   }
   function fail(){clean();say('Animation indisponible. Le classement reste accessible.')}
   function redraw(){try{draw?.()}catch{fail()}}
   function frame(now){
     if(!running||ended)return;
     elapsed=Math.min(6.5,elapsed+(previous?Math.min(.1,(now-previous)/1000):0));
     previous=now;redraw();
     if(elapsed>=6.5)set(false);
     else if(!ended)raf=requestAnimationFrame(frame);
   }
   function set(value){
     previous=0;cancelAnimationFrame(raf);
     if(motion.matches)elapsed=6.5;
     running=!!(value&&elapsed<6.5&&!document.hidden&&!ended);
     pause.hidden=elapsed>=6.5||!draw;
     pause.textContent=running?'Pause':'Continuer';
     if(running)raf=requestAnimationFrame(frame);
   }
   listen(pause,'click',()=>set(!running));
   listen(close,'click',clean);
   listen(modal,'close',clean);
   listen(modal,'cancel',e=>{e.preventDefault();clean()});
   listen(window,'pagehide',clean);
   listen(window,'resize',redraw);
   listen(document,'visibilitychange',()=>{if(document.hidden)set(false)});
   listen(motion,'change',()=>{set(false);redraw()});
   try{
     modal.showModal();
     // Charger uniquement les portraits affichés dans les deux fenêtres de sept lignes.
     const nearby=rows=>{
       const i=rows.findIndex(r=>r.id===saved.me),start=Math.max(0,Math.min(i-3,rows.length-7));
       return rows.slice(start,start+7)
     };
     const ids=[...new Set([...nearby(saved.before),...nearby(saved.after)].map(row=>row.buddie))];
     const [{classement116},scene,pairs]=await Promise.race([
       Promise.all([import(url),load('./table-joueur-estran-v1.webp'),
         Promise.all(ids.map(async id=>[id,await load(PORTRAITS[id])]))]),
       new Promise((_,no)=>{timer=setTimeout(()=>no(Error('Chargement')),6000)})
     ]);
     clearTimeout(timer);
     if(ended)return;
     if(!can()||saved!==change)return clean();
     const portraits=Object.fromEntries(pairs),c=canvas.getContext('2d',{alpha:false});
     if(!c)throw Error('Canvas indisponible');
     draw=()=>{
       const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
       const d=Math.min(2.5,devicePixelRatio||1,Math.sqrt(2350000/(w*h)));
       const W=Math.round(w*d),H=Math.round(h*d);
       if(canvas.width!==W||canvas.height!==H){canvas.width=W;canvas.height=H}
       c.setTransform(W/w,0,0,H/h,0,0);
       c.save();classement116(c,w,h,elapsed,{...saved,portraits,scene,still:motion.matches});c.restore();
     };
     status.textContent=saved.from?'Rang '+saved.from+' → '+saved.to:'Entrée au rang '+saved.to;
     set(true);draw();change=null;
   }catch{if(!ended)fail()}
 }
 return {note,button,open};
})('./arena116-7860e866ccd6.js');
function boot8(){
 void championnat11.load();
 if(opening91()==='loic')return bootLoic9();
 screen='connection';
 paint('<section class="pass"><div class="eyebrow">KANAB QUEST · V9.1</div><h1 tabindex="-1">Championnat</h1><p>Ouverture de ta journée…</p></section>');
 return openEntry91()
}
function openEntry91(){
 const view=opening91();
 if(view==='defi')return load9('', 'duels').then(()=>{if(screen==='hub'&&ligue?.day===ligue?.liveDay&&!defis120.active())defis120.open('daily')});
 const day=new URLSearchParams(location.search).get('jour')||'';
 return load9(view==='duels'&&/^\d{4}-\d{2}-\d{2}$/.test(day)?day:'',entryViews91.includes(view)?view:'auto')
}
function cupGuide(e){
 if(e.at===2)return 'Ta cible pour tous les duels sera le critère « '+axes[e.a.aim]+' ».';
 if(e.at===3)return 'Les attaques seront calculées face à chaque adversaire.';
 if(e.at===4)return 'Après le séchage, ton résultat sera inscrit automatiquement.';
 return 'Tu retrouveras tes adversaires après le séchage.'
}
function cupHelp(){
 sheet('Le championnat',`<div class="guide10"><ol><li><b>Une partie par jour.</b> Tout le monde reçoit les mêmes dés. Termine tes six étapes avant 21 h, heure de Paris.</li><li><b>Tu peux fermer le jeu.</b> Chaque autre joueur qui termine provoque un duel automatique. Loïc sert uniquement d’exemple.</li><li><b>Reviens voir tes duels.</b> Regarde les replays et suis ton classement. Seul à la clôture ou partie inachevée ? Aucune défaite.</li></ol>
 <details><summary>Quand rejouer mon Buddie ?</summary><p>Si tu n’as qu’un Buddie, tu peux le rejouer tous les jours. Avec deux, alterne. À partir de trois, les deux derniers se reposent.</p></details>
 <p>Le championnat des dés est indépendant du Général, des lots et des stocks.</p></div>${btn('scoring','Comprendre mes points','wide')}`)
}
function tieLine(p){
 const m=Math.min(...p.total);
 return btn('tie',`Départage · note la plus faible <b>${m}</b>  ⓘ`,'flat tie8')
}
const tieHelp9=()=>ligue?.edition===8&&(!g||g.cup)?'Règle V8 de cette journée. On compare uniquement la plus faible note de chacun. Deux minimums égaux donnent un nul.':'Si autant de critères sont gagnés de chaque côté, le jury compare tes quatre notes en crans à celles du rival, de la plus faible à la plus forte. La première note supérieure donne la victoire. Exemple, 6 contre 6, puis 17 contre 14. Tu gagnes. Quatre notes triées identiques donnent un nul.';
function scoring(){
 sheet('Mes points',`<div class="guide10"><p><b>Duel · 4 critères.</b> Un critère gagné vaut 1 point, un critère à égalité vaut 0.</p>
 <details><summary>Comment trancher un 2–2 ?</summary><p>${tieHelp9()}</p></details>
 <p><b>Journée · sur 100.</b> On fait la moyenne de tes duels. Une victoire vaut 100, un nul 50, une défaite 0. Une victoire et une défaite donnent donc 50 sur 100.</p>
 <p><b>Semaine · sur 500.</b> On additionne tes cinq meilleurs scores sur les sept dernières journées terminées.</p>
 <details><summary>Et si deux joueurs ont le même score ?</summary><p>En V9, le bilan du jour correspond aux critères gagnés moins les critères perdus. Un 3–1 ajoute 2 au bilan. Un 2–2 départagé ajoute 0.</p><p>Sur la semaine, on compare les bilans moyens par duel des jours retenus. À égalité au cinquième jour, on retient le meilleur bilan par duel. Les calculs se font avant arrondi. Si tout est égal, le rang est partagé.</p></details></div>${btn('divisionInfo','Les divisions','wide green')}`)
}
const trophy8=`<svg aria-hidden="true" viewBox="0 0 64 64" stroke="#38230d" stroke-linecap="round" stroke-linejoin="round" stroke-width="3"><path fill="#f3a229" d="M18 10H3Q2 35 25 35V28Q13 27 11 17H20M46 10h15Q62 35 39 35v-7q12-1 14-11H44M28 34h8l2 15 7 3v6H19v-6l7-3Z"/><path fill="#ffcf4e" d="M14 5h36Q50 42 32 42T14 5Z"/><path stroke="#fff9cd" fill="none" d="M19 11q0 12 3 16"/><path fill="#fff5c3" stroke="#be670a" stroke-width="1.6" d="m32 11 3 7 8 1-6 6 1 7-6-4-7 4 2-8-6-5 8-1Z"/><path stroke="#fff3ac" d="M22 54h19"/></svg>`;


function tick9(){
 clearTimeout(next9);
 if(!onBoard91()||archived9())return;
 const delay=Math.max(1500,Math.min(offline9?60000:30000,ligue.endsAt-Date.now()-offset9+1000));
 next9=setTimeout(poll9,delay)
}
async function poll9(force=false){
 if(!onBoard91()||archived9()||busy9)return;
 if(document.hidden||modal.open||defis120.active())return tick9();
 const version=pending9,day=ligue.day;
 const okay=()=>version===pending9&&onBoard91()&&ligue.day===day&&!modal.open&&!defis120.active()&&!busy9;
 try{
  const fresh=await api9({action:'pulse'});
  if(!okay())return;
  if(force||(fresh.total??0)!==ligue.entries.length||fresh.day!==day){
   // A day with no submitted entry cannot be requested as an archive.
   const data=await api9(fresh.day!==day&&!ligue.entries.length?{action:'board'}:{action:'board',day});
   if(!okay())return;
   if(data.me?.id!==ligue.me?.id){const target=view91();screen='connection';paint('<section class="pass"><h1 tabindex="-1">Connexion au jeu</h1><p>Actualisation du compte…</p></section>');return load9('',target)}
   const delta=data.entries.length-ligue.entries.length;
   if(data.day!==day){page9=tablePage9=divisionFilter9=0}
   ligue=data;suiviRang116.note(data);
   say(archived9()?'Journée terminée':delta>0?'Nouveau duel disponible.':'Actualisation du championnat.');
  }
  offset9=fresh.now-Date.now();offline9=false;
 }catch{if(!okay())return;offline9=true}
 finally{if(okay())board8(false);else if(!busy9)tick9()}
}
// Results and preparation are owner-scoped even while an archived board does not poll.
let ownerCheck91=null;
function maskOwner91(){
 if(!Number.isSafeInteger(ligue?.me?.id)||ligue.me.id<=0)return false;
 let cover=document.getElementById('kqOwnerCheck91');
 if(!cover){cover=document.createElement('div');cover.id='kqOwnerCheck91';cover.setAttribute('role','status');cover.textContent='Vérification du compte…';document.body.append(cover)}
 document.documentElement.dataset.kqOwnerCheck='true';
 clearTimeout(next9);
 return true
}
function unmaskOwner91(){
 delete document.documentElement.dataset.kqOwnerCheck;
 document.getElementById('kqOwnerCheck91')?.remove()
}
async function checkOwner91(){
 if(document.hidden||ownerCheck91||!maskOwner91())return;
 const owner=ligue.me.id;
 ownerCheck91=(async()=>{
  try{
   const fresh=await api9({action:'board'});
   if(fresh.me?.id!==owner||ligue?.me?.id!==owner){
    clearTimeout(next9);pending9++;stopReplay();ligue=null;prep9=null;g=null;clearB10();suspenseChoice9=undefined;
    location.replace(home9);return
   }
   if(document.hidden)return;
   unmaskOwner91();
   if(onBoard91()&&!archived9()&&!busy9&&!modal.open&&!defis120.active())void poll9(true);
  }catch{
   // An unverifiable account must not show the previous owner's screen.
   const cover=document.getElementById('kqOwnerCheck91');
   if(cover){cover.textContent='Compte non vérifié. Réessaie ou retourne à l’Arène.';
    const retry=document.createElement('button');retry.type='button';retry.textContent='Réessayer';retry.addEventListener('click',()=>{cover.textContent='Vérification du compte…';void checkOwner91()});cover.append(retry);
    const back=document.createElement('button');back.type='button';back.textContent='Retour à l’Arène';back.addEventListener('click',()=>location.replace(home9));cover.append(back);
    // Keep an open replay/modal masked. A top-layer modal would prevent use of the retry controls.
    if(modal.open)modal.close();
   }
  }finally{ownerCheck91=null}
 })()
}
window.addEventListener('blur',maskOwner91);
window.addEventListener('focus',checkOwner91);
window.addEventListener('pageshow',checkOwner91);
document.addEventListener('visibilitychange',()=>{if(document.hidden)maskOwner91();else checkOwner91()});
function showMe(){
 if(v9Suspense())return sheet('Résultats masqués',soiree121.veil('day'));
 const a=ligue.entries[0],x=a.plays[5].total,count=a.plays.filter(o=>o.id).length;
 sheet('Ma partie · '+date9(ligue.day),`<div class="case"><div>${portrait(a.buddie)}</div><div><h3>${bname(a.buddie)}</h3><p>${pow(a.skill)} · ${count} Botte${count>1?'s':''} jouée${count>1?'s':''}</p></div></div><p>Voici tes scores avant les attaques. Chaque adversaire peut modifier une de tes notes en floraison.</p><div class="example"><div class="sample"><span>Critère</span><b>Score</b><b>Crans</b></div>${axes.map((name,j)=>`<div class="sample"><span>${name}</span><b>${unit(j,x[j])}</b><b>${x[j]}</b></div>`).join('')}</div><p>Tu vises « ${axes[a.plays[2].aim]} » à la floraison. En cas d’égalité, on compare d’abord la plus faible note de chaque joueur.</p>${btn('scoring','Comprendre le départage','wide green')}`)

}
function clock9(){
 if(archived9())return `<div class="chrono10"><span>Journée terminée</span>${btn('return8','Aujourd’hui','mini green')}</div>`;
 return `<div class="chrono10"><span>${offline9?'Hors ligne · nouvelle tentative…':(ligue.entries.length?'Prochaine partie à ':'Fin de journée à ')+'<b>21 h</b> · Paris'}</span>${btn('refresh9','Actualiser','mini green')}</div>`
}
function player9(){
 if(screen==='ranks'&&(weekView?soiree121.weekly():v9Suspense()))return '';
 if(screen==='division')return '';
 if(weekView){
  const row=ligue.weekly.find(my9);
  return row&&Number.isSafeInteger(row.rank)&&Number.isFinite(row.pts)?`<div class="myWeek91"><div>${portrait(row.buddie)}<div><small>Ton rang sur 7 jours</small><b>${rang(row)} / ${ligue.weekly.filter(r=>Number.isSafeInteger(r.rank)&&Number.isFinite(r.pts)).length}</b></div></div><b>${fmt(row.pts)} <small>/ 500</small></b></div>`:''
 }
 if(!ligue.entries.length)return '';
 const n=ligue.entries.length-1,ready=archived9(),r=ligue.rows.find(my9);
 if(!n)return btn('me8',`${portrait(r.buddie)}<div><small>${escape9(bname(r.buddie))} · 6 étapes sur 6</small><b>✓ Partie validée</b><span>Voir mes résultats ›</span></div>`,'flat me8');
 if(n&&v9Suspense()&&screen==='hub')return btn('me8',`${portrait(r.buddie)}<div><small>Mode suspense</small><b>${soiree121.remaining()} duel${soiree121.remaining()!==1?'s':''} à voir</b><span>Verdicts masqués · Ma partie ›</span></div>`,'flat me8');
 return btn('me8',`${portrait(r.buddie)}<div><small>${ready?'Rang final':'Rang provisoire'}</small><b>${n?rang(r)+' / '+(n+1):ready?'Non classé':'Partie inscrite'}</b><span>${n?`${[[r.w,'victoire'],[r.d,'nul'],[r.l,'défaite']].filter(v=>v[0]).map(([a,b])=>a+' '+b+(a>1?'s':'')).join(' · ')}`:ready?'Aucune défaite':'En attente du 1er duel'}</span></div><div class="myPoints8"><b>${n?fmt(r.pts):'—'}<small> / 100</small></b><span>Ma partie ›</span></div>`,'flat me8')
}
function pager9(action,page,n,limit){
 const pages=Math.ceil(n/limit);
 return pages>1?`<div class="row page9">${page>0?btn(action+'-'+(page-1),'‹ Précédent','mini green'):'<span></span>'}<span>${page+1} / ${pages}</span>${page+1<pages?btn(action+'-'+(page+1),'Suivant ›','mini green'):'<span></span>'}</div>`:''
}
function suspenseButton9(){
 return btn('mask9',v9Suspense()?'Suspense actif · Voir les scores':'Cacher les résultats avant les duels','flat suspense9')
}
const pm9=n=>(n>0?'+':'')+fmt(n);
const revenge9=()=>v9Read('rematch',null);
function rivalHistory9(i){
 const e=ligue.entries[i],me=ligue.entries[0];if(!e||!i)return;
 const pin=revenge9(),history=(ligue.encounters||[]).filter(r=>r.id===e.id&&r.day<ligue.day).reverse();
 const m=Cup.match(me,e);
 const text=r=>soiree121.masked(r.day||ligue.day,e.id)?'Verdict masqué':(r.winner===0?'Nul':r.winner>0?'Victoire':'Défaite')+' · '+r.points.join(' – ');
 const rows=history.map(r=>btn('past9-'+ligue.history.findIndex(h=>h.day===r.day)+'-'+i,`<div><b>${date9(r.day)}</b><span>${text(r)}</span></div><strong>▶</strong>`,'choice')).join('');
 const pinned=pin?.id===e.id;
 sheet(escape9(alias9(e)),`<div class="v16menu v16rival"><div class="case"><div>${portrait(e.buddie)}</div><div><h3>${bname(e.buddie)}</h3><p>${pow(e.skill)}</p></div></div>
 ${btn('pin9-'+i,pinned?'Retirer la revanche':pin?'Changer de rival':'Ma revanche','wide')}
 <details><summary>À quoi sert la revanche ?</summary><p>${pinned?'Revanche demandée le '+date9(pin.day)+'. ':''}Épingle le prochain duel que vous jouerez tous les deux. Une rencontre par jour, sans point supplémentaire. Suivi sur cet appareil.</p></details>
 <h3>Vos duels</h3>${btn('watch-'+i,`<div><b>${date9(ligue.day)}</b><span>${text(m)}</span></div><strong>▶</strong>`,'choice')}${rows||'<p>Aucun autre duel en commun sur les sept derniers jours clos.</p>'}</div>`)
}
function rematchBanner9(){
 const pin=revenge9();if(!pin||archived9())return '';
 const last=(ligue.encounters||[]).find(r=>r.id===pin.id&&r.day>pin.day);
 const i=ligue.entries.findIndex(e=>e.id===pin.id);
 if(!last&&i>0&&pin.day<ligue.day)return '';
 const k=last?ligue.history.findIndex(h=>h.day===last.day):-1;
 return `<div class="pin9"><div><b>Revanche · ${i>0?escape9(alias9(ligue.entries[i])):'Adversaire épinglé'}</b><small>${last?'Jouée le '+date9(last.day):'Au prochain jour joué ensemble'}</small></div>${k>=0?btn('past9-'+k,'▶','mini'):''}${btn('unpin9','Retirer','mini green')}</div>`
}
function why10(m){
 const idx=m.tieIndex;
 const earlier=idx?m.sorted[0].slice(0,idx).map(n=>n+' partout').join(', ')+'. ':'';
 const label=['Note la plus faible','2ᵉ note','3ᵉ note','4ᵉ note'][idx];
 const [x,y]=m.sorted.map(a=>a[idx]);
 const [i,j]=m.totals.map(a=>a.map((v,k)=>({v,k})).sort((a,b)=>a.v-b.v)[idx].k);
 const same=i===j&&m.totals.every((a,k)=>a.filter(v=>v===(k?y:x)).length===1);
 const which=same?` · ${axes[i].toLowerCase()}`:'';
 return `${earlier}${label}${which} · <b>${x} contre ${y} crans</b>${same?' ('+unit(i,x)+' contre '+unit(j,y)+')':''}.`
}
const defis120=(function option130(src,make,combos){
 const D=make(KQ),cache=new Map(),storageFailure=new Set();
 let panel=null,frame=null,session=null,handler=null,defaultTab='daily';
 const available=()=>['hub','setup','ranks'].includes(screen)&&Number.isSafeInteger(ligue?.me?.id)&&ligue.me.id>0&&D.validDay(ligue.liveDay)&&!archived9();
 const active=()=>Boolean(panel?.open);
 const button=()=>available()?btn('solo120','Défi du jour · solo','wide green'):'';
 const clubButton=()=>available()?btn('soloClub130','Missions du Club · solo','mini green'):'';
 const key=id=>'kq.v9.'+id+'.defis130';
 function read(id){
  const mem=cache.get(id)||D.empty();
  try{
   const raw=localStorage.getItem(key(id));
   // Le dernier choix de l'écusson stocké prévaut sur le cache.
   return {state:raw?(storageFailure.has(id)?D.merge(JSON.parse(raw),mem):D.merge(mem,JSON.parse(raw))):mem,persistent:!storageFailure.has(id)}
  }catch{storageFailure.add(id);return {state:mem,persistent:false}}
 }
 function write(id,value){
  let persistent=true;
  const {state:prior}=read(id),state=D.merge(prior,value);
  try{localStorage.setItem(key(id),JSON.stringify(state));storageFailure.delete(id)}catch{persistent=false;storageFailure.add(id)}
  cache.set(id,state);return {state,persistent}
 }
 function send(type,extra={}){
  if(!session||!frame?.contentWindow)return;
  frame.contentWindow.postMessage({type:'kq-defis130/'+type,nonce:session.nonce,...extra},'*')
 }
 function snapshot(type='state',extra={}){
  const {state,persistent}=read(session.id);
  send(type,{day:session.day,state,persistent,tab:defaultTab,...extra})
 }
 function cleanup(){
  if(handler)window.removeEventListener('message',handler);
  handler=null;session=null;
  if(panel){panel.remove();panel=null;frame=null;}
  const focus=app.querySelector('[data-act="solo120"],[data-act="soloClub130"]');focus?.focus({preventScroll:true});
  if(ligue&&onBoard91())tick9()
 }
 function open(tab='daily'){
  if(!available()||active())return;
  defaultTab=tab==='missions'?'missions':'daily';
  const nonceBytes=new Uint32Array(4);crypto.getRandomValues(nonceBytes);
  session={id:ligue.me.id,day:ligue.liveDay,nonce:[...nonceBytes].map(x=>x.toString(16)).join('-')};
  panel=document.createElement('dialog');panel.id='solo120';panel.setAttribute('aria-label','Défis et missions solo hors championnat');
  panel.style.cssText='position:fixed;inset:0;width:100%;height:100%;height:100dvh;max-height:none;max-width:none;box-sizing:border-box;margin:0;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left);border:0;border-radius:0;background:#092a26;overflow:hidden';
  const shell=document.createElement('div'),back=document.createElement('button');frame=document.createElement('iframe');
  shell.style.cssText='display:grid;grid-template-rows:48px minmax(0,1fr);height:100%;width:100%;justify-items:center';
  back.type='button';back.textContent='‹ Retour à l’Arène';back.autofocus=true;
  back.style.cssText='min-height:44px;align-self:center;max-width:95%;border-radius:8px;padding:4px 20px;font:bold 16px system-ui;color:#092a26;background:#ffdd85';
  back.addEventListener('click',()=>{if(opening91()==='defi')location.assign(home9);else panel?.close()});
  frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';frame.title='Défis et missions solo';
  frame.style.cssText='width:100%;height:100%;border:0;min-width:0;min-height:0';
  handler=e=>{
   // L'origine opaque attendue est "null". En plus, vérifier exactement
   // la fenêtre d'enfant, le nonce, la session courante et les données.
   if(!active()||!session||e.source!==frame?.contentWindow||e.origin!=='null'||!e.data||typeof e.data!=='object')return;
   if(ligue?.me?.id!==session.id||ligue?.liveDay!==session.day){panel.close();return}
   const x=e.data;
   if(x.type==='kq-defis130/ready'){snapshot('init');return}
   if(x.nonce!==session.nonce)return;
   const {state}=read(session.id);
   try{
    if(x.type==='kq-defis130/guided'&&D.guided(x.index,x.actions,combos)){
     const next=D.normalize(state);next.guided=[...new Set([...next.guided,x.index])].sort();
     write(session.id,next);snapshot();
    }else if(x.type==='kq-defis130/daily'){
     const award=D.awardDaily(state,session.day,x.action);
     if(award.result.won)write(session.id,award.state);
     snapshot('result',{result:award.result,newMedal:award.newMedal});
    }else if(x.type==='kq-defis130/equip'&&typeof x.active==='boolean'){
     write(session.id,D.equip(state,x.active));snapshot();
    }
   }catch{send('failure',{message:'Ce geste n’a pas pu être vérifié. Réessaie.'})}
  };
  window.addEventListener('message',handler);
  frame.src=src; shell.append(back,frame);panel.append(shell);
  panel.addEventListener('close',cleanup,{once:true});document.body.append(panel);panel.showModal()
 }
 return {button,clubButton,active,open}
})("./defis-32f4ff92e95f.html",function dailyFactory(KQ) {
 const version=1, ids=[34,36,32,41], empty=()=>({version,guided:[],days:{},equipped:false});
 const validDay=day=>typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&Number.isFinite(Date.parse(day+'T00:00:00Z'))&&new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day;
 const number=day=>Math.floor(Date.parse(day+'T00:00:00Z')/864e5);
 const week=day=>new Date((number(day)-(new Date(day+'T00:00:00Z').getUTCDay()+6)%7)*864e5).toISOString().slice(0,10);
 const seedOf=day=>Math.imul(number(day),2654435761)>>>0;
 const themes=[
  {name:'Sauve ta récolte avec un seul jeton',desc:'Ne perds aucun gramme. Le grand dé, le Molosse ou le pouvoir peuvent faire la différence.',id:34,buddy:4,axis:null,bonus:0},
  {name:'Une récolte impeccable',desc:'Évite le vol et gagne au moins deux crans de Visuel par effet, pas seulement par les dés.',id:36,buddy:4,axis:2,bonus:2},
  {name:'Protège les précieux détails',desc:'Évite le vol et gagne au moins trois crans de Cannabinoïdes par effet.',id:32,buddy:9,axis:1,bonus:3}
 ];
 const tactic=o=>o.shield?'Bouclier':o.id===34||o.extra===34?'Molosse':'Grand dé';
 function qualifies(theme,o){
  return !!o&&o.loss===0&&(theme.axis===null||o.bonus[theme.axis]>=theme.bonus)
 }
 const cache=new Map();
 function dayChallenge(day){
  if(!validDay(day))throw Error('Jour de championnat invalide');
  if(cache.has(day))return structuredClone(cache.get(day));
  const theme=themes[(number(day)%themes.length+themes.length)%themes.length];
  const deck=[13,39,15,26,theme.id,42];
  for(let offset=0;offset<100;offset++){
   const seed=(seedOf(day)+offset)>>>0;
   let g=KQ.game(seed,deck,deck,theme.buddy,theme.buddy);
   // Quatre tours réellement résolus. Le joueur a dépensé deux jetons,
   // sans pouvoir; les ressources prêtées sont celles de la seule partie solo.
   for(let at=0;at<4;at++){
    const choices=KQ.options(g,0).filter(o=>o.boost===-1);
    const paid=choices.filter(o=>o.id);
    const possible=g.tokens[0]>1&&paid.length?paid:choices.filter(o=>o.id===0);
    const one=possible[(seed+at)%possible.length];
    const other=KQ.options(g,1).find(o=>o.id===0&&o.boost===-1);
    if(!one||!other)break;
    g=KQ.resolve(g,{...one,aim:0},{...other,aim:0});
   }
   if(g.at!==4||g.tokens[0]!==1||g.spent[0])continue;
   const legal=KQ.options(g,0),wins=legal.filter(o=>qualifies(theme,o));
   const tactics=[...new Set(wins.map(tactic))];
   if(tactics.length<2)continue;
   const result={day,version,theme,seed,g,deck,roll:g.rolls[g.at].slice(),tactics,wins:wins.length};
   if(cache.size>80)cache.delete(cache.keys().next().value);
   cache.set(day,result);return structuredClone(result)
  }
  throw Error('Aucun scénario valide pour la journée')
 }
 function evaluate(day,action){
  const c=dayChallenge(day),g=c.g;
  const {dice,id,boost}=action??{};
  if(!Array.isArray(dice)||dice.length!==4||!dice.every(x=>Number.isInteger(x)&&x>=0&&x<=6)||
   [...dice].sort((a,b)=>a-b).join(',')!==[0,...c.roll].sort((a,b)=>a-b).join(',')||
   !Number.isInteger(id)||!Number.isInteger(boost))return {legal:false,won:false,reason:'Place chacun des trois dés une seule fois.'};
  if(id!==0&&id!==KQ.legal(g,0))return {legal:false,won:false,reason:'Cette Botte n’est pas disponible pour ce tour.'};
  if(boost!==-1&&!KQ.moves(g,0,dice).includes(boost))return {legal:false,won:false,reason:'Le pouvoir ne peut pas s’activer avec ce placement. '+KQ.skill[KQ.signature(c.theme.buddy)][1]};
  let o;
  try{o=KQ.lock(g,0,dice,id,boost)}catch{return {legal:false,won:false,reason:id?'Ce placement ou cette combinaison ne permet pas la Botte : '+KQ.C[id][1]:'Le pouvoir ne remplit pas sa condition avec ces dés.'}}
  const won=qualifies(c.theme,o);
  const reason=won?'Objectif atteint. Aucun gramme perdu.':o.loss>0?'Le vol retire '+o.loss*5+' g. Préserve la récolte.':'Effet insuffisant : '+(o.bonus[c.theme.axis]??0)+' / '+c.theme.bonus+' crans demandés.';
  return {legal:true,won,reason,tactic:tactic(o),op:o,buddy:c.theme.buddy}
 }
 function guided(i,actions,combos){
  if(![0,1,2].includes(i)||!Array.isArray(actions)||actions.length!==(i===0?2:1)||typeof combos!=='function')return false;
  const deck=[13,39,15,26,32,40],buddy=[0,9,14][i],at0=[0,4,1][i],seed=[682,682,17][i];
  const g=KQ.game(seed,deck,deck,buddy,buddy);g.at=at0;
  if(i===1)g.totals[0][3]=10;
  const h=Array(g.at).fill(null);
  try{
   for(const a of actions){
    if(!Array.isArray(a?.dice)||[...a.dice].sort((a,b)=>a-b).join(',')!==[0,...g.rolls[g.at]].sort((a,b)=>a-b).join(',')||
     a.id!==deck[g.at]||!Number.isInteger(a.boost))return false;
    const o=KQ.lock(g,0,a.dice,a.id,a.boost);
    h.push(o);
    if(o.loss)return false;
    g.at++;g.totals[0]=o.total.slice();g.tokens[0]--;g.spent[0]||=o.boost!==-1;
   }
   return combos(KQ,h,g.skills[0]).some(e=>e.at===g.at-1&&e.key===['serie','double','declic'][i]);
  }catch{return false}
 }
 function normalize(raw){
  const s=empty();
  if(!raw||raw.version!==version)return s;
  if(Array.isArray(raw.guided))s.guided=[...new Set(raw.guided.filter(x=>[0,1,2].includes(x)))].sort();
  if(raw.days&&typeof raw.days==='object')for(const [d,rec] of Object.entries(raw.days)){
   if(!validDay(d)||!rec||!Number.isInteger(rec.buddy)||rec.buddy<1||rec.buddy>52||
     !Array.isArray(rec.cards)||rec.cards.some(x=>!ids.includes(x)))continue;
   const tactics=[...new Set((Array.isArray(rec.tactics)?rec.tactics:[rec.tactic]).filter(t=>['Grand dé','Molosse','Bouclier'].includes(t)))];if(!tactics.length)continue;
   // Ces acquis sont exclusivement cosmétiques et locaux. Pas de preuve
   // fournie par le client au championnat.
   s.days[d]={buddy:rec.buddy,cards:[...new Set(rec.cards)],tactics,usedPower:rec.usedPower===true};
  }
  s.equipped=raw.equipped===true&&unlock(s);
  return s
 }
 function merge(a,b){
  a=normalize(a);b=normalize(b);
  const days={...a.days};
  for(const [d,rec] of Object.entries(b.days)){const prior=days[d];days[d]=prior?{buddy:rec.buddy,cards:[...new Set([...prior.cards,...rec.cards])],tactics:[...new Set([...prior.tactics,...rec.tactics])],usedPower:prior.usedPower||rec.usedPower}:rec}
  return {...a,guided:[...new Set([...a.guided,...b.guided])].sort(),days,equipped:b.equipped}
 }
 const unlock=s=>s.guided.length>=3||Object.keys(s.days).length>=3;
 function awardDaily(raw,day,action){
  const s=normalize(raw),r=evaluate(day,action);
  if(!r.won)return {state:s,result:r,newMedal:false};
  const newMedal=!s.days[day];
  const prior=s.days[day];
  s.days[day]={buddy:r.buddy,cards:[...new Set([...(prior?.cards||[]),...[r.op.id,r.op.extra].filter(Boolean)])],tactics:[...new Set([...(prior?.tactics||[]),r.tactic])],usedPower:prior?.usedPower===true||r.op.boost!==-1};
  return {state:s,result:r,newMedal}
 }
 function summary(raw,day){
  const s=normalize(raw),today=s.days[day],wk=week(day),weekDays=Object.keys(s.days).filter(x=>x>=wk&&x<=day),cards={},buddies={};
  for(const rec of Object.values(s.days)){
   for(const id of rec.cards)cards[id]=(cards[id]||0)+1;
   buddies[rec.buddy]=(buddies[rec.buddy]||0)+Number(rec.usedPower);
  }
  const themes2=['Récolte intacte','Récolte impeccable','Détails précieux'];
  const themes3=['Trouve une seconde protection','Change de tactique','Explore un autre geste'];
  const rotation=(number(day)%3+3)%3;
  const weeklyGoal=2+(Math.floor(number(wk)/7)%2+2)%2;
  return {today:!!today,tactics:today?.tactics||[],guided:s.guided,days:Object.keys(s.days).length,week:wk,weekDays:weekDays.length,
   cards,buddies,unlocked:unlock(s),equipped:s.equipped,
   missions:[
    {title:themes2[rotation],desc:'Réussis le défi du jour (matériel prêté).',current:Number(!!today),goal:1},
    {title:themes3[rotation],desc:'Réussis le défi du jour avec deux tactiques distinctes. Les mêmes gestes ne comptent pas deux fois.',current:Math.min(2,today?.tactics.length||0),goal:2},
    {title:weeklyGoal===2?'Deux jours de maîtrise':'Trois jours de maîtrise',desc:'Réussis des défis sur '+weeklyGoal+' jours distincts cette semaine civile.',current:Math.min(weeklyGoal,weekDays.length),goal:weeklyGoal}
   ]}
 }
 function equip(raw,active){const s=normalize(raw);if(active===true&&!unlock(s))return s;s.equipped=active===true;return s}
 return {version,empty,validDay,dayChallenge,evaluate,guided,normalize,merge,awardDaily,summary,equip}
},function combos120(KQ, history, skill) {
  if (!Array.isArray(history) || !KQ?.C || !KQ.stages) return [];
  const events = [];
  const vector = v => Array.isArray(v) && v.length === 4 &&
    [0, 1, 2, 3].every(i => Number.isInteger(v[i]));
  const faces = v => vector(v) && v.every(x => x >= 0 && x <= 6);
  const same = (v, w) => v.every((x, i) => x === w[i]);

  // Déclic exige que la Botte échoue, à placement et attaque identiques,
  // sans le pouvoir. Le championnat arbitre la frappe APRÈS les cartes.
  // En duel local, la frappe affecte les faces AVANT les cartes. En cas
  // d'ambiguïté sur la cible ou la relance, exiger la preuve pour tous
  // les scénarios compatibles avec les faces et la perte observées.
  function unlocked(o, at, id) {
    if (skill < 1 || skill > 5 || !Number.isInteger(skill)) return false;
    const prior = history[at - 1], saved = skill === 5;
    const choice = saved ? prior : o;
    if (!faces(choice?.dice) || !(choice.boost > 0) || !choice.dice.includes(choice.boost)) return false;
    const b = choice.boost, copy = Math.min(4, b);
    if (saved && (o.boost !== -1 || prior.save !== copy)) return false;
    const index = o.dice.indexOf(skill >= 4 ? 0 : b);
    if (index < 0) return false;
    const values = skill === 1 ? [4, 5, 6] : skill === 2 ? [7 - b] :
      skill === 3 ? [Math.min(6, b + 4)] : [copy];
    const localHit = at === 3 && !Number.isInteger(o.target);
    const targets = localHit ? [-1, 0, 1, 2] : [-1];
    const strike = (v, j) => {
      const hit = j < 0 ? 0 : Math.max(0, Math.min(2, v[j] - 1));
      if (hit) v[j] -= hit;
      return hit;
    };
    let proven = false;
    for (const x of values) for (const j of targets) {
      const after = o.dice.slice();
      after[index] = x;
      const hit = strike(after, j);
      if ((localHit && hit !== o.hit) || !same(after, o.faces)) continue;
      const before = o.dice.slice();
      strike(before, j);
      if (KQ.C[id][2](before)) return false;
      proven = true;
    }
    return proven;
  }

  function describe(key, at, ids, parts) {
    let axis = -1, amount = 0;
    for (let j = 0; j < 4; j++) {
      if (key === 'serie' && !parts.every(p => p[j] > 0)) continue;
      const sum = parts.reduce((s, p) => s + p[j], 0);
      if (sum > amount) { axis = j; amount = sum; }
    }
    return axis < 0 ? null : {key, at, ids, axis, amount, parts};
  }

  let last = null, paid = 0, spent = false;
  for (let at = 0; at < Math.min(6, history.length); at++) {
    const o = history[at], previous = last;
    last = null;
    if (!o) continue;
    if (o.boost !== -1) {
      if (spent || !Number.isInteger(o.boost) || o.boost < 0) continue;
      spent = true;
    }
    if (o.id && ++paid > (at < 4 ? 2 : 3)) continue;
    const ids = [o.id, o.extra].filter(Boolean);
    if (!ids.length || new Set(ids).size !== ids.length ||
        !ids.every(n => KQ.stages[at]?.[1]?.includes(n) && KQ.C[n]?.[2]) ||
        !faces(o.dice) || !faces(o.faces) || !vector(o.bonus)) continue;
    if (o.extra && (skill !== 7 || o.boost !== o.extra)) continue;
    if (ids.includes(34) && (o.shield || !(o.danger > 0) || o.loss !== 0)) continue;
    const parts = ids.map(n => KQ.C[n][2](o.faces));
    if (!parts.every(vector)) continue;
    // Le Bouclier peut figurer dans le bonus officiel, jamais dans
    // la somme annoncée pour les cartes.
    const residual = o.bonus.map((v, j) => v - parts.reduce((s, p) => s + p[j], 0));
    const nonzero = residual.filter(Boolean);
    if (nonzero.length && !(o.shield && skill === 6 && nonzero.length === 1 &&
        nonzero[0] === KQ.shieldBonus)) continue;
    let event;
    if (ids.length === 2) {
      event = describe('double', at, ids, parts);
    } else {
      if (unlocked(o, at, ids[0])) event = describe('declic', at, ids, parts);
      if (!event && previous) event = describe('serie', at,
        previous.ids.concat(ids), previous.parts.concat(parts));
      last = {ids, parts};
    }
    if (event) events.push(event);
  }
  return events;
});
function results9(){
 const n=ligue.entries.length-1,closed=archived9(),pin=revenge9();
 const top=(v9Suspense()?'':suspenseButton9())+rematchBanner9();
 if(!n)return `<div class="wait8 waiting10"><b>${closed?'Aucun adversaire ce jour-là':'En attente du premier adversaire'}</b>
 ${closed?'Tu étais seul à la clôture. Aucune défaite.':`<p>Tu peux fermer le jeu. Reviens dans Mes duels pour retrouver tes rencontres.</p><p class="foot10">Sans adversaire à 21 h, tu ne perds aucun point.</p>`}
 </div><div class="next10">${btn('free','Jouer en entraînement','mini green')}<small>Ton résultat classé reste intact.</small>
 <div>${btn('home','Mon deck','mini paperbtn')}${closed?'':btn('copy9','Copier le lien','mini green')}</div></div>`;
 const me=ligue.entries[0];
 const isRematch=e=>e.id===pin?.id&&ligue.day>pin.day&&!(ligue.encounters||[]).some(h=>h.id===e.id&&h.day>pin.day&&h.day<ligue.day);
 const all=ligue.entries.map((e,i)=>({e,i})).slice(1).reverse().sort((x,y)=>Number(isRematch(y.e))-Number(isRematch(x.e)));
 const pairs=all.slice(page9*6,page9*6+6).map(({e,i})=>({e,i,m:Cup.match(me,e)}));
 return top+`<div class="duels8">${pairs.map(({m,e,i})=>{
  const rem=isRematch(e),masked=soiree121.masked(ligue.day,e.id);
  const tie=m.winner&&!m.verdict;
  const verdict=masked?'Résultat masqué':!m.winner?'Match nul':(m.winner>0?'Victoire':'Défaite')+(tie?' au départage':'');
  const detail=masked?'Découvre le résultat pendant le duel.':tie?why10(m):!m.winner?(m.a.edition===8?'Les deux minimums sont égaux.':'Les quatre notes triées sont identiques.'):`${m.winner>0?'Tu remportes':'Ton rival remporte'} ${m.signs.flatMap((sign,k)=>sign===m.winner?[['les terpènes','les cannabinoïdes','le visuel','le rendement'][k]]:[]).join(', ').replace(/, ([^,]+)$/,' et $1')}.`;
  return `<article class="match10${rem?' revanche9':''}">
  <div class="head10">${portrait(e.buddie)}<div><small>${rem?'★ Revanche · ':''}${escape9(alias9(e))}</small><strong class="${masked?'':m.winner>0?'win10':m.winner<0?'lose10':''}">${verdict}</strong></div>
  ${masked?'':`<span class="score10">${m.points.join(' – ')}<small>critères</small></span>`}</div>
  <div class="acts10">${btn('watch-'+i,'▶ Voir le duel','mini')}${btn('rival9-'+i,'Rival et revanche','mini green')}</div>${masked?'':'<details><summary>Détails du duel</summary><p>'+detail+'</p></details>'}</article>`
 }).join('')}
 ${pager9('page9',page9,n,6)}</div>`
}
let divisionFilter9=0;
const divisionOf9=r=>ligue.league?.d1.includes(r.id)?1:ligue.league?.d2.includes(r.id)?2:0;
function divisionPanel91(){
 const l=ligue.league||{},div=divisionOf9(ligue.me);
 const progress=Math.min(3,l.progress||0),qualified=l.qualified||0;
 const name=l.open?'Ligue ouverte':div?'Division '+div:'En qualification';
 const moved=l.promoted?.includes(ligue.me.id)?'Tu montes en D1 !':l.relegated?.includes(ligue.me.id)?'Tu passes en D2.':'';
 const today=ligue.entries.length?ligue.entries.length-1:null;
 return `<section class="division91">
 <div class="leagueTitle91">${trophy8}<div><small>Championnat des dés</small><h2>${name}</h2></div></div>
 ${moved?`<p class="move91">${moved}</p>`:''}
 <div class="progress91"><b>Ta qualification</b><strong>${progress} / 3 jours</strong></div>
 <div class="steps91" aria-hidden="true">${[0,1,2].map(n=>`<i class="${n<progress?'done':''}"></i>`).join('')}</div>
 <p>${progress===3?'Tu es qualifié pour le prochain calcul.':'Affronte au moins 3 adversaires par jour sur 3 journées, du lundi au dimanche.'}</p>
 ${!archived9()&&today!==null?`<p class="today91">${today>=3?'Tes duels du jour compteront à 21 h.':`Aujourd’hui · ${today} / 3 adversaires`}</p>`:''}
 <div class="progress91"><b>Joueurs qualifiés</b><strong>${qualified} / 12 min.</strong></div>
 <p>Chaque dimanche à 21 h, heure de Paris, les divisions sont calculées dès 12 qualifiés.</p>
 <details><summary>Comment monter en D1 ?</summary>
 <p>À la première ouverture, la moitié haute du classement entre en D1. Ensuite, le premier de D2 peut remplacer le dernier de D1 s’il le dépasse. Aucun échange en cas d’égalité à la frontière. Les places vacantes sont attribuées au classement.</p>
 <p>Les duels restent communs à tous les joueurs.</p></details>
 ${l.day?`<p class="foot10">Dernier calcul le ${date9(l.day)} · ${l.eligible} qualifiés. ${l.tied?'Égalité à la frontière.':''}</p>`:''}
 </section>`
}
function divisionInfo9(){
 sheet('Ma division',(soiree121.weekly()?soiree121.veil('week'):divisionPanel91())+btn('close','Compris','wide'))
}
function beforeScore91(){
 const at=ligue.game?.at;
 const progress=at===undefined?'Ta partie du jour':`${at} / 6 étapes validées`;
 return `<div class="waiting10 wait8"><b>${progress}</b><p>${screen==='hub'?'Tes duels se lanceront automatiquement après le séchage.':'Termine tes six étapes pour voir les scores du jour. Tous les joueurs reçoivent les mêmes dés.'}</p>
 ${btn(ligue.game?'resume91':'prepDay91',ligue.game?'Reprendre ma partie':'Préparer ma partie','wide')}
 <p class="foot10">La semaine et ta division sont déjà accessibles.</p></div>`
}
function rankBoard9(){
 if(weekView?soiree121.weekly():v9Suspense()&&ligue.entries.length>1)return soiree121.veil(weekView?'week':'day');
 if(!weekView&&!ligue.entries.length)return beforeScore91();
 if(!weekView&&ligue.entries.length===1)return `<div class="waiting10 wait8"><b>${archived9()?'Journée sans adversaire':'En attente du premier adversaire'}</b><p>${archived9()?'Aucune défaite pour cette journée.':'Ton rang apparaîtra dès qu’un autre joueur terminera sa partie. Tu peux quitter le jeu.'}</p>${archived9()?'':btn('copy9','Copier le lien du championnat','wide green')}</div>`;
 const league=ligue.league;
 const active=league&&!league.open;
 const list0=weekView?ligue.weekly:ligue.rows;
 const list=active&&divisionFilter9?list0.filter(r=>divisionOf9(r)===divisionFilter9):list0;
 const own=list.find(my9),page=list.slice(tablePage9*8,tablePage9*8+8),visibleRows=own&&!page.includes(own)?[...page,own]:page;
 const detailed=r=>weekView?r.best.map(v=>fmt(v)).join(' + '):`${r.w} · ${r.d} · ${r.l}`;
 const detail=r=>`${detailed(r)}${weekView||r.edition===9?`<small>Bilan ${pm9(weekView?r.average:r.balance)}</small>`:''}`;
 const division=r=>{const d=divisionOf9(r);return d?'D'+d:'Qualif.'};
 return `<div class="classe8">${suiviRang116.button()}
 ${weekView?'<div class="weekly91">Tes 5 meilleurs scores sur les 7 dernières journées closes. La journée en cours comptera à 21 h.</div>':''}
 ${active?`<div class="period8">${['Tous','D1','D2'].map((s,i)=>`<button type="button" data-act="div9-${i}" aria-pressed="${divisionFilter9===i}" class="mini ${divisionFilter9===i?'paperbtn':'green'}">${s}</button>`).join('')}</div>`:''}
 ${list.length?`<div class="r8 head8"><span>Rang</span><span>Joueur</span><span>${weekView?'Jours retenus':'V · N · D'}</span><span>Sur ${weekView?'500':'100'}</span></div>${visibleRows.map(r=>`<div class="r8 ${my9(r)?'own8':''}"><strong>${rang(r)}</strong><div>${portrait(r.buddie)}<b>${escape9(alias9(r))}${active?'<small>'+division(r)+'</small>':''}</b></div><span>${detail(r)}</span><strong>${r.pts==null?'—':fmt(r.pts)}</strong></div>`).join('')}`:''}
 ${pager9('table9',tablePage9,list.length,8)}<p class="note8">${weekView?list.length?'Le bilan moyen départage les scores égaux.':list0.length?'Aucun score pour cette division.':'Aucune journée classée pour le moment.':list0.length<2?'Aucun classement sans adversaire.':(archived9()?'Définitif':'Provisoire')+' · Victoires, nuls et défaites. Bilan des critères gagnés moins perdus.'}${active&&divisionFilter9?' Rang général affiché.':''}</p>
 ${!list.length&&weekView&&!list0.length?'<p class="empty91">Après ton premier duel, ton score rejoindra le tableau à la clôture.</p>':''}
 ${!weekView&&list0.length>2?btn('all8','Replays entre adversaires','wide paperbtn'):''}</div>`
}
function others8(i){
 if(v9Suspense()){sheet('Résultats masqués',soiree121.veil());return;}
 const a=ligue.entries;
 if(!i)return sheet('Les autres duels','<p>Choisis un joueur pour revoir ses duels.</p>'+a.slice(1).map((e,j)=>btn(`all8-${j+1}`,`${portrait(e.buddie)}<div><b>${escape9(e.name)}</b><span>${pow(e.skill)}</span></div><strong>›</strong>`,'choice')).join(''));
 const e=a[i];
 sheet(escape9(e.name),btn('all8','Changer de joueur','wide green')+a.map((b,j)=>{
  if(!j||i===j)return '';
  const m=Cup.match(e,b);
  return btn(`watch-${i}-${j}`,`<div><b>vs ${escape9(alias9(b))}</b><span>${v9Suspense()?'Résultat masqué':m.points.join(' – ')+' · '+(m.winner?escape9(alias9(m.winner>0?e:b))+' gagne'+(!m.verdict?' au départage':''):'Match nul')}</span></div><strong>▶</strong>`,'choice')
 }).join(''))
}
function hub(){
 switch91('duels')
}
function boardNav91(){
 const selected=view91();
 const count=Math.max(0,ligue.entries.length-1);
 const items=[['semaine','week8','Sur 7 jours','Classement de la semaine'],['classement','day8',archived9()?date9(ligue.day):'Aujourd’hui','Classement du jour'],['duels','hub','Duels'+(count?' · '+count:''),'Mes duels'+(count?' · '+count:'')],['division','divisionInfo','Division','Ma division']];
 return `<nav class="tabs8 nav91" data-primary-ranking aria-label="Navigation du championnat">${items.slice(0,2).map(([v,id,label,full])=>`<button type="button" class="mini ${v===selected?'':'green'}" aria-label="${full}" aria-pressed="${v===selected}" data-act="${id}">${label}</button>`).join('')}</nav>`
}
function board8(reset=true){
 const content=screen==='division'?(soiree121.weekly()?soiree121.veil('week'):divisionPanel91()):screen==='ranks'?rankBoard9():ligue.entries.length?soiree121.card()+results9():defis120.button()+beforeScore91();
 const heading=screen==='division'?'Ma division':screen==='hub'?'Mes duels':weekView?'Classement · Sur 7 jours':'Classement · Aujourd’hui';
 paint(`<section class="league8 v16league">
 <header class="row v16leagueHead"><div><div class="eyebrow">Arène · ${date9(ligue.day)} · ${archived9()?'Archives':'Journée en cours'}</div><h1 tabindex="-1">${heading}</h1></div>${btn('exit9','Retour à l’Arène','mini paperbtn')}</header>
 ${boardNav91()}<div class="side8 v16summary">${player9()}${clock9()}</div>
 <div class="playing8">${screen==='hub'?soiree121.archive():''}${content}</div>
 <div class="v16extras"><div class="v16seasonSlot"></div><details class="v16more"><summary>Autres options</summary><div class="v16moreActions">${btn('hub','Mes duels','mini green')}${btn('divisionInfo','Ma division','mini paperbtn')}${btn('leagueMenu','Menu de l’Arène','mini green')}${club115.button()}${btn('scoring','Les règles','mini green')}${btn('archives','Mes journées','mini green')}${btn('exit9','Retour à l’arène','mini paperbtn')}</div></details></div></section>`,reset);
 tick9()
}
function leaveReplay(){
 stopReplay();if(returnWeekAfterReplay9){returnWeekAfterReplay9=false;return load9('','semaine')}screen=watchFrom9?'ranks':'hub';board8();if(!archived9())poll9()
}
function replayOf(i,j){
 const a=ligue.entries[Number.isInteger(j)?i:0],b=ligue.entries[Number.isInteger(j)?j:i];

 if(!a||!b||a.id===b.id||![a,b].every(e=>Number.isSafeInteger(e.id)&&e.id>0&&e.plays?.length===6)||
   a.edition!==b.edition||a.seed!==undefined||b.seed!==undefined||
   a.plays.some((o,t)=>o.dice.slice().sort().join()!==b.plays[t].dice.slice().sort().join()))return;
 soiree121.view();watchFrom9=Number.isInteger(j);clearTimeout(next9);openReplay(Cup.match(list9(a),list9(b)))
}
function archives(){
 sheet('Mes journées',`<div class="v16menu"><p>Les sept derniers jours clos sur ton compte.</p>`+ligue.history.map((d,i)=>btn('jour-'+i,`<div><b>Championnat du ${date9(d.day)}</b><span>${soiree121.protectedDay(d.day)?'Ouvrir la journée':d.rank?rang(d)+' · '+fmt(d.pts)+' pts':'Sans adversaire'}</span></div><strong>›</strong>`,'choice')).join('')+(ligue.history.length?'':'<p>Aucune journée terminée pour le moment.</p>')+btn('return8','Journée en cours','wide green')+'</div>')
}
async function copy9(){
 const url=new URL(public9,location.origin).href;
 try{await navigator.clipboard.writeText(url);sheet('Lien copié','<p>Partage-le avec les autres joueurs de Kanab Quest. Chacun se connectera avec son propre compte.</p>'+btn('close','Compris','wide'))}
 catch{sheet('Lien du championnat',`<p>Copie ce lien pour les autres joueurs.</p><input readonly aria-label="Adresse du championnat" value="${escape9(url)}">`)}
}
function leagueAction(a,i,v){
 if(soiree121.action(a,i))return true;
 if(a==='solo120'||a==='soloClub130'){defis120.open(a==='soloClub130'?'missions':'daily');return true}
 if(a==='move116'){void suiviRang116.open();return true}
 if(a==='club115'||a==='clubReveal115'){void club115.open(a==='clubReveal115');return true}
 switch(a){
  case 'mask9':if(v9Suspense())soiree121.change(false);else {suspenseChoice9=!soiree121.pref();v9Write('suspense',suspenseChoice9)}if(onBoard91())board8(false);break;
  case 'divisionInfo':switch91('division',false);break;
  case 'divisionGuide':divisionInfo9();break;
  case 'scores91':load9('','semaine');break;
  case 'resume91':load9('','reprise');break;
  case 'prepDay91':load9('','preparation');break;
  case 'div9':divisionFilter9=i;tablePage9=0;board8(false);break;
  case 'rival9':rivalHistory9(i);break;
  case 'pin9':{
   const rival=ligue.entries[i];if(!rival||!i)break;
   const remove=revenge9()?.id===rival.id;
   const ok=v9Write('rematch',remove?null:{id:rival.id,day:ligue.liveDay});
   if(ok){board8(false);say(remove?'Revanche retirée':'Revanche épinglée')}
   else sheet('Stockage indisponible','<p>Autorise le stockage du navigateur pour mémoriser ton rival.</p>');
   break
  }
  case 'unpin9':v9Write('rematch',null);board8(false);break;
  case 'past9':if(ligue.history[i])load9(ligue.history[i].day,ligue.entries[v]?.id??revenge9()?.id);break;
  case 'menu':
   if(!g?.cup)return false;
   sheet('Partie en cours',`<p>Les étapes validées et toute relance sont enregistrées sur ton compte. Reviens avant 21 h, heure de Paris.</p>${btn('close','Continuer','wide')}${btn('help','Règles','wide paperbtn')}${btn('motionMenu141','Animations · '+motionLabel141(),'wide paperbtn')}${g.log.length&&!g.cup?btn('history','Étapes jouées','wide paperbtn'):''}${btn('home','Mon deck','wide green')}${btn('exit9','Retour au jeu','wide green')}`);break;
  case 'cupHelp':cupHelp();break;
  case 'cup':beginCup();break;

  case 'free':sheet('Jouer hors classement',`<div class="v16menu"><p>Choisis un mode. Aucun de ces duels ne compte pour le classement.</p>${btn('solo','<span><b>Contre l’ordinateur</b><small>Entraîne-toi à ton rythme.</small></span><strong aria-hidden="true">›</strong>','v16modeChoice')}${btn('duo','<span><b>Duel 1 contre 1</b><small>Deux joueurs, le même téléphone à tour de rôle.</small></span><strong aria-hidden="true">›</strong>','v16modeChoice')}${btn('badgeStart9-'+buddies[0]+'-'+skills[0],'<span><b>Défi du Buddie</b><small>Essaie son pouvoir hors championnat.</small></span><strong aria-hidden="true">›</strong>','v16modeChoice')}</div>`);break;
  case 'packs10':location.assign('/kanab-quest/bottes-v10/index.html');break;
  case 'album10':location.assign('/kanab-quest/bottes-v10/index.html?vue=album');break;
  case 'leagueMenu':sheet('Championnat',`<div class="v16menu">${btn('close','Continuer','wide')}<section class="v16menuGroup"><h3>Jouer et progresser</h3>${btn('scores91','Classement','wide green')}${btn('archives','Mes journées','wide paperbtn')}${btn('seasonMenu16','Ma saison et missions','wide green')}${defis120.clubButton()}${club115.button()}${packBtn10('wide green')}${screen!=='setup'?btn('home','Mon deck','wide green')+btn('free','Entraînement','wide green'):''}</section><details><summary>Résultats et suspense</summary><section class="v16menuGroup">${btn('mask9',v9Suspense()?'Afficher les résultats sans le duel':'Suspense de la journée','wide paperbtn')}${btn('maskPref121',soiree121.pref()?'Désactiver le suspense futur':'Activer le suspense futur','wide green')}${btn('copy9','Copier le lien du championnat','wide green')}</section></details><details><summary>Règles et divisions</summary><section class="v16menuGroup">${btn('cupHelp','Règles du championnat','wide paperbtn')}${btn('divisionGuide','Règles des divisions','wide paperbtn')}</section></details>${btn('exit9','Retour au jeu','wide green')}</div>`);break;
  case 'seasonMenu16':if(modal.open)modal.close();if(!window.Saison15?.open('saison'))sheet('Ma saison','<p>La saison n’est pas encore disponible.</p>'+btn('close','Retour','wide'));break;
  case 'copy9':copy9();break;
  case 'exit9':location.assign(home9);break;
  case 'login9':location.assign('/compte/connexion?next='+encodeURIComponent(public9+(entryViews91.includes(opening91())?'?'+new URLSearchParams(location.search).toString():'')));break;
  case 'tie':sheet('Le départage',`<p>${tieHelp9()}</p><div class="legend">${preview().total.map((x,j)=>`<span class="c${j}">${axes[j]} <b>${x} crans</b></span>`).join('')}</div><p>Tes notes triées · ${preview().total.slice().sort((a,b)=>a-b).join(' · ')}</p>${btn('close','Continuer','wide')}`);break;
  case 'archives':archives();break;
  case 'jour':load9(ligue.history[i].day);break;
  case 'return8':load9('',onBoard91()?view91():'duels');break;
  case 'refresh9':if(screen==='connection')openEntry91();else load9(onBoard91()&&archived9()?ligue.day:'',onBoard91()?view91():opening91()||'auto');break;
  case 'scoring':scoring();break;
  case 'me8':showMe();break;
  case 'all8':others8(i);break;
  case 'quitDuel11':if(screen==='duel11')leaveReplay();break;
  case 'watch':replayOf(i,v);break;
  case 'page9':page9=i;board8();break;
  case 'table9':tablePage9=i;board8();break;
  case 'hub':switch91('duels',false);break;
  case 'week8':case 'day8':if(a==='day8'&&weekView&&archived9())load9('','classement');else switch91(a==='week8'?'semaine':'classement',false);break;
  default:return false;
 }
 return true
}

// Le replay est une lecture du journal résolu. Aucun nouveau tirage, aucun débit.
const replay8=(()=>{
 const keys=['a','b'];
 const ms=4800;
 let speed=1;
 const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
 const score=p=>p.points.join(' – ');
 const finalScore=m=>m.winner<0?m.points.slice().reverse().join(' – '):score(m);
 const juryName=(match,winner)=>winner?esc(match[winner>0?'a':'b'].name):'Match nul';
 const won=(m,w,alternative=false)=>{
  const name=juryName(m,w);
  if(!w)return alternative?'il y aurait égalité':'Match nul';
  return name==='Toi'?(alternative?'tu aurais gagné':'Tu gagnes'):name+(alternative?' aurait gagné':' gagne')
 };
 let duel=null,key=null,t=0,mode='key',playing=false,pending=0;
 const cards=o=>[o.id,o.extra].filter(Boolean);
 const isOn=o=>Number.isInteger(o.boost)&&o.boost!==-1;
 function target(d,i){return d.log[2][keys[1-i]].aim}
 function gapText(a,b){
  const count=Math.abs(a-b);
  return count+' cran'+(count>1?'s':'')
 }
 const ordinal=['1ʳᵉ','2ᵉ','3ᵉ','4ᵉ'];
 const shortAxes=['Terp.','Cannab.','Visuel','Rend.'];
 const legacy=m=>m.a.edition===8;
 function compare(m){
  const [a,b]=m.totals.map(row=>row.map((note,j)=>({note,j})).sort((x,y)=>x.note-y.note||x.j-y.j));
  const until=legacy(m)?1:4;
  const rank=m.tieIndex;
  return {a,b,rank,until}
 }
 function verdict(d){
  if(!d.winner)return legacy(d)?'Match nul en V8. Les deux minimums sont identiques.':'Match nul. Les quatre notes triées sont identiques.';
  if(!d.verdict){
   const {a,b,rank}=compare(d);
   if(rank<0)return won(d,d.winner)+' au départage.';
   const x=a[rank].note,y=b[rank].note;
   const why=rank===0?'note la plus faible':ordinal[rank]+' note';
   return `${won(d,d.winner)} au départage. ${rank?a.slice(0,rank).map(o=>o.note+' partout').join(', ')+'. ':''}La ${why} tranche, ${Math.max(x,y)} contre ${Math.min(x,y)} crans.`
  }
  const leads=d.signs.flatMap((sign,j)=>sign===d.winner?[axes[j].toLowerCase()]:[]);
  return `${won(d,d.winner)}. Critère${leads.length>1?'s':''} remporté${leads.length>1?'s':''} · ${leads.join(', ')}.`
 }
 function juryGrid(m){
  if(m.verdict)return '';
  const {a,b,rank,until}=compare(m);
  const items=row=>row.slice(0,until).map(({note,j},position)=>{
   const focus=position===rank,after=rank>=0&&position>rank;
   return `<span class="rpNote ${focus?'rpDecisive':after?'rpLater':''}" style="--rpWait:${position*340}ms"><b>${note}</b><small>${shortAxes[j]}</small></span>`
  }).join('');
  return `<div class="rpJury ${legacy(m)?'rpV8':''}"><div>${legacy(m)?'Règle V8 · Seul le minimum compte':'Notes en crans, de la plus faible à la plus forte'}</div>
   <div class="rpRanks" aria-label="Départage"><span></span>${ordinal.slice(0,until).map(s=>`<span>${s}</span>`).join('')}
   <strong>${esc(m.a.name)}</strong>${items(a)}<strong>${esc(m.b.name)}</strong>${items(b)}</div></div>`
 }
 // Les faces de relance et les dés viennent exclusivement du journal.
 // Repasser par le moteur vérifie aussi les cartes devenues impossibles,
 // la copie au tour suivant, la limite du vol et l'attaque différée.
 function without(m,i,at,kind){
  const p=m[keys[i]],plays=[];
  const g={cup:true,at:0,spent:[false],tokens:[3],targets:[-1],saved:[0],skills:[p.skill],decks:[p.deck],totals:[[0,0,0,0]]};
  for(const [j,o] of p.plays.entries()){
   const id=j===at&&kind==='card'?0:o.id;
   const boost=j===at&&kind==='power'?-1:o.boost;
   if(p.skill===1&&boost!==-1)g.rerollFace=o.faces[o.dice.indexOf(boost)];
   const r=KQ.option(g,0,o.dice,id,boost);
   if(!r)return {blocked:j,card:id||o.extra};
   if(j===2)r.aim=o.aim;
   plays.push(r);
   if(id)g.tokens[0]--;
   if(boost!==-1)g.spent[0]=true;
   g.saved[0]=r.save;g.totals[0]=r.total;g.at++;
  }
  const alternate={...p,plays};
  return {alt:i?Cup.match(m.a,alternate):Cup.match(alternate,m.b)}
 }
 function alternatives(m){
  const list=[];
  for(const [at,e] of m.log.entries())for(const [i,k] of keys.entries()){
   const o=e[k],p=m[k];
   if(o.id)list.push({at,i,id:o.id,label:C[o.id][0],detail:gain(o.id,o),...without(m,i,at,'card')});
   if(isOn(o)){
    const id=o.extra||0;
    let detail=skillNote(p,o,at);
    if(id)detail=gain(id,o);
    if(o.shield&&at===3)detail=interaction(m,i,at);
    list.push({at,i,id,label:id?C[id][0]:pow(p.skill),detail,...without(m,i,at,'power')})
   }
   if(at===3&&o.hit){
    const j=target(m,i),totals=m.totals.map(a=>a.slice());
    totals[i][j]+=o.hit;
    list.push({at,i,id:0,label:'Attaque reçue',detail:shortGain(-o.hit,j)+' en '+axes[j].toLowerCase(),
     alt:{a:m.a,b:m.b,totals,...KQ.jury(totals,m.a.edition)}})
   }
  }
  return list
 }
 let choices=[],revealed=false;
 function highlight(m){
  const candidates=[];
  for(const [idx,c] of choices.entries()){
   const {at,i,id,label,detail,alt}=c;
   if(!alt||alt.winner===m.winner)continue;
   const flipped=m.winner&&alt.winner?1:0;
   const text=`${label} · ${detail}. ${won(m,m.winner)} ${finalScore(m)}${!m.verdict&&m.winner?' au départage':''}. Sans cet effet, ${won(m,alt.winner,true)}.`;
   candidates.push({at,i,id,idx,text,weight:flipped*8+(id===34?4:id?2:0)+at*.1})
  }
  if(candidates.length)return candidates.sort((a,b)=>b.weight-a.weight)[0];
  if(!m.winner||!m.verdict)return {at:5,text:verdict(m)};
  const j=m.signs.reduce((best,s,k)=>s===m.winner&&(best<0||Math.abs(m.totals[0][k]-m.totals[1][k])<Math.abs(m.totals[0][best]-m.totals[1][best]))?k:best,-1);
  let at=5;
  while(at>0&&m.log[at-1].signs[j]===m.winner)at--;
  const i=m.winner>0?0:1;
  return {at,i,text:`${won(m,m.winner)} ${finalScore(m)}. Avantage conservé en ${axes[j].toLowerCase()} jusqu’au jury, ${unit(j,m.totals[i][j])} contre ${unit(j,m.totals[1-i][j])}.`}
 }
 function compareEffect(idx,withEffect){
  const c=choices[idx];
  if(!c||!revealed)return;
  pause();
  const {at,i,alt,blocked,card,label,detail}=c;
  const m=withEffect?duel:alt;
  const banner=`<div class="rpWho">${c.id?img(c.id):portrait(duel[keys[i]].buddie)}<div><b>${esc(duel[keys[i]].name)} · ${title(at)}</b><span>${detail}</span></div></div>`;
  if(!alt)return sheet(label,`${banner}<p>Sans cet effet, ${card?C[card][0]:'le pouvoir'} ne serait plus jouable à l’étape ${blocked+1}. Les autres coups devraient changer. Seul l’effet de cette étape est indiqué.</p>${btn('close','Retour au replay','wide')}`);
  const diff=axes.flatMap((name,j)=>{
   const a=duel.totals[i][j],b=alt.totals[i][j];
   return a===b?[]:[`<span>${name} <b>${unit(j,a)} → ${unit(j,b)}</b></span>`]
  });
  const changes=diff.length?`<div class="rpDelta"><strong>Sans l’effet · ${esc(duel[keys[i]].name)}</strong>${diff.join('')}</div>`:'<div class="rpDelta">Les quatre notes finales resteraient identiques.</div>';
  const flip=(on,txt)=>`<button type="button" class="${on===withEffect?'':'paperbtn'}" data-act="rpCompare-${idx}-${Number(on)}" aria-pressed="${on===withEffect}">${txt}</button>`;
  sheet(label,`<div class="rpCompare">${banner}
   <div class="rpFlip">${flip(true,'Avec l’effet')}${flip(false,'Sans l’effet')}</div>
   <div aria-live="polite"><div class="rpScore"><b>${esc(m.a.name)}</b><span>${withEffect?'Résultat réel':'Simulation'}<strong>${score(m)}</strong></span><b>${esc(m.b.name)}</b></div>
   ${axes.map((name,j)=>{
    const value=h=>`<span class="${m.signs[j]===(h?-1:1)?'rpAhead':''}">${unit(j,m.totals[h][j])}</span>`;
    return `<div class="rpRow ${duel.totals[i][j]!==alt.totals[i][j]?'rpChanged':''}">${value(0)}<span>${name}</span>${value(1)}</div>`
   }).join('')}
   <div class="rpReason">${juryGrid(m)||changes}<p><b>${verdict(m)}</b></p></div></div>
   <small>Les dés et les autres choix restent identiques. Le classement ne change pas.</small>
   ${btn('close','Retour au replay','wide')}</div>`);
  modal.querySelector?.('[aria-pressed="true"]')?.focus({preventScroll:true})
 }
 function skillNote(p,o,step=t){
  if(!isOn(o))return '';
  const token=pow(p.skill);
  if(o.extra)return token;
  if(o.shield)return step===4?`${o.danger*5} g sauvés · bouclier +${KQ.shieldBonus*5} g`:'';
  if(o.save)return `Dé gardé · ${o.boost===o.save?o.save:o.boost+' → '+o.save}`;
  if(p.skill===4)return `Copie du ${o.boost} · dé ${o.faces[o.dice.indexOf(0)]}`;
  const j=o.dice.indexOf(o.boost);
  return j<0?token:`${token} · ${o.boost} → ${o.faces[j]}`
 }
 function interaction(m,i,step){
  const o=m.log[step][keys[i]];
  if(step===2)return 'Cible · '+axes[o.aim];
  if(step===3){
   const j=target(m,i);
   const effect=o.hit?shortGain(-o.hit,j):o.shield?(o.shieldGain?'bouclier '+shortGain(o.shieldGain,j):'bouclier inutile'):'aucune perte';
   return `${axes[j]} · ${effect}`
  }
  if(step===4&&o.loss)return `Vol · −${o.loss*5} g`;
  return ''
 }
 function owner(p){
  return `<span class="rpOwner">${portrait(p.buddie)}<span><b>${esc(p.name)}</b><small>${bname(p.buddie)}</small></span></span>`
 }
 function card(i){
  const k=keys[i],p=duel[k],o=duel.log[t][k],ids=cards(o),used=ids.length>0;
  if(mode==='end'){
   const played=duel.log.flatMap((r,j)=>cards(r[k]).map(n=>({n,j})));
   return `<div class="rpSide ${duel.winner===(i?-1:1)?'rpLit':''}">${owner(p)}
    <div class="rpFan">${played.map(({n,j})=>`<button aria-label="${C[n][0]} · ${title(j)}" class="flat" data-act="rpGo-${j}">${img(n)}</button>`).join('')||'<span>Aucune Botte jouée</span>'}</div>
    <div class="rpSmall">${pow(p.skill)} · ${duel.log.some(e=>isOn(e[k]))?'joué':'en réserve'}</div></div>`
  }
  const main=ids[0]||p.deck[t],notes=[skillNote(p,o),interaction(duel,i,t)].filter(Boolean);
  return `<button type="button" class="flat rpSide ${used?'':'rpPassed'} ${mode==='key'&&key.i===i?'rpLit':''}" data-act="rpInfo-${i}">
   ${owner(p)}
   <span class="rpCardArt"><span class="rpPrint ${ids.length>1?'rpTwo':''}">${img(main)}${ids[1]?img(ids[1]):''}<i>${zoomIcon}</i></span>
   <span class="rpText"><b>${C[main][0]}</b><span>${used?gain(main,o):'Non jouée'}</span>${ids[1]?`<b>${C[ids[1]][0]}</b><span>${gain(ids[1],o)}</span>`:''}</span></span>
   ${notes.length?`<span class="rpSmall">${notes.join('<br>')}</span>`:''}</button>`
 }
 function info(i){
  const k=keys[i],p=duel[k],o=duel.log[t][k],ids=cards(o);
  pause();
  const spell=skillNote(p,o);
  const hits=interaction(duel,i,t);
  const current=ids.length?ids:[p.deck[t]];
  sheet(`${title(t)} · ${esc(p.name)}`,`<div class="rpModal">
   ${current.map(n=>`<div class="focusCard">${img(n)}<div><span class="badge7">${!ids.length?'Non jouée':n===o.extra?'Offerte':'Jouée'}</span><h3>${C[n][0]}</h3><p>${explanation(n)}</p>${ids.length?`<b class="plus">${gain(n,o)}</b>`:''}</div></div>`).join('')}
   ${spell?`<p><b>${bname(p.buddie)}</b> · ${spell}</p>`:''}${hits?`<p>${hits}</p>`:''}
   ${t===3?'<p>La perte s’applique après la validation des Bottes. Le dé affiché garde sa face.</p>':''}
   ${revealed?choices.map((c,n)=>c.at===t&&c.i===i?btn('rpCompare-'+n+'-1','Comparer · '+c.label,'wide green'):'').join(''):''}
   ${btn('close','Retour au replay','wide')}</div>`)
 }
 function outcome(i,j){
  const o=duel.log[t][keys[i]];
  const before=t?duel.log[t-1][keys[i]].total[j]:0;
  const amount=o.total[j]-before;
  const dieFace=o.faces[j];
  const hit=t===3&&target(duel,i)===j?o.hit:0;
  let annotation='';
  if(mode==='end')annotation=`${o.total[j]} crans`;
  else if(hit)annotation=`${shortGain(-hit,j)} attaque`;
  else if(j===3&&o.loss)annotation=`−${o.loss*5} g vol`;
  else if(j===3&&o.danger&&!o.loss)annotation=o.shield?'Vol bloqué · +'+(KQ.shieldBonus*5)+' g':'Vol bloqué';
  else if(amount!==dieFace)annotation=`${shortGain(amount-dieFace,j)} ${amount>dieFace?'bonus':'Botte'}`;
  else if(dieFace!==o.dice[j])annotation=o.dice[j]?`${o.dice[j]} → ${dieFace}`:(duel.log[t-1]?.[keys[i]].save?'Dé gardé':'Copie');
  const lead=duel.log[t].signs[j]===(i?-1:1);
  return `<span class="rpVal ${lead?'rpLead':''}">${mode!=='end'?`<span data-rp-die="${i}-${j}">${die(dieFace)}</span>`:''}<span><b>${unit(j,o.total[j])}</b><small class="${hit||j===3&&o.loss?'neg':''}">${annotation}</small></span></span>`
 }
 function table(){
  const e=duel.log[t],end=mode==='end';
  return `<div class="paper rpBoard"><div class="rpScore"><b>${esc(duel.a.name)}</b><span>${end?'Score final':'Après l’étape'}<strong>${score(e)}</strong></span><b>${esc(duel.b.name)}</b></div>
  ${axes.map((name,j)=>`<div class="rpRow c${j}">${outcome(0,j)}<span class="rpAxis">${name}</span>${outcome(1,j)}</div>`).join('')}
  ${end?juryGrid(duel):`<div class="rpFloor"><span>${e.floor[0]}</span>Notes les plus faibles en crans<span>${e.floor[1]}</span></div>`}</div>`
 }
 function narrative(){
  if(mode==='key')return key.text;
  if(mode==='end')return verdict(duel);
  if(t===3)return 'Les attaques touchent les totaux. Les bonus des Bottes sont conservés.';
  if(t===2)return 'Chaque camp vise une qualité adverse pour la floraison.';
  if(t===4)return 'Le plus grand dé en Rendement évite le vol. Une protection peut aussi sauver la récolte.';
  if(t===5)return 'Chaque critère remporté vaut un point. Une égalité sur un critère vaut zéro.';
  const e=duel.log[t];
  const swings=e.signs.map((v,j)=>v&&v!==(t?duel.log[t-1].signs[j]:0)?j:-1).filter(j=>j>=0);
  if(!swings.length)return 'Les valeurs affichées cumulent les dés et les bonus des étapes jouées.';
  const j=swings[0],margin=Math.abs(e.a.total[j]-e.b.total[j]);
  const name=juryName(duel,e.signs[j]);
  return `${axes[j]} · ${name==='Toi'?'Tu prends':name+' prend'} ${gapText(margin,0)} d’avance.`
 }
 function controls(){
  const current=mode==='end'?6:t;
  const nav=stages.slice(0,6).map(([name],j)=>`<button type="button" class="flat rpScene" data-act="rpGo-${j}" aria-label="Étape ${j+1} · ${name}" ${current===j?'aria-current="step"':''}><img src="${SCENES[j]}" alt=""><b>${j+1}</b></button>`).join('');
  return `<div class="rpControls"><nav class="rpTrack" aria-label="Choisir une étape">${nav}</nav>
  <div class="rpBar">${btn('rpPlay',mode==='stage'?(playing?'Pause':'Lecture'):'Revoir le duel','rpToggle')}${mode==='stage'?`<button type="button" class="green rpSpeed" data-act="rpSpeed" aria-label="Vitesse ×${speed}. Passer à ×${3-speed}">×${speed}</button>`:''}${btn(mode==='end'?'rpKey':'rpEnd',mode==='end'?'Moment clé':'Verdict','paperbtn')}</div></div>`
 }
 // Les dés se posent d’abord. La Botte rejoint ensuite la case qu’elle modifie.
 function cardFlight(i,id,idx,o,node){
  const src=app.querySelector(`[data-act="rpInfo-${i}"] .rpPrint img:nth-child(${idx+1})`);
  const j=id===34?3:C[id][2](o.faces)?.findIndex(x=>x>0);
  const dst=node(j);
  if(!src?.animate||!dst?.animate||!(j>=0))return;
  const from=boxOf(src),to=boxOf(dst);
  if(!from.w||!to.w)return;
  const fx=overlay('cardFx',img(id),to,Math.min(46,from.w*.68));
  const flight=fx.animate([
   {transform:`translate(${from.cx-to.cx}px,${from.cy-to.cy}px) rotate(-8deg) scale(1.3)`,opacity:0},
   {opacity:1,offset:.12},
   {transform:'translateY(-8px) rotate(6deg) scale(.8)',opacity:1,offset:.82},
   {transform:'scale(.42)',opacity:0}
  ],{duration:540,delay:820+idx*230,fill:'both',easing:'ease-in-out'});
  flight.onfinish=()=>fx.remove()
 }
 function animate(){
  if(motionOff()||mode==='end')return;
  for(const [i,k] of keys.entries()){
   const o=duel.log[t][k],p=duel[k];
   const node=j=>app.querySelector(`[data-rp-die="${i}-${j}"] .cube`);
   o.faces.forEach((v,j)=>{
    const dst=node(j);
    if(!dst?.animate)return;
    const source=o.dice[j];
    if(v){
     let from=source||v,origin=null,style='deal',tip='';
     if(!source){
      style='copy';
      if(p.skill===4&&isOn(o)){
       origin=node(o.dice.indexOf(o.boost));from=o.boost
      }
      tip=origin?'Copie '+v:'Gardé';
     }else if(source!==v||(p.skill===1&&o.boost===source)){
      style=p.skill===2?'flip':p.skill===3?'add':'roll';tip=`${source} → ${v}`
     }else from=7-v;
     rollTo(dst,from,v,style,origin,50*j,tip)
    }
    const hit=t===3&&target(duel,i)===j?o.hit:0;
    const bonus=o.bonus[j];
    const guarded=o.shield&&(t===4&&j===3||t===3&&o.shieldGain&&target(duel,i)===j);
    if(guarded){
     const box=boxOf(dst),shield=overlay('shieldFx',glyph(6),box,box.w*1.52);
     shield.style.animationDelay='740ms';
     shield.addEventListener('animationend',()=>shield.remove(),{once:true})
    }
    const label=hit?shortGain(-hit,j):j===3&&o.danger&&!o.shield?o.loss?`−${o.loss*5} g`:'Sauvé':bonus?shortGain(bonus,j):'';
    if(label)flash(dst,label,1460+70*j+(o.id&&o.extra?190:0));
    if(o.save&&o.boost===source)flash(dst,'Gardé '+o.save,680)
   })
   cards(o).forEach((id,idx)=>cardFlight(i,id,idx,o,node))
  }
 }
 function render(first=false){
  const isEnd=mode==='end';
  const heading=isEnd?'Verdict final':title(t);
  const intro=mode==='key'?`Moment clé · ${t+1}/6`:isEnd?'Replay · Jury':`Replay · Étape ${t+1}/6`;
  const delay=isEnd&&!duel.verdict?340*(duel.tieIndex+1||(legacy(duel)?1:4)):0;
  paint(`<section class="rp8 rp8-${mode}" style="--rpJudge:${delay}ms" data-rp-stage="${isEnd?6:t}">
   <header class="row"><div><div class="eyebrow">${intro}</div><h1 tabindex="-1">${heading}</h1></div>${btn('rpBack','Retour','mini paperbtn')}</header>
   <div class="rpGrid"><div class="rpSides">${card(0)}${card(1)}</div>
   <div class="rpStory"><span>${narrative()}</span>${mode==='key'&&key.idx!==undefined?btn('rpCompare-'+key.idx+'-1','Comparer avec et sans','mini rpCompareBtn'):''}</div>${table()}${controls()}</div></section>`,first);
  animate();
  say(`${heading}. ${narrative()}`);
  if(playing)advance()
 }
 function advance(){
  clearTimeout(pending);
  pending=setTimeout(()=>{
   if(!playing||screen!=='replay'||!duel)return;
   if(t<5)show('stage',t+1,true);
   else show('end',5,false)
  },ms/speed)
 }
 function show(view,index,auto,first=false){
  if(view==='end'||view==='key')soiree121.verdict(duel);
  clearTimeout(pending);playing=auto;mode=view;t=index;
  if(mode==='end'||mode==='key')revealed=true;
  render(first)
 }
 function pause(){
  clearTimeout(pending);playing=false;
  if(mode!=='stage'||screen!=='replay')return;
  const toggle=app.querySelector('.rpToggle');
  if(toggle)toggle.textContent='Lecture';
  killFX()
 }
 function stop(){
  clearTimeout(pending);playing=false;duel=null;key=null;choices=[];revealed=false;killFX()
 }
 function open(match){
  stop();
  duel=match;screen='replay';choices=alternatives(match);key=highlight(match);
  if(typeof v9Suspense==='function'&&v9Suspense())return show('stage',0,true,true);
  show('key',key.at,false,true)
 }
 function act(action,i,v){
  if(!duel||screen!=='replay')return;
  switch(action){
   case 'rpSpeed':{
    speed=3-speed;
    const node=app.querySelector('.rpSpeed');
    if(node){node.textContent='×'+speed;node.setAttribute('aria-label',`Vitesse ×${speed}. Passer à ×${3-speed}`)}
    if(playing)advance();
    return say('Vitesse ×'+speed)
   }
   case 'rpCompare':return compareEffect(i,v===1);
   case 'rpBack':stop();return leaveReplay();
   case 'rpPlay':return playing?pause():show('stage',mode==='stage'?t:0,true);
   case 'rpEnd':return show('end',5,false);
   case 'rpKey':return show('key',key.at,false);
   case 'rpGo':if(Number.isInteger(i)&&i>=0&&i<6)return show('stage',i,false);break;
   case 'rpInfo':if(i===0||i===1)return info(i);break;
  }
 }
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()});
 return {open,stop,act}
})();
function openReplay(match){return championnat11.duel(match)}
function stopReplay(){championnat11.stop();replay8.stop()}
function replayAction(a,i,v){return replay8.act(a,i,v)}


const {C,models,unit,stages,axes}=KQ;
const notes=['0,1 point de %','0,2 point de %','2 points','5 g'];
const storage='kanab.arene.v6.local';
let deck=models[0][1].slice(),other=models[1][1].slice(),undo=null;
try{const d=JSON.parse(localStorage.getItem(storage));if(KQ.deckOK(d))deck=d}catch{}
let lastLock=-1000;
let g,side=0,duo=false,edit=0,screen='setup',draw=null,dice,pick=-1,on=false,held=[];
const el=id=>document.getElementById(id);
const app=el('app'),modal=el('modal');
const btn=(a,t,c='')=>`<button type="button" class="${c}" data-act="${a}">${t}</button>`;
const img=(id,alt='')=>`<img decoding="async" loading="lazy" src="${ART[id]}" alt="${alt}">`;
const title=i=>stages[i][0];

const who=i=>duo?'Joueur '+(i+1):i?g?.cup||loicTable9?'Loïc':'Rival':'Toi';
function die(x){
 return x?`<i class="cube n${x}" aria-label="Dé ${x}" role="img">${[0,1,2,3,4,5,6,7,8].map(y=>`<u class="p${y}"></u>`).join('')}</i>`:'<i class="cube hole" aria-label="Sans dé" role="img">+</i>';
}
const say=t=>el('speak').textContent=t;
function paint(html,reset=true){
 killFX();const f=document.activeElement?.dataset.act;
 app.innerHTML=html;
 if(reset){window.scrollTo(0,0);app.querySelector('h1')?.focus({preventScroll:true})}
 else if(f)app.querySelector(`[data-act="${f}"]`)?.focus({preventScroll:true})
}
function sheet(heading,content){
 killFX();
 modal.innerHTML=`<div class="paper popup"><div class="row"><h2>${heading}</h2>${btn('close','Fermer','mini')}</div>${content}</div>`;
 modal.setAttribute('aria-label',heading);
 if(!modal.open)modal.showModal();modal.scrollTop=0;
}
const current=()=>edit?other:deck;
function change(d){
 inheritPriorities9(current(),d,edit);
 undo=current().slice();
 if(edit)other=d.slice();else {deck=d.slice();v9Write('equippedDeck',deck);try{localStorage.setItem(storage,JSON.stringify(deck))}catch{}}
 setup(false)
}
function plans(){
 const descriptions=['Sauve tes grammes à la récolte.','Donne la priorité aux terpènes.','Vise le taux de cannabinoïdes.','Travaille l’aspect des fleurs.'];
 sheet('Choisis ton plan',`<p>Tu peux ensuite remplacer chaque carte.</p>`+models.map(([name,d],i)=>btn('template-'+i,`${img(d[[4,5,4,0][i]])}<div><b>${name}</b><span>${descriptions[i]}</span></div><strong>›</strong>`,'choice')).join(''))
}
function rules(){
 sheet('Comment gagner ?',`<div class="guide10">
 <p><b>Remporte plus de critères que ton rival.</b> Après six étapes, le meilleur score en terpènes, cannabinoïdes, visuel et rendement rapporte 1 point chacun. Une égalité sur un critère vaut 0.</p>
 <ol><li><b>Place tes dés.</b> Glisse un dé sur une autre ligne pour voir le résultat avant de lâcher. Tu peux aussi toucher deux cases, même la case vide.</li>
 <li><b>Joue une Botte si elle t’aide.</b> Elle coûte 1 jeton. Tu en as 3, dont un réservé à la récolte ou au séchage. Les étoiles te rappellent tes choix, sans dépenser de jeton.</li>
 <li><b>Utilise ton pouvoir une seule fois</b> dans la partie. Regarde le résultat dans « Après » avant de valider. Une relance est définitive.</li></ol>
 <details><summary>Que vaut un dé de 1 ?</summary><div class="legend">${axes.map((a,i)=>`<span class="c${i}">${a} <b>+${notes[i]}</b></span>`).join('')}</div><p>Un dé de 4 vaut quatre fois ce gain. Un cran correspond à un point de dé. Ces valeurs sont fictives.</p></details>
 <details><summary>Pourquoi un 2–2 peut donner la victoire ?</summary><p>${tieHelp9()}</p></details>
 <details><summary>Attaque, vol et Gros molosse</summary><p>À la croissance, vise une qualité du rival. À la floraison, son dé perd jusqu’à 2, sans descendre sous 1. Une case vide est à l’abri.</p><p>À la récolte, place ton plus grand dé en Rendement ou joue Gros molosse pour éviter de perdre jusqu’à 25 g. Le Bouclier ajoute 3 crans quand il bloque une attaque ou un vol.</p>${btn('dog','Essayer Gros molosse','wide')}</details>
 <details><summary>À quoi sert un Buddie rare ?</summary><p>Les taux de départ sont identiques. Le Buddie apporte son propre pouvoir, quel que soit son rang. Certains Buddies partagent le même pouvoir.</p></details></div>
 ${loicTable9?btn('close','Retour à l’exercice','wide green'):btn('cupHelp','Le championnat','wide green')}`)
}
function demo(protect=false){
 let u=KQ.game(193,models[0][1],models[1][1]);
 function sym(){const [a,b,c]=u.rolls[u.at].slice().sort();const d={dice:[a,b,0,c],id:0};u=KQ.resolve(u,d,d)}
 for(let i=0;i<4;i++)sym();
 u=KQ.resolve(u,{dice:[2,0,4,1],id:protect?34:0},{dice:[0,1,4,2],id:0});sym();
 const p=KQ.jury(u.totals);
 sheet('Gros molosse',`<div class="case"><div>${img(34)}</div><div><h3>Vol à la récolte</h3><p>Ton 4 va au Visuel, ton 2 aux Terpènes et ton 1 au Rendement. Le risque est de 25 g.</p></div></div><div class="example">
 <div class="row"><b>${protect?'25 g sauvés':'25 g volés'}</b><b>${p.points.join(' – ')}</b></div>
 ${axes.map((n,j)=>`<div class="sample"><span>${n}</span>${[0,1].map(i=>`<b class="${p.signs[j]===(i?-1:1)?'won':''}">${unit(j,u.totals[i][j])}</b>`).join('')}</div>`).join('')}</div>
 <p class="small">Totaux de fin, toi à gauche et le rival à droite. Les six lancers et tous les placements restent identiques.</p>
 ${btn(protect?'dog':'protect',protect?'Revoir sans le chien':'Jouer Gros molosse','wide')}`)
}
let prep9=null,practiceRestore9=null;

const prep16style=document.createElement('style');prep16style.id='kq16-prep-style';prep16style.textContent=`
/* V16 : un panneau éditable, barre de décision autonome, aucun recouvrement. */
main:has(> .prep9.v16-prep){min-height:0;align-items:start;box-sizing:border-box;padding-block:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-bottom))}
.prep9.v16-prep{box-sizing:border-box;display:grid;grid-template-rows:minmax(0,1fr) auto;block-size:var(--prep16-height,calc(100dvh - 16px - env(safe-area-inset-top) - env(safe-area-inset-bottom)));max-inline-size:min(660px,100%);min-width:0;padding:0;overflow:hidden}
.prep9.v16-prep .prep16-scroll{min-block-size:0;min-inline-size:0;overflow-y:auto;overflow-x:hidden;overscroll-behavior-y:contain;scroll-padding-block:10px;padding:clamp(10px,3vw,20px);scrollbar-width:thin}
.prep9.v16-prep header h1{font-size:clamp(1.5rem,5.9vw,2.1rem);line-height:1.13;color:var(--ink);text-shadow:none;overflow-wrap:anywhere}
.prep9.v16-prep header p{font-size:.875rem;line-height:1.35;margin:.35rem 0 .6rem}
.prep9.v16-prep .prep9-profile{padding:7px 0 9px}
.prep9.v16-prep .prep9-profile>.row{flex-wrap:wrap;gap:6px;min-width:0}
.prep9.v16-prep :is(h2,h3){font-size:1.15rem;line-height:1.2}
.prep9.v16-prep :is(.prep9-help,.prep9-note,.prep9-effect){font-size:.875rem;line-height:1.35;margin:.4rem 0}
.prep9.v16-prep .prep9-nav button{width:44px;min-height:44px;flex:none}
.prep9.v16-prep .prep9-nav span{font-size:.875rem}
.prep9.v16-prep .prep9-buddies .prep9-rail,.prep9.v16-prep .prep9-bottes .prep9-rail{grid-auto-columns:min(91%,340px)}
.prep9.v16-prep .prep9-rail .prep9-choice{grid-template-columns:clamp(70px,22vw,100px) minmax(0,1fr);gap:8px;min-height:44px;block-size:auto;padding:8px;align-items:center;font-size:.95rem;overflow-wrap:anywhere}
.prep9.v16-prep .prep9-choice :is(strong,small){font-size:.95rem;line-height:1.2;white-space:normal;overflow-wrap:anywhere}
.prep9.v16-prep .prep9-choice small{font-size:.8rem;margin-block-start:4px}
.prep9.v16-prep .prep9-choice :is(.rank,.b10){font-size:.75rem;line-height:1.2;white-space:normal;overflow-wrap:anywhere;max-width:100%}
.prep9.v16-prep .prep16-buddy-effect,.prep9.v16-prep .prep9-card-effect{display:block;color:inherit;font-weight:600;font-size:.875rem;line-height:1.35;margin:.28rem 0 .05rem;overflow-wrap:anywhere}
.prep9.v16-prep .prep9-choice[aria-disabled=true]{opacity:.85}
.prep9.v16-prep .prep16-rest{display:block;color:#763419;font-weight:800;font-size:.8rem}
.prep9.v16-prep .prep9-choice[aria-pressed=true] .prep9-equipped{font-weight:800}
.prep9.v16-prep .prep9-power{padding:4px 0 0}
.prep9.v16-prep .prep9-power>span{font-size:.8rem;line-height:1.25}
.prep9.v16-prep .prep9-powers .prep9-choice{min-height:44px;display:block}
.prep9.v16-prep :is(.prep9-cards,.prep16-help){margin:.4rem 0 .6rem;border-bottom:1px solid #15372e55}
.prep9.v16-prep :is(.prep9-cards,.prep16-help)>summary{min-height:44px;padding:8px 2px;font-size:1rem;font-weight:800;line-height:1.28;cursor:pointer}
.prep9.v16-prep .prep9-strip{max-width:320px;margin:6px 0 2px;gap:6px}
.prep9.v16-prep .prep9-step{padding:8px 0 10px}
.prep9.v16-prep .prep16-footer{display:grid;grid-template-columns:minmax(70px,.64fr) minmax(0,1.6fr);gap:6px 8px;align-items:stretch;min-inline-size:0;box-sizing:border-box;padding:8px clamp(10px,3vw,20px) 10px;background:#fff0cc;color:var(--ink);border-top:1.5px solid #506e50;box-shadow:0 -4px 10px #17372b18}
.prep9.v16-prep .prep16-ready{grid-column:1/-1;font:650 .83rem/1.26 S,system-ui,sans-serif;overflow-wrap:anywhere;margin:0;text-align:center}
.prep9.v16-prep .prep16-confirm{display:block;min-inline-size:0}
.prep9.v16-prep .prep16-footer button{font-size:clamp(1rem,4.5vw,1.2rem);line-height:1.16;min-block-size:48px;min-inline-size:44px;width:100%;height:100%;padding:7px 9px;white-space:normal;overflow-wrap:anywhere}
.prep9.v16-prep .prep16-footer button:disabled{opacity:.68;cursor:not-allowed;filter:grayscale(.35)}
.prep9.v16-prep .prep16-footer button:disabled:active{scale:1}
.prep9.v16-prep .prep16-help .prep9-actions button,.prep9.v16-prep .prep16-scroll button[data-act="exit9"]{min-block-size:44px;white-space:normal;line-height:1.16}
.prep9.v16-prep.prep16-flow{display:block;block-size:auto;overflow:visible}
.prep9.v16-prep.prep16-flow .prep16-scroll{overflow:visible}
@media(min-width:650px){.prep9.v16-prep .prep16-footer{grid-template-columns:minmax(120px,1fr) minmax(0,2fr)}}
@media(prefers-reduced-motion:reduce){.prep9.v16-prep .prep9-choice,.prep9.v16-prep .prep16-footer button{transition:none}}
/* L'accueil conserve toutes les illustrations et le deck; accès au jeu d'abord. */
main:has(> .home.v16-setup){align-items:start}
.home.v16-setup{display:flex;flex-direction:column;align-items:stretch;gap:8px}
.home.v16-setup>.kq15start{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);width:100%;max-width:none;gap:8px;margin:0}
.home.v16-setup>.kq15start button{min-block-size:48px;min-inline-size:44px;font-size:clamp(1rem,4.5vw,1.35rem);line-height:1.18;white-space:normal;overflow-wrap:anywhere}
.home.v16-setup>.v16-setup-tools{margin:0;color:var(--cream)}
.home.v16-setup>.v16-setup-tools>summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-size:.95rem;font-weight:700}
.home.v16-setup>.v16-setup-tools .b10Base{display:flex;flex-wrap:wrap;gap:7px;width:100%;margin:0}
.home.v16-setup>.v16-setup-tools button{min-block-size:44px;min-inline-size:44px;white-space:normal;line-height:1.15;flex:1}
`;document.head.append(prep16style);
let prep16frame=0,setup16tools=false;
function fitPrep16(){
 const panel=app.querySelector('.prep9.v16-prep');if(!panel)return;
 const viewport=window.visualViewport,style=getComputedStyle(app),top=Math.max(viewport?.offsetTop||0,app.getBoundingClientRect().top);
 const bottom=(viewport?.offsetTop||0)+(viewport?.height||window.innerHeight);
 const height=Math.floor(bottom-top-(parseFloat(style.paddingTop)||0)-(parseFloat(style.paddingBottom)||0));
 if(height<=0)return;
 panel.style.setProperty('--prep16-height',height+'px');
 const footer=panel.querySelector('.prep16-footer');
 // Extreme zoom / extremely short view: don't squeeze the scroll region to
 // zero or trap content. All controls remain reachable in document flow.
 panel.classList.toggle('prep16-flow',height<(footer?.offsetHeight||64)+100);
}
function schedulePrep16(){if(screen!=='prep9'||prep16frame)return;prep16frame=requestAnimationFrame(()=>{prep16frame=0;fitPrep16()})}
window.addEventListener('resize',schedulePrep16,{passive:true});
window.visualViewport?.addEventListener('resize',schedulePrep16,{passive:true});
window.visualViewport?.addEventListener('scroll',schedulePrep16,{passive:true});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedulePrep16()});
function prep16Status(p,mode){
 const valid=validPrepPlayer9(p,mode)&&(mode!=='ranked'||eligible9(p.id));
 const reason=valid?'Prêt · 6 Bottes équipées':mode==='ranked'&&!ligue.owned.length?'Aucun Buddie dans ta collection':mode==='ranked'&&!ligue.owned.some(eligible9)?'Tes Buddies sont tous au repos':'Choisis un Buddie disponible';
 return {valid,reason};
}
function syncPrep16CTA(){
 if(!prep9)return;
 const p=prep9.players[prep9.index],status=prep16Status(p,prep9.mode);
 const button=app.querySelector('[data-act="prepConfirm9"]'),label=app.querySelector('[data-prep-ready]');
 // Preserve the original eligibility checks; disabled is a visible state.
 if(button){button.disabled=!status.valid;button.setAttribute('aria-disabled',String(!status.valid))}
 if(label)label.textContent=status.reason;
 schedulePrep16();
}

const playerDraft9=i=>({id:buddies[i],skill:skills[i],cards:(i?other:deck).slice()});
const fixedPrep9=mode=>mode!=='ranked'||ligue.fixedBuddyPowers===true;
function defaultPrepSkill9(id,mode,previous){
 if(!id)return 0;
 if(fixedPrep9(mode))return KQ.signature(id);
 const pool=KQ.pool(id);return pool.includes(previous)?previous:pool[0]
}
function restorePractice9(){
 if(!practiceRestore9)return;
 for(const [i,p] of practiceRestore9.entries()){
  buddies[i]=p.id;skills[i]=p.skill;
  if(i)other=p.cards;else deck=p.cards;
 }
 practiceRestore9=null
}
function openPrep9(mode){
 void championnat11.load();
 if(mode==='ranked'&&(ligue.game||ligue.entries.length))return load9();
 restorePractice9();
 const players=[playerDraft9(0),playerDraft9(1)];
 // Keep the equipped Buddie if eligible; never substitute a different ranked Buddie silently.
 if(mode==='ranked'&&!eligible9(players[0].id))players[0].id=0;
 for(const [i,p] of players.entries())p.skill=defaultPrepSkill9(p.id,mode,i===0&&!fixedPrep9(mode)?legacyPrepSkill9:p.skill);
 prep9={mode,index:0,players,day:ligue.day,expanded:false,helpExpanded:false};
 renderPrep9()
}
const validPrepPlayer9=(p,mode)=>p.id>=1&&p.id<=52&&
 (fixedPrep9(mode)?p.skill===KQ.signature(p.id):KQ.pool(p.id).includes(p.skill))&&KQ.deckOK(p.cards);
function prepRail9(key,label,slides,chosen,kind){
 const first=slides.findIndex(s=>s.id===chosen&&!s.disabled);
 const active=first<0?slides.findIndex(s=>!s.disabled):first;
 const nav=slides.length>1;
 return '<div class="prep9-picker '+kind+'">'+(nav?'<div class="prep9-nav">'+
 '<button type="button" class="paperbtn" data-prep-nav="-1" aria-controls="prep9-'+key+'" aria-label="Précédent · '+label+'" aria-disabled="true">‹</button>'+
 '<span data-prep-count aria-hidden="true">1 / '+slides.length+'</span>'+
 '<button type="button" class="paperbtn" data-prep-nav="1" aria-controls="prep9-'+key+'" aria-label="Suivant · '+label+'" aria-disabled="false">›</button></div>':'')+
 '<div class="prep9-rail" id="prep9-'+key+'" data-prep9="'+key+'" role="group" aria-roledescription="carrousel" aria-label="'+label+'">'+slides.map((s,i)=>
 '<button type="button" class="prep9-choice '+(s.id===chosen?'is-selected':'paperbtn')+'" data-prep-choice="'+s.id+'" tabindex="'+(i===active?0:-1)+'" aria-pressed="'+(s.id===chosen)+'"'+(s.disabled?' aria-disabled="true"':'')+'>'+s.html+'</button>'
 ).join('')+'</div></div>'
}

const decisionsLot13=(function decisions13(K){

 const same=(a,b)=>a.length===b.length&&a.every((x,j)=>x===b[j]);
 const diff=(a,b)=>a.map((x,j)=>x-b[j]);
 const holds=(g,d)=>Array.isArray(d)&&d.length===4&&d.every(Number.isInteger)&&
  same(d.slice().sort((a,b)=>a-b),[0,...(g.rolls?.[g.at]||[])].sort((a,b)=>a-b));
 const copyVisible=(g,side)=>{
  // Recentrer toujours le seul joueur visible en position zéro. Cela
  // permet au moteur d'utiliser la face de relance déjà confirmée même
  // pour le joueur 2 du duel local, sans réintroduire sa graine.
  const only=(values,fallback)=>[values[side],fallback];
  return {at:g.at,over:g.over,cup:g.cup,skills:only(g.skills,0),spent:only(g.spent,false),saved:only(g.saved,0),
   targets:g.cup?[-1,-1]:only(g.targets,-1),rolls:{[g.at]:g.rolls[g.at]},decks:only(g.decks,[]),
   totals:only(g.totals,[0,0,0,0]),tokens:only(g.tokens,0),rerollFace:g.rerollFace};
 };
 const condition=n=>K.C[n]?.[1]||'Carte indisponible.';
 function preview(g,side,d,id=0,boost=-1){
  if(g?.over||![0,1].includes(side)||!holds(g,d)||!Number.isInteger(id)||!Number.isInteger(boost))return {valid:false,reason:'Placement invalide : utilise les trois dés et une case vide.'};
  const v=copyVisible(g,side);side=0;
  const s=v.skills[side],tokens=v.tokens[side],available=K.legal(v,side);
  if(boost!==-1){
   if(v.spent[side])return {valid:false,reason:'Ton pouvoir a déjà été utilisé.'};
   if(!K.enabled(v,side,d,boost))return {valid:false,reason:'Cible de pouvoir invalide pour ce placement.'};
   if(s===1&&!v.rerollFace)return {valid:false,reason:'La face de la relance n’est connue qu’après sa confirmation définitive (4, 5 ou 6).',pendingReroll:true};
  }
  const base=K.option(v,side,d,0,boost);
  if(!base)return {valid:false,reason:'Ce pouvoir ne peut pas être appliqué à ce placement.'};
  const n=v.decks[side][v.at], current=available?K.option(v,side,d,available,boost):null;
  const why=!tokens?'Aucun jeton restant.':v.at<4&&tokens===1?'Le dernier jeton est réservé à la récolte ou au séchage.':
   n===34?(base.shield?'Le Bouclier couvre déjà le même vol : inutile de dépenser un jeton.':!base.danger?'Aucun vol à bloquer avec ces dés.':'Gros molosse doit bloquer un vol.'):
   condition(n)+' Condition non remplie pour les faces actuelles.';
  if(id&&id!==available)return {valid:false,reason:id===n?why:'Cette carte ne fait pas partie du tour ou n’est pas disponible.'};
  if(id&&!current)return {valid:false,reason:why};
  const result=id?current:base;
  const noPower=id?K.option(v,side,d,id,-1):null;
  const withoutSaved=v.saved[side]?K.option({...v,saved:v.saved.map((x,j)=>j===side?0:x)},side,d,id,boost):null;
  const declic=Boolean(id&&id!==34&&(boost!==-1&&s<=4&&!noPower&&K.C[id][2](result.faces) // Pouvoir proprement déclencheur
     || (boost===-1&&v.saved[side]&&!withoutSaved&&K.C[id][2](result.faces))));
  const maxThreat=v.cup&&v.at===3?Math.max(...result.faces.slice(0,3).map(x=>Math.max(0,Math.min(2,x-1)))):0;
  const minThreat=v.cup&&v.at===3?Math.min(...result.faces.slice(0,3).map(x=>Math.max(0,Math.min(2,x-1)))):0;
  const risk=v.cup&&v.at===3?(result.shield?{min:minThreat?K.shieldBonus:0,max:maxThreat?K.shieldBonus:0,type:'shield',axes:[0,1,2]}:{min:-maxThreat,max:-minThreat,type:'attack',axes:[0,1,2]}):null;
  return {valid:true,faces:result.faces,total:result.total,delta:diff(result.total,v.totals[side]),bonus:result.bonus,
   tokensBefore:tokens,tokensAfter:tokens-Number(Boolean(id)),cost:Number(Boolean(id)),extra:result.extra,
   loss:result.loss,danger:result.danger,protected:result.danger-result.loss,shield:result.shield,save:result.save,risk,declic,
   lastFree:id&&tokens===2&&v.at<4, power: v.spent[side]?'utilisé':boost!==-1?'sélectionné':'disponible',
   potential:current?{id:available,delta:diff(current.total,base.total),bonus:current.bonus,cost:1}:null,
   reason:current?'':why};
 }
 // Tous les lancers fictifs de trois faces distinctes. Ni graine ni lancer
 // réel du championnat n'est demandé à cet aide-mémoire de construction.
 const candidates=[];
 for(let a=1;a<=4;a++)for(let b=a+1;b<=5;b++)for(let c=b+1;c<=6;c++)candidates.push(...K.lays([a,b,c]));
 const bestCard=(id,axis)=>candidates.reduce((best,d)=>{
  const p=K.C[id][2](d);return p&&(!best||p[axis]>best.bonus[axis])?{faces:d,bonus:p}:best;
 },null);
 function synergies(deck,skill){
  if(!K.deckOK(deck)||!K.skill[skill])return [];
  let pair=null;
  for(let t=0;t<5;t++)for(let j=0;j<4;j++){
   if(deck[t]===34||deck[t+1]===34)continue;
   const a=bestCard(deck[t],j),b=bestCard(deck[t+1],j);
   if(a?.bonus[j]<=0||b?.bonus[j]<=0||!a||!b)continue;
   const amount=a.bonus[j]+b.bonus[j],preferred=deck[t]===13&&deck[t+1]===39&&j===2;
   if(!pair||preferred||(!pair.preferred&&amount>pair.amount)){
    pair={kind:'suite',ids:[deck[t],deck[t+1]],axis:j,amount,parts:[a.bonus[j],b.bonus[j]],examples:[a.faces,b.faces],preferred,
     title:K.C[deck[t]][0]+' puis '+K.C[deck[t+1]][0],condition:condition(deck[t])+' '+condition(deck[t+1]),
     benefit:'Dans ces placements fictifs : +'+amount+' crans en '+K.axes[j]+' ('+a.bonus[j]+' + '+b.bonus[j]+'). Effets ordinaires, aucun bonus ajouté.',
     tradeoff:'Deux jetons, à deux étapes différentes ; garde le dernier jeton pour Récolte ou Séchage.'};
   }
  }
  let power=null;
  if(skill===6&&deck.includes(34))power={kind:'protection',title:'Bouclier + Gros molosse',condition:'Si un vol menace à la Récolte, le Molosse couvre le même vol que le Bouclier.',
    benefit:'Jusqu’à 25 g sauvés. Le Bouclier ajoute 3 crans quand il bloque une perte.',
    tradeoff:'Impossible de cumuler les deux protections sur le même vol. Le Molosse coûte un jeton ; le Bouclier est utilisable une seule fois.'};
  else if(skill===7){
   outer:for(let t=0;t<6;t++)for(const other of K.stages[t][1].filter(n=>n!==deck[t]&&n!==34))for(const d of candidates){
    if(deck[t]===34)continue;
    const a=K.C[deck[t]][2](d),b=K.C[other][2](d);
    if(!a||!b||!a.some(x=>x>0)||!b.some(x=>x>0))continue;
    const parts=a.map((x,j)=>x+b[j]);
    power={kind:'double',title:'Botte en plus + '+K.C[deck[t]][0],condition:condition(deck[t])+' Et '+condition(other),
    benefit:'Exemple fictif avec '+K.C[other][0]+' : '+parts.map((x,j)=>x? (x>0?'+':'')+x+' '+K.axes[j]:'').filter(Boolean).join(' · ')+' crans.',
    tradeoff:'La seconde Botte est gratuite une seule fois. La Botte équipée coûte toujours un jeton.'};break outer;
   }
  }else if(skill>=1&&skill<=5){
   outer:for(let t=0;t<6;t++)for(const d of candidates){
    if(deck[t]===34||K.C[deck[t]][2](d))continue;
    for(const z of d.filter(Boolean)){
     const changed=d.slice(),values=skill===1?[4,5,6]:skill===2?[7-z]:skill===3?[Math.min(6,z+4)]:[Math.min(4,z)];
     const j=skill>=4?changed.indexOf(0):changed.indexOf(z);
     const possible=values.map(n=>{const out=changed.slice();out[j]=n;return K.C[deck[t]][2](out)});
     if((skill===5&&t===0)||!possible.some(x=>x&&x.some(y=>y>0)))continue;
     power={kind:'declic',title:K.skill[skill][0]+' + '+K.C[deck[t]][0],condition:condition(deck[t]),
     benefit:skill===1?'Une relance peut rendre la Botte jouable, sans garantie avant sa confirmation.':
      skill===5?'Au tour suivant, une copie gardée peut rendre la Botte jouable.': 'Une transformation peut remplir la condition de la Botte qui échouait.',
     tradeoff:'Le pouvoir est utilisable une seule fois. Une Botte coûte un jeton ; tu peux les réserver pour un autre tour.'};break outer;
    }
   }
  }

  return [pair,power].filter(Boolean).slice(0,2);
 }
 function practice(){
  const initial=K.game(682,[13,39,15,26,34,42],K.models[3][1],9,3,7,2);
  return {game:initial, dice:[initial.rolls[0][0],initial.rolls[0][1],0,initial.rolls[0][2]],selected:-1,step:0};
 }
 function practiceSwap(p,index){
  if(!Number.isInteger(index)||index<0||index>3)return p;
  if(p.selected===-1)return {...p,selected:index};
  const dice=p.dice.slice();[dice[p.selected],dice[index]]=[dice[index],dice[p.selected]];
  return {...p,dice,selected:-1};
 }
 function practiceValidate(p){
  const n=p.game.decks[0][p.game.at],result=preview(p.game,0,p.dice,n);
  if(!result.valid)return {ok:false,reason:result.reason};
  const at=p.game.at;
  if(at===0&&p.dice[3]!==0)return {ok:false,reason:'Le Voile demande une case Rendement vide.'};
  const play=K.lock(p.game,0,p.dice,n),other=K.lock(p.game,1,K.lays(p.game.rolls[at])[0]);
  const game=K.resolve(p.game,play,other);
  if(at===1)return {ok:true,done:true,result,game};
  return {ok:true,done:false,result,next:{game,dice:[...game.rolls[game.at].slice().sort((a,b)=>b-a),0],selected:-1,step:1}};
 }
 return {preview,synergies,practice,practiceSwap,practiceValidate};
})(KQ);
let practiceLot13=null;
const practiceSeenLot13=new Set();
function firstPlayLot13(){
 const owner=ligue?.me?.id;
 return Boolean(owner&&prep9?.mode==='ranked'&&!ligue.game&&!ligue.entries?.length&&
  ligue.hasPlayed!==true&&!ligue.history?.length&&!ligue.rest?.length&&
  !practiceSeenLot13.has(owner)&&v9Read('mini-gestes13',false)!==true);
}
function practiceSeen13(){
 const owner=ligue?.me?.id;
 if(owner){practiceSeenLot13.add(owner);v9Write('mini-gestes13',true)}
}
function decisionPrep13(p,mode){
 return '<div class="prep9-actions" style="margin-top:12px"><button type="button" class="paperbtn" data-act="d13synergy" style="min-height:44px">Voir les synergies</button>'+
 (firstPlayLot13()?'<p class="prep9-help">Première partie ? Essaie deux gestes avec des dés fictifs avant de jouer.</p>'+btn('d13practice','Essai facultatif · 2 gestes','paperbtn'):'')+'</div>';
}
function decisionPrompt13(){
 const p=prep9?.players?.[prep9.index];
 if(!p||!KQ.skill[p.skill])return sheet('Mes synergies','<p>Choisis un Buddie disponible pour examiner ses interactions avec ton deck.</p>'+btn('close','Retour au choix','wide'));
 const tips=decisionsLot13.synergies(p.cards,p.skill);
 const text=tips.map(t=>'<section style="border-top:1px solid #9a9170;padding:12px 0"><h3>'+escape9(t.title)+'</h3><p><b>Condition.</b> '+escape9(t.condition)+'</p><p><b>Effet.</b> '+escape9(t.benefit)+'</p><p><b>Compromis.</b> '+escape9(t.tradeoff)+'</p></section>').join('');
 sheet('Mes synergies', '<p>Exemples théoriques, sans connaître tes futurs dés. Aucun bonus ni action automatique.</p>'+(text||'<p>Aucune interaction précise à te proposer avec ce deck. Tes cartes restent jouables selon leur condition.</p>')+btn('close','Retour au deck','wide'));
}
function drawPractice13(note=''){
 if(!practiceLot13)return;
 const p=practiceLot13,n=p.game.decks[0][p.game.at],result=decisionsLot13.preview(p.game,0,p.dice,n);
 const rows=axes.map((name,j)=>{
  const v=p.dice[j],pressed=p.selected===j;
 return '<button type="button" class="lane c'+j+' '+(pressed?'marked':'')+'" data-act="d13slot-'+j+'" aria-pressed="'+pressed+'" style="min-height:52px;width:100%;margin-bottom:4px"><span>'+name+'</span><span>'+die(v)+'</span><strong>'+ (v?'Dé '+v:'Vide')+'</strong></button>'
 }).join('');
 sheet('Deux gestes · '+(p.step+1)+'/2','<p>Simulation hors championnat · Aucune sauvegarde de jeu modifiée.</p><h3>'+escape9(C[n][0])+'</h3><p>'+escape9(explanation(n))+'</p>'+rows+
 '<p role="status">'+escape9(note||'Touche deux cases pour échanger leurs dés.')+'</p>'+
 '<p><b>Essai :</b> '+escape9(result.valid?result.bonus.map((v,j)=>v?gain10(j,v)+' '+axes[j]:'').filter(Boolean).join(' · ')+' · 1 jeton fictif':result.reason)+'</p>'+
 btn('d13check','Tester la Botte','wide')+btn('d13dismiss','Quitter cet essai facultatif','wide paperbtn'));
}
function actionDecision13(a,i){
 if(a==='d13synergy'&&screen==='prep9'){decisionPrompt13();return true}
 if(a==='d13practice'&&screen==='prep9'&&firstPlayLot13()){practiceLot13=decisionsLot13.practice();drawPractice13();return true}
 if(a==='d13slot'&&screen==='prep9'&&practiceLot13){practiceLot13=decisionsLot13.practiceSwap(practiceLot13,i);drawPractice13();modal.querySelector('[data-act="d13slot-'+i+'"]')?.focus();return true}
 if(a==='d13check'&&screen==='prep9'&&practiceLot13){
  const tested=decisionsLot13.practiceValidate(practiceLot13);
  if(!tested.ok){drawPractice13(tested.reason);return true}
  if(!tested.done){practiceLot13=tested.next;drawPractice13('Bien joué : +3 crans en Visuel. À toi de déclencher Reprise experte.');return true}
  practiceLot13=null;practiceSeen13();
  sheet('Deux gestes réussis','<p>Voile d’ombrage +3 crans en Visuel, puis Reprise experte +1 cran : +4 crans de bonus ordinaires avec 2 jetons fictifs. Tu peux maintenant jouer librement.</p>'+btn('d13dismiss','Retour à la préparation','wide'));
  return true
 }
 if(a==='d13dismiss'&&screen==='prep9'){practiceLot13=null;practiceSeen13();if(modal.open)modal.close();renderPrep9();app.querySelector('[data-act="prepConfirm9"]')?.focus();return true}
 return false
}
function decisionCurrent13(p){
 // Pour une relance locale déjà engagée, prendre la face effective affichée
 // par le moteur, jamais la calculer à l'avance depuis la graine.
 let state=g;
 if(rerolled()&&!g.rerollFace){
  const j=dice.indexOf(boost);
  const face=p?.faces?.[j]+(g.targets[side]===j?p.hit:0);
  if(j>=0&&face>=4&&face<=6)state={...g,rerollFace:face};
 }
 return decisionsLot13.preview(state,side,dice,on?KQ.legal(g,side):0,boost)
}
function decisionNotes13(info){
 if(!info.valid)return '';
 const parts=[];
 if(info.lastFree)parts.push('Ce choix laisse le dernier jeton réservé à Récolte ou Séchage.');
 if(info.risk){
  const r=info.risk;
  parts.push(r.type==='attack'?'Effet certain avant arbitrage. Risque : '+(r.min===r.max?'−'+Math.abs(r.min):'jusqu’à −'+Math.abs(r.min))+' crans sur une seule qualité, cible inconnue.':'Bouclier armé : bonus de 3 crans si une perte est vraiment bloquée.');
 }
 return parts.length?'<p style="font-size:12px;line-height:1.3;margin:5px 8px" class="guide" role="note">'+escape9(parts.join(' '))+'</p>':'';
}
function decisionPotential13(info,j){
 if(on||targeting||!info.valid||!info.potential||!info.potential.delta[j])return '';
 const v=info.potential.delta[j];
 return '<small style="font-size:10px;display:block;white-space:normal" aria-label="Avec la Botte, si activée">'+escape9('Botte : '+gain10(j,v))+'</small>'
}

function renderPrep9(){
 const {mode,index,players,expanded,helpExpanded}=prep9,p=players[index];
 const ranked=mode==='ranked',local=mode==='local',fixed=fixedPrep9(mode);
 const owned=ligue.owned.length,available=ligue.owned.filter(eligible9).length;
 const options=(ranked?ligue.owned:BUDDIES.map(b=>b.id)).slice().sort((a,b)=>ranked?Number(eligible9(b))-Number(eligible9(a))||a-b:a-b);
 const {valid,reason}=prep16Status(p,mode);
 const buddySlides=options.map(id=>{
  const rest=ranked&&!eligible9(id);
  const k=KQ.signature(id);
  const advantage=fixed?'<small>'+escape9(pow(k))+'</small>':'<small>Pouvoir au choix · '+KQ.pool(id).length+'</small>';
  return {id,disabled:rest,html:portrait(id).replace('<img ','<img decoding="async" loading="lazy" ')+'<span><strong>'+escape9(bname(id))+'</strong>'+chip(id)+(rest?'<span class="prep16-rest">Au repos · indisponible</span>':'')+advantage+'<small class="prep9-equipped">✓ Choisi</small></span>'}
 });
 const stageCards=p.cards.map((id,i)=>'<section class="prep9-step" aria-labelledby="prep9-stage-'+i+'"><h3 id="prep9-stage-'+i+'">'+(i+1)+'. '+escape9(title(i))+'</h3>'+
 prepRail9('card'+i,escape9(title(i)),stages[i][1].map(n=>({id:n,html:img(n)+
 '<span class="prep9-card-copy"><strong>'+escape9(C[n][0])+'</strong><small class="prep9-equipped">✓ Équipée</small>'+(ranked?markB10(n,true):'')+
 '<span class="prep9-card-effect">'+escape9(explanation(n))+'</span></span>'})),id,'prep9-bottes')+
 '</section>').join('');
 const heading=ranked?'Préparer la partie du jour':local?'Préparer le joueur '+(index+1):'Préparer l’entraînement';
 const description=ranked?available+' disponible'+(available===1?'':'s')+' sur '+owned+(owned>available?' · Les derniers Buddies joués sont au repos.':''):'Hors classement · '+(local?'Duel sur le même téléphone':'Contre l’ordinateur');
 screen='prep9';
 paint('<section class="prep9 paper v16-prep"><div class="prep16-scroll"><header><h1 tabindex="-1">'+heading+'</h1><p>'+description+'</p></header>'+
 (options.length?'<section class="prep9-profile" aria-labelledby="prep9-buddies"><div class="row"><h2 id="prep9-buddies">Buddie</h2>'+(ranked?club115.button():'')+'</div>'+
 '<p class="prep9-help">Fais défiler les portraits, puis touche celui que tu veux jouer.</p>'+
 prepRail9('buddy','Buddies',buddySlides,p.id,'prep9-buddies')+
 '<div data-prep-profile>'+prepPower9(p,mode)+'</div></section>':'<p>Récupère un premier Buddie dans le jeu pour participer au championnat.</p>')+
 '<details class="prep9-cards"'+(expanded?' open':'')+'><summary>Mes 6 Bottes · Voir ou modifier<span class="prep9-strip" aria-hidden="true">'+p.cards.map(id=>img(id).replace(' loading="lazy"','')).join('')+'</span></summary><p class="prep9-help">Une carte par étape. Fais défiler, puis touche une carte pour l’équiper.</p><div>'+stageCards+'</div></details>'+
 (ranked?'<p class="prep9-note">À terminer avant 21 h (Paris). Ton Buddie, son pouvoir et tes six Bottes seront enregistrés au départ. Tu pourras reprendre ta partie.</p>':local&&!index?'<p class="prep9-note">Passe ensuite le téléphone au joueur 2. Chacun prépare son Buddie et ses six Bottes.</p>':'')+
 (ranked&&!owned?btn('exit9','Retour au jeu','green wide'):'')+
 '<details class="prep16-help"'+(helpExpanded?' open':'')+'><summary>Aide et synergies</summary>'+decisionPrep13(p,mode)+'</details></div>'+
 '<footer class="prep16-footer"><p class="prep16-ready" data-prep-ready>'+escape9(reason)+'</p>'+
 btn('prepBack9',local&&index?'Retour J1':'Retour','paperbtn')+
 '<span class="prep16-confirm" data-prep-confirm><button type="button" data-act="prepConfirm9" aria-disabled="'+String(!valid)+'"'+(valid?'':' disabled')+'>'+
 (ranked?'Confirmer et jouer':local&&!index?'Valider et passer au joueur 2':'Confirmer et lancer le duel')+'</button></span></footer></section>');
 fitPrep16();
 app.querySelectorAll('.prep9-rail').forEach(wirePrepRail9);
 const aid=app.querySelector('.prep16-help');
 aid.addEventListener('toggle',()=>{if(prep9&&aid.isConnected)prep9.helpExpanded=aid.open});
 const details=app.querySelector('.prep9-cards');
 details.addEventListener('toggle',()=>{
  if(app.querySelector('.prep9-cards')!==details||!prep9)return;
  prep9.expanded=details.open;
  if(details.open)details.querySelectorAll('.prep9-rail').forEach(positionPrepRail9);
  schedulePrep16()
 });
}
function prepPower9(p,mode){
 if(!p.id)return '<p class="prep9-effect">Choisis un Buddie disponible pour commencer.</p>';
 const fixed=fixedPrep9(mode);
 const label=fixed?'Pouvoir propre à '+escape9(bname(p.id)):'Pouvoir · choix de la journée en cours';
 const choices=fixed?'':
 prepRail9('skill','Pouvoirs',KQ.pool(p.id).map(id=>({id,html:'<strong>'+escape9(pow(id))+'</strong>'})),p.skill,'prep9-powers');
 return '<div class="prep9-power"><span>'+label+'</span>'+choices+
 '<p class="prep9-effect" data-prep-summary="skill"><strong>'+escape9(pow(p.skill))+'</strong> · '+escape9(desc(p.skill))+'</p></div>'
}
const prepSlides9=rail=>[...rail.querySelectorAll('[data-prep-choice]')];
const prepOffset9=(rail,slide)=>slide.getBoundingClientRect().left-rail.getBoundingClientRect().left+rail.scrollLeft;
function scrollPrepRail9(rail,slide,smooth=false){
 if(!slide)return;
 const left=Math.round(prepOffset9(rail,slide)-parseFloat(getComputedStyle(rail).paddingLeft));
 rail.scrollTo({left,behavior:smooth&&!matchMedia('(prefers-reduced-motion: reduce)').matches?'smooth':'auto'})
}
function prepRailCounter9(rail){
 const slides=prepSlides9(rail),picker=rail.closest('.prep9-picker'),count=picker.querySelector('[data-prep-count]');
 if(!count||!rail.clientWidth)return;
 const left=rail.getBoundingClientRect().left;
 const visible=slides.findIndex(s=>s.getBoundingClientRect().right>left+12);
 // Warm only the visible slice and one neighbouring illustration on each side.
 const right=rail.getBoundingClientRect().right,first=Math.max(0,visible-1);
 for(let i=first;i<slides.length;i++){
  const img=slides[i].querySelector('img');
  if(img?.loading==='lazy'){img.loading='eager';img.decoding='auto'}
  if(slides[i].getBoundingClientRect().left>=right)break;
 }
 const max=rail.scrollWidth-rail.clientWidth;
 const end=rail.scrollLeft>=max-2;
 count.textContent=(end&&max>2?slides.length:Math.max(1,visible+1))+' / '+slides.length;
 picker.querySelector('[data-prep-nav="-1"]').setAttribute('aria-disabled',String(rail.scrollLeft<=2));
 picker.querySelector('[data-prep-nav="1"]').setAttribute('aria-disabled',String(end))
}
function positionPrepRail9(rail){
 if(!rail.clientWidth)return;
 scrollPrepRail9(rail,rail.querySelector('[aria-pressed="true"],[tabindex="0"]'));
 prepRailCounter9(rail)
}
function wirePrepRail9(rail){
 rail.addEventListener('scroll',()=>prepRailCounter9(rail),{passive:true});
 positionPrepRail9(rail)
}
function prepSetFocus9(rail,slide){
 for(const s of prepSlides9(rail))s.tabIndex=s===slide?0:-1;
 slide.focus({preventScroll:true})
}
function prepSelect9(rail,choice){
 if(!prep9||choice.getAttribute('aria-disabled')==='true')return;
 const {mode,index,players}=prep9,p=players[index],key=rail.dataset.prep9,n=Number(choice.dataset.prepChoice);
 if(key==='buddy'&&n>=1&&n<=52&&(mode!=='ranked'||eligible9(n))){
  p.skill=defaultPrepSkill9(n,mode,p.id===n?p.skill:undefined);p.id=n;
  const profile=app.querySelector('[data-prep-profile]');
  profile.innerHTML=prepPower9(p,mode);
  profile.querySelectorAll('.prep9-rail').forEach(wirePrepRail9);
  say(bname(n)+' choisi · '+pow(p.skill));
 }else if(key==='skill'&&!fixedPrep9(mode)&&p.id&&KQ.pool(p.id).includes(n)){
  p.skill=n;
  app.querySelector('[data-prep-summary="skill"]').innerHTML='<strong>'+escape9(pow(n))+'</strong> · '+escape9(desc(n));
  say(pow(n)+' choisi');
 }else if(/^card[0-5]$/.test(key||'')&&stages[Number(key[4])][1].includes(n)){
  const step=Number(key[4]);
  p.cards[step]=n;
  app.querySelectorAll('.prep9-cards .prep9-strip img')[step].src=ART[n];
  say(C[n][0]+' équipée · '+title(step));
 }else return;
 for(const entry of prepSlides9(rail)){
  entry.classList.toggle('is-selected',entry===choice);
  entry.classList.toggle('paperbtn',entry!==choice);
  entry.setAttribute('aria-pressed',String(entry===choice))
 }
 prepSetFocus9(rail,choice);
 syncPrep16CTA()
}
app.addEventListener('click',e=>{
 if(screen!=='prep9'||busy9)return;
 const choice=e.target.closest('[data-prep-choice]');
 if(choice)return prepSelect9(choice.closest('.prep9-rail'),choice);
 const nav=e.target.closest('[data-prep-nav]');
 if(!nav||nav.getAttribute('aria-disabled')==='true')return;
 const rail=el(nav.getAttribute('aria-controls')),slides=prepSlides9(rail),dir=Number(nav.dataset.prepNav),left=rail.getBoundingClientRect().left;
 const target=dir>0?slides.find(s=>s.getBoundingClientRect().left>left+12):slides.slice().reverse().find(s=>s.getBoundingClientRect().left<left-2);
 scrollPrepRail9(rail,target,true)
});
app.addEventListener('keydown',e=>{
 if(screen!=='prep9'||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
 const choice=e.target.closest('[data-prep-choice]');
 if(!choice)return;
 const rail=choice.closest('.prep9-rail'),slides=prepSlides9(rail),i=slides.indexOf(choice);
 const target=slides[e.key==='Home'?0:e.key==='End'?slides.length-1:i+(e.key==='ArrowRight'?1:-1)];
 if(!target)return;
 e.preventDefault();prepSetFocus9(rail,target);scrollPrepRail9(rail,target)
});
window.addEventListener('resize',()=>{if(screen==='prep9')app.querySelectorAll('.prep9-rail').forEach(prepRailCounter9)});

function confirmPrep9(){
 if(screen!=='prep9'||!prep9)return;
 const {mode,index,players,day}=prep9,p=players[index],valid=w=>validPrepPlayer9(w,mode);
 if(!valid(p))return;
 if(mode==='ranked'){
  if(ligue.game||ligue.entries.length||day!==ligue.day)return load9();
  if(!eligible9(p.id))return openPrep9(mode);
  return request9({action:'start',day,buddie:p.id,skill:p.skill,deck:p.cards},d=>{
   practiceSeen13();
   // Only a confirmed start equips the draft for later visits. The actual saved game is authoritative.
   deck=p.cards.slice();buddies[0]=p.id;skills[0]=p.skill;v9Write('equippedDeck',deck);v9Write('equippedBuddy',p.id);
   prep9=null;ligue.game=d.game;ligue.revision=d.revision;resume9()
  })
 }
 if(mode==='local'&&!index){prep9.index=1;prep9.expanded=false;prep9.helpExpanded=false;return renderPrep9()}
 if(!valid(players[0]))return;
 practiceRestore9=[playerDraft9(0),playerDraft9(1)];
 duo=mode==='local';
 for(const [i,w] of players.slice(0,duo?2:1).entries()){
  buddies[i]=w.id;skills[i]=w.skill;
  if(i)other=w.cards.slice();else deck=w.cards.slice();
 }
 prep9=null;newGame()
}
function backPrep9(){
 if(screen!=='prep9'||!prep9)return;
 if(prep9.mode==='local'&&prep9.index){prep9.index=0;prep9.expanded=false;prep9.helpExpanded=false;return renderPrep9()}
 const solo=prep9.mode==='solo';prep9=null;
 if(['preparation','reprise','entrainement','duel-local'].includes(opening91()))return location.assign(home9);
 setup();
 if(solo){app.querySelector('[data-act="free"]')?.focus();leagueAction('free')}
 else app.querySelector('[data-act="'+(opening91()==='duel-local'?'free':'cup')+'"]')?.focus()
}
function chooseSide(){return openPrep9('local')}
function newGame(same=false){
 const seed=same?g.seed:Math.floor(Math.random()*4294967296);
 if(!same&&!duo){other=models[Math.floor(Math.random()*models.length)][1].slice()}
 if(!same&&!duo){
  buddies[1]=Math.floor(Math.random()*52)+1;
  skills[1]=KQ.signature(buddies[1]);
 }
 g=KQ.game(seed,deck,other,...buddies,...skills);
 draw=KQ.rng(seed^0x73C41E6B);
 edit=0;undo=null;
 stage()
}
function handoff(i){
 screen='handoff';say('');
 side=i;
 paint(`<section class="pass"><div class="eyebrow">KANAB QUEST · ${title(g.at)}</div><div class="dice">${[5,3,6].map(die).join('')}</div><h1 tabindex="-1">Au joueur ${i+1}</h1><p>${i?'Premier placement masqué. ':''}Passe le téléphone au joueur ${i+1}.</p>${btn('see','Je suis le joueur '+(i+1))}</section>`)
}
let loicTable9=null;
const loicReturn9='/arene/placard?view=competition&guide=loic-dice';
function loicFresh9(seed){
 g=KQ.game(seed,models[0][1],models[1][1],1,4);
 draw=KQ.rng(seed^0x73C41E6B);duo=false;side=edit=0;undo=null;
}
function loicReplay9(moves){
 for(const move of moves){
  g=KQ.resolve(g,move,Rival.play(g,1,draw));
 }
}
async function bootLoic9(){
 screen='loic-loading';
 paint('<section class="pass"><h1 tabindex="-1">La Table avec Loïc</h1><p role="status">Préparation de l’exercice…</p></section>');
 const kit=await import('./loic-session-v1.mjs').catch(()=>null);
 let run=null;
 try {run=kit?.readLoicTable(window.sessionStorage)}catch{}
 loicTable9={kit,run,saved:!!run};
 loicFresh9(run?.seed??Math.floor(Math.random()*4294967296));
 if(run)try{
  loicReplay9(run.moves);
 }catch{
  loicTable9.run=null;loicTable9.saved=false;loicFresh9(run.seed);
 }
 if(g.log.length)return reveal();
 screen='loic-start';
 paint('<section class="pass"><h1 tabindex="-1">La Table avec Loïc</h1><p>Buddie et six Bottes de prêt. Termine les six étapes ; peu importe le verdict.</p>'+
  '<div class="loicLoan9"><div>'+portrait(1)+'</div><div><b>'+bname(1)+'</b><p>'+pow(g.skills[0])+' · Buddie prêté</p></div></div><div class="prep9-strip">'+g.decks[0].map(id=>img(id,C[id][0]).replace(' loading="lazy"','')).join('')+'</div>'+
  '<p>Exercice hors classement. Aucun achat ni pack nécessaire.</p>'+
  btn('loicStart9','Lancer les premiers dés')+btn('loicExit9','Retour au guide','paperbtn')+'</section>');
}
function loicRecord9(){
 if(!loicTable9||!loicTable9.saved)return;
 try {
  const {kit,run}=loicTable9;
  const moves=g.log.map(({a})=>({dice:a.dice,id:a.id,boost:a.boost,...(a.aim===undefined?{}:{aim:a.aim})}));
  loicTable9.saved=kit.saveLoicTable(window.sessionStorage,run,moves);
 }catch{loicTable9.saved=false}
}
function loicHint9(t){
 return '<p class="loicTurn9"><b>Loïc · '+(t+1)+'/6.</b> '+[
  'Glisse un dé ou touche deux cases. Regarde « Après », puis valide tes dés.',
  'Touche ta Botte pour lire sa condition. Si elle est prête, « Activer » engage un jeton à la validation.',
  'Choisis la qualité à affaiblir en floraison, puis valide ton placement.',
  'Tu peux utiliser ton pouvoir s’il est encore disponible. Lis l’effet avant de valider.',
  'Compare la protection de ton rendement et les autres critères avant la récolte.',
  'Vérifie ton dernier placement et valide pour obtenir le verdict.'
 ][t]+'</p>';
}
function stage(){
 held=[];side=0;
 if(duo)return handoff(0);
 if(!g.cup)held[1]=Rival.play(g,1,draw);
 start()
}
function start(){
 screen='plan';pick=-1;on=false;boost=-1;targeting=false;aimPick=KQ.aim(g,side);
 dice=[...g.rolls[g.at],0];
 const begin=performance.now();
 plan(true); // état et commandes disponibles sans attendre l'illustration
 traceTransition152('plan',performance.now()-begin);
 queueDeal152();
 warmStage152(g.at+1)
}


function readyOption(){
 const n=KQ.legal(g,side);
 return n?KQ.option(g,side,dice,n,boost):null
}
function preview(){
 return on&&readyOption()||KQ.option(g,side,dice,0,boost)
}
const head=(t,txt,sub='')=>`<header class="stage row"><img src="${SCENES[t]}" decoding="async" alt=""><div><div class="eyebrow">${`ÉTAPE ${t+1} / 6`} ${sub}</div><h1 tabindex="-1">${txt}</h1></div>${window.TableSon15?.button()||''}${btn('menu','Menu','paperbtn mini')}</header>`;
const explanation=(id)=>fullTips[id]||C[id][1].replace(/([+−][123]) (Terpènes|Cannabinoïdes|Visuel|Rendement)/g,(_,n,a)=>n[0]+(Number(n[1])*[0.1,0.2,2,5][axes.indexOf(a)]).toFixed(axes.indexOf(a)<2?1:0).replace('.',',')+[' pt de terpènes',' pt de cannabinoïdes',' en visuel',' g'][axes.indexOf(a)]);
function helpColor(s,j){
 return s?'<b class="'+(s>0?'plus':'neg')+'">'+shortGain(s,j)+'</b>':''
}
/* KQ-TABLE16 */
const tactical16Style=document.createElement('style');tactical16Style.textContent="\n/* KQ-TABLE16 : espace disponible, pas modèle de téléphone. */\n#app:has(.kqTable16){align-items:start;padding-block:max(5px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-bottom))}\n.table.play7.kqTable16{max-width:980px;margin:0 auto}\n.table.play7.kqTable16>header.stage{min-height:52px!important;padding:2px 6px!important;gap:6px!important;margin:0;align-items:center}\n.table.play7.kqTable16>header.stage img{width:37px!important;height:37px!important;aspect-ratio:1;border-radius:10px;flex:none!important;object-fit:cover}\n.table.play7.kqTable16>header.stage .eyebrow{font-size:.6875rem;line-height:1.04;letter-spacing:.045em;margin-bottom:2px}\n.table.play7.kqTable16>header.stage h1{font-size:clamp(1.25rem,5.4vw,1.7rem)!important;line-height:1.04;overflow-wrap:normal!important;text-wrap:pretty;letter-spacing:-.02em}\n.table.play7.kqTable16>header.stage>button{min-height:44px!important;min-width:44px!important;padding:4px 7px!important;font-size:1rem}\n.table.play7.kqTable16 .playGrid{grid-template-columns:minmax(0,1fr) minmax(0,.92fr);grid-template-areas:'dice hands' 'dice end';align-items:start;gap:7px 12px;margin:5px 0 0}\n.table.play7.kqTable16 .hands{display:grid;grid-template-columns:minmax(0,1fr);gap:0;align-items:start}\n.table.play7.kqTable16 .hands .hand7.self{display:grid;grid-template-columns:minmax(0,1fr) minmax(92px,28%);align-items:center;gap:3px;padding:3px!important;overflow:visible}\n.table.play7.kqTable16 .hands .hand7.self button.showCard{\n display:grid!important;grid-template-columns:clamp(46px,15vw,80px) minmax(0,1fr)!important;\n grid-template-areas:'photo head' 'photo caption' 'photo condition'!important;\n gap:2px 6px!important;align-items:center;min-height:44px;padding:2px!important;align-self:stretch\n}\n.table.play7.kqTable16 .hands .hand7.self .cardBody{display:contents!important}\n.table.play7.kqTable16 .hands .hand7.self .sideLabel{\n grid-area:head;display:flex;align-items:center;justify-content:space-between;gap:2px;\n border-radius:5px;padding:2px 4px!important;min-width:0;font:700 .75rem/1.1 S,system-ui,sans-serif\n}\n.table.play7.kqTable16 .hands .hand7.self .sideLabel b{font:800 .8125rem/1.15 B,system-ui,sans-serif}\n.table.play7.kqTable16 .hands .hand7.self .sideLabel small{font-size:.6875rem;white-space:normal;text-align:right}\n.table.play7.kqTable16 .hands .hand7.self .sideLabel .token{width:9px;height:9px;margin-right:2px}\n.table.play7.kqTable16 .hands .hand7.self .cardBody .print{\n grid-area:photo;width:100%!important;max-width:none!important;margin:0!important;align-self:center;justify-self:center\n}\n.table.play7.kqTable16 .hands .hand7.self .print img{width:100%;height:auto;max-height:none;object-fit:cover;border-radius:5px}\n.table.play7.kqTable16 .hands .hand7.self .print i{width:17px;height:17px;right:2px;bottom:2px}\n.table.play7.kqTable16 .hands .hand7.self .summary7{grid-area:caption;display:grid;gap:2px;padding:0!important;margin:0;align-self:center;min-width:0}\n.table.play7.kqTable16 .hands .hand7.self .summary7 b{font:800 clamp(1.00rem,4.0vw,1.4rem)/1.06 B,system-ui,sans-serif!important;overflow-wrap:anywhere;hyphens:auto;text-wrap:pretty}\n.table.play7.kqTable16 .hands .hand7.self .summary7>span{font:700 .8125rem/1.12 S,system-ui,sans-serif!important;overflow-wrap:anywhere;text-wrap:pretty}\n.table.play7.kqTable16 .hands .hand7.self .law{grid-area:condition;display:block;font:600 .75rem/1.16 S,system-ui,sans-serif!important;padding:0!important;margin:0!important;text-align:left!important;min-height:0!important;overflow-wrap:anywhere}\n.table.play7.kqTable16 .hands .hand7.self>.mini,.table.play7.kqTable16 .hands .hand7.self>.noplay{margin:0!important;min-height:44px!important;min-width:44px!important;max-width:100%;padding:5px!important;font:800 1rem/1.03 B,system-ui,sans-serif!important;overflow-wrap:anywhere;text-wrap:pretty}\n.table.play7.kqTable16 .hands .hand7.self>.noplay{font:700 .8125rem/1.2 S,system-ui,sans-serif!important;text-align:center;border:1px dashed #7e8d76;border-radius:7px}\n.table.play7.kqTable16 .dieSide{display:grid;gap:3px;min-width:0}\n.table.play7.kqTable16 .dieSide .hint{display:flex;min-height:27px!important;margin:0!important;padding:0 2px;font:650 .75rem/1.14 S,system-ui,sans-serif;overflow-wrap:anywhere;text-wrap:pretty}\n.table.play7.kqTable16 .dieSide .paper.mat{padding:5px 7px!important;filter:none;border-image-width:12px}\n.table.play7.kqTable16 .mat>.row,.table.play7.kqTable16 .mat>.lane{\n grid-template-columns:minmax(0,1.12fr) minmax(44px,.61fr) minmax(0,1.14fr)!important;\n gap:2px;padding-inline:5px 3px;align-items:center\n}\n.table.play7.kqTable16 .mat>.ruler{min-height:15px;margin:0;font-size:.6875rem;line-height:1.03;letter-spacing:.04em}\n.table.play7.kqTable16 .mat>.lane{min-height:44px!important;margin:1px 0!important;padding-block:0!important;border-left-width:4px;border-radius:5px;overflow:visible}\n.table.play7.kqTable16 .mat>.lane:active{background:#ffdfa0}\n.table.play7.kqTable16 .mat>.lane .info{min-width:0}\n.table.play7.kqTable16 .mat>.lane .info b{font:800 clamp(1.00rem,4.0vw,1.24rem)/1.05 B,system-ui,sans-serif!important;overflow-wrap:anywhere}\n.table.play7.kqTable16 .mat>.lane .info small{font:650 .6875rem/1.15 S,system-ui,sans-serif;white-space:normal;margin-top:1px}\n.table.play7.kqTable16 .lane .dpos{min-height:44px!important;min-width:44px;justify-content:flex-start;gap:2px}\n.table.play7.kqTable16 .lane .dpos .cube{width:clamp(31px,9vw,42px)!important;flex:0 0 auto;padding:4px}\n.table.play7.kqTable16 .lane .dpos :is(.extra9,.future9){max-width:100%;font-size:.6875rem!important;line-height:1.02;white-space:normal;padding:2px}\n.table.play7.kqTable16 .lane .after9{font:800 clamp(1.10rem,4.6vw,1.40rem)/1.02 B,system-ui,sans-serif!important;white-space:normal;overflow-wrap:anywhere;min-width:0;text-align:right}\n.table.play7.kqTable16 .lane .after9 small{font:700 .6875rem/1.11 S,system-ui,sans-serif!important;margin:1px 0 0;white-space:normal;display:block;letter-spacing:0;text-wrap:pretty}\n.table.play7.kqTable16 .lane .kq16Aux{color:#075749;min-height:.76rem}\n.table.play7.kqTable16 .lane .kq16Aux.kq16Minus,.table.play7.kqTable16 .lane .kq16Minus{color:#8f321e}\n.table.play7.kqTable16 .lane .kq16Plus{color:#075749}\n.table.play7.kqTable16 .lane .kq16Projection{display:block;color:#075749;font-weight:800}\n.table.play7.kqTable16 .lane .kq16Projection.kq16Minus{color:#8f321e}\n.table.play7.kqTable16 .lane .kq16Source{font-size:.6875rem!important;line-height:1.1}\n.table.play7.kqTable16 .lane .after9.kq-score15::after{display:none!important}\n.table.play7.kqTable16 .lane .after9.kq-score15{color:inherit!important}\n.table.play7.kqTable16 .lane .after9.kq-score15 small{visibility:visible!important}\n.table.play7.kqTable16 .showCard:has(.kq-choice15) :is(.print,.summary7,.law){visibility:visible!important}\n.table.play7.kqTable16 .showCard>.kq-choice15{display:none!important}\nbody:has(.table.play7.kqTable16) #kq118 .kq-panel{visibility:hidden!important}\n.table.play7.kqTable16 .kq16DragStatus{display:block;font-weight:800;color:#075749}\n.table.play7.kqTable16 .kq16DragStatus.kq16Minus{color:#8f321e}\n.table.play7.kqTable16 .turnEnd{display:grid;grid-template-columns:minmax(0,1fr);gap:4px;align-items:stretch}\n.table.play7.kqTable16 .turnEnd .boostBox{min-height:48px!important;padding:5px 9px!important;gap:5px;overflow-wrap:anywhere}\n.table.play7.kqTable16 .turnEnd .boostBox img{width:35px!important;height:39px!important;flex:none}\n.table.play7.kqTable16 .turnEnd .boostBox>div{min-width:0;flex:1}\n.table.play7.kqTable16 .turnEnd .boostBox b{font:800 1rem/1.06 B,system-ui,sans-serif!important}\n.table.play7.kqTable16 .turnEnd .boostBox small{font:600 .6875rem/1.15 S,system-ui,sans-serif!important;text-wrap:pretty}\n.table.play7.kqTable16 .turnEnd .boostBox strong{font:800 .875rem/1.15 B,system-ui,sans-serif;white-space:normal}\n.table.play7.kqTable16 .turnEnd .actions{display:block;width:100%;margin:0!important}\n.table.play7.kqTable16 .turnEnd .actions button{display:block;width:100%;min-height:48px!important;padding:5px 8px!important;margin:0!important;font:800 1.15rem/1.06 B,system-ui,sans-serif!important;text-wrap:pretty}\n.table.play7.kqTable16 .aimPanel{padding:0!important;margin:0}\n.table.play7.kqTable16 .aimPanel b{display:block!important;font:700 .75rem/1.12 S,system-ui,sans-serif;text-align:left;color:#fff4d8}\n.table.play7.kqTable16 .aimPanel>div{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;margin-top:2px}\n.table.play7.kqTable16 .aimPanel button{min-width:44px;min-height:44px;padding:3px 4px!important;font:800 .9375rem/1.05 B,system-ui,sans-serif;overflow-wrap:anywhere}\n.table.play7.kqTable16 .kqMore16{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1.3fr);gap:5px;align-items:start;margin-top:5px}\n.table.play7.kqTable16 .kqMore16>button,.table.play7.kqTable16 .kqMore16 summary,.table.play7.kqTable16 .kqMore16 .tie8,.table.play7.kqTable16 .kqMore16 .compare10{\n min-height:44px!important;min-width:44px;padding:6px!important;display:flex;align-items:center;justify-content:center;text-align:center;gap:6px;font:700 .875rem/1.15 S,system-ui,sans-serif;color:#fff2ce\n}\n.table.play7.kqTable16 .kqMore16>button{color:var(--ink);font:800 1rem/1.05 B,system-ui,sans-serif}\n.table.play7.kqTable16.selecting .kqMore16 details{grid-column:1/-1}\n.table.play7.kqTable16 .kqMore16 details{border:1px solid #aa8b52;border-radius:8px;background:#123d35}\n.table.play7.kqTable16 .kqMore16 details[open]{grid-column:1/-1}\n.table.play7.kqTable16 .kqMore16 details[open] summary{border-bottom:1px solid #aa8b5260}\n.table.play7.kqTable16 .kqMore16 details[open] .hand7.theirs{margin:5px;color:var(--ink)}\n.table.play7.kqTable16 .kqMore16 summary::before{content:'＋';font-size:1.10rem;font-weight:800}\n.table.play7.kqTable16 .kqMore16 details[open]>summary::before{content:'−'}\n.table.play7.kqTable16 .kqMore16 .guide{padding:6px;font-size:.8125rem!important;color:#fff2ce}\n.table.play7.kqTable16 .loicTurn9{padding:4px 6px;font-size:.75rem;line-height:1.15;margin:3px 0}\n@media(max-width:639px){\n .table.play7.kqTable16{max-width:510px}\n .table.play7.kqTable16 .playGrid{grid-template-columns:minmax(0,1fr)!important;grid-template-areas:'hands' 'dice' 'end'!important;gap:4px!important}\n .table.play7.kqTable16 .turnEnd{grid-template-columns:minmax(0,1fr) minmax(0,.97fr);gap:4px}\n .table.play7.kqTable16 .turnEnd .boostBox{display:grid;grid-template-columns:29px minmax(0,1fr);grid-template-areas:'portrait copy' 'portrait label';gap:1px 4px;padding:5px 7px!important;min-height:44px!important}\n .table.play7.kqTable16 .turnEnd .boostBox>:is(img,.extraArt){grid-area:portrait;width:29px!important;height:37px!important}\n .table.play7.kqTable16 .turnEnd .boostBox>div{grid-area:copy}\n .table.play7.kqTable16 .turnEnd .boostBox>strong{grid-area:label;text-align:left}\n .table.play7.kqTable16 .turnEnd .boostBox .reserve{display:none}\n .table.play7.kqTable16 .turnEnd .boostBox .extraArt img{width:100%!important;height:100%!important}\n .table.play7.kqTable16 .turnEnd .boostBox small{font-size:.6875rem!important}\n .table.play7.kqTable16 .turnEnd .actions button{height:100%;min-height:44px!important}\n}\n@media(max-width:639px) and (max-height:680px){\n .table.play7.kqTable16>header.stage{min-height:48px!important;padding:1px 5px!important}\n .table.play7.kqTable16>header.stage img{width:33px!important;height:33px!important}\n .table.play7.kqTable16 .hands .hand7.self button.showCard{grid-template-columns:46px minmax(0,1fr)!important;gap:1px 4px!important}\n .table.play7.kqTable16 .hands .hand7.self .summary7 b{font-size:1rem!important}\n .table.play7.kqTable16 .hands .hand7.self .summary7>span{font-size:.75rem!important}\n .table.play7.kqTable16 .hands .hand7.self .sideLabel{font-size:.70rem;padding:1px 3px!important}\n .table.play7.kqTable16 .dieSide .hint{min-height:24px!important;font-size:.6875rem}\n .table.play7.kqTable16 .dieSide .paper.mat{padding:3px 5px!important}\n .table.play7.kqTable16 .mat>.lane{min-height:44px!important}\n .table.play7.kqTable16 .kqMore16{margin-top:3px}\n}\n@media(max-width:639px) and (min-height:720px){\n .table.play7.kqTable16 .hands .hand7.self button.showCard{grid-template-columns:clamp(72px,20vw,105px) minmax(0,1fr)!important}\n .table.play7.kqTable16 .hands .hand7.self .summary7 b{font-size:1.25rem!important}\n .table.play7.kqTable16 .hands .hand7.self .summary7>span{font-size:.9375rem!important}\n .table.play7.kqTable16 .hands .hand7.self .law{font-size:.875rem!important}\n .table.play7.kqTable16 .mat>.lane{min-height:53px!important}\n .table.play7.kqTable16 .lane .dpos{min-height:51px!important}\n .table.play7.kqTable16 .lane .dpos .cube{width:39px!important}\n .table.play7.kqTable16 .lane .after9 small{font-size:.75rem!important}\n .table.play7.kqTable16 .dieSide .hint{font-size:.8125rem}\n .table.play7.kqTable16 .turnEnd .actions button{min-height:52px!important}\n}\n@media(min-width:640px) and (max-height:450px){\n .table.play7.kqTable16 .playGrid{grid-template-columns:minmax(0,1.12fr) minmax(0,1fr);gap:4px 8px}\n .table.play7.kqTable16 .hands .hand7.self button.showCard{grid-template-columns:55px minmax(0,1fr)!important}\n .table.play7.kqTable16 .turnEnd .boostBox{min-height:44px!important}\n .table.play7.kqTable16 .turnEnd .actions button{min-height:44px!important}\n .table.play7.kqTable16 .kqMore16{margin-top:3px}\n}\n@media(max-width:340px){\n .table.play7.kqTable16>header.stage img{display:none}\n .table.play7.kqTable16 .turnEnd{grid-template-columns:1fr}\n .table.play7.kqTable16 .hands .hand7.self{grid-template-columns:minmax(0,1fr)}\n}\n";document.head.appendChild(tactical16Style);
function tableBotte16(p,i){
 return p&&!p.on&&p.ready&&p.withCard?.total?Number(p.withCard.total[i])-Number(p.total[i]):0
}
function tableShortAxis16(i){return ['Terp.','Cannab.','Visuel','Rendement'][i]}
function tableState16(p){
 return p.cardRemoved&&p.powerRemoved?'Botte/pouvoir retirés':p.cardRemoved?'Botte retirée':p.powerRemoved?'Pouvoir retiré':''
}
function tableProjection16(p,i,from){
 const delta=p.delta[i],sourceDelta=p.delta[from],b=tableBotte16(p,i),state=tableState16(p);
 const text=(delta?gain10(i,delta):'—')+(i!==from?' · '+tableShortAxis16(from)+' '+(sourceDelta?gain10(from,sourceDelta):'—'):'');
 const full='Après échange : '+unit(i,p.total[i])+'. '+axes[i]+' '+gain10(i,delta)+'. '+axes[from]+' '+gain10(from,sourceDelta)+(state?'. '+state:'')+(b?'. '+gain10(i,b)+' si Botte activée':'');
 return '<strong class="after9" aria-label="'+escape9(full)+'"><span class="kq16Projection '+(delta<0?'kq16Minus':'')+'">→ '+escape9(unit(i,p.total[i]))+'</span><small class="kq16Source '+(sourceDelta<0?'kq16Minus':'')+'">'+escape9(text)+'</small><small class="kq16Aux '+(b<0||state?'kq16Minus':'')+'">'+escape9([b?gain10(i,b)+' si Botte activée':'',state].filter(Boolean).join(' · '))+'</small></strong>'
}
function tableNormal16(p,i,change,gain,available){
 const bonus=!on&&!targeting&&available?.total?available.total[i]-p.total[i]:0;
 return scoreEffect9(p,i,change,gain).replace('</strong>','<small class="kq16Aux '+(bonus<0?'kq16Minus':'')+'"'+(bonus?' aria-label="'+escape9(gain10(i,bonus)+' si Botte activée')+'"':' aria-hidden="true"')+'>'+escape9(bonus?gain10(i,bonus)+' si Botte activée':'')+'</small></strong>')
}
function plan(reset=false,notice=''){

 const t=g.at,p=preview(),cardState9=cardImpact9(p),decisionInfo13=decisionCurrent13(p);
 const intro=stageHint(t,p),possible=KQ.moves(g,side,dice);
 const available16=!on&&!targeting?readyOption():null;
 const rows=axes.map((name,i)=>{
  const change=p.bonus[i]-(i===3?p.loss:0),gain9=p.total[i]-g.totals[side][i];
  const ahead=g.totals[side][i]-g.totals[1-side][i];
  const projected16=!targeting&&pick>=0&&i!==pick?gestureKit15?.project(pick,i):null;
  return `<button class="lane c${i} ${pick===i?'marked':''} ${targeting?(possible.includes(dice[i])?'selectMe':'mutedDie'):''} ${g.targets[side]===i&&!p.shield?'struck':''}" data-act="slot-${i}" aria-pressed="${pick===i}"><span class="info"><b>${name}</b>${`<small class="${g.cup?'':ahead>0?'plus':ahead<0?'neg':''}">${unit(i,g.totals[side][i])}${g.cup?'':' <span>vs</span> '+unit(i,g.totals[1-side][i])}</small>`}</span><span data-die="${i}" class="dpos ${p.faces[i]!==dice[i]?'trans':''}">${die(targeting?dice[i]:p.faces[i])}${dieEffect9(p,i,possible,change)}</span>${projected16?tableProjection16(projected16,i,pick):tableNormal16(p,i,change,gain9,available16)}</button>`
 }).join('');
 const header=head(t,title(t),duo?' · J'+(side+1):g.cup?' · '+date9(ligue.day):'');
 const hint=notice||(!targeting&&pick<0&&cardState9.hint)||(targeting?intro:pick>=0?axes[pick]+' · Touche une autre case pour échanger.':t===3||t===4||g.saved[side]?intro:t===2?g.cup?'Choisis ta cible pour tous tes duels (jusqu’à −2 crans).':'Choisis la cible de ton attaque (−2 au tour suivant).':boost!==-1?playTitle(p,g.skills[side]):'Glisse un dé ou touche deux cases.');

 const action=g.cup&&t===5?'Inscrire ma partie':duo&&side===0?'Valider et passer':on?'Valider avec la Botte':'Valider mes dés';
 const buttons=targeting?btn('power','Annuler le choix'):btn('lock',action);
 const details16=decisionNotes13(decisionInfo13)+tieLine(p)+(g.cup?btn('fold-1-'+t,'Botte de Loïc · exemple','flat compare10'):pairCard(1-side))+(tableMotionMode==='auto'&&motionOff()?btn('motionMenu141','Animations réduites par l’appareil · choisir','flat kqMotionHint141'):'');
 paint('<section class="table play7 kqTable16 '+(pick>=0&&!targeting?' kqPick16 ':'')+cardState9.css+(targeting?' selecting':'')+'">'+header+(loicTable9?loicHint9(t):'')+
 '<div class="playGrid"><div class="hands'+(g.cup?' solo10':'')+'">'+pairCard(side)+'</div>'+
 '<div class="dieSide"><div class="hint '+((t===4&&p.loss||p.hit&&!targeting)?'warn':'')+'">'+hint+'</div>'+
 '<div class="paper mat"><div class="row ruler"><span>'+(duo?'J'+(side+1)+' vs J'+(2-side):g.cup?'TON SCORE':'TOI vs RIVAL')+'</span><span>DÉ</span><span>'+(!targeting&&pick>=0?'APERÇU':'APRÈS')+'</span></div>'+rows+'</div>'+
 (t===2?aimPanel():'')+'</div>'+
 '<div class="turnEnd">'+boostPanel()+'<div class="actions">'+buttons+'</div></div></div>'+
 '<aside class="kqMore16">'+(targeting?'':btn('revert','Rétablir','paperbtn'))+'<details><summary>Détails du tour</summary>'+details16+'</details></aside></section>',reset);
 showCardImpact9(cardState9,decisionInfo13)
}
function resultView(entry){
 if(g.cup){
  const before=g.log[entry.at-1]?.a.total||[0,0,0,0],after=entry.a.total;
  return `<div class="paper progress10"><div><b>Ton score</b><span>Avant</span><span>Gain</span><span>Après</span></div>${axes.map((name,i)=>`<div class="c${i}"><strong>${name}</strong><span>${unit(i,before[i])}</span><b>${gain10(i,after[i]-before[i])}</b><strong>${unit(i,after[i])}</strong></div>`).join('')}</div>`
 }
 const {a,b,at:t,signs}=entry;
 return `<div class="paper mat score"><div class="versus ruler"><span>${who(0)}</span><span>Totaux</span><span>${who(1)}</span></div>${axes.map((name,j)=>{
  const cell=(o,i)=>`<span class="${signs[j]===(i===0?1:-1)?'won':''}"><b>${unit(j,o.total[j])}</b>${`<small>${o.dice[j]===o.faces[j]?(o.dice[j]?'Dé '+o.dice[j]:'Vide'):(o.dice[j]||'∅')+'→'+o.faces[j]} ${jauge(o,j,o.bonus[j]-(j===3?o.loss:0))}${t===5&&!entry.verdict?` · <span class="crans">${o.total[j]} cr.</span>`:''}</small>`}</span>`;
  return `<div class="versus c${j}">${cell(a,0)}<strong>${name}</strong>${cell(b,1)}</div>`
 }).join('')}</div>`
}
function reveal(){
 const e=g.log.at(-1),t=e.at;
 const verdict=g.over?g.winner===0?'Match nul':duo?`Joueur ${g.winner>0?1:2} gagne`:g.winner>0?'Victoire !':'Défaite':title(t);
 screen='reveal';
 // Après validation, g.at désigne l'étape suivante. Aucune lecture des dés.
 warmStage152(g.at);
 const next=g.over?(loicTable9?btn('loicExit9','Retour au guide'):btn('fresh','Rejouer')+btn('exit9','Retour à l’Arène','paperbtn')):btn('next','Lancer · '+title(t+1),'wide');
 paint(`<section class="table revealed">${head(t,verdict)}<div class="battle">
 <div class="left"><div class="scoreline">${g.cup?'✓ Étape validée':(t===5?'Jury final':'Score provisoire')+' <b>'+e.points.join(' – ')+'</b>'}</div>${resultView(e)}
 <div class="guide">${g.cup?cupGuide(e):t<5?'Chaque critère gagné vaut 1 point après le séchage.':e.verdict?'En vert, les critères remportés. Le rendement vaut 1 point.':explain9(e)}</div></div>
 <div class="right"><div class="report${g.cup?' solo10':''}">${recap(e.a,t,0)}${g.cup?'':recap(e.b,t,1)}</div>
 <div class="guide">${g.cup?`Jetons · ${g.tokens[0]}/3  ·  Pouvoir ${g.spent[0]?'utilisé':'disponible'}`:`Jetons restants · ${who(0)} ${g.tokens[0]} · ${who(1)} ${g.tokens[1]}`}</div>
 <div class="actions">${next}</div>${loicTable9&&g.over?'<p role="status" class="loicTurn9">Six étapes terminées · Exercice hors classement.'+(!loicTable9.saved?' Progression non enregistrée sur cet appareil.':'')+'</p>':''}<div class="base">${g.cup?'':btn('history','Revoir les étapes','mini green')}${g.over&&!loicTable9?btn('same','Mêmes dés','mini paperbtn'):''}</div></div></div></section>`)
}
function move(a,i,v){
 if(busy9)return;
 if(a==='motionMenu141')return motionMenu141();
 if(a==='motion141'){return setMotion141(['auto','full','reduced'][i])}
 if(actionDecision13(a,i))return;
 if(a.startsWith('dk'))return deckAction9(a,i,v);
 if(modal.open){modal.close();modal.replaceChildren()}
 if(a.startsWith('rp'))return replayAction(a,i,v);
 if(leagueAction(a,i,v))return;
 if(typeof buddyAction9==='function'&&buddyAction9(a,i,v))return;
 if(['try','activateLab','shuffle','resetLab','nextTrial','takePair','playTrial','twoTrial'].includes(a))return labAction(a,i);
 switch(a){
 case 'close':return;
 case 'help':return rules();
 case 'toDeck':return setup();
 case 'album':return album();
 case 'buddy':return bDetails(i);
 case 'spec':return bDetails(i);
 case 'lab':return lab(i,v);
 case 'collection':rarB='all';sortB='number';filterText='';filterSkill=i;return album();
 case 'book':return book();
 case 'art':return artInfo(i);
 case 'equip':change(current().map((n,j)=>j===i?v:n));return setup();
 case 'unfilter':filterSkill=0;filterText='';sortB='number';rarB='all';return album();
 case 'adopt':return selectBuddy(i);
 case 'home':edit=0;undo=null;held=[];g=null;return load9('', 'setup');
 case 'models':return plans();
 case 'template':return change(models[i][1]);
 case 'undo':if(undo)change(undo);return;
 case 'dog':return demo();
 case 'protect':return demo(true);
 case 'pick':return choose(i);
 case 'inspect':return choose(i,v);
 case 'fold':return inspectCard(i,v);
 case 'zoom':return zoom(i,Number.isInteger(v)?'inspect-'+v+'-'+i:'');
 case 'dogInfo':return blockTable15('card',sheet('Gros molosse','<p>Tu ne risques aucun vol avec ce placement. Le chien peut te protéger si tu déplaces le grand dé et que tu risques de perdre des grammes.</p>'+btn('close','Compris','wide')));
 case 'swap':return change(current().map((n,j)=>j===i?v:n));
 case 'solo':return openPrep9('solo');
 case 'prepConfirm9':return confirmPrep9();
 case 'prepBack9':return backPrep9();
 case 'duo':return chooseSide();
 case 'second':edit=1;undo=null;return setup();
 case 'ready':duo=true;return newGame();
 case 'see':if(screen==='handoff')start();return;
 case 'loicStart9':if(screen==='loic-start'&&loicTable9)return stage();return;
 case 'loicExit9':if(loicTable9)location.replace(loicReturn9);return;
 case 'menu':if(loicTable9)return sheet('Exercice avec Loïc',btn('close','Continuer','wide')+btn('help','Lire les règles','wide paperbtn')+btn('motionMenu141','Animations · '+motionLabel141(),'wide paperbtn')+btn('loicExit9','Retour au guide','wide green'));return sheet('Duel local',`${btn('close','Continuer','wide')}${btn('help','Lire les règles','wide paperbtn')}${btn('motionMenu141','Animations · '+motionLabel141(),'wide paperbtn')}${g.log.length?btn('history','Étapes jouées','wide paperbtn'):''}${btn('exit9','Quitter le duel · Retour à l’Arène','wide orange')}`);
 case 'history':return sheet('Étapes jouées',g.log.map(e=>`<h3>${title(e.at)}</h3>${resultView(e)}<div class="report">${recap(e.a,e.at,0)}${recap(e.b,e.at,1)}</div>`).join(''));
 case 'next':if(screen==='reveal'&&!g.over)stage();return;
 case 'fresh':return newGame();
 case 'same':return newGame(true);
 }
 if(screen!=='plan')return;
 const prevOn=on,prevBoost=boost,prevPick=pick;
 const move15=a==='slot'&&!targeting&&!dragCommit15&&prevPick>=0&&i!==prevPick?table15('before',prevPick,i):null;
 switch(a){
 case 'power':return powerSheet();
 case 'target':return applyBoost(i);
 case 'aim':if(g.at===2&&[0,1,2].includes(i))aimPick=i;break;
 case 'slot':
  if(targeting)return applyBoost(dice[i]);
  if(pick===-1)pick=i;
  else{[dice[pick],dice[i]]=[dice[i],dice[pick]];pick=-1;if(!KQ.enabled(g,side,dice,boost))boost=-1;if(!readyOption())on=false}
  break;
 case 'assist':{
  const p=decisionCurrent13(preview());
  const reason=p.reason||'Reviens aux dés et vérifie la condition de ta Botte.';
  return blockTable15('card',sheet('Condition de la Botte','<p>'+escape9(reason)+'</p><p>Échange toi-même deux dés, ou conserve ton jeton.</p>'+btn('close','Retour aux dés','wide')));
 }
 case 'use':targeting=false;if(readyOption())on=!on;pick=-1;break;
 case 'revert':targeting=false;if(!rerolled())boost=-1;dice=[...g.rolls[g.at],0];pick=-1;on=false;break;
 case 'lock':
  held[side]=KQ.lock(g,side,dice,on?KQ.legal(g,side):0,boost);
  if(g.at===2)held[side].aim=aimPick;
  if(duo&&side===0)return handoff(1);
  if(g.cup)return submit9(held[0]);
  g=KQ.resolve(g,held[0],held[1]);loicRecord9();return reveal()
 }
 const notice=[a==='assist'?'Dés placés. Touche « Activer » pour jouer la Botte.':'',a==='revert'&&rerolled()?'Dés replacés. La relance reste définitive.':'',prevBoost!==-1&&boost===-1&&a!=='clearboost'&&a!=='revert'?'Pouvoir retiré, encore disponible.':'',prevOn&&!on&&a!=='use'&&a!=='revert'?'Botte retirée, jeton conservé.':''].filter(Boolean).join(' ');
 plan(false,notice);
 if(a==='slot'&&!dragCommit15){
  if(prevPick<0){if(!table15('pick',i))championnat11.show('pick',i)}
  else if(i!==prevPick&&!table15('swap',move15))championnat11.show('swap',prevPick,i);
 }
 if(a==='use'&&prevOn!==on){
   const with15=readyOption(),plain15=KQ.option(g,side,dice,0,boost);
   const covered15=signTable15('card',on?'on':'off',on?plain15:with15,on?with15:plain15);
   if(!covered15&&!championnat11.show('activate')&&on)botteFX(preview());
 }else if((a==='slot'||a==='revert')&&(prevOn&&!on||prevBoost!==-1&&boost===-1)){
   // Le déplacement du dé reste visible. Aucun delta du dé n'est attribué à la Botte.
   signTable15(prevOn&&!on?'card':'buddy','off',null,null,'placement');
 }
 say(notice+(on?'Botte activée. ':'')+axes.map((name,i)=>name+' '+unit(i,preview().total[i])).join(', '))
}
document.addEventListener('click',e=>{
 const button=e.target.closest('button[data-act]');
 if(!button||!button.isConnected)return;
 const [act,i,v]=button.dataset.act.split('-');
 if(['lock','next','fresh','see','same','ready','solo','playTrial','cup','tomorrow','prepConfirm9'].includes(act)){
   if(performance.now()-lastLock<310)return;
   lastLock=performance.now()
 }
 move(act,Number(i),Number(v))
});
;(()=>{
const gestes=(()=>{
// V11.8. L'aperçu ne touche ni au lancer ni au jeu. Un seul échange au relâchement.
function gestes118(api){
 const {app,unit,axes,KQ}=api,doc=document,reduce={get matches(){return motionOff()}};
 const css=doc.createElement('style');css.textContent=`
 .play7:not(.selecting) .lane .dpos{cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;min-height:37px}
 .play7:not(.selecting) .lane .dpos:before{content:"";position:absolute;inset:-4px 0;z-index:3;touch-action:none}
 .play7:not(.selecting) .lane .cube:not(.hole){background:linear-gradient(145deg,#fffef3 22%,#fff5ce 68%,#ffdb98);box-shadow:0 2px 0 #442d1c,0 4px 4px #4e320e42,inset 0 0 0 1px #fffce7,inset -2px -4px 0 #e8ad58;border-radius:22%;border-color:#443823}
 .play7:not(.selecting) .lane .trans .cube:not(.hole){background:linear-gradient(150deg,#bcffcc,#66dcb2);box-shadow:inset 0 -3px #23ab86,0 2px #0e4635;rotate:4deg}
 .play7 .lane .dpos .hole{border-style:dashed}
 .play7 .lane .dpos .kq-in-flight118{opacity:0!important}
 .play7:not(.selecting) .lane .dpos:after{content:"";pointer-events:none;position:absolute;left:-10px;top:calc(50% - 8px);width:5px;height:16px;background:radial-gradient(circle,#70603e80 1px,transparent 1.4px) center top / 5px 5px}
 .play7 .lane{border-radius:8px}
 .play7 .lane.kq-from{background:#ffde8c!important;box-shadow:inset 0 0 0 1.5px #bf822f}
 .play7 .lane.kq-to{background:#b4edcf!important;box-shadow:inset 0 0 0 2px #117461,inset 0 -4px #08675535}
 .play7 .lane.kq-diff{background:#e8e3bf;box-shadow:inset 0 0 0 1.5px #bc9465}
 .play7 .lane .kq-value{color:#075749!important;padding-right:2px;box-shadow:none}
 .play7 .lane .kq-value.kq-down{color:#8f321e!important}
 .play7 .lane .kq-value small{color:inherit!important}
 .play7 .lane .kq-value .kq-change{font-weight:800;letter-spacing:-.02em}
 .play7 .lane.kq-to .dpos .cube{opacity:.6;rotate:0deg}
 .play7 .lane.kq-from .dpos .cube{opacity:.73;rotate:0deg}
 .play7 .lane.kq-from .dpos .hole{opacity:.65}
 .play7 .lane.kq-to .dpos .cube:not(.hole){opacity:1;outline:2px solid #fff9d1}
 .play7 .lane .kq-die .extra9{max-width:45%;font-size:12px;padding:3px}
 .play7 .lane .dpos.kq-die:after{background:none}
 body.kq-grab118,body.kq-grab118 .play7,body.kq-grab118 .play7 .lane{cursor:grabbing!important;user-select:none!important;-webkit-user-select:none!important}
 #kq118,.kq-impact118{position:fixed;inset:0;pointer-events:none;z-index:1530;overflow:hidden}
 #kq118 canvas,.kq-impact118 canvas{position:absolute;inset:0}
 #kq118 .kq-panel{position:absolute;border-radius:15px;overflow:hidden;isolation:isolate;box-shadow:0 4px 0 #001815,0 6px 12px #0920179c,inset 0 0 0 2px var(--k-border),inset 0 0 0 5px #09262b,inset 0 0 0 6px #f8d58248;--k-border:#f5ca69;--k-grad:#1a6757;background:radial-gradient(ellipse at 9% 25%,var(--k-grad),#082f32 65%,#062429);color:#fff3ce;display:grid;grid-template-columns:27% minmax(0,1fr);align-items:center;padding:12px 12px 12px 7px;gap:7px;box-sizing:border-box;container-type:size}
 #kq118 .kq-trim{height:100%;display:flex;align-items:center;justify-content:center;position:relative}
 #kq118 .kq-trim:before{content:"";position:absolute;left:-60%;top:-30%;width:220%;height:160%;background:repeating-conic-gradient(from 6deg,#fff6b617 0 6deg,transparent 6deg 18deg);mask-image:radial-gradient(ellipse,#000 20%,transparent 68%)}
 #kq118 .kq-trim img{display:block;position:relative;max-height:88cqh;max-width:87%;height:auto;width:auto;border:2px solid var(--k-border);border-radius:9px;box-shadow:0 3px 1px #011b18;rotate:-6deg;object-fit:cover}
 #kq118 .kq-panel em{font:700 clamp(10px,3.55cqw,14px)/1.1 S,system-ui,sans-serif;letter-spacing:.04em;text-transform:uppercase;display:block;color:var(--k-border);font-style:normal}
 #kq118 .kq-lines{position:relative;display:grid;grid-template-columns:minmax(0,1fr);min-width:0;align-content:center;gap:clamp(2px,4cqh,10px)}
 #kq118 .kq-current{display:flex;align-items:center;gap:.32em;font:800 clamp(16px,7cqw,28px)/1 B,system-ui,sans-serif;letter-spacing:-.02em;white-space:nowrap;font-variant-numeric:tabular-nums}
 #kq118 .kq-current i{font:700 .78em/1 S;color:#ffd675}
 #kq118 .kq-current b{color:#85ffd1;font:inherit}
 #kq118 .kq-current.kq-down b{color:#ffc49c}
 #kq118 .kq-cost{display:flex;align-items:center;gap:6px;max-width:100%;width:fit-content;padding:4px 9px;border-radius:7px;background:#01192196;font:700 clamp(11px,3.8cqw,15px)/1.18 S,sans-serif}
 #kq118 .kq-cost b{color:#85ffd1}
 #kq118 .kq-cost b.kq-down{color:#ffc49c}
 @container (max-height:160px){#kq118 .kq-cost{display:none}}
 #kq118 .kq-note{font:700 clamp(11px,3.92cqw,15px)/1.18 S,system-ui,sans-serif;letter-spacing:-.018em;color:#e8f4e3;text-wrap:pretty}
 #kq118 .kq-note strong{font:800 clamp(13px,5.2cqw,20px)/1.07 B,system-ui,sans-serif;display:block;color:var(--k-border);margin-bottom:3px}
 #kq118 .kq-line{position:absolute;display:flex;align-items:center;justify-content:center;background:#062730;border:1.5px solid #ffdc76;color:#ffe9b2;text-align:center;padding:4px 8px;line-height:1.12;font-size:13px;border-radius:10px;font-weight:700}
 #kq118 .kq-panel[data-tone=green]{--k-border:#79f1c1;--k-grad:#157d5a}
 #kq118 .kq-panel[data-tone=warn]{--k-border:#ffb880;--k-grad:#904129}
 @container (max-height:141px){#kq118 .kq-lines{gap:4px}#kq118 .kq-note{font-size:12px}#kq118 .kq-note strong{font-size:15px}#kq118 .kq-current{font-size:22px}}
 @media(prefers-reduced-motion:no-preference){.play7 .lane.kq-to,.play7 .lane.kq-from{transition:background .08s ease-out}#kq118 .kq-lines{animation:kqAppear118 .16s ease-out} @keyframes kqAppear118{0%{opacity:.4;transform:translateY(4px)}}}
 `;
 doc.head.appendChild(css);
 const $=(root,sel)=>root?.querySelector(sel),el=(tag,cl,parent,v)=>{const a=doc.createElement(tag);if(cl)a.className=cl;if(v!=null)a.textContent=v;if(parent)parent.append(a);return a};
 const {min,max,sin,cos,abs,PI}=Math,clamp=x=>max(0,min(1,x)),lerp=(x,y,k)=>x+(y-x)*k;
 const center=a=>{const r=a.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,w:r.width,h:r.height}};
 const px=v=>Math.round(v)+'px';
 function rect(a,r){
   Object.assign(a.style,{left:px(r.left),top:px(r.top),width:px(r.width),height:px(r.height)})
 }
 function value(i,n){return unit(i,n)}
 function diff(i,x){
   if(!x)return 'Identique';
   return (x>0?'+':'−')+value(i,abs(x)).replace('/100','').replace(' %',' pt')
 }
 function describe(s,p,index){
   const withCard=p.withCard,gains=withCard?.total.map((v,i)=>v-p.total[i]);
   const change=gains?.map((v,i)=>v?diff(i,v)+(i<3?' '+['Terpènes','Cannabinoïdes','Visuel'][i]:''):'').filter(Boolean).join(' · ');
   if(p.cardRemoved||p.powerRemoved){
    if(p.cardRemoved&&p.powerRemoved)return ['warn','Botte et pouvoir retirés','Tu gardes ton jeton.'];
    if(p.cardRemoved)return ['warn','Botte retirée','Tu gardes ton jeton.'];
    return ['warn','Pouvoir retiré','Il reste disponible.']
   }
   if(s.at===4&&p.loss)return ['warn','Vol de '+p.loss*5+' g',p.ready&&p.card===34?'Active Gros molosse pour les protéger.':'Le grand dé protège le Rendement.'];
   if(s.at===4&&s.loss&&!p.loss&&p.total[3]>0)return ['green','Récolte protégée',p.shield?'Bouclier actif.':(p.on&&p.card===34||p.extra===34)?'Gros molosse monte la garde.':'Le plus grand dé bloque le vol.'];
   if(p.on)return ['green','Botte active',p.deferred?'Hors attaque adverse.':'Bonus inclus dans les scores.'];
   if(p.ready&&change)return ['green',p.unlocked?'Botte débloquée':'Botte disponible',change+' si activée.'];
   if(s.ready&&!p.ready)return ['warn','Botte indisponible','La condition ne sera plus remplie.'];
   if(p.deferred)return ['gold','Avant l’attaque','La cible adverse reste secrète.'];
   if(p.rerolled)return ['gold','Relance conservée','La nouvelle face suit le dé.'];
   if(p.saved)return ['gold','Dé gardé','La copie suit la case libre.'];
   if(p.boost!==-1)return ['green',KQ.skill[p.skill][0],'Pouvoir pris en compte.'];
   if(!p.legal)return ['gold','Placement seul',p.tokens?'Dernier jeton réservé.':'Plus de jeton disponible.'];
   return ['gold','Botte indisponible','Sa condition reste à remplir.']
 }
 const stateName=(p,i)=>p.faces[i]?(p.dice[i]?'Dé ':'Copie · ')+p.faces[i]:'Case vide';
 gestureKit15={state:api.state,project:api.project,axes,unit,describe,diff,face:api.de,off:motionOff};
 /* KQ-PERF16 */
 let drag=null,block=null,landing=null,pendingLanding15=0;
 const touches15=new Set();
 let interrupted15=false;
 const blank15=()=>{touches15.clear();interrupted15=false};
 // Une texture par face/coque réutilisée. Une inclinaison lisible constante
 // pendant le portage évite de reconstruire les gradients et les huit coins
 // du dé à chaque image. La rotation en Z et le poids restent animés.
 // Le vrai dé en volume est conservé pendant lancer et atterrissage.
 const texture15=new Map();
 function sprite15(c,n,x,y,size,rz){
   if(!n){face(c,n,x,y,size,0,0,rz);return}
   const key=n+':'+(window.KQTouch15?.tint||'ivoire');
   let v=texture15.get(key);
   if(!v){
    v=doc.createElement('canvas');v.width=v.height=180;
    const k=v.getContext('2d');
    if(!k){face(c,n,x,y,size,.22,-.23,rz);return}
    api.de(k,n,90,90,108,.22,-.23,0);
    if(texture15.size>=18)texture15.delete(texture15.keys().next().value);
    texture15.set(key,v)
   }
   c.save();c.translate(x,y);c.rotate(rz);
   const full=size*180/108;
   c.drawImage(v,-full/2,-full/2,full,full);
   c.restore()
 }
 // Les vues cachées ou une interruption ne conservent aucune animation active.
 // L'ID est mémorisé jusqu'au prochain geste primaire, afin d'absorber les
 // clics de compatibilité parfois émis après pointercancel sur mobile.
 function blocked15(d,ids){
   block={id:d?.id,ids:new Set(ids||[d?.id]),until:performance.now()+650,x:d?.x??d?.ax??0,y:d?.y??d?.ay??0,all:!!ids}
 }
 const hasPointer15=e=>block&&(block.all||block.ids?.has(e.pointerId)||block.id===e.pointerId||Math.hypot(e.clientX-block.x,e.clientY-block.y)<37);

 function canvas(parent){
   const v=el('canvas','',parent);const d=min(window.devicePixelRatio||1,1.5,Math.sqrt(930000/(innerWidth*innerHeight)));
   v.width=Math.round(innerWidth*d);v.height=Math.round(innerHeight*d);v.style.width=innerWidth+'px';v.style.height=innerHeight+'px';
   const c=v.getContext('2d');if(!c)return null;c.scale(d,d);return c
 }
 function star(c,x,y,r,s,rot=0){
  c.save();c.translate(x,y);c.rotate(rot);c.scale(r,r);
  c.fillStyle=s;c.fill(new Path2D('M0 -1Q.12 -.1 .85 0Q.12 .1 0 1Q-.12 .1 -.85 0Q-.12 -.1 0 -1'));c.restore()
 }
 function oval(c,x,y,w,h,tone){
   c.fillStyle=tone;c.beginPath();c.ellipse(x,y,max(.01,w),max(.01,h),0,0,PI*2);c.fill()
 }
 function face(c,n,x,y,size,rx,ry,r){
   if(n){api.de(c,n,x,y,size,rx,ry,r);return}
   c.save();c.translate(x,y);c.rotate(r);
   const p=new Path2D();p.roundRect(-size*.5,-size*.5,size,size,9);
   c.fillStyle='#ffefc6';c.fill(p);c.strokeStyle='#33654d';c.lineWidth=2;c.setLineDash([5,4]);c.stroke(p);
   c.fillStyle='#79562d';c.textAlign='center';c.textBaseline='middle';c.font='800 '+size*.66+'px B,sans-serif';c.fillText('+',0,1);c.restore()
 }
 function drawDrag(d,now){
   const c=d.c;if(!c)return;
   c.clearRect(0,0,innerWidth,innerHeight);
   const z=reduce.matches?0:clamp((now-d.start)/(window.arene15Fast?.()?65:138)),a=reduce.matches?1:1-(1-z)**3;
   const dest=d.to===-1?null:d.points[d.to],guide=d.centre15??d.x,dieCol=d.column16;
   const scale=min(54,max(32,min(d.src.w*1.14,dieCol?dieCol.right-dieCol.left-4:54)));
   const left=dieCol?dieCol.left+scale*.53:guide,right=dieCol?dieCol.right-scale*.53:guide;
   const wanted=left<=right?min(right,max(left,guide+(d.x<guide?4:-4))):guide;
   const x=min(innerWidth-34,max(34,lerp(d.x,wanted,a))),y=max(39,d.y-(d.finger?52:39)*a);
   d.out15=[x,y];
   const light=reduce.matches||d.quality15===0;
   let from=d.src;
   if(dest&&d.to!==d.i){
     const at=k=>[lerp(from.x,dest.x,k)-sin(PI*k)*min(37,abs(from.y-dest.y)*.31),lerp(from.y,dest.y,k)];
     c.save();c.lineCap='round';
     c.beginPath();c.moveTo(...at(0));const seg=light?12:20;for(let l=1;l<=seg;l++)c.lineTo(...at(l/seg));
     c.lineWidth=3.8;c.strokeStyle='#08736535';c.stroke();c.lineWidth=1.6;c.strokeStyle='#18694fd9';c.setLineDash([3,5]);c.lineDashOffset=reduce.matches?0:-now*.05;c.stroke();
     c.restore();
     if(!light)for(let l=0;l<2;l++){let u=(now/940+.333*l)%1;let [X,Y]=at(u);oval(c,X,Y,3.5,3.5,'#098166');oval(c,X-.4,Y-.5,1.9,1.9,'#fff2a1')}
     const s=clamp((now-d.changed)/380);
     if(!light&&s<1)for(let l=0;l<5;l++){const a=l*2.4,k=24+19*s;star(c,dest.x+k*cos(a),dest.y+k*sin(a),4*(1-s),'#077358',a)}
   }
   c.save();c.globalAlpha=.85;
   oval(c,d.x,d.y+1,19,7,'#1c271c4a');
   // L'ombre du dé reste sur le bois pendant le soulèvement.
   oval(c,x+2,d.y+scale*.32,scale*(.44+.19*a),scale*(.095+.08*a),'#48290f55');c.restore();
   const sway=reduce.matches?0:clamp(1-(now-d.changed)/260)*sin((now-d.changed)/65);
   sprite15(c,d.s.faces[d.i],x,y,scale*(.86+.14*a+.06*sway),-.1+.11*sway);
   if(!light)star(c,x+scale*.4,y-scale*.52,2.5+1.6*sin(now*.012),'#fff9d2')
 }
 function view(d,k){
   d.to=k;d.changed=performance.now();d.overlay.dataset.to=k;
   const p=k<0?null:(d.projections15.has(k)?d.projections15.get(k):(d.projections15.set(k,api.project(d.i,k)),d.projections15.get(k)));
   d.overlay.dataset.totals=(p||d.s).total.join(',');
   d.rows.forEach((v,i)=>{
     v.classList.toggle('kq-from',i===d.i);
     v.classList.toggle('kq-to',i===k&&k!==d.i);
     v.classList.toggle('kq-diff',i!==k&&i!==d.i&&!!p?.delta[i]);
     const [node,raw,score,oldScore]=d.snapshot[i];
     node.classList.remove('kq-die');score.classList.remove('kq-value','kq-down');
     if(!p||k===d.i){node.replaceChildren(...raw);score.replaceChildren(...oldScore);return}
     const n=p.faces[i],delta=p.delta[i];
     if(delta||n!==d.s.faces[i]||k===i||d.i===i){
       node.classList.add('kq-die');const frag=doc.createDocumentFragment();
       const f=el('i',n?'cube n'+n:'cube hole',frag,n?'':'+');
       if(n)for(let l=0;l<9;l++)el('u','p'+l,f);
       const b=p.bonus[i]-(i===3?p.loss:0);
       if(b)el('span','extra9'+(b<0?' malus9':''),frag,diff(i,b));
       node.replaceChildren(frag);
       score.classList.add('kq-value');score.classList.toggle('kq-down',delta<0);
       score.textContent=value(i,p.total[i]);el('small','kq-change',score,diff(i,delta));
       if(d.board.classList.contains('kqTable16')){
         const b16=tableBotte16(p,i),state16=i===k?tableState16(p):'';
         el('small','kq16Aux '+(b16<0||state16?'kq16Minus':''),score,[b16?gain10(i,b16)+' si Botte activée':'',state16].filter(Boolean).join(' · '))
       }
     }else{
       node.replaceChildren(...raw);score.textContent=value(i,p.total[i]);el('small','kq-change',score,'—');
       if(d.board.classList.contains('kqTable16')){
        const b16=tableBotte16(p,i);
        el('small','kq16Aux '+(b16<0?'kq16Minus':''),score,b16?gain10(i,b16)+' si Botte activée':'')
       }
     }
   });
   const pane=d.pane;
   const valid=p&&k!==d.i;
   const [tone,title,note]=valid?describe(d.s,p,k):k===d.i?['gold','Choisis une autre ligne','Relâche ici pour annuler.']:['warn','Hors du plateau','Relâche pour annuler.'];
   pane.dataset.tone=tone;
   const lines=doc.createElement('div');lines.className='kq-lines';
   el('em','',lines,valid?(p.deferred?'Avant attaque · ':'Aperçu · ')+axes[k]:stateName(d.s,d.i));
   if(valid){
     const row=el('div','kq-current'+(p.delta[k]<0?' kq-down':''),lines);
     el('span','',row,value(k,d.s.total[k]));el('i','',row,'→');el('b','',row,value(k,p.total[k]));
     const impact=el('div','kq-cost',lines);
     el('span','',impact,axes[d.i]);
     el('b',p.delta[d.i]<0?'kq-down':'',impact,diff(d.i,p.delta[d.i]));
   }
   const sub=el('div','kq-note',lines);el('strong','',sub,title);sub.append(doc.createTextNode(note));
   if(pane.lastChild.className==='kq-lines')pane.lastChild.remove();
   pane.append(lines);
   d.line.textContent=valid?'Lâche · Sors pour annuler':k===d.i?'Glisse sur une autre ligne':'Relâche pour annuler';
   d.rule.textContent=valid?'APERÇU':d.ruleName;
   if(d.tie)d.tie.textContent=valid?String(min(...p.total)):d.weak;
   if(valid)api.say(axes[k]+' '+value(k,p.total[k])+'. '+title+'. '+note)
 }

 css.textContent+='.play7:not(.selecting) .dpos .cube,.play7:not(.selecting) .dpos .cube *{pointer-events:none}';
 function stopLanding(){
   if(pendingLanding15){cancelAnimationFrame(pendingLanding15);pendingLanding15=0}
   if(!landing)return;
   cancelAnimationFrame(landing.id);landing.overlay.remove();
   for(const node of landing.nodes)node.classList.remove('kq-in-flight118');
   landing=null
 }
 /* KQ-LANDING16 */
 function landingPose16({age,x0,y0,dest,lifted}){
 const clip=x=>Math.max(0,Math.min(1,x)),mix=(a,b,t)=>a+(b-a)*t,P=Math.PI;
 const t=Math.max(0,age),u=clip(t/220),p=1-(1-u)**2;
 const side=(lifted?1:-1)*Math.min(8,dest.w*.21),arc=Math.sin(P*u);
 const bx=mix(x0,dest.x,p)+side*arc;
 const initial=lifted?Math.min(26,dest.w*.51):0;
 const by=mix(y0+initial,dest.y,p);
 const hop=(s,from,len,h)=>{const v=(s-from)/len;return v>=0&&v<1?4*h*v*(1-v):0};
 const after=Math.max(0,t-220);
 const h=t<220?(lifted?initial*(1-u*u):dest.w*.23*arc):hop(after,0,92,dest.w*.13)+hop(after,92,42,dest.w*.03);
 const z=clip(h/Math.max(1,dest.w*.6)),size=dest.w*.93*(1+.15*z),tail=Math.max(0,1-after/132)**2;
 return {x:bx,y:by-h,bx,by,h,size,rx:.22*(1-p)+.09*arc,ry:-.21*(1-p)-.22*arc,
   rz:-.08*(1-p)+.17*arc+.045*Math.sin(after*.09)*tail,shadowW:dest.w*(.43+.23*z),shadowH:dest.w*(.095+.085*z),shadowAlpha:.41-.22*z,contact:t>=220};
}
 function settle(d,k,p){
   stopLanding();
   if(reduce.matches)return;
   const overlay=el('div','kq-impact118',doc.body);
   overlay.setAttribute('aria-hidden','true');
   const c=canvas(overlay),nodes=[...app.querySelectorAll('.play7 .lane .dpos .cube')];
   if(!c||nodes.length!==4){overlay.remove();return}
   const involved=[d.i,k].map(i=>nodes[i]);
   const pt=nodes.map(center),origin=d.src;
   for(const node of involved)node.classList.add('kq-in-flight118');
   const since=performance.now();
   const fx=landing={overlay,nodes:involved};let previous=since,slow=0;
   function frame(now){
     if(fx!==landing||!nodes[k].isConnected){if(fx===landing)stopLanding();return}
     const age=max(0,now-since)*(window.arene15Fast?.()?2.45:1),u=clamp(age/220),impact=clamp((age-220)/235);
     slow=now-previous>25?Math.min(5,slow+1):Math.max(0,slow-1);previous=now;
     c.clearRect(0,0,innerWidth,innerHeight);
     if(u<1||age<=371){
      for(const to of [d.i,k]){
        const dest=pt[to],lifted=to===k;
        const x0=lifted?(d.out15?.[0]??d.x):d.points[k].x;
        const y0=lifted?(d.out15?.[1]??d.y):d.points[k].y;
        const p16=landingPose16({age,x0,y0,dest,lifted});
        c.save();c.globalAlpha=p16.shadowAlpha;oval(c,p16.bx+1,p16.by+dest.w*.36,p16.shadowW,p16.shadowH,'#352609');c.restore();
        face(c,p.faces[to],p16.x,p16.y,p16.size,p16.rx,p16.ry,p16.rz)
      }
     }else for(const node of involved)node.classList.remove('kq-in-flight118');
     if(impact>0){
      const o=pt[k];
      for(let i=0;i<(slow>=2?0:4);i++){
       let a=i*2.3999,r=o.w*(.33+.18*(1-(1-impact)**2));
       star(c,o.x+r*cos(a),o.y+r*sin(a),sin(impact*PI)*(2+3*abs(sin(i))),i%2?'#00774d':'#e0820b',a+impact)
      }
     }
     if(age<520)fx.id=requestAnimationFrame(frame);else stopLanding()
   }
   fx.id=requestAnimationFrame(frame)
 }
 function start(d){
   api.stopFX();stopLanding();d.start=performance.now();table15('drag',d.i);
   d.points=d.rows.map(row=>center($(row,'.cube')));d.src=d.points[d.i];
   d.bounds=d.rows.map(row=>row.getBoundingClientRect());
   d.overlay=el('div','',doc.body);d.overlay.id='kq118';d.overlay.dataset.from=d.i;d.overlay.setAttribute('aria-hidden','true');
   d.snapshot=d.rows.map(row=>{const a=$(row,'.dpos'),b=$(row,'.after9');return [a,[...a.childNodes],b,[...b.childNodes]]});
   const rule=$(d.board,'.mat .ruler span:last-child');
   d.rule=rule;d.ruleName=rule.textContent;
   d.tie=$(d.board,'.tie8 b');d.weak=d.tie?.textContent;
   d.pane=el('div','kq-panel',d.overlay);
   const card=$(d.board,'.hand7.self'),hint=$(d.board,'.dieSide .hint'),art=$(card,'.print img');
   const frame=card.getBoundingClientRect(),hr=hint.getBoundingClientRect();
   const zone=d.rows[0].getBoundingClientRect();
   const parallel=frame.right<zone.left||frame.left>zone.right;
   const safe=parallel||frame.bottom>122&&frame.top>=0;
   const area=safe?frame:{left:Math.max(3,zone.left-2),width:zone.width+4,top:Math.max(3,hr.top-141),height:137};
   if(area.width<209||(!safe&&hr.top<110)||area.height<130)d.pane.hidden=true;
   rect(d.pane,area);
   const trim=el('div','kq-trim',d.pane);
   if(art){const a=el('img','',trim);a.src=art.src;a.alt=''}
   if(d.pane.hidden||area.top<0||area.bottom>innerHeight||area.top+area.height>innerHeight||area.left+area.width>innerWidth){
    if(!table15('compact',d.pane,d.rows,hr))d.pane.style.display='none'
   }
   d.line=el('div','kq-line',d.overlay);
   rect(d.line,{left:hr.left,top:hr.top-1,width:hr.width,height:Math.max(hr.height+2,29)});
   d.c=canvas(d.overlay);
   doc.body.classList.add('kq-grab118');
   try{d.handle.setPointerCapture(d.id)}catch{}
   d.centre15=d.points[0]?.x;
   const col16=$(d.rows[0],'.dpos')?.getBoundingClientRect();d.column16=col16?{left:col16.left,right:col16.right}:null;
   d.projections15=new Map();d.quality15=1;d.last15=d.start;d.pending15=-1;d.dirty15=true;d.slow15=0;
   function tick(now){
    if(d!==drag||!d.overlay)return;
    if(!d.board.isConnected||doc.hidden){finish(false);return}
    if(d.pending15!==d.to)view(d,d.pending15);
    const dt=now-d.last15;
    d.slow15=dt>25?Math.min(5,d.slow15+1):Math.max(0,d.slow15-1);
    if(d.slow15>=2)d.quality15=0;
    d.last15=now;
    // Si le doigt est immobile, cesser de peindre les couches secondaires
    // une fois le petit rebond terminé ; la face, l'ombre et le guide restent.
    if(d.dirty15||(!reduce.matches&&now-d.changed<400)){
      drawDrag(d,now);d.dirty15=false;d.drawn=true
    }
    d.raf=requestAnimationFrame(tick)
   }
   d.raf=requestAnimationFrame(tick)
 }
 function position(d,x,y){
   d.x=x;d.y=y;
   if(!d.overlay&&Math.hypot(x-d.ax,y-d.ay)<7)return;
   if(!d.overlay)start(d);
   const k=d.bounds.findIndex((r,i)=>x>=r.left-3&&x<=r.right+3&&y>=(i?(d.bounds[i-1].bottom+r.top)/2:r.top-2)&&y<=(i<3?(r.bottom+d.bounds[i+1].top)/2:r.bottom+2));
   d.pending15=k;d.dirty15=true;
   // Le premier déplacement est présenté immédiatement. Les suivants sont
   // coalescés par RAF ; le dernier est revalidé avant la pose.
   if(!d.drawn){if(k!==d.to)view(d,k);drawDrag(d,performance.now());d.drawn=true;d.dirty15=false}
 }
 function finish(accept,suppress=false){
   const d=drag;drag=null;if(!d)return;
   if(d.overlay||suppress)blocked15(d,interrupted15?[...touches15,d.id]:null);
   if(!d.overlay)return;
   if(innerWidth!==d.w15||innerHeight!==d.h15||Math.abs((window.visualViewport?.width??0)-(d.vw15??0))>1||Math.abs((window.visualViewport?.height??0)-(d.vh15??0))>1)accept=false;
   const pending=d.pending15??d.to;
   if(accept)d.to=pending;
   cancelAnimationFrame(d.raf);
   try{if(d.handle.hasPointerCapture(d.id))d.handle.releasePointerCapture(d.id)}catch{}
   doc.body.classList.remove('kq-grab118');
   d.overlay.remove();
   const k=d.to;
   const p=accept&&k>=0&&k!==d.i&&d.board.isConnected&&api.project(d.i,k);
   const committed=!!p&&api.commit(d.i,k,d.s);
   if(!committed||d.board.isConnected){
   d.rule.textContent=d.ruleName;if(d.tie)d.tie.textContent=d.weak;
   for(const [i,row] of d.rows.entries()){
    row.classList.remove('kq-from','kq-to','kq-diff');
    const [node,raw,score,oldScore]=d.snapshot[i];
    node.classList.remove('kq-die');score.classList.remove('kq-value','kq-down');
    node.replaceChildren(...raw);score.replaceChildren(...oldScore)
   }
   }
   if(!committed){api.say('Échange annulé. Placement conservé.');return}
   const displayed=app.querySelector('.play7');
   pendingLanding15=requestAnimationFrame(()=>{
    pendingLanding15=0;
    if(document.hidden||drag||!displayed?.isConnected||app.querySelector('.play7')!==displayed)return;
    settle(d,k,p);table15('drop',d.i,k,d.s,p)
   });
   if(!reduce.matches&&typeof navigator.vibrate==='function')try{navigator.vibrate(p.unlocked?18:9)}catch{}
   const str=p.cardRemoved||p.powerRemoved||p.unlocked?describe(d.s,p,k).slice(1).join('. '):'';
   api.say('Échange effectué. '+axes[d.i]+' '+unit(d.i,p.total[d.i])+'. '+axes[k]+' '+unit(k,p.total[k])+'. '+str)
 }
 doc.addEventListener('pointerdown',e=>{
   stopLanding();
   if(e.pointerType==='touch')touches15.add(e.pointerId);
   if(drag&&drag.id!==e.pointerId){
    interrupted15=true;finish(false,true);return
   }
   if(drag||touches15.size>1||(!e.isPrimary&&interrupted15))return;
   if(e.button!==0||!e.isPrimary)return;
   // Chaque nouveau geste mono-contact, même au même endroit, fonctionne.
   block=null;interrupted15=false;
   const handle=e.target.closest?.('.play7 .lane .dpos');
   if(!handle||!app.contains(handle))return;
   const s=api.state();if(!s)return;
   const board=handle.closest('.play7'),rows=[...board.querySelectorAll('.mat button.lane')],i=rows.indexOf(handle.closest('button'));
   if(i<0||rows.length!==4||!$(board,'.hand7.self')||!$(board,'.dieSide .hint'))return;
   drag={handle,id:e.pointerId,finger:e.pointerType!=='mouse',ax:e.clientX,ay:e.clientY,board,s,i,rows,w15:innerWidth,h15:innerHeight,vw15:window.visualViewport?.width,vh15:window.visualViewport?.height}
 },true);
 doc.addEventListener('pointermove',e=>{
   const d=drag;if(!d||e.pointerId!==d.id)return;
   if(!d.board.isConnected||doc.hidden){finish(false);return}
   position(d,e.clientX,e.clientY);
   if(d.overlay&&e.cancelable)e.preventDefault()
 },{capture:true,passive:false});
 doc.addEventListener('pointerup',e=>{
   touches15.delete(e.pointerId);
   if(interrupted15){
    // Aucun des doigts de cette séquence ne peut déposer un dé.
    if(e.cancelable)e.preventDefault();
    if(block)block.until=performance.now()+650;
    return
   }
   const d=drag;if(!d||e.pointerId!==d.id)return;
   if(d.board.isConnected)position(d,e.clientX,e.clientY);
   if(d.overlay&&e.cancelable)e.preventDefault();
   finish(true)
 },{capture:true,passive:false});
 doc.addEventListener('click',e=>{
   const b=block;
   if(drag?.overlay||(b&&e.detail!==0&&(interrupted15||performance.now()<b.until)&&hasPointer15(e))){
    e.preventDefault();e.stopImmediatePropagation();
    // Safari peut émettre plusieurs clics synthétiques après deux contacts.
    // Ne jamais réarmer ici ; le prochain vrai pointerdown nettoie le verrou.
   }
 },true);
 doc.addEventListener('pointercancel',e=>{touches15.delete(e.pointerId);if(drag?.id===e.pointerId)finish(false,true)},true);
 doc.addEventListener('lostpointercapture',e=>{if(drag?.id===e.pointerId)finish(false,true)},true);
 const cancel=()=>{const had16=!!(drag||landing||pendingLanding15);finish(false,true);stopLanding();if(had16)window.KQTouch15?.stop();blank15()};
 for(const type of ['blur','pagehide','resize','orientationchange','scroll'])window.addEventListener(type,cancel,{passive:true});
 doc.addEventListener('visibilitychange',cancel);
 window.visualViewport?.addEventListener('resize',cancel,{passive:true});
 doc.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()});
 doc.addEventListener('contextmenu',e=>{if(drag)e.preventDefault()},true);
}

return gestes118;
})();
const de=(()=>{
// Géométrie locale en 78 unités. Axe Z dirigé vers l'œil, Y vers le bas.
// Les animations utilisent les faces fournies, jamais un tirage de remplacement.
const volume115 = (() => {
  const {sin,cos,abs,min,max,PI,sqrt,atan2,exp,hypot}=Math, tau=2*PI;
  const clamp=x=>max(0,min(1,x)), mix=(a,b,k)=>a+(b-a)*k;
  const ease=x=>(x=clamp(x),x*x*(3-2*x));
  const A=30,R=9, rim=1.38;
  const pips=[[],[[0,0]],[[1,-1],[-1,1]],[[1,-1],[0,0],[-1,1]],
    [[-1,-1],[-1,1],[1,-1],[1,1]],[[-1,-1],[-1,1],[0,0],[1,-1],[1,1]],
    [[-1,-1],[-1,0],[-1,1],[1,-1],[1,0],[1,1]]];
  // Une seule chiralité. L'échange de deux faces échange aussi leurs opposées.
  const numbers=[null,[2,3,1],[3,1,2],[1,2,3],[6,2,4],[4,1,5],[5,3,6]];
  const normal=(x,y,z)=>[x,y,z], neg=n=>[-n[0],-n[1],-n[2]];
  const vec=(a,b,v,w)=>[a[0]*v+b[0]*w,a[1]*v+b[1]*w,a[2]*v+b[2]*w];
  function axes(rx,ry,rz) {
    const x=cos(rx),s=sin(rx),y=cos(ry),t=sin(ry),z=cos(rz),w=sin(rz);
    const X=normal(y*z,y*w,-t),Y=normal(t*s*z-x*w,t*s*w+x*z,s*y),Z=normal(t*x*z+s*w,t*x*w-s*z,x*y);
    return [X,Y,Z,neg(X),neg(Y),neg(Z)];
  }
  function extent(axes,i,size) {
    return (A*(abs(axes[0][i])+abs(axes[1][i])+abs(axes[2][i]))+R+rim)*size/78;
  }
  function outline(axes) {
    const corners=[];
    for(const a of [axes[0],axes[3]])for(const b of [axes[1],axes[4]])for(const d of [axes[2],axes[5]]){
      corners.push([A*(a[0]+b[0]+d[0]),A*(a[1]+b[1]+d[1]),A*(a[2]+b[2]+d[2])]);
    }
    const half=points=>{
      const result=[];
      for(const p of points){
        while(result.length>1){
          const q=result[result.length-1],s=result[result.length-2];
          if((q[0]-s[0])*(p[1]-q[1])>(q[1]-s[1])*(p[0]-q[0]))break;
          result.pop();
        }
        result.push(p);
      }
      result.pop();return result;
    };
    corners.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    return [half(corners).concat(half(corners.reverse())),corners];
  }
  function polygon(c,points) {
    c.beginPath();for(const p of points)c.lineTo(p[0],p[1]);c.closePath();
  }
  function oval(c,x,y,rx,ry,col) {
    c.fillStyle=col;c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);c.fill();
  }
  function grad(g,...colors){
    for(let i=0;i<colors.length;i++)g.addColorStop(i/(colors.length-1),colors[i]);
    return g;
  }
  function flash(c,x,y,rx,ry,col){
    c.save();c.translate(x,y);c.scale(rx,ry);
    const g=c.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');oval(c,0,0,1,1,g);c.restore();
  }
  // Diffusion chaude, renvoi froid de la feutrine et reflet du bord de table.
  function shade(a,b,z,k=0){
    const l=clamp((-.31*a-.45*b+.85*z+.3)/1.07);
    const h=max(0,-.33*a-.49*b+.807*z)**39;
    const e=clamp(1-z)**5, bounce=clamp(b)*e;
    const pal=(x,y,v)=>max(0,min(255,Math.round(mix(x,y,l)+h*v+40*e+k)));
    const coat15=window.KQTouch15?.tint;
    if(coat15)return 'rgb('+pal(coat15[0]*.56,coat15[0],40)+','+pal(coat15[1]*.45,coat15[1],54)+','+pal(coat15[2]*.36,coat15[2],70)+')';
    return 'rgb('+pal(157,255,41)+','+pal(100+27*bounce,244,56)+','+pal(56+50*bounce,214,78)+')';
  }
  function face(c,n,u,v,value){
    if(n[2]<.007)return;
    const z=n[2], qa=-(.41*u[0]+.68*u[1]), qb=-(.41*v[0]+.68*v[1]);
    const norm=hypot(qa,qb)||1, a=qa/norm,b=qb/norm;
    c.save();c.transform(u[0],u[1],v[0],v[1],39*n[0],39*n[1]);
    const tint=k=>shade(n[0],n[1],z,k);
    const ivory=grad(c.createLinearGradient(43*a,43*b,-43*a,-43*b),tint(9),tint(1),tint(-9));
    c.fillStyle=ivory;c.fillRect(-A-.27,-A-.27,2*A+.54,2*A+.54);
    const high=clamp((-.18*n[0]-.29*n[1]+.94*z-.76)*4.17);
    if(high>.005) {
      // Un large et faible éclat mobile se déplace avec la normale.
      const band=c.createLinearGradient(-34,-21,23,41);
      const q=clamp(.42+.34*(u[2]-v[2]));
      band.addColorStop(max(0,q-.3),'#fffffe00');band.addColorStop(q,'#fffefea2');
      band.addColorStop(min(1,q+.17),'#fffffe00');
      c.save();c.globalAlpha*=high*.33;c.fillStyle=band;c.fillRect(-30,-30,60,60);c.restore();
    }
    const red=value===1, radius=red?9.5:value===6?5.93:value>=4?6.6:7.25;
    for(const pt of pips[value]){
      const x=18.45*pt[0], y=18.45*pt[1], r=radius;
      const bevel=grad(c.createLinearGradient(x+r*a,y+r*b,x-a*r,y-b*r),'#6b432990','#b8915d71','#fffef2ee','#fffef2');
      oval(c,x,y,r+1.4,r+1.4,bevel);
      const g=c.createRadialGradient(x-.47*r*a,y-.47*r*b,.2,x,y,r*1.15);
      grad(g,...(red?['#ff6132','#df321b','#8e140b','#4f0e0a']:['#174042','#082128','#020f16','#010b10']));
      oval(c,x,y,r,r,g);
      if(z>.18){
        // Réflexion au fond de la cavité, du côté opposé à la lumière.
        const ang=atan2(-b,-a);
        c.beginPath();c.arc(x,y,r*.75,ang-.77,ang-.12);c.strokeStyle=red?'#ffbf95ab':'#c6f8ef69';
        c.lineWidth=r*.134;c.stroke();
        oval(c,x-a*r*.42+b*r*.41,y-b*r*.42-a*r*.41,.59,.59,'#fff9e181');
      }
    }
    c.restore();
  }
  function tube(c,u,v,w){
    // Quart de cylindre. On coupe le profil sur l'horizon visible, avant projection.
    if(u[2]<=0&&v[2]<=0)return;
    const length=hypot(w[0],w[1]);if(length<.0005)return;
    const alpha=u[2]<0?atan2(-u[2],v[2]):0;
    const beta=v[2]<0?atan2(u[2],-v[2]):PI/2;
    const path=[],color=[];
    const x=A*(u[0]+v[0]),y=A*(u[1]+v[1]);
    const ex=-w[1]/length,ey=w[0]/length;
    const m=7;
    for(let i=0;i<=m;i++){
      const a=mix(alpha,beta,i/m),n=vec(u,v,cos(a),sin(a));
      const X=x+R*n[0],Y=y+R*n[1];
      path.push([X,Y]);color.push([X*ex+Y*ey,shade(...n)]);
    }
    const start=color[0][0],stop=color[m][0],d=stop-start;
    if(abs(d)<.001)return;
    const g=c.createLinearGradient(ex*start,ey*start,ex*stop,ey*stop);
    for(const [z,k] of color)g.addColorStop(clamp((z-start)/d),k);
    const dx=(A+.07)*w[0],dy=(A+.07)*w[1];
    c.beginPath();
    for(const p of path)c.lineTo(p[0]+dx,p[1]+dy);
    for(let i=m;i>=0;i--)c.lineTo(path[i][0]-dx,path[i][1]-dy);
    c.closePath();c.fillStyle=g;c.fill();
  }
  function draw(c,n,x,y,size,ax) {
    if(!(size>0))return;
    c.save();c.translate(x,y);c.scale(size/78,size/78);c.lineJoin='round';c.lineCap='round';
    const [hull,vertices]=outline(ax);
    polygon(c,hull);c.lineWidth=2*(R+rim);c.strokeStyle='#191e1c';c.stroke();c.fillStyle='#efe0b3';c.fill();
    c.strokeStyle=grad(c.createLinearGradient(-26,-43,26,43),'#fffdf3','#f3d9a1','#b6824c');c.lineWidth=2*R;c.stroke();
    // Coins sphériques de rayon constant. Les quarts de cylindre et les faces
    // recouvrent leurs zones intérieures, comme sur une coque moulée.
    for(const p of vertices){
      const [x,y,z]=p;if(z<-.001)continue;
      const g=c.createRadialGradient(x-4.3,y-6.1,.07,x,y,R);
      g.addColorStop(0,'#ffffff');g.addColorStop(.37,'#fff9e6');g.addColorStop(.57,'#fff0ce');
      g.addColorStop(.765,'#e1bd89');g.addColorStop(.95,'#b48655');g.addColorStop(1,'#be9c68');
      oval(c,x,y,R,R,g);
    }
    for(let k=0;k<3;k++){
      const u=(k+1)%3,v=(k+2)%3;
      for(const i of [u,u+3])for(const j of [v,v+3])tube(c,ax[i],ax[j],ax[k]);
    }
    const [X,Y,Z,M,N,P]=ax, [i,j,k]=numbers[n]||numbers[1];
    face(c,X,P,Y,i);face(c,M,Z,Y,7-i);face(c,Y,X,P,j);
    face(c,N,X,Z,7-j);face(c,Z,X,Y,k);face(c,P,M,Y,7-k);
    c.restore();
  }
  // La trajectoire et les couleurs ne dépendent que du temps fourni et de la graine.
  const finalX=[69,177,285],finalRy=[-.15,-.035,.15],finalRz=[-.055,.035,-.035];
  const hash=(s,i)=>{const a=sin((i+1)*81.374+12.17*s)*43813.816;return a-Math.floor(a)};
  const bound=(q,a,b)=>min(b,max(a,q));
  function setup(seed){
    const rnd=k=>hash(seed,k),rev=rnd(1)>.5;
    const tc=1.068+.069*rnd(2),td=tc+.286+.057*rnd(3);
    const dice=[];
    for(let i=0;i<3;i++){
      const n=rev?2-i:i;
      const start=[-.075,.026,.13][i]+rnd(16+i)*.035;
      const rail=[.505,.65,.794][i]+.048*rnd(20+i);
      const side=i===0?.332+.052*rnd(9):i===1?0:.761+.037*rnd(10);
      const hit2=td+.153+.037*rnd(11);
      const fly=rail-start,rest=2.27+.064*i+.045*rnd(12+i);
      const roll=(rnd(5+i)>.5?1:-1)*(.58+rnd(26+i)*.53);
      const spin=1.19+.58*rnd(30+i);
      const winding=(rnd(42+i)>.5?1:-1)*(.57+.43*rnd(33+i));
      const hops=[];
      let s=start;
      for(let j=0;j<5;j++){
        const d=fly*[1,.558,.298,.155,.077][j];
        hops.push({start:s,end:s+d,d,h:d*d*208});s+=d;
      }
      dice.push({seed,rev,i,n,start,rail,side,fly,hit2,rest,roll,spin,winding,hops,tc,td});
    }
    const railGap=3.25;
    for(const d of dice){
      const onRail=kinematics(d,d.rail),onSide=kinematics(d,d.side);
      d.y0=onRail.bh+railGap;
      d.x0=d.i?354-onSide.bw-railGap:onSide.bw+railGap;
      d.x1=354-kinematics(d,d.hit2).bw-railGap;
    }
    // Point du premier et du second choc déterminé par les volumes projetés.
    const delta=(i,t)=>clearance(kinematics(dice[i],t),kinematics(dice[i+1],t));
    const a=delta(0,tc),b=delta(1,td);
    const first=bound(174+.43*(a-89)+rnd(51)*5,168,185);
    const second=bound(290-b,first+12,211);
    const last=second+b;
    for(const d of dice)Object.assign(d,{first,second,last,a,b});
    dice[0].xLaunch=88+25*rnd(55);dice[1].xLaunch=184+7*rnd(54);dice[2].xLaunch=277+9*rnd(53);
    return dice;
  }
  function kinematics(d,time){
    const {rev,n,i,start,rail,roll,spin,winding,tc,td,side,hit2,rest}=d;
    const t=min(rest,time);
    let z=0;
    for(const h of d.hops){
      const u=(t-h.start)/h.d;
      if(u>0&&u<1)z=h.h*4*u*(1-u);
    }
    const fly=clamp((rail-t)/(rail-start)), run=clamp((rest-t)/(rest-rail));
    const fade=ease((rest-t)/.47);
    // Chaque rebond amortit la rotation et pousse le dé sur une autre arête.
    let rock=0;
    for(const h of d.hops){
      const u=t-h.end;
      if(u>=0)rock+=.22*(h.d/.65)*sin(24*u)*exp(-9*u);
    }
    const kick=(s,k)=>t<s?0:k*sin((t-s)*16)*exp(-6*(t-s));
    const bump=i===0?kick(tc,-.27)+kick(side,.31):i===1?kick(tc,.27)+kick(td,-.22):
      kick(td,.29)+kick(side,-.19)+kick(hit2,-.18);
    const rot=(fly*spin+run*run*.61)*tau;
    const angle=(fly*.63+run*run*.38)*tau*winding;
    const yaw=(fly*.12+run*run*.22)*tau*roll;
    // Dernier basculement sur une arête, puis balancement amorti au repos.
    const dt=t-rest+.41;
    const settle=dt>0?-.132*sin(27*dt)*exp(-6*dt)*ease((rest-t)/.11):0;
    const rx=.16+rot+rock*fade+settle;
    const ry=finalRy[n]+(angle+bump*fade+.64*roll*settle)*(rev?-1:1);
    const rz=finalRz[n]+(yaw+(.56*rock-.71*bump)*fade-.27*settle)*(rev?-1:1);
    const size=78*(.864+.136*ease((t-1.10)/1.11))+.078*z;
    const ax=axes(rx,ry,rz);
    const bw=extent(ax,0,size),bh=extent(ax,1,size);
    const startY=d.y0||57;
    const r=clamp((t-rail)/(1.31+i*.053));
    const ground=t<rail?mix(startY,330,fly):mix(startY,143,1-(1-r)**2.12);
    const y=max(ground-(t<rail?.47:.79)*z-abs(settle)*9,bh+2.6);
    return {ax,bw,bh,size,z,y,ground,n,i,t};
  }
  // Somme des rayons d'appui, sur les normales des arêtes des deux coques.
  function clearance(a,b){
    const deltaY=b.y-a.y;
    let gap=a.bw+b.bw;
    for(const body of [a,b])for(const axis of body.ax.slice(0,3)){
      const n=hypot(axis[1],axis[0]);if(n<1e-5)continue;
      let nx=axis[1]/n,ny=-axis[0]/n;
      if(nx<0){nx=-nx;ny=-ny}
      if(nx<.001)continue;
      const rad=d=>{
        let total=0;
        for(let j=0;j<3;j++)total+=abs(d.ax[j][0]*nx+d.ax[j][1]*ny);
        return (total*A+R+rim)*d.size/78;
      };
      gap=min(gap,(rad(a)+rad(b)-deltaY*ny)/nx);
    }
    return max(0,gap);
  }
  function position(d,t){
    const {i,start,side,x0,x1,tc,td,hit2,rest,a,first,second,last,xLaunch}=d;
    const glide=(u,v,x,y,f)=>{
      const r=clamp((t-u)/(v-u));
      return mix(x,y,1-(1-r)**f);
    };
    if(i===0){
      if(t<side)return glide(start,side,xLaunch,x0,1.04);
      if(t<tc)return glide(side,tc,x0,first-a,1.1);
      return glide(tc,rest,first-a,69,2.38);
    }
    if(i===1){
      if(t<tc)return glide(start,tc,xLaunch,first,1);
      if(t<td)return glide(tc,td,first,second,1.15);
      return glide(td,rest,second,177,2.18);
    }
    if(t<side)return glide(start,side,xLaunch,x0,1);
    if(t<td)return glide(side,td,x0,last,1.12);
    if(t<hit2)return glide(td,hit2,last,x1,1.07);
    return glide(hit2,rest,x1,285,2.22);
  }
  function poses(dice,t){
    const q=dice.map(d=>{
      const a=kinematics(d,t);a.x=position(d,t);
      if(d.rev)a.x=354-a.x;
      // Conserver l'abscisse finale exacte, même après inversion du sens.
      if(t>=d.rest){a.x=finalX[d.n];a.y=143;a.ground=143}
      return a;
    });
    if(dice[0].rev)q.reverse();
    const gaps=[clearance(q[0],q[1]),clearance(q[1],q[2])];
    // Projection sur les positions admissibles. Les trois intervalles sont
    // résolus ensemble, y compris quand le dé extérieur bute contre une bande.
    const [a,b,c]=q,l=a.bw+2.65,r=351.35-c.bw,[g,h]=gaps;
    a.x=max(a.x,l);c.x=min(c.x,r);
    const lo=l+g,hi=r-h;
    if(lo>hi){
      a.x=l;c.x=r;b.x=(lo+hi)/2;
    }else{
      const low=a.x+g,high=c.x-h;
      const center=low>high?(b.x+low+high)/3:b.x<low?(low+b.x)/2:b.x>high?(high+b.x)/2:b.x;
      b.x=bound(center,lo,hi);
      a.x=min(a.x,b.x-g);
      c.x=max(c.x,b.x+h);
    }
    return q;
  }
  function shadow(c,q){
    const {x,y,z,ground,size,ax}=q,k=clamp(z/79);
    const gx=x+5+z*.138,gy=max(ground,y)+8+z*.085;
    c.save();c.globalAlpha*=(1-k*.63);
    flash(c,gx+2,gy+4,.96*size,.82*size,'#000f19ae');
    c.save();c.translate(gx,gy);c.scale(size/78,size/78);
    const hull=outline(ax)[0];polygon(c,hull);
    c.lineJoin='round';
    c.fillStyle='#00111032';c.fill();
    for(let j=8;j>=0;j--){
      c.lineWidth=2*(R+j*(1.07+1.5*k));c.strokeStyle='#01191310';c.stroke();
    }
    c.restore();
    c.globalAlpha*=(1-k)**4;
    flash(c,x+2,y+q.bh-1,q.bw+7,9,'#00160fb9');c.restore();
  }
  function streak(c,a,b){
    const d=hypot(a.x-b.x,a.y-b.y);
    if(d<9)return;
    const f=clamp((d-9)/33);
    c.save();c.translate(a.x,a.y);c.rotate(atan2(b.y-a.y,b.x-a.x));
    c.globalAlpha*=f;
    for(const j of [-1,1]){
      const x=a.size*.46, y=j*(a.size*.275);
      const g=grad(c.createLinearGradient(0,0,x+d*1.05,0),'#fff4bf72','#ffd9915a','#ffde9800');
      c.beginPath();c.moveTo(1,y-4);c.lineTo(x+d*1.03,y);c.lineTo(1,y+4);c.fillStyle=g;c.fill();
      c.beginPath();c.moveTo(x*.7,y*1.32);c.lineTo(x+d*.91,y*1.33);c.strokeStyle=g;c.lineWidth=1.4;c.stroke();
    }
    c.restore();
  }
  function flecks(c,event,t){
    const {time,x,y,theta,id,force}=event;
    const elapsed=t-time;
    if(elapsed<0||elapsed>.39)return;
    for(let j=0;j<11*force;j++){
      const life=.22+.16*hash(id,j),u=elapsed/life;
      if(u>=1)continue;
      const a=theta+(hash(id,61+j)-.5)*2.8;
      const r=(1-(1-u)**2)*force*(17+hash(id,30+j)*37);
      const xx=x+r*cos(a),yy=y+r*sin(a)+7*u*u;
      c.save();c.globalAlpha*=.79*(1-u*u)*force;
      c.translate(xx,yy);c.rotate(a+u*2);
      c.fillStyle=['#ffe9b8','#d3ffdd','#ffbd5b'][j%3];
      c.beginPath();c.ellipse(0,0,(1-u)*3.9,.95,0,0,tau);c.fill();c.restore();
    }
  }
  function prepare(seed){
    const dice=setup(seed),events=[];
    const choose=(d,t)=>poses(dice,t)[d.n];
    for(const d of dice){
      const a=choose(d,d.rail);
      events.push({time:d.rail,x:a.x,y:5,theta:PI/2,id:seed+d.n,force:1});
      for(const time of d.i===0?[d.side]:d.i===2?[d.side,d.hit2]:[]){
        const b=choose(d,time),left=b.x<177;
        events.push({time,x:left?5:349,y:b.y,theta:left?0:PI,id:seed+12+d.n,force:.65});
      }
    }
    for(const [i,time] of [[0,dice[0].tc],[1,dice[0].td]]){
      const a=choose(dice[i],time),b=choose(dice[i+1],time);
      for(const dir of [-1,1])events.push({
        time,x:(a.x+b.x)*.5,y:(a.y+b.y)*.5+dir*13,theta:dir*PI/2,id:seed+60+i*7+dir,force:.91
      });
    }
    return {dice,events};
  }
  let previous=null;
  function play(c,t,faces,opts) {
    t=bound(t,0,3.25);
    const seed=Number(opts.seed)||0;
    if(!previous||previous.seed!==seed)previous={...prepare(seed),seed};
    const {dice,events}=previous;
    const items=poses(dice,t),old=t<1.38?poses(dice,max(0,t-.078)):null;
    c.save();c.beginPath();c.rect(0,0,354,276);c.clip();
    for(const q of items)shadow(c,q);
    if(old)for(const q of items)streak(c,q,old[q.n]);
    for(const q of items)draw(c,faces[q.n],q.x,q.y,q.size,q.ax);
    for(const e of events)flecks(c,e,t);
    c.restore();
  }
  return {play,draw,axes};
})();
// Angles en radians, ordre des rotations X puis Y puis Z. Aucun fond ni ombre portée.
// Pose finale du dé i : de(c,faces[i],69+108*i,143,78,.16,
//   [-.15,-.035,.15][i],[-.055,.035,-.035][i]).
function de(c,valeur,x,y,taille,rx=0,ry=0,rz=0){
  volume115.draw(c,valeur,x,y,taille,volume115.axes(rx,ry,rz));
}
// Temps en secondes. Zone transparente de 354 × 276, ombres de contact incluses.
function lancer(c,t,faces,opts={}){
  volume115.play(c,t,faces,opts);
}

return de;
})();
(function monter118(gestes118,calcul118,de){
 const origins=new WeakMap();
 function board(){
  if(screen!=='plan'||busy9||targeting||modal.open||app.inert||app.hasAttribute('aria-busy')||
     !g||g.over||document.hidden)return null;
  return app.querySelector('.play7 .mat')
 }
 function state(){
   const table=board();if(!table)return null;
   const s=calcul118(KQ,{g,side,dice,boost,on,pick});
   if(s)origins.set(s,table);
   return s
 }
 function project(from,to){
   if(!board()||!Number.isInteger(from)||!Number.isInteger(to))return null;
   return calcul118(KQ,{g,side,dice,boost,on,pick},from,to)
 }
 function commit(from,to,source){
   const table=board();
   if(!table||from===to||source!==undefined&&origins.get(source)!==table||!project(from,to))return false;
   // La sélection ne redessine pas une première table. L'échange et son
   // annonce empruntent ensuite exactement le chemin du second toucher.
   pick=from;
   dragCommit15=true;try{move('slot',to)}finally{dragCommit15=false}
   return true
 }
 gestes118({app,axes,KQ,unit,say,state,project,commit,de,stopFX:killFX})
})(gestes,(function calcul118(KQ,ctx,from,to){
 const {g,side:i,dice,boost,on,pick=-1}=ctx;
 const idx=n=>Number.isInteger(n)&&n>=0&&n<4;
 if(!g||g.over||!Number.isInteger(g.at)||g.at<0||g.at>5||!(i===0||i===1)||
    !Array.isArray(dice)||dice.length!==4||!dice.every(d=>Number.isInteger(d)&&d>=0&&d<=6))return null;
 const skill=g.skills[i],legal=KQ.legal(g,i),rerolled=skill===1&&boost!==-1;
 // Une relance classée est toujours décidée et enregistrée par le service.
 if(g.cup&&skill===1&&(rerolled||g.rerollValue!==undefined)&&
    (!rerolled||g.rerollValue!==boost||!Number.isInteger(g.rerollFace)||g.rerollFace<4||g.rerollFace>6))return null;
 function placement(d,z,selected,origin){
   const withCard=legal?KQ.option(g,i,d,legal,z):null;
   const played=Boolean(selected&&withCard);
   const p=played?withCard:KQ.option(g,i,d,0,z);
   if(!p)return null;
   // Ne jamais inclure g, le journal, un adversaire ou un tirage futur.
   return {...p,dice:d.slice(),at:g.at,side:i,cup:g.cup===true,pick:origin,skill,
     buddy:g.buddies[i],rerolled,on:played,card:g.decks[i][g.at],legal,
     ready:Boolean(withCard),withCard,base:g.totals[i].slice(),tokens:g.tokens[i],
     saved:g.saved[i],spent:g.spent[i],deferred:g.cup===true&&g.at===3}
 }
 const current=placement(dice.slice(),boost,on,pick);
 if(!current||from===undefined&&to===undefined)return current;
 if(!idx(from)||!idx(to))return null;
 const d=dice.slice();[d[from],d[to]]=[d[to],d[from]];
 const z=KQ.enabled(g,i,d,boost)?boost:-1;
 if(rerolled&&z===-1)return null;
 const next=placement(d,z,on,-1);
 if(!next)return null;
 next.delta=next.total.map((v,k)=>v-current.total[k]);
 next.cardRemoved=Boolean(on&&!next.on);
 next.powerRemoved=z!==boost;
 next.unlocked=!current.ready&&next.ready;
 return next
}),de);
})();
boot8();

;{const css16=document.createElement("style");css16.id="kq-v16-secondary-menus";css16.textContent="\n/* Menu V16 : espace disponible, pas modèle de téléphone, ni orientation forcée. */\nmain:has(>.v16league){align-items:start;padding-inline:max(12px,env(safe-area-inset-left)) max(12px,env(safe-area-inset-right));padding-block:max(10px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-bottom))}\nsection.league8.v16league{display:grid;grid-template-columns:minmax(0,1fr);grid-template-areas:'head' 'nav' 'summary' 'content' 'extras';align-items:start;gap:12px;width:100%;max-width:920px;margin:0 auto;min-width:0;overflow-wrap:anywhere;line-height:1.4}\n.v16league>.v16leagueHead{grid-area:head;align-items:flex-start;gap:8px;min-width:0}\n.v16leagueHead>div{min-width:0;flex:1}.v16league .eyebrow{font-size:max(.75rem,12px);letter-spacing:.085em;line-height:1.35;color:#ffdd85}\n.v16league h1{font-size:clamp(1.75rem,7vw,2.4rem);line-height:1.06;text-wrap:balance;margin:0}\n.v16leagueHead>button{flex:none;min-width:68px;min-height:44px;font-size:max(1rem,16px)}\n.v16league>.nav91{grid-area:nav;margin:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;width:100%;padding:0}\n.v16league .nav91 button{padding:9px 5px;line-height:1.15;min-width:44px;min-height:44px;font:800 max(.94rem,15px)/1.15 B,S,sans-serif;white-space:normal;overflow-wrap:anywhere;letter-spacing:0}\n.v16league .nav91 button[aria-pressed=true]{color:#102d23;text-decoration:underline;text-underline-offset:4px;text-decoration-thickness:2px}\n.v16league>.side8.v16summary{grid-area:summary;display:grid;min-width:0;gap:8px;margin:0;padding:0;align-content:start}\n.v16league>.playing8{grid-area:content;display:grid;gap:9px;min-width:0;align-content:start}\n.v16league>.v16extras{grid-area:extras;display:grid;gap:8px;min-width:0;align-content:start}\n.v16league .v16seasonSlot{min-width:0}.v16league .v16seasonSlot:empty{display:none}\n.v16league .me8,.v16league .myWeek91{min-width:0;width:100%;padding:8px 10px;margin:0;gap:8px}\n.v16league .me8>div,.v16league .myWeek91>div,.v16league .me8 .myPoints8{min-width:0;flex:1}\n.v16league .me8 span,.v16league .me8 small,.v16league .myWeek91 small{font-size:max(.81rem,13px);line-height:1.3;white-space:normal;overflow-wrap:anywhere}\n.v16league .me8 b,.v16league .myWeek91 b{font-size:max(1.18rem,19px);line-height:1.1;white-space:normal}\n.v16league .me8 .portrait,.v16league .myWeek91 .portrait{width:44px;height:53px;flex:none}\n.v16league .chrono10{margin:0;display:flex;align-items:center;gap:6px;min-width:0;padding:0 2px;color:#e3f5e6;flex-wrap:wrap;font-size:max(.83rem,13px)}\n.v16league .chrono10 span{flex:1;min-width:0;line-height:1.25}.v16league .chrono10 button{min-width:44px;min-height:44px;padding-inline:12px}\n.v16league .ticket121{margin:0;min-height:48px;color:#fff4d7}\n.v16league .soiree121{margin:0!important;padding:13px!important;border-radius:12px!important;background:linear-gradient(145deg,#124d43,#073b34 72%)!important;display:grid;gap:8px;align-content:start;isolation:isolate;text-align:left}\n.v16league .soiree121 .head10{margin:0!important;align-items:center;display:flex;gap:10px;min-width:0}\n.v16league .soiree121 .head10>.portrait{width:62px;height:72px;flex:none}\n.v16league .soiree121 .head10 strong{font-size:max(1.38rem,22px)!important;line-height:1.13!important;white-space:normal;text-wrap:balance}\n.v16league .soiree121 .head10 small{font-size:max(.875rem,14px)!important;line-height:1.28!important;white-space:normal}\n.v16league .soiree121 p,.v16league .soiree121 .k15notice{margin:0!important;line-height:1.36;white-space:normal;font-size:max(.875rem,14px)!important}\n.v16league .soiree121>button.wide{min-height:52px;margin:0;font:800 max(1.25rem,20px)/1.15 B,S,sans-serif;text-wrap:balance}\n.v16league .soiree121>button:not(.wide){min-height:44px;width:100%;margin:0;white-space:normal;line-height:1.25;font-size:max(.99rem,16px)}\n.v16league .soiree121>button.suspense9{border:1px solid #c9ab7a75;border-radius:8px;color:#ffe9b7;background:#0a2d2a}\n.v16league details.v16revealOptions{min-width:0;border-top:1px solid #acd9bb56;padding-top:2px;background:none;border-radius:0;margin:0}\n.v16league details.v16revealOptions summary{color:#f7d68c;min-height:44px;display:flex;align-items:center;justify-content:space-between;font-size:max(.88rem,14px);cursor:pointer;list-style:none;padding-inline:3px;font-weight:700}\n.v16league details.v16revealOptions summary::after{content:'＋';font-size:1.2em;margin-inline-start:6px}.v16league details.v16revealOptions[open] summary::after{content:'−'}\n.v16league .v16optionButtons{display:grid;gap:6px;min-width:0}.v16league .v16optionButtons button{width:100%;min-height:44px;white-space:normal;font-size:max(.95rem,15px);line-height:1.25;margin:0;padding:8px}\n.v16league .v16optionButtons .suspense9{border:1px solid #c9ab7a75;border-radius:8px;color:#ffe9b7;background:#0a2d2a}\n.v16league .duels8{display:grid;gap:8px;min-width:0}.v16league .match10:not(.soiree121){display:grid;gap:6px;padding:10px 12px;border-radius:10px;min-width:0}\n.v16league .match10:not(.soiree121) .head10{display:flex;min-width:0;gap:9px}.v16league .match10 .head10>div{min-width:0}\n.v16league .match10 .head10 strong{font-size:max(1.12rem,18px);line-height:1.15;white-space:normal}.v16league .match10 .head10 small{font-size:max(.8rem,13px);line-height:1.28;white-space:normal;overflow-wrap:anywhere}\n.v16league .match10 .head10 .score10{flex:none;min-width:40px;font-size:max(1.12rem,18px)}\n.v16league .match10:not(.soiree121)>details{font-size:max(.875rem,14px);color:#e0ede2;margin:0;border:0;background:transparent;padding:0}\n.v16league .match10:not(.soiree121)>details summary{min-height:44px;display:flex;align-items:center;color:#ffde96;font-weight:700;cursor:pointer;list-style:none}\n.v16league .match10:not(.soiree121)>details summary::after{content:'＋';margin-inline-start:auto}.v16league .match10:not(.soiree121)>details[open] summary::after{content:'−'}\n.v16league .match10:not(.soiree121)>details p{font-size:max(.875rem,14px);line-height:1.35;margin:0 0 7px}\n.v16league .acts10{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:7px;min-width:0}\n.v16league .acts10 button{min-width:44px;min-height:44px;padding:7px 8px;white-space:normal;font-size:max(1rem,16px);line-height:1.15;margin:0}\n.v16league .classe8{min-width:0;width:100%;padding:8px 10px;display:grid;gap:6px}\n.v16league .r8{grid-template-columns:minmax(2rem,.65fr) minmax(0,2.25fr) minmax(0,1.55fr) minmax(2.5rem,.9fr);gap:4px;padding-block:7px;min-height:52px;font-size:max(.9rem,14px);line-height:1.25}\n.v16league .r8>*{min-width:0;overflow-wrap:anywhere;white-space:normal}.v16league .r8.head8{min-height:34px;font-size:max(.75rem,12px)}\n.v16league .r8>div{display:flex;align-items:center;gap:6px;min-width:0}.v16league .r8>div .portrait{width:32px;height:37px;flex:none}.v16league .r8>div b{min-width:0;overflow-wrap:anywhere;word-break:normal;font-size:max(.88rem,14px);line-height:1.23;white-space:normal}\n.v16league .r8>span,.v16league .r8 small,.v16league .weekly91,.v16league .note8{font-size:max(.78rem,13px);line-height:1.35;white-space:normal}.v16league .r8.own8{outline:2px solid #ffdc72;outline-offset:-2px;border-radius:5px}\n.v16league .period8,.v16league .page9{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin:2px 0;min-width:0}.v16league .period8 button,.v16league .page9 button{min-height:44px;min-width:44px;padding-inline:8px;font-size:max(.94rem,15px)}\n.v16league .period8 button[aria-pressed=true]{text-decoration:underline;text-underline-offset:3px}\n.v16league .wait8,.v16league .division91,.v16league .next10{font-size:max(.95rem,15px);line-height:1.4;min-width:0}.v16league .wait8 button,.v16league .division91 button,.v16league .next10 button,.v16league .pin9 button{min-height:44px;min-width:44px;white-space:normal}\n.v16league .v16extras details.v16more{background:#0b322e;border:1px solid #65968280;border-radius:10px;margin:0;padding:0 10px;min-width:0}\n.v16league .v16extras summary{min-height:44px;color:#ffde96;font-weight:700;cursor:pointer;padding:9px 0;line-height:1.3;font-size:max(.94rem,15px)}\n.v16league .v16extras .v16moreActions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;padding:4px 0 12px}.v16league .v16extras button{min-width:44px;min-height:44px;margin:0;padding:8px;white-space:normal;font-size:max(1rem,16px);line-height:1.18}\n.v16league :is(button,summary):focus-visible,.v16menu :is(button,summary):focus-visible{outline:3px solid #8bffdf;outline-offset:3px}\n.v16league button:active,.v16menu button:active{filter:brightness(.91)}\n.v16menu{display:grid;gap:10px;min-width:0;margin-top:8px;line-height:1.4;font-size:max(1rem,16px);overflow-wrap:anywhere}\n.v16menu p{font-size:max(.94rem,15px);line-height:1.42;margin:0!important}\n.v16menu button{min-width:44px;min-height:44px;white-space:normal;max-width:100%;overflow-wrap:anywhere;line-height:1.22}\n.v16menu .wide,.v16menu .choice{margin:0;min-height:48px;width:100%}.v16menu .wide{font-size:max(1.1rem,18px)}\n.v16menu .v16menuGroup{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;min-width:0;margin:0;padding:0}.v16menu .v16menuGroup h3{grid-column:1/-1;font-size:max(1.25rem,20px);margin:2px 0 0;line-height:1.2}\n.v16menu .v16menuGroup button{min-width:44px;width:100%;font-size:max(.99rem,16px);padding:10px 7px;margin:0}\n.v16menu details{border:1px solid #12453c40;border-radius:7px;padding:0 10px;background:#fff2cb;min-width:0}.v16menu details summary{min-height:44px;display:flex;align-items:center;color:#123631;cursor:pointer;list-style:none;font-weight:700;line-height:1.3}\n.v16menu details summary::after{content:'＋';margin-inline-start:auto}.v16menu details[open] summary::after{content:'−'}.v16menu details .v16menuGroup{padding-bottom:10px}\n.v16menu .v16modeChoice{display:flex;align-items:center;gap:9px;padding:10px 13px;background:#fff0c8;color:#18362e;border:1px solid #294d3f;border-radius:8px;box-shadow:0 2px 0 #17453a44;text-align:left;width:100%;min-height:56px}\n.v16menu .v16modeChoice>span{display:grid;flex:1;min-width:0;gap:4px}.v16menu .v16modeChoice b{font:800 max(1.15rem,18px)/1.12 B,S,sans-serif}.v16menu .v16modeChoice small{font:600 max(.87rem,14px)/1.3 S,system-ui,sans-serif;color:#315b4e}.v16menu .v16modeChoice strong{font-size:1.3rem;flex:none}\n#modal:has(.v16menu){inset:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));width:min(540px,calc(100vw - max(16px,env(safe-area-inset-left)) - max(16px,env(safe-area-inset-right))));max-height:calc(100dvh - max(16px,env(safe-area-inset-top)) - max(16px,env(safe-area-inset-bottom)));margin:auto;overflow:auto;overscroll-behavior:contain}\n#modal:has(.v16menu) .popup{padding:13px;min-width:0;overflow-wrap:anywhere}#modal:has(.v16menu) .popup>.row{align-items:flex-start;gap:10px}#modal:has(.v16menu) .popup>.row h2{font-size:max(1.55rem,25px);line-height:1.1;margin:0;min-width:0;overflow-wrap:anywhere}#modal:has(.v16menu) .popup>.row>button{min-height:44px;min-width:44px;flex:none}\n@media(min-width:760px){section.league8.v16league{grid-template-columns:minmax(0,.82fr) minmax(0,1.18fr);grid-template-areas:'head head' 'nav nav' 'summary content' 'extras content';column-gap:15px;row-gap:10px;align-content:start}.v16league>.playing8{align-self:start}.v16league .nav91{grid-template-columns:repeat(4,minmax(0,1fr))}.v16league .v16summary,.v16league>.v16extras{align-self:start}}\n@media(max-width:350px){.v16league>.nav91{grid-template-columns:repeat(2,minmax(0,1fr))}.v16league .v16extras .v16moreActions,.v16menu .v16menuGroup,.v16league .acts10{grid-template-columns:minmax(0,1fr)}.v16league .r8>div{align-items:flex-start;flex-direction:column;gap:2px}.v16league .r8>div .portrait{width:28px;height:34px}}\n@media(max-height:460px) and (min-width:640px){section.league8.v16league{row-gap:7px}.v16league h1{font-size:1.7rem}.v16league .soiree121{padding:10px!important;gap:6px}.v16league .soiree121 .head10>.portrait{width:48px;height:56px}.v16league .soiree121 .head10 strong{font-size:max(1.2rem,19px)!important}.v16league .v16extras details.v16more{padding:0 8px}.v16menu{gap:7px}}\n@media(prefers-reduced-motion:reduce){.v16league button,.v16menu button{transition:none!important;animation:none!important;transform:none!important;scale:none!important}}\n";document.head.append(css16)}

;{const s=document.createElement("style");s.id="kq-v17-entry";s.textContent="\n html[data-kq-owner-check] body>:not(#kqOwnerCheck91),html[data-kq-owner-check] body>:not(#kqOwnerCheck91) *{visibility:hidden!important;pointer-events:none!important}\n html[data-kq-owner-check] dialog::backdrop{background:transparent!important}\n #kqOwnerCheck91{position:fixed;inset:0;z-index:2147483647;background:#15372e;color:#fff4d5;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;padding:24px;gap:12px}\n #kqOwnerCheck91 button{min-height:44px;min-width:44px}\n .prep9.v16-prep .prep9-bottes .prep9-rail .prep9-choice{grid-template-columns:clamp(80px,25vw,100px) minmax(0,1fr)}\n .v16league .nav91[data-primary-ranking]{grid-template-columns:repeat(2,minmax(0,1fr))}\n .v16leagueHead>button[data-act=\"exit9\"]{max-width:45%;white-space:normal;line-height:1.15;min-height:44px}\n .v17suspenseDay{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;padding:12px 0;border-top:1px solid #acd9bb56}\n .v17suspenseDay>:is(b,p),.v17suspenseDay>button:first-of-type{grid-column:1/-1}\n .v17suspenseDay button{margin:0;min-width:44px;min-height:44px;white-space:normal;line-height:1.18;overflow-wrap:anywhere;width:100%}\n @media(max-width:350px){.v17suspenseDay{grid-template-columns:1fr}}\n";document.head.append(s)}
