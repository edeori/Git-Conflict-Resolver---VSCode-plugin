# Telepítés

Rövid útmutató a Smart Three-Way Merge extension helyi futtatásához és telepítéséhez.

## 1. Előfeltételek

- Node.js 18 vagy újabb
- Git (elérhető a `PATH`-on)
- Visual Studio Code

## 2. Fejlesztői mód (Extension Development Host)

Ez a leggyorsabb módja a kipróbálásnak, build/csomagolás nélkül.

```bash
git clone <repo-url>
cd smart-three-way-merge
npm install
npm run build
```

Ezután nyisd meg a mappát VS Code-ban, és nyomj **F5**-öt (vagy *Run and Debug* → *Run Extension*).
Ez elindít egy új, "Extension Development Host" ablakot, amiben az extension már aktív.

Teszteléshez nyiss meg egy Git repót, amiben van egy `both modified` típusú konfliktus, majd:

- kattints a Source Control panelen a konfliktusos fájl mellett megjelenő **Open in Smart Three-Way Merge** ikonra, vagy
- Command Palette (`Cmd/Ctrl+Shift+P`) → **Smart Three-Way Merge: Open in Smart Three-Way Merge**.

Ha kódot módosítasz, `npm run watch` folyamatosan újraépíti a bundle-t — az Extension Development Host ablakban ilyenkor elég egy `Cmd/Ctrl+R`-t nyomni az újratöltéshez.

## 3. Telepítés `.vsix` csomagból

Ha csak lokálisan szeretnéd telepíteni (Marketplace-re publikálás nélkül):

```bash
npm install
npm run build
npm run package
```

Ez létrehoz egy `release/smart-three-way-merge-<verzió>.vsix` fájlt. Telepítés:

```bash
code --install-extension release/smart-three-way-merge-0.1.0.vsix
```

Vagy a VS Code-ban: Extensions panel → `...` menü → **Install from VSIX...**

## 4. Ellenőrzés

Telepítés után:

1. Nyiss meg egy Git repót egy `both modified` konfliktussal.
2. Command Palette → **Smart Three-Way Merge: Open in Smart Three-Way Merge**.
3. Meg kell jelennie a három panelnek (**OURS | RESULT | THEIRS**).

Ha valami nem működik, nézd meg az **Output** panelen a **Smart Three-Way Merge** csatornát — oda kerül minden technikai hibaüzenet.

## 5. Marketplace-ről telepítve

Ha a bővítmény már fent van a Marketplace-en (lásd [publishing.md](publishing.md)), a telepítés a szokásos módon történik: Extensions panel → keresés **Smart Three-Way Merge** névre → **Install**.

## 6. Legfrissebb build a GitHub Releases-ről

A `main` branch-re történő minden push után a [.github/workflows/release.yml](../.github/workflows/release.yml) CI workflow automatikusan build-eli és feltölti a `.vsix` fájlt a repo **Releases** oldalára, `latest` néven (ez mindig felülíródik, tehát mindig a legutolsó `main` állapotot tartalmazza — ez egy fejlesztői build, nem a hivatalos Marketplace verzió).

Letöltés és telepítés:

```bash
gh release download latest --pattern '*.vsix'
code --install-extension smart-three-way-merge-*.vsix
```

Vagy egyszerűen töltsd le a `.vsix` fájlt a Releases oldalról, majd VS Code-ban: Extensions panel → `...` → **Install from VSIX...**
