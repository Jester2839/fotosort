<img src="docs/logo.png" width="96" alt="">

# fotosort

> Telefonní appka na fotky sponzorů ze zápasu je samostatný projekt ve složce [`sponzori/`](sponzori/README.md), s desktopovým Fotosortem nemá nic společného.

Import fotek ze Sony a6700 do knihovny `_Foto` a hrubé třídění pro Lightroom Classic.

## Instalace

```
py -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

## Aplikace (okno)

```
python -m fotosort            # spustí okno
python -m fotosort zastupce   # jednou: zástupce Fotosort na ploše a ve Startu (bez konzole)
```

Zástupce spouští `pythonw -m fotosort` přímo ze složky repozitáře, nic se nebuilduje.
Výpisy a chyby okna jdou pak do `%LOCALAPPDATA%\fotosort\fotosort.log`.

**Aktualizace:** při startu se appka podívá na GitHub (`git fetch`). Když je tam novější verze,
nabídne „Aktualizovat a restartovat“: udělá `git pull --ff-only`, doinstaluje závislosti, pokud se
změnily `requirements*.txt`, a spustí se znovu. Neuložené změny v kódu aktualizaci zablokují.

Start → Import z karty (rozdělení na akce, názvy, kontrola místa) → průběh → hotovo.
Druhá cesta: „Roztřídit existující složku“ (fotky z kořene akce přesune do `_vyber`; když už je akce v Lightroomu, nejdřív ji z katalogu odeber).
Na startu je seznam naposledy změněných akcí. Na konci jsou tlačítka Otevřít složku,
Otevřít `_vyber`, Prohlédnout `_ke_smazani`, Přesunout `_ke_smazani` do Koše (s potvrzením) a Vrátit třídění.
Cesta k Lightroomu pro tlačítko „Otevřít Lightroom“ je v `config.py` (`LIGHTROOM_EXE`).

Potřebuje Python 3.11–3.14 a Microsoft Edge WebView2 (ve Windows 11 je vestavěný).

## Import z karty (terminál)

```
python -m fotosort import             # najde kartu sama, ptá se na rozdělení a názvy
python -m fotosort import --dry-run   # jen ukáže plán
python -m fotosort import --card E:\ --gap 3
```

Co se stane:

1. Najde disk se složkou `DCIM`, načte fotky (`.ARW`, `.JPG`) a videa (`PRIVATE\M4ROOT\CLIP`).
2. Přeskočí vše, co už v knihovně je (porovnává jen názvy souborů, z OneDrive nic nestahuje).
3. Ukáže časovou osu po dnech. Nová akce se navrhne po ≥ 2 dnech bez focení. Číslem dne řez přidáš nebo zrušíš.
4. Zeptá se na název každé akce a vytvoří `_Foto\2026\260703-18_Norsko\` s fotkami v `_vyber\` + `_upraveno\` (+ `video\`).
5. Kopíruje s ověřením kontrolního součtu. Karta zůstane beze změny.

Soubory se přejmenují na `260703_143502_DSC01234.ARW` (čas pořízení + původní název), takže RAW+JPG drží spolu, řadí se chronologicky a nevadí přetočení počítadla Sony.

Nastavení (cesta ke knihovně, mezera mezi akcemi, podsložky) je v `fotosort/config.py`.

Po importu se appka zeptá, jestli nové akce rovnou roztřídit.

## Třídění akce

```
python -m fotosort cull "C:\...\_Foto\2026\260703-18_Norsko" --dry-run
python -m fotosort cull "C:\...\_Foto\2026\260703-18_Norsko" --kategorie
python -m fotosort cull "C:\...\_Foto\2026\260703-18_Norsko" --undo
```

Prochází fotky v `_vyber\` a přímo ve složce akce (starší akce), ne `_upraveno` apod. Jde zadat i rovnou `_vyber`.

**1. Technická kontrola** → `_ke_smazani\<důvod>\`
- `serie` – snímky rychle za sebou nebo skoro stejné; ponechá nejostřejší bez zavřených očí,
- `neostre` – ostrost hluboko pod mediánem focení (měří se nejostřejší místo, bokeh nevadí),
- `zavrene_oci` – výrazný obličej (ne lidi v pozadí) má zavřené obě oči,
- `expozice` – jen samotné JPG s extrémně přepálenou/černou plochou,
- `chyba` – soubor nejde načíst.

**2. AI hodnocení** zbytku (CLIP + LAION aesthetic), relativně v rámci focení.
Všechno nevyřazené skončí v **`_vyber\`**; výběr a nejisté tam dostanou XMP, které Lightroom Classic načte při importu:
- horních 40 % → ★★★, klíčové slovo `Fotosort|Výběr`,
- spodních 20 % → `_ke_smazani\slabe\` (jen když je fotek aspoň 10),
- zbytek → ★, klíčové slovo `Fotosort|Nejisté`,
- s `--kategorie` navíc `Fotosort|Obsah|Lidi` / `Krajina` / `Zvířata` / `Detail` / `Město` / `Ostatní`.

`--prisnost 1|2|3` mění podíly (1 = AI nic nevyhazuje, 3 = horních 30 % / spodních 30 %).

U RAW (i párů RAW+JPG) vznikne sidecar `<název>.xmp`, samotné JPG dostane XMP přímo do souboru.
Cizí XMP (např. už upravené v Lightroomu) se nikdy nepřepíše. `--bez-ai` udělá jen technickou
kontrolu bez očí a bez XMP. RAW+JPG se přesouvají spolu, nic se nemaže,
`--undo` vrátí přesuny i odstraní naše XMP (log je v `_ke_smazani\_fotosort_log.csv`).
Prahy, procenta a kategorie jsou v `config.py`.

### Lightroom Classic

1. Import › **Přidat** složku `_vyber` dané akce.
2. Filtruj podle hvězdiček (★★★ výběr, ★ nejisté) nebo klíčových slov `Fotosort › …`.
3. `_ke_smazani` po prohlédnutí smaž celou (v aplikaci jde do Koše).

Importuj až **po** třídění – XMP se čte při importu. Vlaječky a barevné štítky Fotosort nepoužívá,
zůstávají ti na vlastní výběr.

### Podobné záběry v 5 ★ výběru

Když v Lightroomu skončí v 5 ★ víc skoro stejných fotek:

1. V Lightroomu označ fotky akce a ulož metadata do souborů (**Ctrl+S**).
2. Ve Fotosortu v Knihovně u akce `⋯` › **Podobné záběry v 5 ★…**. Fotky se seskupí podle CLIP
   podobnosti a času, v každé skupině je navržená 1–2 nejlepší (ostrost, oči, tvůj vkus).
   Návrh uprav klávesami **R** (nechat) / **X** (zvaž vyřazení) a dej **Zapsat do XMP**.
3. V Lightroomu označ fotky akce › Metadata › **Read Metadata from Files** a filtruj podle
   klíčových slov `Fotosort › Podobné › 01…` a `Fotosort › Navrženo vyřadit`.

Nic se nepřesouvá, nemaže a hvězdičky zůstanou. Do XMP od Lightroomu se jen přidají
(a při dalším spuštění vymění) tahle klíčová slova. Prahy jsou v `config.py` (`SIMILAR_…`).

### Instalace AI (jednou)

```
pip install torch torchvision --index-url https://download.pytorch.org/whl/cu130
pip install -r requirements-ai.txt
python -c "import torch; print(torch.cuda.is_available(), torch.cuda.get_device_name(0))"
```

Poslední řádek musí vypsat `True` a název grafiky. Když vypíše `False`, aktualizuj ovladač NVIDIA,
případně zvol jinou verzi CUDA na https://pytorch.org/get-started/locally/.

Při prvním třídění se stáhnou modely (~900 MB CLIP, pár MB ostatní) do `%LOCALAPPDATA%\fotosort\models`
a do cache Hugging Face.

## Testy

```
pip install pytest
python -m pytest            # test se skutečným CLIP modelem je pomalý (~1 min)
```

## Osobní model (tvůj vkus)

```
python -m fotosort train
```

Projde všechny akce v `_Foto\<rok>\` a zjistí, které fotky sis vybral:
- **vybraná** = má export v `_upraveno` (párování podle čísla `DSC…` v názvu, jinak podle času v EXIFu), leží v `_vyber\uzke`, nebo má 5 ★ či vlajku „vybráno“ (z katalogu Lightroomu nebo z XMP),
- **nevybraná** = ostatní fotky z `_vyber`, z kořene akce a z `_ke_smazani` (když jsi ji ještě nevysypal).

Fotka z `_ke_smazani`, kterou máš vyexportovanou v `_upraveno`, se počítá jako vybraná (AI se spletla).
Fotky z `_ke_smazani\slabe` tam poslala sama AI, takže se z nich model učí, ale do ověření proti LAION
se nepočítají (LAION by tam „vyhrával sám se sebou“).

Akce, kde nevybrané fotky nezůstaly, se přeskočí. Nad CLIP embeddingem se natrénuje logistická regrese
a ověří se na akcích, které při tréninku neviděla.

Každý trénink uloží **novou verzi** do `%LOCALAPPDATA%\fotosort\models\osobni\` (nic se nepřepisuje)
s výchozím názvem „Model N · datum“. Zapne se jen tehdy, když má AUC aspoň o 0,02 vyšší než LAION
a nezachytí míň tvých vybraných fotek; jinak se uloží se štítkem „horší než LAION“ a třídění jede
dál podle dosavadního modelu. Zapnutý model určuje pořadí fotek při třídění, absolutní pojistky
(`VYBER_MIN_SCORE`, `SLABE_MAX_SCORE`) zůstávají na LAION.

V okně je to panel „Osobní model“ na startu: seznam verzí, přepínač mezi nimi a LAION, přejmenování
(klikni do názvu) a mazání (zapnutý model smazat nejde). Model ze starší verze Fotosortu se sám
převede na verzi „Původní model“.
Embeddingy se ukládají do cache, takže opakovaný `train` (např. po pár nových akcích) je rychlý.
5 ★ a vlajky „vybráno“ se čtou i z katalogu Lightroomu (`LIGHTROOM_CATALOG` v `config.py`, výchozí
`Obrázky\Lightroom\Lightroom Catalog.lrcat`), takže je nemusíš ukládat do XMP (Ctrl+S). Katalog se jen
zkopíruje do dočasné složky a čte se z kopie, originál se nemění. U fotky, která je v katalogu, rozhoduje
katalog; ostatní se řídí XMP. Když katalog chybí nebo nejde přečíst, trénink jede jen podle souborů.
