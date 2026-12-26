# Návrh nového vzhledu (roadmapa bod 7)

**Verze 4 (21. 12. 2026) — implementováno v kódu (`fotosort/gui/web/style.css`, `app.js`, `fotosort/gui/app.py`):**
- **Design systém v4 („tichý nástroj, ve kterém je hlavní fotka“):** čistá neutrální šedá `R = G = B` (`#121212` / `#181818` / `#1F1F1F` / `#282828` / `#2B2B2B`) + volitelný světlý neutrální motiv v Nastavení. Jedno písmo bez monospace a verzálek, tabulkové číslice všude, nejvýš jedno bílé hlavní tlačítko na obrazovce.
- **Sjednocené pilulkové přepínače zarovnané vpravo** napříč celou aplikací (Import, Modely, Průvodce, Nastavení, dialog Roztřídit). Tiché obrysové checkboxy jen pro výběr položek v Knihovně.
- **Roztahovatelné a sbalitelné postranní panely** všude (`Ctrl+[`, `Ctrl+]`, tažení za okraj, dvojklik = výchozí šířka) a **slider velikosti zaplněný zleva**.
- **Knihovna:** čistá hlavička s počtem akcí a fotek, funkce *Zobrazit posledních X* se stepperem a kolečkem myši, vyhledávání (`Ctrl+F`), pravý časový skok po letech a měsících (živě sleduje scroll a při krátkém výpisu se skryje), tabulka s legendou přímo v hlavičce a pevný spodní řádek s hromadným výběrem.
- **Kontrola akce a Podobné 5 ★:** ikonky v levém panelu skupin, čtvercová mřížka `1:1` s fajfkou `✓` u prohlédnutých vyřazených, 4 pozadí fotek seřazená podle světlosti (`Černé · Tmavé · Šedé 18 % · Bílé`), horní akce **Dokončit kontrolu…** s 2krokovým dialogem (*Jen označit* vs. *Přesunout do koše*), Lupa 1:1 (`Mezerník`) a **Porovnání vedle sebe (`C`)** pro sérii i libovolné 2 vybrané fotky (`Ctrl+klik`), přehled klávesových zkratek (`?`).
- **Import:** chronologicky naskládané vycentrované karty akcí přes celou šířku s nepřerušenou řadou dnů a nůžkami `✂` uvnitř, vodorovná oranžová dělicí čára mezi akcemi, validace nepovolených znaků v názvu složky a přepínač *Roztřídit hned po importu* s jedním dynamickým hlavním tlačítkem.
- **Modely, Průvodce a Nastavení:** čistá tabulka modelů s inline přejmenováním, dvousloupcové Nastavení rozdělené do kategorií s ikonkami (vč. sekce Lightroom a Vzhled).

**Verze 3 (14. 12. 2026), profesionálnější vzhled a UX:** mockup https://claude.ai/artifact/NmsPwss5UKoFs9dovngDGF
(Knihovna, Kontrola akce, Import, Modely, průvodce prvním spuštěním, ovládací prvky a stavy). Mění proti v2:
- Jediný akcent je oranžová z loga `#e8a33a` s významem „zapnuto / běží / čeká na tebe“: zaškrtnuté prvky,
  průběh úlohy, Ke kontrole. Hlavní tlačítko zůstává světlé, kolem fotek dál žádná barva. Neroztříděno je neutrální.
- Vlastní zaškrtávátka, přepínače, posuvníky a výběry místo systémových; tlačítka se stavy najetí / stisk / fokus / vypnuto.
- Knihovna: řazení (nejnovější / nejstarší focení, poslední úprava), akce po letech, vložená karta jako pruh nahoře.
- Postranní panely jdou rozšířit tažením za okraj (dvojklik = výchozí) a sbalit (Ctrl+[ levý, Ctrl+] pravý); pamatuje se.
- Ještě neimplementováno: Import s náhledy dnů a nastavením v panelu, Kontrola se sériemi a EXIF, průvodce
  prvním spuštěním a Nastavení.

Níže je původní text verze 2 (barvy a pravidla platí dál, kromě akcentu).

Stav: **návrh ke schválení**, nic z toho zatím není v kódu.
Mockup: https://claude.ai/artifact/KYF5srw587yYrkKHb5Bf26 (Knihovna, Kontrola akce, Import, Modely, design systém, horní lišta).

Verze 2 (8. 12. 2026): první návrh vypadal jako generický SaaS dashboard (postranní menu s ikonami,
tabulka, pilulky, indigo akcent, karty v kartách). Předělaný směr je **aplikace pro práci s fotkami**:
fotky jsou obsah, rozhraní ustoupí.

## 1. Struktura

