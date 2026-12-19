# Fotosort pro Android

Telefonní verze: vybereš album v galerii, appka v něm najde rozmazané fotky a série (zůstane nejostřejší
snímek) a po potvrzení je přesune do alba `KeSmazani`. Nic nemaže, mazání uděláš sám v Galerii (jde do koše).

- Android 13+ (cíl Galaxy S25), Kotlin + Jetpack Compose, bez AI a bez knihoven na obraz.
- APK sestavuje GitHub Actions (`.github/workflows/android.yml`) a nahraje ho do release `android-latest`.
  V telefonu: Releases → `android-latest` → `fotosort-android.apk` → instalovat (povolit „neznámé aplikace“).
- Ostrost = rozptyl Laplaciánu na náhledu ~512 px; série = po sobě jdoucí snímky do 5 s s podobným dHash.
  Práh rozmazání nastavuješ posuvníkem, výchozích 80 je odhad.
