<div align="center">
  <img src="play/art/icon.png" width="78" alt="">
  <h1>Foliofold</h1>
  <p><strong>Turn a PDF or a stack of page photos into a book that fits your phone.</strong></p>
  <p>Android · Browser · Command line · Agent skill</p>
  <p><a href="#quick-start">Quick start</a> · <a href="#android">Android</a> · <a href="#agent-skill">Agent skill</a> · <a href="#verification">Verification</a></p>
</div>

<p align="center">
  <img src="play/art/1-studio.png" width="30%" alt="Choose a PDF or images, or try a sample book">
  <img src="play/art/3-proof.png" width="30%" alt="Compare recognised text with the source page">
  <img src="play/art/6-night.png" width="30%" alt="Reading settings in the Dusk theme">
</p>

A scanned page can look fine and still contain a transcription error. In one test, OCR reported 95% confidence and split “The” into “T he”. Foliofold flags **every OCR page** for review. Compare the scan with its text, fix a word, or keep the page as an image.

Foliofold processes files locally. The studio includes the PDF parser, English OCR model, fonts and reader. Once built, it works offline without a server, account or API key.

## Three editions from one source

| Choose | When you want | What you get |
| --- | --- | --- |
| **Phone PDF** | A fixed layout sized for a narrow screen | Embedded fonts, a chapter outline, progress indicators and linked page footers |
| **EPUB 3** | Text that reflows on an e-reader | Chapter navigation, embedded type and a file you can import with [Send to Kindle](https://www.amazon.com/sendtokindle) |
| **HTML** | A self-contained reader in a browser | Four themes, full screen, bookmarks, notes, reading position and search limited to earlier passages |

## Quick start

Use Node.js 22.13 or newer, npm and Python 3.10 or newer. The commands below assume Python 3 is available as `python`. The first install needs a network connection or a populated npm cache.

```sh
git clone https://github.com/AbhishekSubramanian/foliofold.git
cd foliofold
npm ci --ignore-scripts --no-audit --no-fund
python tools/build.py
```

Open **`android/app/src/main/assets/index.html`** in a recent Chrome or Edge browser. You can copy that single file to another computer. No local web server is needed.

1. Choose **Try a sample book** → **Prepare book**. The [included sample](assets/sample.pdf) is an original three-chapter story.
2. Inspect the source and reading preview. Choose a text size and paper colour, then select **Create editions**.
3. Choose **Read now**, **Keep on shelf**, an individual download or **Save all as ZIP**.

To test OCR, open the [two-page mixed PDF](tests/mixed.pdf). The first page is a scan and should be flagged. The second has selectable text.

<details>
<summary><strong>Reading controls and local storage</strong></summary>

- Tap the centre to hide or restore controls. Tap near an edge to move one screen, scroll vertically or swipe between sections.
- Open **Aa** to adjust type, spacing and theme. Use the ribbon to bookmark a passage or add a note.
- **Look back** searches only passages before the current paragraph. Choose **My place** to return after a lookup.
- **Keep on shelf** stores a reading copy on this device. Notes and progress stay in local browser or app storage. Clearing that storage can erase them. Keep a separate export of the book.

</details>

## Android

Build the studio first using the quick start above. Open `android/` in Android Studio, or use JDK 17, Android SDK Platform 36 and the included Gradle wrapper.

```sh
cd android
./gradlew :app:assembleDebug
```

The debug APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. On Windows, use `gradlew.bat`. Android 8.0 or newer and an up-to-date Android System WebView are required.

The app uses Android’s document picker for imports and exports. Its [manifest](android/app/src/main/AndroidManifest.xml) requests no internet or broad storage permissions. A cloud-backed location you choose in the picker may transfer files separately.

**Release status** — Preview. The Android package and its signature were checked. Physical-device testing and a Play release remain outstanding. See the [release checklist](play/RELEASE.md), [store artwork](play/art/) and [privacy policy draft](play/privacy.html).

## Command line

Run these commands from the repository root after building. Use a fresh output directory for each conversion.

```sh
# Make all three editions from a PDF
npm run convert -- --out output/sample assets/sample.pdf

# Keep page 1 as an image and reflow the remaining text
npm run convert -- --out output/mixed --image-pages 1 tests/mixed.pdf

# Process photos in the supplied order
npm run convert -- --out output/photos --title "Field Notes" page01.jpg page02.jpg
```

Each run writes `book.pdf`, `book.epub` and `book.html`. Review `report.json` for page methods, flags and inferred chapter starts. The working files `transcripts.json` and `ref.txt` contain the extracted text. Keep them private.

| Option | Purpose |
| --- | --- |
| `--mode auto` | Prefer embedded text and recognise scans with English OCR. This is the default. |
| `--mode ocr` | Recognise every page when an existing text layer is unreliable. |
| `--mode image` | Preserve each page visually as a compressed image. |
| `--image-pages 2,5` | Preserve selected pages, counting from 1 across inputs. |
| `--corrections edits.json` | Replace text on a page with a verified transcript. Use a JSON object keyed by page number, with complete page strings as values. |
| `--title`, `--author`, `--language` | Set book metadata. The language tag does not switch the OCR model. |
| `--paper white`, `--size large` | Override the default ivory paper and classic type size. |

## Agent skill

The portable **Make Reading Editions** skill uses the same engine as the app. Build it from the repository root with Python.

```sh
python tools/package_skill.py
```

Extract `dist/make-reading-editions.tar.gz` and give the complete folder to an agent with file access and a command runner. The package includes [SKILL.md](skills/make-reading-editions/SKILL.md), the CLI, English OCR data, fonts, two samples and an independent checker. See the [installation guide](skills/make-reading-editions/INSTALL.md) for the smoke test.

> Convert my book into a phone PDF, EPUB and offline HTML reader. Check every OCR page against the original. Preserve any page you cannot verify as an image and report its page number.

The converter runs locally. Check your agent provider’s handling of files and tool output before giving it a private book.

## Verification

With a Python virtual environment active, run the following after the quick start.

```sh
python -m pip install PyMuPDF lxml
npm test
```

The tests exercise selectable text and a mixed scan. The [checker](tools/check.py) renders PDF pages, checks internal destinations, parses the EPUB and HTML, and compares each edition against the extracted transcript.

In a 335-page test, all three exports matched the source’s 414,482 non-whitespace characters in order. The EPUB passed EPUBCheck with zero errors or warnings. These checks cannot prove that the source text layer matches the printed page. See the [test record and limitations](QA.md) for the full procedure.

## Where to take extra care

- Single-column prose works best. Review diagrams, tables, footnotes, page headers, column order and chapter boundaries. English OCR can miss words, especially on skewed or unevenly lit photos.
- Image mode preserves appearance at reduced resolution and loses searchable text. Keep the source. Use only material you have permission to convert.
- The studio accepts batches up to 300 files, 96 MiB of input, 1,600 pages and 66 MiB of retained JPEGs. On lower-memory phones, split large scans into volumes.
- No DRM removal is provided. Use unlocked source files.

## Inside the project

| Component | Responsibility |
| --- | --- |
| [Core](src/core.js) | PDF.js extraction, Tesseract OCR, layout heuristics and page review flags |
| [PDF](src/pdf.js) · [EPUB and HTML](src/exports.js) | Typesetting and export from one shared book model |
| [Studio](src/studio.js) · [Reader](src/reader.html) | Import, proofing, bookshelf, reading and navigation |
| [Android host](android/app/src/main/java/app/foliofold/reader/MainActivity.java) | System file picker, local WebView and full-screen controls |
| [CLI](src/convert.cjs) · [Skill packager](tools/package_skill.py) | Scripted conversion and cross-provider distribution |

The build generates `src/edition.cjs` and the standalone studio. Edit the source modules and rebuild. The repository excludes generated books, app installers, signing keys and private test material.

See [third-party notices](NOTICE.md) for font, OCR and dependency licences.
