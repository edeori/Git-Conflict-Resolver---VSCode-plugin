# Smart Three-Way Merge for VS Code
## Implementációs specifikáció és fejlesztési direktívák agentic AI számára

## 1. Projekt célja

Készíts egy VS Code extensiont, amely SmartGit-szerű, hárompaneles diff- és merge-felületet biztosít Git konfliktusok feloldásához.

A tool elsődleges célja, hogy a VS Code beépített Git Source Control rendszerével együttműködve, de saját Custom Editor felületen tegye lehetővé a `both modified` típusú szöveges konfliktusok kényelmes feloldását.

A felület három panelből álljon:

```text
Ours | Result | Theirs
```

- `Ours`: a Git index `:2` stage tartalma, csak olvasható.
- `Result`: belső, virtuális, szerkeszthető dokumentum.
- `Theirs`: a Git index `:3` stage tartalma, csak olvasható.

A tool ne írja folyamatosan a working tree fájlt. A módosításokat kizárólag explicit `Apply` művelet perzisztálja. A konfliktus Git szintű lezárása külön `Mark as Resolved` művelettel történjen.

---

## 2. Fő termékdöntések

Az alábbi döntéseket tekintsd rögzített követelménynek.

### 2.1 Megvalósítási forma

- VS Code extension.
- Saját Custom Editor.
- A Custom Editor webview-alapú legyen.
- A három szövegpanel Monaco Editor példányokra épüljön.
- Ne készüljön saját SCM provider.
- A VS Code beépített Git Source Control providerével kell együttműködni.

### 2.2 Git-integráció

- A Git adatok eléréséhez Git CLI használható.
- A megoldás ugyanazt a repositoryt, working tree-t és Git indexet használja, mint a VS Code beépített Git extensionje.
- A tool által végrehajtott `git add` eredményét a VS Code Source Control automatikusan érzékelje.
- Ne használj nem dokumentált vagy törékeny belső VS Code Git API-kat, ha ugyanaz stabilan megoldható Git CLI-vel.

### 2.3 Támogatott konfliktustípus

Az első verzió kizárólag az alábbi esetet kezelje:

```text
text file + both modified
```

Nem támogatott az MVP-ben:

- binary conflict;
- add/add;
- modify/delete;
- rename/rename;
- rename/delete;
- symlink conflict;
- submodule conflict;
- merge-driver specifikus esetek.

Nem támogatott konfliktustípus esetén jelenjen meg egyértelmű, nem destruktív hibaüzenet.

### 2.4 Merge modell

- `Ours` és `Theirs` immutable a merge session teljes időtartama alatt.
- `Result` belső virtuális dokumentum.
- A Result ne írja automatikusan a working tree fájlt.
- A Resultnak saját undo/redo története legyen.
- A diffet ne kelljen minden Result-módosítás után újraszámítani.
- A Merge Session megnyitásakor kiszámított diff-régiók stabil azonosítókat kapjanak.
- A Result pozícióit ne kizárólag abszolút sorszámokkal tárold, mert szerkesztéskor eltolódnak.

---

## 3. Felhasználói workflow

### 3.1 Megnyitás

A felhasználó az alábbi módokon nyithassa meg a toolt:

1. Source Control panelen egy konfliktusos fájl inline action gombjával.
2. Source Control context menüből.
3. Command Palette parancsból.
4. Editor title actionből, ha az aktív fájl támogatott Git-konfliktusban van.
5. `Reopen Editor With...` lehetőségből.
6. Opcionális beállítással automatikusan, amikor támogatott konfliktusos fájl nyílik meg normál editorban.

Javasolt command azonosítók:

```text
smartThreeWayMerge.open
smartThreeWayMerge.apply
smartThreeWayMerge.markResolved
smartThreeWayMerge.reload
smartThreeWayMerge.nextConflict
smartThreeWayMerge.previousConflict
```

### 3.2 Session megnyitása

Megnyitáskor:

1. Határozd meg a repository rootot.
2. Ellenőrizd, hogy a fájl a repository része.
3. Ellenőrizd, hogy a fájl unmerged állapotban van.
4. Ellenőrizd, hogy a konfliktus típusa `both modified`.
5. Olvasd be:
   - Base: Git stage `:1`
   - Ours: Git stage `:2`
   - Theirs: Git stage `:3`
   - Working tree aktuális tartalma
