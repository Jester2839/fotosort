<img src="docs/logo.png" width="96" alt="">

# Fotosort

> Telefonní appka na fotky sponzorů ze zápasu je samostatný projekt ve složce [`sponzori/`](sponzori/README.md), s desktopovým Fotosortem nemá nic společného.

Fotosort zkopíruje fotky z SD karty do přehledné knihovny a hrubě je roztřídí, abys v Lightroomu Classic
procházel jen to, co stojí za to. Neostré snímky, série a zavřené oči odloží stranou, zbytek ohodnotí
lokální AI a nejlepší fotky označí hvězdičkami. Všechno běží v počítači, nic se neposílá na internet
a nic se nemaže bez tvého potvrzení.

## Co potřebuješ

- **Windows 10 nebo 11** (64bit) a Microsoft Edge WebView2 (ve Windows 11 a aktualizovaných Windows 10 už je).
- **Grafická karta NVIDIA je volitelná.** S ní je AI hodnocení rychlé, bez ní běží na procesoru, jen pomaleji.
- Místo na disku: aplikace kolem 60 MB, AI navíc 1–3,5 GB (viz níž).
- Lightroom Classic není nutný, ale Fotosort je na něj stavěný (hvězdičky a klíčová slova v XMP).

Podporované formáty: JPG a RAW (Sony ARW, Nikon NEF, Canon CR2/CR3, Fuji RAF, Olympus ORF, Panasonic RW2 a další), videa MP4 se jen kopírují.

## Instalace

