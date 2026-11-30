# Game progress checkpoints

One JSON file per DS/3DS game (`<game-id>.json`). `scripts/recommend.mjs` reads these,
works out which Pokémon you can have before each big fight, and writes recommended teams to
`public/recs/<game-id>.json`.

A checkpoint means "you are preparing for this fight". Everything listed in `newAreas` of this
checkpoint *and all earlier ones* is reachable at that point.

```jsonc
{
  "game": "platinum",                       // id from src/games.ts
  "starters": ["turtwig", "chimchar", "piplup"],  // PokéAPI species slugs, grass/fire/water order
  // Field moves / fishing rods: the id of the FIRST checkpoint at which you can use them.
  // Leave a key out if the game doesn't have it or it only comes after the Champion.
  "unlocks": { "old-rod": "gym1", "good-rod": "gym3", "super-rod": "gym8",
               "surf": "gym5", "rock-smash": "gym2", "headbutt": "gym3", "dive": "gym8" },
  "checkpoints": [
    {
      "id": "gym1",                          // gym1..gym8, then "elite4"; Alola uses its own ids (e.g. "trial1", "kahuna1")
      "label": "Roark",                      // who you're about to fight
      "place": "Oreburgh City",
      "opponents": ["rock"],                 // types of their team (Elite Four: all four members' types)
      "aceLevel": 14,                        // level of their strongest Pokémon
      "newAreas": ["sinnoh-route-201-area", "lake-verity-before-galactic-intervention"],  // PokéAPI location-area names, exact
      // Optional: "byVersion": { "shield": { "label": "Allister", "opponents": ["ghost"] } } for version-exclusive leaders.
      "items": ["fire-stone"]                // evolution items you can get by this point (stones, held evo items). Cumulative is handled by the script, list each only once.
    }
  ]
}
```

Rules
- Area names must be copied exactly from the game's area dump (first column of the TSV).
- Put an area in the checkpoint where it first becomes reachable on the normal story path.
  If only part of an area needs a field move (e.g. a Surf-only pond), still list the area where you first walk in; the
  script gates surf/fishing/rock-smash/headbutt encounters with `unlocks` separately.
- Areas reachable only after the Champion: leave them out.
- `items` is about evolution: Fire/Water/Thunder/Leaf/Moon/Sun/Shiny/Dusk/Dawn/Ice Stone, Oval Stone, Razor Claw/Fang, etc.
  Only include items you can reliably get (shop, fixed ground item, guaranteed gift) on the main path before that fight.
