# Roadmap

Plán dalších úprav. Velikost: **S** = pár hodin, **M** = den, **L** = víc dní.
Pořadí a výběr rozhoduje Jakub.

## Doporučené pořadí

| # | Položka | Velikost | Kdy |
|---|---------|----------|-----|
| 3 | Kategorie podle obsahu vypnuté ve výchozím stavu | S | ✓ hotovo |
| 1 | Verze osobních modelů, přepínání a mazání v GUI | M | ✓ hotovo |
| 2a | Výchozí názvy modelů (přejmenování) | S | ✓ hotovo |
| 4 | `_ke_smazani` jako nevybrané fotky při tréninku | S–M | ✓ hotovo |
| 6 | 5 ★ (a vlajky) z katalogu Lightroomu | M | ✓ hotovo |
| 5 | Kontrola výsledku třídění v aplikaci (mřížka náhledů, vrácení fotky) | L | ✓ hotovo (správa barev monitoru zbývá) |
| 2b | Vlastní kritéria tréninku v GUI | M | až po 6 |
| 7 | Přehlednější a hezčí vzhled celé aplikace (UX/UI revize) | M–L | zatím jen zapsáno |

---

## 1. Osobní modely jako verze (nic se nepřepisuje) — **M**

**Dnes:** jeden soubor `models/osobni_vkus.pt` + `.json`. Nový trénink ho přepíše, a když nový model
neporazí LAION, starý se dokonce smaže (`train.remove_model()`).

**Návrh:**
- Každý trénink uloží novou verzi do `models/osobni/<datum_cas>.pt` + `.json` (metriky, kritéria, název).
  Uloží se i model, který LAION neporazil, jen se neaktivuje a v GUI dostane štítek „horší než LAION“.
- Který model se používá, říká `models/osobni/aktivni.json` (`{"id": "…"}` nebo `{"id": "laion"}`).
  Po tréninku se nový model aktivuje jen tehdy, když porazil LAION (stejné pravidlo jako dnes).
- `pipeline.prepare_scorer` načte aktivní verzi místo pevné cesty. `pipeline._scorer = None` po přepnutí
  už v GUI existuje.
- GUI panel „Osobní model“: seznam verzí (název, datum, AUC vs. LAION, kolik akcí/fotek), přepínač
  (radio) včetně „LAION (obecný)“, tlačítko Smazat u každé verze (s potvrzením).
  Aktivní verze se smazat nedá, nejdřív se přepne jinam.
- Migrace: existující `osobni_vkus.pt` se při startu přesune jako první verze „Původní model“.
- CLI: `train` přidá verzi. Přepínání a mazání je zatím jen v okně.

**Úskalí:** modely jsou malé (768 vah, ~4 kB), takže mazání je spíš kvůli přehlednosti než místu.
Cache embeddingů (`train_embeddings.pt`) zůstává společná, verze se netýká.

## 2. Vlastní kritéria tréninku a názvy modelů

### 2a. Názvy — **S** (doporučuji spolu s 1)
- Výchozí název se složí z kritérií a data, např. „Exporty + 5★ · 7. 12. 2026“.
- V seznamu verzí jde název přepsat (uloží se do `.json`).

### 2b. Kritéria — **M** (doporučuji až po 6, ať je z čeho vybírat)
Před tréninkem dialog „Co je tvoje vybraná fotka“, zaškrtávátka:
- export v `_upraveno` (dnes vždy),
- ve složce `_vyber\uzke` (dnes vždy),
- hodnocení aspoň N ★ (dnes jen 5 ★; přidat volbu 4/5),
- vlajka „vybráno“ z katalogu LR (až s položkou 6),
- „nevybrané“: zbytek `_vyber` (dnes) / navíc `_ke_smazani` (položka 4),
- jen akce z let X–Y (např. jen poslední 2 roky, když se vkus měnil).

Kritéria jdou do `train.label_event(folder, criteria)` jako malý slovník; dnešní chování je výchozí
hodnota. Uloží se do `.json` verze, takže je vidět, z čeho model vznikl, a dá se porovnat víc verzí
s různými kritérii (k tomu je položka 1).

**Úskalí:** víc voleb = víc možností natrénovat model, který vypadá dobře jen náhodou. Ověření na
neviděných akcích proti LAION zůstává stejné, takže to aspoň bude vidět v číslech.

## 3. Kategorie podle obsahu ve výchozím stavu vypnuté — **S**

V GUI je dnes `categories: true` (`gui/web/app.js`, `S.opts`), v CLI je už vypnuté (`--kategorie`).
Stačí změnit výchozí hodnotu v GUI na `false`. Volitelně si volbu pamatovat mezi spuštěními
(localStorage), ale to nikdo nechtěl, takže ne.

## 4. Trénink bere i `_ke_smazani` jako nevybrané — **S–M**