6. Hozd létre a Merge Sessiont.
7. Számítsd ki a szükséges diff-régiókat.
8. Inicializáld a virtuális Result dokumentumot.
9. Ments snapshotot a working tree fájl aktuális állapotáról.

### 3.3 Merge feloldás

A felhasználó:

- teljes konfliktusblokkot emelhet át Ours vagy Theirs oldalról;
- egy összefüggő diff change blockot emelhet át;
- egy vagy több teljes sort emelhet át;
- manuálisan szerkesztheti a Result panelt;
- navigálhat konfliktusok között;
- visszavonhatja vagy újra végrehajthatja a Result műveleteit.

Nem engedélyezett strukturált műveletként:

- karaktertartomány átemelése;
- soron belüli részleges átemelés.

A normál clipboard természetesen működhet, de a tool saját transfer műveleteinek minimum egysége egy teljes sor.

### 3.4 Apply

Az `Apply` művelet:

1. Ellenőrizze, hogy a working tree fájl nem változott-e külsőleg.
2. Ellenőrizze, hogy a repository és merge state továbbra is érvényes.
3. Renderelje a virtuális Result végleges szövegét.
4. Tartsa meg lehetőség szerint:
   - az eredeti encodingot;
   - az eredeti line endinget;
   - a végső newline állapotát.
5. Írja ki a Resultot a working tree fájlba.
6. Frissítse a working tree snapshotot.
7. Ne fusson automatikusan `git add`.

Állapot:

```text
Virtual Result -> Working Tree
```

### 3.5 Mark as Resolved

A `Mark as Resolved` művelet:

1. Ellenőrizze, hogy nincs unresolved merge régió.
2. Ha van nem alkalmazott módosítás, automatikusan hajtson végre Apply műveletet.
3. Futtassa:

```bash
git add -- <relative-path>
```

4. Ellenőrizze, hogy a fájl már nem unmerged.
5. Frissítse a VS Code SCM állapotát.
6. A session maradhat nyitva, de a státusza váltson `Resolved` állapotra.
7. Opcionális beállításként a sikeres resolve után bezárható az editor.

Állapot:

```text
Virtual Result -> Working Tree -> Git Index
```

---

## 4. Git CLI direktívák

### 4.1 Repository root

Használható:

```bash
git -C <file-directory> rev-parse --show-toplevel
```

### 4.2 Unmerged fájlok

Használható:

```bash
git -C <repo-root> ls-files -u -- <relative-path>
```

A stage-ek:

```text
:1 = base
:2 = ours
:3 = theirs
```

### 4.3 Tartalom betöltése

Használható:

```bash
git -C <repo-root> show :1:<relative-path>
git -C <repo-root> show :2:<relative-path>
git -C <repo-root> show :3:<relative-path>
```

A path argumentumokat biztonságosan kezeld.

Ne építs shell string konkatenációra. Használj argumentumtömbös process indítást, például Node `spawn` vagy `execFile` segítségével.

### 4.4 Konfliktustípus felismerése

Az MVP csak akkor nyisson merge sessiont, ha a fájlhoz mindhárom szükséges stage létezik:

```text
stage 1
stage 2
stage 3
```

Ez a támogatott `both modified` text-conflict alapfeltétele.

### 4.5 Resolve

Használható:

```bash
git -C <repo-root> add -- <relative-path>
```

A parancs után ellenőrizd ismét:

```bash
git -C <repo-root> ls-files -u -- <relative-path>
```

A resolve akkor sikeres, ha a fájlhoz már nincs unmerged indexbejegyzés.

---

## 5. Javasolt architektúra

