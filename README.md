# Boodschappen

Gezamenlijke boodschappenlijst voor het gezin, met de aanbiedingen van deze week
(Albert Heijn, Poiesz, Lidl, ALDI, Jumbo, Spar en Makro).

- Werkt op elke telefoon via de browser en is te installeren als app
  (iPhone: Safari → Deel → *Zet op beginscherm*; Android: Chrome → ⋮ → *App installeren*).
- Iedereen met de deellink ziet en bewerkt dezelfde lijst, direct bijgewerkt.
- Tik op **+** bij een aanbieding om hem op de lijst te zetten; bij zelf getypte producten
  laat de app zien of ze ergens in de actie zijn.
- Calvé pindakaas, leverpastei en De Ruijter worden altijd bovenaan gemeld als ze in de aanbieding zijn
  (aan te passen onder *Delen*).
- Bovenaan de lijst staat wat de boodschappen ongeveer kosten, in totaal en per winkel. Tik op een
  prijs om hem aan te passen of in te vullen.
- Aanbiedingen filteren per afdeling (groente, vlees, zuivel, brood, …) en per winkel.
- **Weekmenu**: 7 avondmaaltijden voor 4 personen (1–2× pasta, 1–2× rijst/bami/wraps, de rest
  aardappelen met groente en vlees), gekozen op wat er in de aanbieding is. Met ↻ wissel je een dag,
  en met één tik staan de boodschappen voor een dag of de hele week op de lijst. Bij delen ziet het
  hele gezin hetzelfde menu. Per dag en per week staat een geschatte prijs: de aanbiedingsprijs
  waar die goedkoper is, anders de gewone prijs uit `data/richtprijzen.json`. De gerechten staan in `menu.js`.

## Hoe het werkt

| Onderdeel | Waar |
|---|---|
| De app zelf | GitHub Pages (gratis), deze repository |
| De gedeelde lijst | Firebase Realtime Database (gratis Spark-abonnement) |
| De aanbiedingen | `data/aanbiedingen.json`, elke zondag bijgewerkt |

## Eenmalig instellen

### 1. GitHub Pages aanzetten
Settings → Pages → *Deploy from a branch* → `main` / `/ (root)`. Na een minuut staat de app op
`https://<gebruikersnaam>.github.io/boodschappen/`.

### 2. Firebase (voor het delen)
1. Ga naar <https://console.firebase.google.com> en maak een project (bv. `boodschappen`). Google Analytics mag uit.
2. *Build → Realtime Database → Create database*, locatie **europe-west1**, start in **locked mode**.
3. Tabblad *Rules*: plak de inhoud van `database.rules.json` en klik *Publish*.
4. *Project settings* (tandwiel) → *Your apps* → web-icoon `</>` → registreer de app (geen hosting nodig).
5. Kopieer het `firebaseConfig`-blok naar `firebase-config.js` (in plaats van `null`) en zet die wijziging op GitHub.

Zolang stap 2 niet gedaan is, werkt de app gewoon, maar staat de lijst alleen op het eigen apparaat.

### 3. Delen
Open de app → tab **Delen** → *Deel de link*. Stuur de link via WhatsApp naar het gezin.
De gezinscode zit in de link; wie de link heeft, kan de lijst zien en bewerken.

## Formaat aanbiedingen

`data/aanbiedingen.json`:

```json
{
  "week": 51,
  "jaar": 2026,
  "bijgewerkt": "zo 13 dec 2026",
  "winkels": [
    {
      "winkel": "Poiesz",
      "looptijd": "zo 13 dec – za 19 dec",
      "vestigingen": "Sint Annaparochie, Berlikum, Stiens",
      "noot": "",
      "items": [
        { "id": "poiesz-001", "product": "Spruiten (500 g)", "actie": "Actieprijs", "prijs": 1.0,
          "normaal": null, "geldig": "zo 13 dec – za 19 dec", "cat": "Groente & fruit", "opm": "" }
      ]
    }
  ]
}
```
