# Verification record for 0.1.0

## Results

| Check | Observed result |
| --- | --- |
| Original 335-page, primarily selectable-text book | Converted through the browser and shared Node engine. The test book and its editions are excluded from this distribution. |
| Independent comparison | All 414,482 non-whitespace characters extracted by PyMuPDF from the original were present in order in each output. EPUB and HTML also matched the intermediate transcript with normalised whitespace and hyphen joins. |
| PDF layout checks | 655 narrow pages rendered. The bounds checks passed for extracted spans. 121 outline entries and 1,956 internal links with valid destinations were detected. |
| EPUBCheck 5.4.0 | Zero errors or warnings on the long book and on a one-page image-only edition. |
| Mixed PDF | Recognised the scanned page and used embedded text on the next page. A high-confidence English scan split a word. Every OCR page is therefore flagged. |
| Browser tests | Chromium at 412 × 845 CSS pixels, with touch emulation and networking off. The demo PDF, mixed file, PNG and long book each produced three downloads and a ZIP whose contents matched. Tested full-screen entry, opening the in-app reader, persisting a note across reloads, reopening the bookshelf and removing a shelf item. |
| Agent package | Extracted the portable archive into a fresh directory. Installed locked dependencies and converted the mixed example with the included model. Tested the shared CLI with a corrections file, page-specific image mode and all-image mode. |
| Source rebuild | Reinstalled dependencies in a clean directory, regenerated glyph metrics and rebuilt the studio. Its SHA-256 matched the distributed HTML. |
| Native bridge simulator | A local Chromium test simulated the Android message channel. Four file types had expected byte counts and prefixes. Focus and back messages worked. The test does not execute Android system activities. |
| Android artefacts | Bundletool validation passed. The universal APK passed v2 and v3 signature checks using apksig. The packaged HTML in both builds was byte-identical to the standalone studio. The manifest showed API 26 minimum and API 36 target, with no requested permissions. |

Matching extracted characters is a check for loss or reordering of that text. It cannot establish that the text layer matches the printed page, that spaces are always right or that every graphic is present. OCR, captions, column order, inferred headings, fonts and chapter boundaries still need human review.

## Boundary of these tests

The preview was built directly with Eclipse Java compiler 3.39, AAPT2, D8, API 36 classes and resources from the Robolectric Android 16 artifact, and bundletool 1.18.2. A temporary preview certificate was used for the APK. The key is excluded. The included Android Studio project and Gradle wrapper provide the standard release path. The Gradle build, Android emulator and physical device tests were not run here. No Play submission, live Kindle upload or external accessibility certification has been performed. Test Android file providers, WebView compatibility, memory pressure, lifecycle recovery and immersive mode on real devices before a public release.

## Reproduce the checks

Run the quick start in README first. Use a disposable test environment for Python, Java, Playwright and Chromium. The browser tests use local content only. To regenerate sample images from their source also install reportlab and Poppler. Regenerating store artwork requires ImageMagick.

```sh
python -m pip install PyMuPDF lxml
export FOLIOFOLD_ENG="$PWD/models/eng.traineddata"
node tests/test.cjs tests/mixed.pdf build/mixed
python tools/check.py build/mixed
node tests/test.cjs assets/sample.pdf build/sample
python tools/check.py build/sample
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/phone.cjs build/phone
node tests/phone.cjs build/phone-mixed tests/mixed.pdf
node tests/phone.cjs build/phone-image tests/scan.png
node tests/bridge.cjs
node tools/listing.cjs
```

If Chromium is already installed, set CHROME to the absolute executable path. Run tests only on trusted fixtures. The check script uses Python assertions, so run without optimisation. For independent EPUB validation run `java -jar /path/to/epubcheck.jar build/sample/book.epub`. Verify a locally built AAB with `java -jar /path/to/bundletool.jar validate --bundle=android/app/build/outputs/bundle/release/app-release.aab`. Use Android SDK Build Tools to run `apksigner verify --verbose Foliofold-preview.apk` on the separate preview.

## SHA-256 of the original preview builds

The repository stores source and build instructions. Preview installers are excluded.

| File | Digest |
| --- | --- |
| Android preview APK | `0a343bbdc190a4ca16c04f146ce6ba426db4af38fffeebf8b94256fda9ae36a4` |
| Standalone studio and packaged HTML asset | `55914d4c4f0e807bc751095a52b1ec40293780c0d77867ef50c2a668cfae291b` |
| Unsigned reference bundle | `681144b980006f0020cfc21754c55d30f2438b1f1f0a43afcf9ac1156f895f8d` |