```text
extension/
├── src/
│   ├── extension.ts
│   ├── commands/
│   │   ├── openMergeEditor.ts
│   │   ├── applyMerge.ts
│   │   └── markResolved.ts
│   ├── git/
│   │   ├── GitCli.ts
│   │   ├── GitRepositoryResolver.ts
│   │   ├── GitConflictReader.ts
│   │   └── GitConflictTypes.ts
│   ├── merge/
│   │   ├── MergeSession.ts
│   │   ├── MergeDocument.ts
│   │   ├── MergeRegion.ts
│   │   ├── MergeOperation.ts
│   │   ├── ConflictMarkerParser.ts
│   │   └── WorkingTreeSnapshot.ts
│   ├── diff/
│   │   ├── DiffEngine.ts
│   │   ├── DiffRegionBuilder.ts
│   │   └── LineAlignment.ts
│   ├── editor/
│   │   ├── MergeCustomEditorProvider.ts
│   │   ├── MergeDocumentProvider.ts
│   │   └── WebviewMessageRouter.ts
│   ├── scm/
│   │   ├── ScmIntegration.ts
│   │   └── ConflictFileDetector.ts
│   └── common/
│       ├── DisposableStore.ts
│       ├── Result.ts
│       └── errors.ts
├── webview/
│   ├── src/
│   │   ├── main.ts
│   │   ├── MergeApp.ts
│   │   ├── editors/
│   │   │   ├── OursEditor.ts
│   │   │   ├── ResultEditor.ts
│   │   │   └── TheirsEditor.ts
│   │   ├── merge/
│   │   │   ├── TransferController.ts
│   │   │   ├── ConflictNavigator.ts
│   │   │   ├── EditorAlignment.ts
│   │   │   └── Decorations.ts
│   │   ├── state/
│   │   │   ├── mergeStore.ts
│   │   │   └── messageProtocol.ts
│   │   └── ui/
│   │       ├── Toolbar.ts
│   │       ├── ConflictActions.ts
│   │       └── StatusBar.ts
│   └── styles/
├── test/
│   ├── unit/
│   ├── integration/
│   ├── fixtures/
│   └── vscode/
└── package.json
```

A pontos könyvtárstruktúra változhat, de a felelősségi határokat tartsd meg.

---

## 6. Domain modell

### 6.1 MergeSession

```ts
interface MergeSession {
  id: string;
  repositoryRoot: string;
  absoluteFilePath: string;
  relativeFilePath: string;

  base: ImmutableTextDocument;
  ours: ImmutableTextDocument;
  theirs: ImmutableTextDocument;
  result: MergeDocument;

  regions: MergeRegion[];

  workingTreeSnapshot: WorkingTreeSnapshot;

  status:
    | "loading"
    | "active"
    | "dirty"
    | "applied"
    | "resolved"
    | "invalidated"
    | "error";
}
```

### 6.2 ImmutableTextDocument

```ts
interface ImmutableTextDocument {
  content: string;
  lines: readonly string[];
  eol: "\n" | "\r\n";
}
```

### 6.3 MergeRegion

```ts
interface MergeRegion {
  id: string;

  type:
    | "unchanged"
    | "ours-only-change"
    | "theirs-only-change"
    | "compatible-change"
    | "conflict";

  baseRange: LineRange;
  oursRange: LineRange;
  theirsRange: LineRange;

  resultSegmentId: string;

  resolution:
    | "not-required"
    | "unresolved"
    | "ours"
    | "theirs"
    | "both"
    | "manual";
}
```

### 6.4 MergeDocument

A Result ne egyetlen nyers stringként legyen a domain modellben kezelve.

Használj stabil szegmenseket:

```ts
type MergeSegment =
  | PlainTextSegment
  | MergeRegionSegment;

interface BaseMergeSegment {
  id: string;
}

interface PlainTextSegment extends BaseMergeSegment {
  kind: "plain";
  lines: string[];
}

interface MergeRegionSegment extends BaseMergeSegment {
  kind: "region";
  regionId: string;
  lines: string[];
}
```

Elvárások:

- A szegmensazonosítók maradjanak stabilak.
- A Result aktuális Monaco sorszámai renderelési információk legyenek.
- A domain logika ne függjön kizárólag az aktuális Result-sorszámoktól.
- A manuális szerkesztéseket vissza kell vezetni a megfelelő szegmensre vagy új manuális szegmensre.

### 6.5 WorkingTreeSnapshot

```ts
interface WorkingTreeSnapshot {
  contentHash: string;
  mtimeMs: number;
  size: number;
}
```

Apply előtt hasonlítsd össze az aktuális fájlállapottal.

---

## 7. Diff engine

### 7.1 Általános elv

A diff számítás a session inicializálásakor történjen.

Szükséges összehasonlítások:

```text
Base <-> Ours
Base <-> Theirs
```

Ezekből építs közös háromutas régiómodellt.

A Result szerkesztésekor ne számítsd újra folyamatosan a teljes diffet.

### 7.2 Könyvtárhasználat