**Horní lišta s moduly** jako v Lightroomu: `Knihovna · Import · Modely`, vpravo běžící úloha
(proužek + %), stav AI a nastavení. Celá šířka zbývá fotkám.

| Modul | Úkol obrazovky | Co tam je |
|---|---|---|
| **Knihovna** (domov) | Najít akci a pokračovat tam, kde jsi skončil. | Mřížka akcí s mozaikou tří fotek, název, datum, počet, stav jedním řádkem („Zkontroluj 142 vyřazených“, „Neroztříděno“). Vložená karta je první dlaždice s tlačítkem Importovat. Filtr Vše / Ke kontrole / Neroztříděné, hledání, Otevřít složku… |
| **Kontrola akce** (klik na akci) | Projít, co AI vyřadila, a vrátit chyby. | Vlevo skupiny (Vše vyřazené, Série, Neostré, Zavřené oči, Slabé podle AI, Vrácené; Výběr ★★★ / ★), uprostřed mřížka náhledů, vpravo vybraná fotka s důvodem a „Vrátit do výběru (R)“. Dole lišta se zkratkami a velikostí náhledů. Toast „… je zpátky ve výběru · Zpět“. Nahoře Lightroom, Smazat vyřazené…, ⋯ (Průzkumník, Vrátit celé třídění). |
| **Import** | Rozdělit kartu na akce a pojmenovat je. | Dny focení jako sloupce s náhledy, mezi nimi klikací předěl = nová akce. Pod tím vzniklé akce s polem pro název a velikostí. Vpravo Kam (strom složek), Třídění (shrnutí + Změnit), Importovat a roztřídit / Jen importovat. |
| **Modely** | Vybrat model a natrénovat nový. | Verze jako radio řádky s AUC a proužkem, „používá se“ / „méně přesný než LAION“. Vpravo Nový trénink s kritérii (bod 2b). |

Úloha (import, třídění, trénink) běží na pozadí a je vidět v horní liště; druhou úlohu spustit nejde.

## 2. Barvy

- **Čistá šedá R = G = B**, bez tónování. Pozadí `#161616`, panely `#1a1a1a`, lišty `#1c1c1c`,
  okolí náhledů `#202020`, linky `#2a2a2a`, text `#e8e8e8` / `#c8c8c8` / `#a6a6a6` / `#8a8a8a` (min. 5,2 : 1).
- **Žádný barevný akcent.** Hlavní akce je světlé tlačítko `#e8e8e8` s tmavým textem, výběr fotky,
  aktivní modul a fokus jsou bílé. Nejvýš jedna hlavní akce na obrazovce.
- **Stavy jen jako barva textu** se značkou: jantarová `#d9a441` neroztříděno / méně přesný,
  zelená `#5bb974` používá se, červená `#ef7d74` nevratné akce. Nikdy jako plocha ani rámeček u fotky.
- Pozadí náhledu: tmavé `#202020` / šedé 18 % `#777777` / černé.

## 3. Typografie, tvar

- Segoe UI Variable, Cascadia Mono pro cesty a názvy souborů. Stupnice 20 / 16 / 14 / 13 / 12 px,
  čísla `tabular-nums`.
- Rohy: 2 px fotka, 4 px ovládání, 6 px plovoucí prvky. Žádné pilulky ani karty v kartách;
  oddělení odstínem plochy a 1px linkou.

## 4. Stavy, interakce, pohyb

- **Načítání:** prázdná políčka ve tvaru fotek. **Prázdno:** věta + jedna akce. **Chyba:** co se stalo,
  co se (ne)změnilo, Zkusit znovu. **Úloha:** proužek v horní liště, jde zrušit.
- Zkratky v Kontrole: šipky, Mezerník lupa, R vrátit, Shift+klik víc fotek, Ctrl+Z zpět.
- Klávesové akce bez animací. Stisk tlačítka scale 0,97 / 120 ms. Vrácená fotka zmizí za 150 ms
  (opacity), toast 200 ms ease-out. `prefers-reduced-motion` nechá jen průhlednost.

## 5. Přístupnost

Kontrast ≥ 4,5 : 1, fokus 2 px bílý s odsazením, náhled je `<button>` s `aria-label`
„DSC04512, série“, stavy vždy slovem, ne jen barvou, cíle kliknutí ≥ 32 px v lištách, 40–44 px u hlavních akcí.

## 6. Postup implementace (po schválení)

1. Tokeny v `style.css` + horní lišta s moduly, úloha na pozadí. **M**
2. Knihovna s mozaikou (náhledy z `analyze.load_preview`, cache v `%LOCALAPPDATA%\fotosort\thumbs`). **M**
3. Kontrola akce = roadmapa 5. **L**
4. Import s dny jako sloupci náhledů. **M**
5. Nový trénink s kritérii = roadmapa 2b. **M**