**Dnes:** `train.label_event` čte jen kořen akce a `_vyber`; co Fotosort přesunul do `_ke_smazani`,
v tréninku chybí. Navíc fotka, kterou sis z `_ke_smazani` vyexportoval do `_upraveno`, se nespáruje.

**Návrh:**
- Načíst i `_ke_smazani\**` (bez `_fotosort_log.csv`) jako nevybrané.
- Export v `_upraveno` spárovaný s fotkou v `_ke_smazani` = vybraná (AI se spletla, ty ne). To jsou
  nejcennější příklady.
- Akce, kde jsi `_ke_smazani` už vysypal do Koše, se chovají jako dnes.

**Úskalí (důležité):**
- Fotky v `_ke_smazani\slabe` tam poslal sám LAION / tvůj model. Kdyby se počítaly do ověření,
  model by se učil „souhlas s LAION“ a srovnání s LAION by bylo nefér (LAION by na nich vyhrával sám
  se sebou). Proto: do **tréninku** ano, do **ověřovacích metrik** jen technické důvody
  (`neostre`, `serie`, `zavrene_oci`), ne `slabe`. Případně `slabe` vynechat úplně, rozhodneme podle čísel.
- Neostré fotky jsou pro model „snadné“ nevybrané a AUC trochu nafouknou. Proto v GUI ukázat metriky
  i bez nich, ať je vidět poctivé číslo.

## 5. Kontrola výsledku třídění v aplikaci — **L**

Dnes tlačítko „Prohlédnout `_ke_smazani`“ jen otevře Průzkumníka.

**Návrh:**
- Nová obrazovka po třídění: mřížka náhledů ve skupinách `_ke_smazani` podle důvodu (série, neostré,
  zavřené oči, slabé…) a `_vyber` podle ★★★ / ★.
- Náhledy: `analyze.load_preview` (z RAW bere vložené JPG, je rychlé) → malé JPEG do cache
  `%LOCALAPPDATA%\fotosort\thumbs`, do okna jako cesta/base64. Načítat postupně při scrollu.
- Klik = větší náhled; tlačítko **Vrátit do výběru** přesune fotku (RAW+JPG+xmp) zpět do `_vyber`
  a zapíše krok do `_fotosort_log.csv`, aby „Vrátit třídění“ dál fungovalo.
- Vrácené fotky si zapamatovat (`_ke_smazani\_vraceno.csv`) — jsou to přesně ty chyby AI, které se
  pak hodí do tréninku (navazuje na 4).

**Úskalí:** největší kus práce v GUI (scroll, výkon u stovek fotek, klávesy). Dá se začít jen
`_ke_smazani` + vracení a `_vyber` přidat později.

## 6. 5 ★ z katalogu Lightroomu, nejen z XMP — **M**

**Dnes:** 5 ★ se čtou jen z XMP, takže hodnocení, které jsi v LR neuložil (Ctrl+S), se ztratí.

**Návrh:**
- Katalog `.lrcat` je SQLite. Hodnocení je v `Adobe_images.rating` (+ `pick` = vlajka), cesta k souboru
  se skládá z `AgLibraryFile` → `AgLibraryFolder` → `AgLibraryRootFolder`.
- Číst jen kopii katalogu (zkopírovat do temp, otevřít `mode=ro`) — originál se nikdy needituje
  a nevadí, že je LR spuštěný.
- Cesta ke katalogu do `config.py` (`LIGHTROOM_CATALOG`), v GUI výběr souboru.
- Výsledek: slovník `cesta → (rating, pick)`, který `train.label_event` použije vedle XMP.

**Úskalí:** schéma katalogu Adobe nedokumentuje, mezi verzemi LR se může změnit → při chybě jen
varování a trénink pokračuje podle souborů. Cesty v katalogu musí sedět s OneDrive cestou knihovny.
Přinese hlavně víc dat (víc vybraných fotek), což dnes model nejvíc brzdí.

## 7. Přehlednější a hezčí vzhled celé aplikace — **M–L**

Jakubovo přání (7. 12. 2026): celou appku zpřehlednit a vylepšit vzhled. Zatím jen zapsané, návrh až
se na to přijde. Co projít:
- Start: hodně věcí pod sebou (aktualizace, poslední třídění, karta, režimy, osobní model, seznam
  akcí). Ujasnit hierarchii, co je hlavní akce a co vedlejší.
- Konzistence tlačítek, nadpisů a odsazení napříč obrazovkami (start, import, průběh, výsledky, trénink).
- Stavy: načítání, prázdno, chyba, ať vypadají všude stejně.
- Přístupnost: kontrast, fokus, ovládání klávesnicí.
- Navazuje na 5 (mřížka náhledů), vzhled výsledků řešit spolu.

---

## Mimo plán (zatím nikdo nechtěl)
- Jiný typ osobního modelu než logistická regrese (malá síť, kombinace s LAION).
- Pamatování voleb třídění mezi spuštěními.