Használható meglévő, stabil diff könyvtár.

Kiválasztási szempontok:

- TypeScript-kompatibilitás;
- line-based diff;
- stabil és determinisztikus eredmény;
- karbantartott projekt;
- megfelelő licenc;
- nagyobb fájlok elfogadható kezelése;
- lehetőség context és hunk információk kinyerésére.

Ne implementálj saját Myers diff algoritmust az MVP-ben, hacsak erre nincs külön technikai indok.

### 7.3 Change block

Az MVP-ben az „összefüggő szekció” diff-alapú change blockot jelent.

Egy change block:

- egymással összefüggő módosított sorokból áll;
- tartozhat hozzá korlátozott context;
- egyetlen transfer művelettel átemelhető;
- nyelvfüggetlen.

Az MVP-ben nem szükséges AST- vagy Tree-sitter-alapú metódusfelismerés.

Későbbi opcionális funkció lehet:

```text
Copy method
Copy class member
Copy import block
```

Ez ne legyen az első verzió blokkoló követelménye.

### 7.4 Line alignment

A három editor vizuális összehangolásához szükséges lehet:

- view zone;
- spacer sor;
- rejtett alignment metadata;
- összehangolt scroll mapping.

Ne módosítsd mesterséges üres sorokkal az immutable dokumentumok valódi tartalmát. Az igazítás vizuális rétegben történjen.

---

## 8. Monaco Editor követelmények

### 8.1 Panelek

#### Ours

- read-only;
- syntax highlighting;
- változási régiók dekorációja;
- kiválasztható teljes sorok;
- transfer actionök;
- szinkronizált navigáció.

#### Result

- szerkeszthető;
- saját undo/redo;
- syntax highlighting;
- conflict state dekoráció;
- manuális szerkesztés;
- line-based selection transfer célpont;
- dirty state követése.

#### Theirs

- read-only;
- syntax highlighting;
- változási régiók dekorációja;
- kiválasztható teljes sorok;
- transfer actionök;
- szinkronizált navigáció.

### 8.2 Transfer műveletek

Támogatandó:

```text
Take Ours
Take Theirs
Take Both
Copy Change Block
Copy Selected Lines
```

A `Copy Selected Lines`:

- mindig teljes sorokra kerekítse a kijelölést;
- ne engedjen karakterrészletet strukturált transfer művelettel;
- több kijelölt teljes sort kezeljen;
- a Resultba történő beillesztés legyen undo-zható.

### 8.3 Navigáció

Biztosíts:

- Next Conflict;
- Previous Conflict;
- aktuális konfliktusszám;
- összes konfliktus száma;
- unresolved konfliktusok száma.

Példa:

```text
Conflict 3 of 8 · 2 unresolved
```

### 8.4 Görgetés

- A panelek görgetése legyen szinkronizálható.
- Kerüld a kölcsönös scroll event loopot.
- Használj programmatic-scroll guard flaget.
- A scroll mapping régió- és alignment-alapú legyen, ne pusztán azonos `scrollTop`.

### 8.5 Dekorációk

Legalább az alábbi állapotok legyenek megkülönböztethetők:

- unchanged;
- ours-only;
- theirs-only;
- conflict;
- resolved with ours;
- resolved with theirs;
- resolved with both;
- manually resolved;
- unresolved.

A színek lehetőség szerint a VS Code theme tokenjeiből származzanak.

Ne hardcode-olj kizárólag világos vagy sötét témához optimalizált palettát.

---

## 9. Custom Editor és webview kommunikáció

### 9.1 Üzenetprotokoll

Definiálj típusbiztos, verziózott message protocolt.

Példa:

```ts
type ExtensionToWebviewMessage =
  | { type: "session/init"; payload: MergeSessionDto }
  | { type: "session/status"; payload: SessionStatusDto }
  | { type: "apply/success"; payload: ApplyResultDto }
  | { type: "apply/error"; payload: SerializedError }
  | { type: "resolve/success"; payload: ResolveResultDto }
  | { type: "external-change/detected"; payload: ExternalChangeDto };

type WebviewToExtensionMessage =
  | { type: "webview/ready" }
  | { type: "result/changed"; payload: ResultChangeDto }
  | { type: "transfer/apply"; payload: TransferOperationDto }
  | { type: "command/apply" }
  | { type: "command/mark-resolved" }
  | { type: "command/reload" };
```

