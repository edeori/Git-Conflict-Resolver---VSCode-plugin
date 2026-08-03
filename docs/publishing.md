# Publikálás a VS Code Marketplace-re

Rövid útmutató ahhoz, hogy a Smart Three-Way Merge extensiont saját néven kiadd a Marketplace-en.

## 1. Publisher létrehozása (egyszeri lépés)

1. Menj az [Azure DevOps](https://dev.azure.com) oldalra, és jelentkezz be (Microsoft-fiók szükséges).
2. Hozz létre egy **Personal Access Token**-t (PAT):
   - User Settings → **Personal Access Tokens** → **New Token**
   - Organization: **All accessible organizations**
   - Scope: **Marketplace** → **Manage**
   - Mentsd el a tokent biztonságos helyre — csak egyszer látod.
3. Hozz létre egy publisher azonosítót a [Marketplace management](https://marketplace.visualstudio.com/manage) oldalon (pl. `your-publisher-id`).

## 2. `vsce` telepítése

```bash
npm install -g @vscode/vsce
```

(Ha nem szeretnéd globálisan telepíteni, a projektben már szerepel dev-függőségként, így `npx vsce` is működik.)

## 3. `package.json` ellenőrzése

Mielőtt publikálsz, állítsd be a saját adataidat a `package.json`-ben:

```json
{
  "publisher": "your-publisher-id",
  "repository": {
    "type": "git",
    "url": "https://github.com/<felhasználó>/<repo>.git"
  }
}
```

A `publisher` mezőnek pontosan egyeznie kell az Azure DevOps-on létrehozott publisher azonosítóval.

## 4. Bejelentkezés a tokennel

```bash
npx vsce login your-publisher-id
```

Illessze be a PAT-ot, amikor kéri.

## 5. Csomagolás és publikálás

Gyors ellenőrzés, hogy mi kerülne a csomagba:

```bash
npx vsce ls
```

Publikálás (build + package + upload egy lépésben):

```bash
npx vsce publish
```

Csak csomagolás (VSIX fájl generálása feltöltés nélkül, pl. teszteléshez):

```bash
npx vsce package
```

## 6. Verziózás

A `vsce publish` automatikusan tud verziót emelni és commitolni:

```bash
npx vsce publish patch   # 0.1.0 -> 0.1.1
npx vsce publish minor   # 0.1.0 -> 0.2.0
npx vsce publish major   # 0.1.0 -> 1.0.0
```

## 7. Ellenőrzés

Publikálás után néhány percen belül elérhető az extension oldala itt:

```text
https://marketplace.visualstudio.com/items?itemName=your-publisher-id.smart-three-way-merge
```

## 8. Automatikus "latest" GitHub Release (dev build, nem Marketplace)

A [.github/workflows/release.yml](../.github/workflows/release.yml) minden `main`-re történő push-nál lefuttatja a typecheck + teszt + build + `vsce package` lépéseket, majd a kapott `.vsix`-et feltölti a repo **Releases** oldalára egy folyamatosan felülíródó `latest` tag alá ([docs/installation.md, 6. pont](installation.md#6-legfrissebb-build-a-github-releases-ről)).

Ez **nem** helyettesíti a fenti Marketplace-publikálást — csak egy gyors, mindig aktuális `.vsix`-et biztosít a `main` állapotáról, pl. tesztelésre vagy belső terjesztésre. A tényleges verziózott kiadáshoz továbbra is a `vsce publish` (7. lépés) szükséges.

Ha nem szeretnéd ezt az automatikus buildet, egyszerűen töröld a `.github/workflows/release.yml` fájlt.

## 9. Opcionális: Open VSX

Ha VS Code-alapú, de nem Microsoft Marketplace-et használó szerkesztőket is támogatni szeretnél (pl. VSCodium, Gitpod), publikálhatsz az [Open VSX Registry](https://open-vsx.org)-re is:

```bash
npm install -g ovsx
npx ovsx publish -p <open-vsx-token>
```

Ehhez az Open VSX-en külön namespace-t és tokent kell igényelni, a fenti Azure DevOps PAT-tól függetlenül.
