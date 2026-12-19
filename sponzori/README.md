# Sponzoři (Android)

Samostatná telefonní appka na fotky LED mantinelu ze zápasu. **Není to desktopový Fotosort**, jen bydlí ve stejném repu.

Vybereš album s fotkami ze zápasu. Appka na každé fotce přečte text sponzora na LED pásu a fotky stejného
sponzora seskupí. Pak přesune do alba `Smazat` (pokud ho už máš, použije jeho složku):

- **Ostrost i série:** od každého sponzora nechá jednu fotku, ostatní přesune.
- **Jen ostrost:** přesune rozmazané fotky (práh posuvníkem).
- **Jen série:** jako první režim, ale bez ohledu na ostrost.

Ve všech režimech platí: **od každého sponzora zůstane aspoň jedna fotka**, i když je rozmazaná. Zůstane ta,
na které je text sponzora nejlíp čitelný (pak ta nejostřejší). Nic se nemaže, mazání uděláš sám v Galerii.

## Jak to poznává sponzora

- OCR (Google ML Kit, offline v APK) na náhledu 1024 px.
- Slova, která jsou na ≥ 40 % fotek v albu, jsou statické bannery nad diváky. LED pás je pod nimi; bere se
  jen největší text pod nejnižším statickým bannerem.
- Dvě fotky jsou stejný sponzor, když se aspoň 60 % jejich slov shoduje oběma směry (s tolerancí chyb OCR).
- Fotka bez čitelného textu se s ničím nespojí, takže zůstane (raději víc fotek než ztracený sponzor).
- Podle času se nespojuje: v ukázkách byli dva různí sponzoři 2 s po sobě.

Ověřeno testem `ZapasTest` na OCR 122 ukázkových fotek z BK Pardubice (51 sponzorů): žádný se neztratí,
odstraní se ~50 z 71 nadbytečných fotek.

## Instalace a verze

Verze je v `app/build.gradle.kts` (`versionName`). GitHub Actions (`.github/workflows/sponzori.yml`) po každé
změně ve `sponzori/` spustí testy, sestaví APK a nahraje ho do release `sponzori-vX.Y.Z`.
Appka při startu sama zkontroluje GitHub a nabídne novější verzi ke stažení.