### 9.2 Biztonság

- Használj Content Security Policyt.
- Ne engedélyezz szükségtelen remote scriptet.
- A webview assetek kizárólag extension resource URI-kon keresztül töltődjenek.
- Minden bejövő üzenetet validálj.
- Ne bízz a webview által küldött fájlútvonalban vagy Git-argumentumban.
- A repository és fájl kontextust az extension host birtokolja.

### 9.3 State restore

VS Code reload vagy webview újranyitás esetén:

- lehetőség szerint állítsd vissza az aktív Merge Session állapotát;
- legalább a nem alkalmazott Result tartalom ne vesszen el;
- ha a Git state közben megváltozott, a session legyen `invalidated`.

---

## 10. VS Code Source Control integráció

### 10.1 Menük és actionök

Adj actiont legalább az alábbi helyekre:

```text
scm/resourceState/context
editor/title
commandPalette
```

Az actionök csak Git provider és releváns konfliktusállapot esetén jelenjenek meg, amennyire a publikus when-clause kontextusok ezt lehetővé teszik.

### 10.2 Default resolver viselkedés

A Custom Editor statikus `default` prioritását ne állítsd minden szövegfájlra, mert az a normál fájlmegnyitást is átvenné.

Helyette:

- regisztráld `option` prioritással;
- készíts settinget:

```text
smartThreeWayMerge.openConflictsAutomatically
```

Ha ez aktív:

1. figyeld a megnyíló text documentumokat;
2. ellenőrizd, hogy támogatott `both modified` konfliktusban vannak-e;
3. ha igen, nyisd újra a fájlt a saját Custom Editorral;
4. akadályozd meg a reopen loopot;
5. ne irányíts át diff preview-t vagy már aktív custom editor sessiont.

A felhasználói élmény így közelítse a default resolver működését, nem dokumentált Git extension API használata nélkül.

### 10.3 SCM refresh

A `git add` után:

- a Git index változása miatt a VS Code várhatóan automatikusan frissít;
- szükség esetén használj publikus VS Code commandot vagy fájlrendszeres triggerelést;
- ne támaszkodj belső, nem dokumentált Git refresh API-ra.

---

## 11. Konfliktusmarker-kezelés

A working tree fájl kezdetben tipikusan tartalmazhat:

```text
<<<<<<< HEAD
ours
=======
theirs
>>>>>>> branch
```

A session inicializálásakor:

- parse-old a konfliktusmarkereket;
- validáld a markerstruktúrát;
- rendeld össze őket a Git stage-ekből számított régiókkal;
- a domain modellben ne kizárólag nyers markereket tárolj;
- a Result Monaco editorban lehetőség szerint strukturált merge-régióként jelenjenek meg.

A Mark as Resolved ne csak egyszerű `<<<<<<<` stringkeresésen alapuljon.

Ellenőrizd:

- minden szükséges MergeRegion resolution állapotát;
- a renderelt Resultban maradt-e érvényes konfliktusmarker;
- a session nem invalidálódott-e.

---

## 12. Külső módosítások és invalidáció

A Merge Session alatt változhat:

- a working tree fájl;
- a Git index;
- a branch;
- a repository HEAD;
- a merge/rebase/cherry-pick állapot;
- a konfliktus státusza.

Apply vagy Mark as Resolved előtt ellenőrizd:

1. ugyanabban a repositoryban vagyunk-e;
2. ugyanaz a fájl továbbra is konfliktusos-e;
3. a working tree snapshot egyezik-e;
4. a szükséges Git stage-ek léteznek-e;
5. a fájlt nem resolve-olták-e más eszközzel.

Külső módosítás esetén ne írj felül automatikusan.

Jelenjen meg választás:

```text
The working-tree file changed outside this merge session.

Reload
Compare
Overwrite
Cancel
```

Az `Overwrite` legyen kifejezett, tudatos művelet.

---

## 13. Fájlformátum és text-kezelés

Támogatandó:

- UTF-8;
- UTF-8 BOM lehetőség szerint;
- LF;
- CRLF;
- final newline megtartása.

Kezeld óvatosan:

- nagyon hosszú sorok;
- minified fájlok;
- vegyes line ending;
- encoding hiba;
- null byte.

Null byte vagy binary jelleg esetén utasítsd el a fájlt.

