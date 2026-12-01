# Ceramic Morphospace

## Standalone demo data and operation

The demo bundles 223 empirical profiles with 240 width levels and a separate shape-only PCA. Ancient_094.png and Ancient_100.png are excluded as documented in evidence/05_duplicate_exclusions.csv. The original study comprises 225 source samples. Intermediate blends are generated, and the rotational 3D view does not represent a 3D scan. Open index.html, choose Explore / edit, and use the sample, blend, local controls, comparison and CSV export. Comparisons are kept only in the browser session. `src/data.json` contains the profiles and PCA data; `app.js` is the self-contained build. Rebuild with npm install and npm run build. See THREE_LICENSE.txt for the bundled Three.js license.
