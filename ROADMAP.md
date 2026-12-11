# Roadmap

Co ještě zbývá udělat. Hotové body (1–7: verze modelů, názvy, `_ke_smazani` v tréninku, hodnocení
z Lightroomu, kontrola akce, kritéria tréninku, nový vzhled) jsou smazané, jejich popis je
v historii gitu.

## Priorita: Podobné záběry v 5★ výběru (11. 12. 2026)

- [ ] **Podobné záběry**: *implementace (Claude)*, návrh odsouhlasený Jakubem.
      Problém: z akce je v 5★ výběru třeba 15 fotek s hodně podobnou kompozicí.
      Postup:
      1. Jakub v Lightroomu označí 5★ a uloží metadata do souborů (Ctrl+S, pojistka).
      2. Ve Fotosortu spustí „Podobné záběry“ na akci. Fotky seskupí podle podobnosti
         (CLIP embeddingy, které už Fotosort počítá) a blízkého času, např. „15 fotek → 4 skupiny“.
      3. V každé skupině seřadí podle ostrosti, očí a osobního modelu, nejlepší 1–2 navrhne
         „nechat“, ostatní „zvaž vyřazení“. Jakub návrhy potvrdí nebo změní klávesami
         (jako v kontrole akce).
      4. Výsledek se zapíše do XMP: klíčová slova `Podobné/01`, `Podobné/02`… a `Navrženo vyřadit`.
      5. V Lightroomu: označit fotky akce → Metadata → Read Metadata from Files, pak filtr podle
         klíčových slov. Hvězdičky sebere Jakub sám.

      Nic se automaticky nemaže a hodnocení se nemění. Do katalogu `.lrcat` se nezapisuje
      (jen při zavřeném LR a hrozí poškození), cesta přes XMP je bezpečná.

## Nové body (11. 12. 2026)

- [ ] **Trénink modelu: projít a vylepšit** — *diskuse, pak implementace (Jakub + Claude)*.
      Claude vysvětlí, jak trénink dnes funguje (data, kritéria, ověření proti LAION), spolu
      rozhodneme, co vylepšit.
- [ ] **Přebrandovat aplikaci** — *Jakub: dodělat logo v Gemini*; pak *Claude: implementace*
      (logo, ikona, případně název v aplikaci).
- [ ] **Profesionálnější vzhled a UX/UI ovládacích prvků** — *implementace (Claude), diskuse
      o směru s Jakubem*. Tlačítka, checkboxy, posuvníky a celkové fungování aplikace.
      Připomínka pro Jakuba: případně nainstalovat „taste“ skill.

## Jakub

- [ ] Proklikat **vlastní kritéria tréninku** (Modely → Nový trénink): kritéria, název modelu,
      výsledek tréninku. Co nesedí, napsat Claudovi.
- [ ] Proklikat **Knihovnu**: karty s mozaikou / seznam, „Posledních N akcí“, štítky Ke kontrole /
      Neroztříděno, akce s exporty v `_upraveno` jako hotové.

## Claude

- [ ] Opravit, co Jakub najde při proklikání výše. Jinak teď nic rozpracovaného.

## Nápady na později (volitelné, zatím nikdo nechtěl)

- Jiný typ osobního modelu než logistická regrese (malá síť, kombinace s LAION).
- Pamatování voleb třídění mezi spuštěními.