---

## 14. Teljesítmény

Három Monaco Editor normál forrásfájlokhoz elfogadható.

Optimalizálási direktívák:

- Ours és Theirs legyen read-only.
- Ne számítsd újra a teljes diffet minden Result keystroke után.
- Dekorációkat batch-ben frissíts.
- Kerüld a túl sok külön decoration objectet.
- A nagy dokumentumokhoz adj figyelmeztetési küszöböt.
- Használj cancellation tokent hosszabb betöltéseknél.
- A Git processzek legyenek megszakíthatók.
- A webview inicializálása ne blokkolja az extension hostot.

Javasolt figyelmeztetés:

```text
20 000–50 000 sor felett
5–10 MB körül vagy felette
```

A pontos limitek mérés alapján konfigurálhatók.

---

## 15. Állapotgép

Javasolt session state machine:

```text
loading
  -> active
  -> dirty
  -> applied
  -> resolved

active|dirty|applied
  -> invalidated

bármely állapot
  -> error
```

Jelentések:

- `loading`: Git adatok és editor inicializálása.
- `active`: Result megegyezik az aktuális virtuális baseline-nal.
- `dirty`: nem alkalmazott Result-módosítás van.
- `applied`: a Result kiíródott a working tree-be, de nincs stage-elve.
- `resolved`: sikeres `git add`.
- `invalidated`: külső változás miatt a session már nem biztonságosan alkalmazható.
- `error`: nem helyreállítható hiba.

---

## 16. UI-direktívák

### 16.1 Felső toolbar

Legalább:

```text
Previous Conflict
Next Conflict
Take Ours
Take Theirs
Take Both
Apply
Mark as Resolved
```

### 16.2 Panel fejlécek

```text
OURS
RESULT
THEIRS
```

Kiegészítő információként megjelenhet branch vagy ref név, ha stabilan meghatározható.

Ne feltételezd minden merge workflowban, hogy az egyik oldal egyszerűen „current branch”, a másik pedig „incoming branch”.

### 16.3 Gombállapotok

`Apply`:

- disabled, ha nincs dirty state;
- enabled, ha van nem alkalmazott Result módosítás;
- processing állapotban ne lehessen újra megnyomni.

`Mark as Resolved`:

- disabled, ha van unresolved régió;
- disabled, ha a session invalidated;
- automatikusan Apply-olhat;
- destructive vagy jelentős actionként legyen vizuálisan elkülönítve.

### 16.4 Státuszsor

Jelenítse meg:

```text
Unapplied changes
Applied, not resolved
Resolved
Externally modified
Invalid merge state
```

---

## 17. Beállítások

Javasolt konfiguráció:

```json
{
  "smartThreeWayMerge.openConflictsAutomatically": false,
  "smartThreeWayMerge.closeAfterResolve": false,
  "smartThreeWayMerge.syncScrolling": true,
  "smartThreeWayMerge.confirmOverwriteExternalChanges": true,
  "smartThreeWayMerge.largeFileWarningBytes": 5242880,
  "smartThreeWayMerge.showBasePanel": false
}
```

A Base panel opcionális jövőbeli funkció lehet. Az MVP diff számításához a Base tartalmát mindenképp olvasd be.

---

## 18. Hibakezelés

Minden Git hibát alakíts át felhasználóbarát domain hibává.

Példák:

```text
Not a Git repository
File is not conflicted
Unsupported conflict type
Missing Git stage
Binary files are not supported
Working tree changed externally
Conflict was already resolved
Git executable was not found
Repository state changed
Apply failed
Mark as resolved failed
```

A technikai stderr logolható Output Channelbe.

Hozz létre dedikált Output Channelt:

```text
Smart Three-Way Merge
```

Ne jeleníts meg nyers stack trace-t normál felhasználói értesítésben.

---

## 19. Tesztelési direktívák

### 19.1 Unit tesztek

Kötelező területek:

- Git `ls-files -u` parser;
- stage felismerés;
- conflict marker parser;
- diff régióépítés;
- MergeRegion state transitions;
- line selection kerekítés;
- transfer operation;
- Result renderelés;
- working tree snapshot összehasonlítás;
- EOL megtartás;
- final newline megtartás;
- unresolved ellenőrzés.

### 19.2 Integrációs tesztek

