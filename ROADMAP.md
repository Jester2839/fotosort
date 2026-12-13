# Roadmap

Co ještě zbývá udělat. Hotové body (1–7: verze modelů, názvy, `_ke_smazani` v tréninku, hodnocení
z Lightroomu, kontrola akce, kritéria tréninku, nový vzhled) a Podobné záběry v 5★ výběru (PR 18) jsou smazané, jejich popis je
v historii gitu.

## Nové body (11. 12. 2026)

- [x] **Trénink modelu: projít a vylepšit** — hotovo (13. 12.): vynechání skoro stejných snímků
      z téže dávky, učení v rámci akce (minus průměr akce, stejná váha akcí), LAION skóre jako vstup.
- [ ] **Přebrandovat aplikaci** — *Jakub: dodělat logo v Gemini*; pak *Claude: implementace*
      (logo, ikona, případně název v aplikaci).
- [ ] **Profesionálnější vzhled a UX/UI ovládacích prvků** — *implementace (Claude), diskuse
      o směru s Jakubem*. Tlačítka, checkboxy, posuvníky a celkové fungování aplikace.
      Připomínka pro Jakuba: případně nainstalovat „taste skill“.

## Jakub

- [ ] Pustit **nový trénink** (Modely → Nový trénink) a poslat Claudovi čísla: LAION / Dřívější postup /
      Tvůj model a kolik snímků z dávek se vynechalo. Podle toho doladit `TRAIN_DUP_SIM` a `TRAIN_DUP_GAP_S`.
- [ ] Proklikat **vlastní kritéria tréninku** (Modely → Nový trénink): kritéria, název modelu,
      výsledek tréninku. Co nesedí, napsat Claudovi.
- [ ] Proklikat **Knihovnu**: karty s mozaikou / seznam, „Posledních N akcí“, štítky Ke kontrole /
      Neroztříděno, akce s exporty v `_upraveno` jako hotové.

## Claude

- [ ] Opravit, co Jakub najde při proklikání výše. Jinak teď nic rozpracovaného.

## Poslední: produkční verze ke stažení (13. 12. 2026)

Až po všech bodech výše (nejdřív doladit trénink, vzhled a nálezy z proklikání).

- [ ] **Instalačka z GitHub Releases** — *implementace (Claude)*. Kdokoli si Fotosort stáhne na
      svoje PC. Při instalaci výběr cílové složky a komponent. V instalačce jen nutné minimum,
      AI modely a GPU části se stáhnou zvlášť během instalace, ať není zbytečně velká.
      Bez NVIDIA grafiky poběží AI na CPU pomaleji (s tím se počítá; případně později DirectML).
- [ ] **Průvodce prvním spuštěním** v aplikaci: kde je knihovna fotek na disku, jak pojmenovávat
      fotky a složky akcí apod.
- [ ] **Aktualizace v aplikaci** i pro takhle nainstalovanou verzi (dnes jde přes git).

## Nápady na později (volitelné, zatím nikdo nechtěl)

- Jiný typ osobního modelu než logistická regrese (malá síť, kombinace s LAION).
- Pamatování voleb třídění mezi spuštěními.
