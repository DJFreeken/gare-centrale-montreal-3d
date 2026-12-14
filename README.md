# Gare Centrale de Montréal — Simulation Souterraine 3D Live

Simulation interactive 3D du complexe souterrain du centre-ville de Montréal (du **Centre Bell** et **Lucien-L'Allier** jusqu'à **McGill / Centre Eaton** et **Square-Victoria–OACI**), calibrée sur la vraie géographie GPS (Web Mercator + imagerie satellite + **1 178 vrais bâtiments 3D OpenStreetMap**).

## Réseaux et niveaux simulés
- **N0 — Surface** : Imagerie satellite 7×7, 1 178 édifices 3D PBR illuminés au crépuscule, couronnes architecturales, vapeur sur les toits, 140 véhicules sur les vraies artères, et mode **Neige montréalaise** 3D.
- **N-1 — Hall Principal & RÉSO** : Corridors piétonniers souterrains reliant Centre Bell, Gare Windsor, 1000 De La Gauchetière, Place Bonaventure, Gare Centrale, Place Ville Marie, Centre Eaton, McGill, Peel, Beaver Hall et Square-Victoria–OACI, avec **15 raccordements 3D inclinés** (édicules sur rue, escaliers mécaniques et corridors métro) + piétons animés.
- **N-2 — Quais ferroviaires** : **REM** (2 arrêts : Gare Centrale ↔ Tunnel Mont-Royal ↔ Station REM McGill avec portes palières animées), **EXO3 Mont-Saint-Hilaire**, **EXO 1/2/4** à la Gare Lucien-L'Allier et **VIA Rail Corridor**.
- **N-3 — Métro STM** : **Ligne 1 Verte** (`Peel ↔ McGill`) et **Ligne 2 Orange** (`Lucien-L'Allier ↔ Bonaventure ↔ Square-Victoria–OACI`) avec rames **AZUR** et carillon sonore 3 notes optionnel.

## Contrôles
- **`🚆 Vue Cabine`** : Caméra conducteur à la 1re personne à l'avant d'une rame REM, STM ou EXO (`⇄ Changer` pour sauter d'un train à l'autre, `Esc` pour quitter).
- **`🎛 Contrôle` (Mode Gestionnaire)** : Jauge d'affluence live, lancement rapide de trains supplémentaires (`+ REM`, `+ STM 1`, `+ STM 2`, `+ EXO`), **Soir de match au Centre Bell**, **Ralentissement / Panne**, et **Neige montréalaise**.
- **`◫ Couches 3D`** : Éclatement vertical, curseur **Satellite / Rayons X** et filtres par niveau (`N0` → `N-3`).

## Lancer en local ou déployer
```bash
python3 -m http.server 8765
```
Pour déployer gratuitement en ligne, glissez-déposez simplement le dossier `gare-centrale-sim/` sur [Netlify Drop](https://app.netlify.com/drop) ou connectez le dépôt (fichier `netlify.toml` inclus).