Ideiglenes Git repositoryban hozz létre valódi konfliktusokat.

Tesztelendő:

1. `both modified` konfliktus felismerése.
2. Stage `:1/:2/:3` beolvasása.
3. Ours átvétele.
4. Theirs átvétele.
5. Both átvétele.
6. Manuális Result szerkesztés.
7. Apply után working tree frissül.
8. Apply után a fájl továbbra is unmerged.
9. Mark as Resolved után nincs `ls-files -u` bejegyzés.
10. Külső fájlmódosítás blokkolja az Apply-t.
11. Merge abort invalidálja a sessiont.
12. Nem támogatott konfliktustípus elutasítása.

### 19.3 VS Code extension tesztek

Tesztelendő:

- custom editor megnyitása;
- SCM context action láthatósága;
- Command Palette command;
- webview kommunikáció;
- reopen-loop védelem;
- editor state restore;
- theme váltás;
- extension reload.

### 19.4 Manuális tesztmátrix

Legalább:

- macOS;
- Windows;
- Linux;
- LF és CRLF;
- Git merge;
- Git rebase;
- Git cherry-pick;
- kis fájl;
- nagy fájl;
- hosszú sor;
- Java;
- TypeScript;
- JSON;
- YAML;
- Markdown.

---

## 20. MVP elfogadási kritériumok

Az MVP akkor tekinthető késznek, ha az alábbiak mind teljesülnek.

### Megnyitás és integráció

- [ ] A tool VS Code extensionként telepíthető.
- [ ] Git `both modified` fájl Source Control actionből megnyitható.
- [ ] Command Palette-ből megnyitható.
- [ ] Nem hoz létre saját SCM providert.
- [ ] A VS Code beépített Git állapotával együttműködik.

### Editor

- [ ] Három Monaco panel látható: Ours, Result, Theirs.
- [ ] Ours és Theirs read-only.
- [ ] Result szerkeszthető.
- [ ] Syntax highlighting működik.
- [ ] Konfliktusrégiók vizuálisan kiemeltek.
- [ ] Next/Previous Conflict működik.

### Merge műveletek

- [ ] Teljes Ours blokk átvehető.
- [ ] Teljes Theirs blokk átvehető.
- [ ] Both átvehető.
- [ ] Összefüggő diff change block átvehető.
- [ ] Egy vagy több teljes sor átvehető.
- [ ] Soron belüli strukturált átemelés nincs.
- [ ] Undo/redo működik a Result panelen.

### Perzisztálás

- [ ] Result módosítása nem ír automatikusan a working tree-be.
- [ ] Apply kiírja a Resultot.
- [ ] Apply nem stage-el.
- [ ] Mark as Resolved szükség esetén Apply-ol.
- [ ] Mark as Resolved `git add` műveletet végez.
- [ ] A VS Code Source Control érzékeli a resolved állapotot.

### Biztonság

- [ ] Külső working tree módosítás felismerhető.
- [ ] Külső módosítást nem ír felül automatikusan.
- [ ] Invalid merge state esetén a session blokkolja az Apply/Resolve műveletet.
- [ ] Nem támogatott konfliktustípus nem okoz adatvesztést.

---

## 21. Nem cél az MVP-ben

Ne implementáld az első verzióban:

- saját Git implementáció;
- saját SCM provider;
- binary merge;
- image merge;
- AST-alapú semantic method transfer;
- karakteralapú vagy intra-line transfer;
- automatikus merge commit;
- automatikus rebase continue;
- automatikus cherry-pick continue;
- multi-file egyidejű merge editor;
- cloud sync;
- collaborative editing;
- SmartGit UI pixelpontos másolása;
- nem dokumentált VS Code Git API-ra épülő kritikus függőség.

---

## 22. Későbbi fejlesztési lehetőségek

Prioritási sorrendben:

1. Opcionális Base panel.
2. Négy paneles elrendezés.
3. Semantic block felismerés Tree-sitterrel.
4. Teljes method/class member átemelése.
5. További conflict type-ok.
6. Multi-file konfliktus workflow.
7. Billentyűzet-központú merge kezelés.
8. Minimap és overview ruler fejlesztése.
9. Conflict resolution summary.
10. Session recovery extension restart után.
11. Merge presetek.
12. Telemetria csak explicit opt-in mellett.

---

## 23. Fejlesztési sorrend

