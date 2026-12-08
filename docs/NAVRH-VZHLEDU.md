# Návrh nového vzhledu (roadmapa bod 7)

Stav: **návrh ke schválení**, nic z toho zatím není v kódu.
Vizuální mockup: https://claude.ai/artifact/KYF5srw587yYrkKHb5Bf26 (6 artboardů: Akce, Detail akce, Import, Modely, design systém, postranní panel).

## 1. Struktura a navigace

Dnes je všechno na jedné startovní stránce pod sebou (aktualizace, poslední třídění, karta, dva režimy,
osobní model, seznam akcí) a ostatní obrazovky jsou „průchozí“. Návrh: **postranní panel** se třemi
místy, kde věci bydlí, a jednou hlavní akcí.

| Místo | Co tam je | Dnes |
|---|---|---|
| **Importovat z karty** (tlačítko nahoře v panelu) | Objeví se, když je vložená karta; jinak tichá nápověda „Vlož SD kartu“. | banner + karta „Import z SD karty“ |
| **Akce** (domov) | Tabulka akcí s filtrem Vše / Neroztříděné / Roztříděné a hledáním. Řádek má jednu kontextovou akci (Roztřídit / Zkontrolovat) a „⋯“ (Průzkumník, Vrátit třídění). „Otevřít jinou složku…“ v hlavičce. Banner „X je roztříděná → Zkontrolovat výsledek“. | seznam + „Roztřídit existující složku“ + „Jiná akce…“ |
| **Detail akce** | Záložky Ke smazání / Výběr ★★★ / Nejisté ★ / Souhrn. Mřížka náhledů s filtry podle důvodu, inspektor vpravo, „Vrátit do výběru“ (R). Nahoře Lightroom, Do Koše…, ⋯ Vrátit celé třídění. | obrazovka „Hotovo“ s čísly |
| **Import** | Stejná logika jako dnes, ale volby třídění jsou shrnuté v jednom řádku („Vyvážená · AI · model X — Změnit…“), dvě tlačítka dole vpravo. | tři panely pod sebou |
| **Modely** | Verze jako radio seznam s AUC proužkem, štítky „Používá se“ / „Horší než LAION“. Vpravo panel „Nový trénink“ s kritérii (roadmapa 2b). | panel na startu |
| **Nastavení** | Knihovna, cesta k Lightroomu a katalogu, výchozí přísnost, pozadí náhledů. | rozeseté / config.py |

Spodek panelu: **běžící úloha** (mini progress, jde se na ni prokliknout), stav AI, nabídka aktualizace.
Úloha tak neblokuje celé okno; plná obrazovka průběhu zůstane jako detail úlohy.

**Proč takhle:** každá funkce má jedno stálé místo, hlavní akce (import) je vždy na stejném místě
a mřížka náhledů (bod 5) i kritéria tréninku (2b) mají připravené místo, takže se nebude znovu
přestavovat start.

**Kompromis:** postranní panel je víc stavu v JS (aktivní sekce, úloha na pozadí) než dnešní
lineární tok. Za to přestane růst startovní stránka. Rozmysli si: má jít během importu/třídění
procházet jiné akce, nebo úloha dál drží okno? (Návrh počítá s tím, že jde, ale spustit druhou
úlohu nepůjde.)

## 2. Barvy (nezkreslují fotky)

- **Achromatická šedá, R = G = B**, žádné tónování do modra (běžný „moderní“ trik by posouval
  vnímání vyvážení bílé). Škála `n-950 #121212` … `n-100 #ececec`, viz artboard 5.
- **Okolí fotek `#262626`**, v inspektoru/lupě přepínač **Tmavé / Šedé 18 %** (`#777777`, L\* ≈ 50)
  pro posouzení expozice.
- **Žádná barva v sousedství fotky:** výběr = bílý obrys `#ececec`, důvod (Série, Neostrá…) je text
  pod fotkou, ne barevný rámeček. Barevné rámy kolem fotek mění vnímaný tón (simultánní kontrast).
- **Žádný barevný akcent** (rozhodnuto 8. 12.: indigo `#6366f1` je výchozí Tailwind a vypadá genericky).
  Hlavní akce je plné světlé tlačítko `#ececec` s textem `#181818` (13 : 1), sekundární je tmavé
  s okrajem. Fokus = 2 px `#ececec` obrys s mezerou, průběh = `#cfcfcf`. Nejvýš jedno primární
  tlačítko na obrazovce, v řádcích tabulky jen sekundární. Barvu v UI mají jen stavy. Logo je neutrální.
- **Stavy:** zelená výběr, jantarová nejisté/čeká, červená ke smazání, šedá neroztříděno; vždy
  měkká pilulka + ikona/text (kontrast 5,4–7,3 : 1).

## 3. Typografie, mezery

- Segoe UI Variable (nativní Windows), Cascadia Mono pro cesty a názvy souborů.
- Stupnice 26 / 20 / 17 / 15 / 13 px; čísla `tabular-nums`.
- Mezery 4 / 8 / 12 / 16 / 24 / 32 / 48; rohy 4 (fotka) / 6 / 8 / 10 / 14.
- Cíle kliknutí ≥ 40 px, hlavní akce 44–48 px.

## 4. Komponenty a stavy

Tlačítko (primární / sekundární / tiché / nebezpečné „…“ / nebezpečné v dialogu / nedostupné),
pilulka stavu, segmentový přepínač, záložky, tabulka akcí, náhled fotky (výchozí / hover /
vybraný / vrácený), inspektor, panel, dialog, toast.

Stavy jednotně: **načítání** = skeleton (spinner jen pro krátké čekání), **prázdno** = věta +
jedna akce, **chyba** = červený panel s tím, co se stalo, co se (ne)změnilo a „Zkusit znovu“,
**průběh** = proužek + krok + Zrušit.

## 5. Přístupnost

- Kontrast textu ≥ 4,5 : 1 všude (nejsvětlejší nápověda `#8f8f8f` má 4,8 : 1 na panelu).
- Fokus: 2 px `#ececec` obrys s odsazením na všem ovladatelném.
- Mřížka: šipky = pohyb, Mezerník = velký náhled, R = vrátit do výběru, Shift+klik = víc fotek,
  Ctrl+Z = zpět. Náhled je `<button>` s `aria-label` „DSC04512, Série 3/4“.
- `prefers-reduced-motion` vypne spinnery a přechody.

## 6. Postup implementace (až po schválení)

1. Tokeny v `style.css` (přejmenovat na škálu `n-*`, staré aliasy zrušit) + neutrální logo. **S**
2. Shell s postranním panelem, sekce Akce / Import / Modely / Nastavení, úloha na pozadí. **M**
3. Detail akce se záložkami; mřížka náhledů a „Vrátit do výběru“ = roadmapa 5. **L**
4. Panel „Nový trénink“ s kritérii = roadmapa 2b. **M**
