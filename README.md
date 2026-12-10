# NYRYN prototype

Interaktívny prototyp homepage NYRYN (desktop aj mobil), postavený podľa Figma návrhu.
Vite + TypeScript + čisté CSS, bez frameworku.

## Spustenie

Treba [Bun](https://bun.sh) (alebo Node 20+ s npm).

```bash
bun install
bun run dev        # vývojový server, dostupný aj z telefónu v rovnakej sieti
bun run build      # produkčný build do dist/
bun run preview    # náhľad buildu
```

## Štruktúra

- `index.html` – celá stránka (sekcie hero, Story, features, teams, marketplace, cases, CTA, pätička)
- `src/` – skripty (hero sekvencia a let tabletu, Story scroll, živé UI v Story, shader Compound, slidery…)
- `src/styles/` – tokeny, layout sekcií, mobil (`mobile.css`), animácie (`motion.css`, `story-ui.css`)
- `public/` – obrázky, snímky hero videa (`hero/`, `hero-m/`), fonty
- `scripts/` – pomocné skripty na prípravu obrázkov (sharp)
- `qa/` – referenčné screenshoty z Figmy

CSS je písané vo Figma px; PostCSS krok vo `vite.config.ts` ich prevádza na rem, takže desktop sa škáluje s oknom.

## Poznámky

- Font Jokker je v repozitári ako **TRIAL** verzia (`public/fonts/JokkerVF-TRIAL.ttf`); pred zverejnením treba licenciu alebo ho vymeniť.
- Build používa `base: "./"`, takže `dist/` funguje aj v podpriečinku (napr. GitHub Pages).