Az agent a következő sorrendben dolgozzon.

### Fázis 1 – Git domain és CLI

- Git CLI wrapper.
- Repository root feloldás.
- `ls-files -u` parser.
- Stage `:1/:2/:3` tartalom beolvasása.
- `both modified` validáció.
- Integrációs fixture repositoryk.

### Fázis 2 – Merge domain

- MergeSession.
- MergeDocument.
- MergeRegion.
- Conflict marker parser.
- Diff engine adapter.
- Transfer operationök.
- Result renderelés.
- Undo/redo-kompatibilis operation modell.

### Fázis 3 – Custom Editor skeleton

- Custom Editor provider.
- Webview betöltés.
- Message protocol.
- Három Monaco példány.
- Ours/Result/Theirs tartalom megjelenítése.

### Fázis 4 – Merge UI

- Diff dekorációk.
- Régiók igazítása.
- Transfer actionök.
- Next/Previous Conflict.
- Status bar.
- Dirty state.

### Fázis 5 – Apply és Resolve

- Working tree snapshot.
- Külső módosítás detektálása.
- Apply.
- `git add`.
- Resolve validáció.
- SCM refresh ellenőrzése.

### Fázis 6 – VS Code integráció

- Command Palette.
- SCM context action.
- Editor title action.
- `Reopen Editor With...`.
- Opcionális automatikus konfliktusmegnyitás.

### Fázis 7 – Stabilizálás

- nagy fájlok;
- line ending;
- encoding;
- error handling;
- VS Code reload;
- platformteszt;
- dokumentáció.

Minden fázis végén legyen futtatható, tesztelhető állapot. Ne építsd meg az összes réteget egyszerre ellenőrzési pont nélkül.

---

## 24. Agentic AI végrehajtási direktívák

Az implementáló agent tartsa be az alábbiakat.

1. Ne módosítson working tree fájlt automatikusan editor interaction hatására.
2. Ne futtasson `git add` műveletet explicit Mark as Resolved nélkül.
3. Ne használjon shell string interpolationt Git parancsokhoz.
4. Ne használjon nem dokumentált VS Code belső API-t kritikus funkcióhoz.
5. Minden Git művelet előtt validálja a repository- és fájlkontextust.
6. A Result domain állapota ne függjön kizárólag Monaco sorszámoktól.
7. A diff engine legyen cserélhető adapter mögött.
8. A webview ne birtokoljon biztonságkritikus Git- vagy fájlrendszerlogikát.
9. A webview minden művelete message protocolon keresztül kommunikáljon az extension hosttal.
10. Minden write művelet előtt legyen külső módosítás-ellenőrzés.
11. A tesztekhez valódi ideiglenes Git repositorykat is használjon.
12. A fejlesztés során ne bővítse önkényesen az MVP scope-ját.
13. Először működő vertical slice készüljön egyetlen konfliktusos fájlra.
14. Minden implementációs fázis után futtassa a releváns unit és integrációs teszteket.
15. Ha egy VS Code API-korlát miatt kompromisszum szükséges, dokumentálja, és válasszon publikus, stabil kerülőutat.
16. Az adatvesztés elkerülése elsőbbséget élvez a kényelmi automatizálással szemben.
17. A `Mark as Resolved` csak valid, perzisztált Resulttal legyen végrehajtható.
18. Ne tekintsen egy konfliktust megoldottnak pusztán azért, mert a marker stringek eltűntek.
19. A UI legyen használható egérrel és billentyűzettel is.
20. A forráskód legyen szigorú TypeScript beállításokkal fordítható.

---

## 25. Definition of Done

A projekt első kiadása akkor kész, ha:

- a teljes MVP elfogadási kritériumlista teljesül;
- nincs ismert adatvesztést okozó hiba;
- a Git-integráció publikus, stabil interfészekre és CLI-re épül;
- a Source Control panelből elindítható;
- legalább macOS, Windows és Linux alatt manuálisan validált;
- a fő merge flow automatizált integrációs teszttel lefedett;
- az Apply és Mark as Resolved viselkedése egyértelműen elkülönül;
- a külső módosítások elleni védelem működik;
- a dokumentáció tartalmazza a támogatott és nem támogatott konfliktustípusokat;
- a felhasználó SmartGit-szerű módon képes Ours, Result és Theirs között konfliktust feloldani.