1. Stáhni `Fotosort-Setup-<verze>.exe` z [Releases](https://github.com/Jester2839/fotosort/releases/latest) a spusť ho.
2. Windows nejspíš ukáže **„Systém Windows ochránil váš počítač“**. Instalačka není digitálně podepsaná (podpis stojí peníze),
   to je u malých open-source programů běžné. Klikni na **Další informace → Přesto spustit**.
3. Vyber složku a součásti. Práva správce nejsou potřeba, výchozí složka je `%LOCALAPPDATA%\Programs\Fotosort`.
   - **Fotosort** (vždy): import, technické třídění, knihovna.
   - **AI hodnocení fotek**: stahuje se během instalace. S kartou NVIDIA verze pro grafiku (~2,5 GB), jinak pro procesor (~0,3 GB),
     k tomu model ~0,9 GB.
   - **Zavřené oči**: ~0,1 GB.

AI se do instalačky nepřibaluje, aby byla malá. Když ji nevybereš nebo stažení selže (třeba bez internetu),
doinstaluješ ji později v aplikaci: **Nastavení → AI modely**. Bez AI Fotosort pořád třídí technicky (ostrost, série, expozice).

## První spuštění

Průvodce tě provede čtyřmi kroky:

1. **Knihovna**: složka, kde máš (nebo budeš mít) fotky. Nemáš ji? Vyber prázdnou složku. Tady vybereš i katalog
   Lightroomu, pokud ho používáš.
2. **Pojmenování**: každé focení je jedna *akce* = jedna složka, např. `2026\260703-18_Norsko`
   (rok, datum od–do, název). Rozdělení do složek podle roků můžeš vypnout.
3. **AI modely**: stáhnou se jednou, na pozadí. Tlačítko „Bez AI, stáhnu později“ je přeskočí.
4. **Hotovo**.

Všechno změníš později v **Nastavení** (ozubené kolečko vpravo nahoře), kde jde průvodce spustit znovu.

## Jak se používá

### Import z karty

Vlož SD kartu a v záložce **Import** se nabídne sama. Fotosort:

1. načte fotky a videa a přeskočí, co už v knihovně máš,
2. ukáže časovou osu po dnech a navrhne rozdělení na akce (nová akce po ≥ 2 dnech bez focení; řez přidáš nebo zrušíš kliknutím),
3. zeptá se na název každé akce a zkontroluje místo na disku,
4. zkopíruje fotky do `<akce>\_vyber\` s ověřením kontrolního součtu (karta zůstane beze změny),
5. s tlačítkem **Importovat a roztřídit** je rovnou roztřídí.

Soubory dostanou název podle času pořízení, např. `260703_143502_DSC01234.ARW`, takže RAW+JPG drží
spolu a řadí se chronologicky.

### Třídění

Akci roztřídíš v **Knihovně** tlačítkem **Roztřídit** (nebo rovnou při importu). Přísnost (mírná / vyvážená / přísná) se volí před spuštěním.

- **Technická kontrola** přesune do `_ke_smazani\` série skoro stejných snímků (ponechá nejlepší), neostré fotky,
  zavřené oči, extrémně přepálená JPG a soubory, které nejdou načíst.
- **AI hodnocení** seřadí zbytek v rámci focení. Nejlepší dostanou **★★★** a klíčové slovo `Fotosort › Výběr`,
  nejisté **★** a `Fotosort › Nejisté`. Nejslabší část jde podle přísnosti taky do `_ke_smazani\slabe\`.

Nic se nemaže, jen přesouvá. Třídění jde kdykoli vrátit (`⋯` u akce → **Vrátit třídění**).

### Kontrola vyřazených

Tlačítko **Zkontrolovat** u akce ukáže, co šlo do `_ke_smazani`. Šipkami procházíš, **R** fotku vrátí do výběru,
**X** vyřadí, **Mezerník** nebo **Z** přiblíží 1:1, **Ctrl+Z** vrátí krok. Až budeš spokojený, přesuň `_ke_smazani` do Koše.
Co vrátíš nebo vyřadíš, si Fotosort pamatuje a učí se z toho při tréninku.

### Lightroom Classic

1. Import → **Přidat** složku `_vyber` dané akce. Importuj až **po** třídění, hvězdičky a klíčová slova se čtou při importu.
2. Filtruj podle hvězdiček (★★★ výběr, ★ nejisté) nebo klíčových slov `Fotosort › …`.

Vlaječky a barevné štítky Fotosort nepoužívá, zůstávají tobě. Cizí XMP (už upravené v Lightroomu) nikdy nepřepíše.

### Podobné záběry v 5 ★

Když ti v 5 ★ zůstane víc skoro stejných fotek:

1. V Lightroomu označ fotky akce a ulož metadata do souborů (**Ctrl+S**).
2. Ve Fotosortu u akce `⋯` → **Podobné záběry v 5 ★…**. Fotky se seskupí a v každé skupině je navržená 1–2 nejlepší.
   Návrh uprav klávesami **R** (nechat) / **X** (zvaž vyřazení) a dej **Zapsat do XMP**.
3. V Lightroomu: Metadata → **Read Metadata from Files** a filtruj podle `Fotosort › Podobné › …` a `Fotosort › Navrženo vyřadit`.

Nic se nepřesouvá ani nemaže, hvězdičky zůstanou.

### Osobní model (tvůj vkus)

Záložka **Modely** → **Natrénovat nový model**. Fotosort projde tvoje dřívější akce a naučí se, které fotky si vybíráš:
vybraná je ta, kterou máš vyexportovanou v `_upraveno`, má 5 ★ nebo vlajku „vybráno“ (z XMP nebo z katalogu Lightroomu,
který se jen čte z kopie). Nevybrané jsou ostatní fotky z akce.

Nový model se zapne jen tehdy, když je prokazatelně lepší než výchozí AI (LAION). Každý trénink je nová verze;
mezi verzemi a LAION přepínáš, přejmenováváš je i mažeš. Model je užitečný až s pár desítkami vytříděných akcí.

## Aktualizace

Fotosort se při startu podívá na GitHub. Když je novější verze, nabídne **Aktualizovat a restartovat**: stáhne novou
instalačku, nainstaluje ji přes starou a znovu se otevře. Nastavení, modely i fotky zůstanou.

## Odinstalace

Nastavení Windows → Aplikace → Fotosort. Fotky se nemažou. Nastavení a modely zůstanou v `%LOCALAPPDATA%\fotosort`,
smaž je ručně, jestli je nechceš.

## Řešení problémů

- **Instalačka nejde spustit / varování SmartScreen**: Další informace → Přesto spustit (viz Instalace).
- **Okno se neotevře nebo je prázdné**: chybí WebView2. Stáhni „Evergreen Bootstrapper“ ze stránek Microsoftu a nainstaluj.
- **„AI není nainstalovaná – jen technická kontrola“**: Nastavení → AI modely → stáhnout. Potřebuje internet jen jednou.
- **AI běží na procesoru, i když máš NVIDIA**: Nastavení → AI modely řekne proč. Když je nainstalovaná AI pro procesor, klikni na **Přeinstalovat AI pro GPU** (stáhne ~2,5 GB, Fotosort se zavře a znovu otevře). Když hlásí ovladač, nainstaluj nejnovější z nvidia.com/drivers a restartuj počítač.
- **Karta se nenačte**: zkontroluj, že je čtečka připojená a na kartě je složka `DCIM`.
- **Trénink nevidí hvězdičky z Lightroomu**: vyber správný katalog v Nastavení → Lightroom, nebo v Lightroomu ulož metadata (Ctrl+S).
- **Lightroom se z Fotosortu neotevře**: Fotosort ho hledá ve výchozí složce `C:\Program Files\Adobe\Adobe Lightroom Classic`.
- **Něco jiného**: log je v `%LOCALAPPDATA%\fotosort\fotosort.log`. Přilož ho k [issue na GitHubu](https://github.com/Jester2839/fotosort/issues).

---

## Pro vývojáře

```
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python -m fotosort ai           # AI knihovny (torch podle karty) a modely
python -m fotosort              # okno
python -m fotosort import       # import z karty v terminálu (--dry-run, --card E:\, --gap 3)
python -m fotosort cull <akce>  # třídění (--dry-run, --kategorie, --prisnost 1|2|3, --bez-ai, --undo)
python -m fotosort train        # trénink osobního modelu
python -m fotosort zastupce     # zástupce na ploše a ve Startu
python -m pytest                # testy (test se skutečným CLIP je pomalý)
```

Python 3.11–3.14. Prahy, podíly a kategorie jsou ve `fotosort/config.py`. Spuštěno z git klonu se aplikace
aktualizuje přes `git pull --ff-only` (neuložené změny aktualizaci zablokují).

**Vydání verze:** zvyš `__version__` ve `fotosort/__init__.py`, commitni do `main` a pushni tag `v<verze>`, nebo
na GitHubu **Actions → Release → Run workflow** (tag vytvoří samo). Workflow `.github/workflows/release.yml` sestaví
instalačku (`installer/build.ps1` + Inno Setup `installer/fotosort.iss`) a nahraje ji do Releases.
