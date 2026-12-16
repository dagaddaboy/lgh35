# qa-moln

Ett röktest för molnmiljön, där `tools/qa/` saknas och jsDelivr, gstatic och Google Fonts är blockerade.

- `run.sh [ut.json] [--pt]` hämtar de three-versioner som `index.html` pekar på från npm och serverar dem lokalt. Firebase ersätts av en låtsas-Firebase i `fakefb.js` som laddas med `seed.json`. `--pt` provar också path tracern (1 sampel).
- Fingeravtrycket är `tri` plus summan av världskoordinaterna för alla hörn per grupp. Formeln skiljer sig från `tools/qa`, och fixturerna saknas, så siffrorna kan bara jämföras med `ref-r170.json` och inte med CLAUDE.md. `tri` för walls/fixed/ctx är densamma som i CLAUDE.md.
- `ref-r170.json` är referensen från three r170 (commit 6479dd3).
- `res-r187.json` är resultatet efter uppgraderingen till r187. walls/ctx/furn är identiska. I fixed skiljer sig en ihopslagen mesh (stål, `b4b6b4`): den har samma 2184 hörn, samma mängd unika positioner och samma 728 trianglar, men de plana ytorna y 0,716/0,720 vid diskbänken trianguleras annorlunda, så summorna sx/sz flyttas 0,05/1,52.
