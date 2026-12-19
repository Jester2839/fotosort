# Fotosort pro Android

Telefonní verze: vybereš album v galerii, appka v něm najde rozmazané fotky a série (zůstane nejostřejší
snímek) a po potvrzení je přesune do alba `Smazat` (pokud album Smazat už máš, použije jeho složku). Nic nemaže, mazání uděláš sám v Galerii (jde do koše).

- Android 13+ (cíl Galaxy S25), Kotlin + Jetpack Compose, bez AI a bez knihoven na obraz.
- APK sestavuje GitHub Actions (`.github/workflows/android.yml`) a nahraje ho do release `android-vX.Y.Z` (verze je v `app/build.gradle.kts`).
  V telefonu: Releases → nejnovější `android-v…` → APK → instalovat (povolit „neznámé aplikace“).
- Ostrost = rozptyl Laplaciánu na náhledu ~512 px; podobné = série (do 2 s, nebo do 10 s s podobným dHash), stejný záběr kdykoli v albu, nebo stejný text (offline OCR ML Kit, hlavně kvůli sponzorům na reklamních nosičích). Z každé skupiny zůstane nejostřejší.
- Při startu se appka podívá na GitHub, jestli není novější release, a nabídne stažení.
  Práh rozmazání nastavuješ posuvníkem, výchozích 80 je odhad.
