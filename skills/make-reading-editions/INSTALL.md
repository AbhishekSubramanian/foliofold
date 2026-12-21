# Make Reading Editions

A portable Agent Skills folder for models that have file and command tools. The actual converter uses the same extraction and typesetting code as the Foliofold studio. No model API, account or cloud OCR is required. The agent can review the results and supervise corrections.

If you cloned the Foliofold repository, run `python tools/package_skill.py` from its root first. Use the archive in `dist/`. The source folder alone lacks the shared engine and assets.

## Use with a skill-aware host

Extract this archive. Copy the whole `make-reading-editions` directory into the host’s supported skill location. The folder must contain `SKILL.md`, `scripts`, `models` and `assets` together. Use the host’s own import workflow when required. If your host accepts only ZIP uploads, compress the extracted folder as a ZIP. The optional `agents` folder supplies interface hints. A host that reads only the Markdown will also need access to the files.

## Use with any tool-capable agent

Give it access to this directory and the source in a private working folder. Ask it to follow the instructions in SKILL.md. For example, use this prompt.

> Follow make-reading-editions/SKILL.md. Use the supplied local converter to make a phone PDF, EPUB and self-contained HTML edition of my source. Preserve all prose and artwork. Compare every OCR page to the original. Retain an image of any page you cannot verify and tell me which pages they are. Verify the outputs and provide the three files and your check results. Do not upload the source to any external service.

The engine itself is local. Your agent service may process files or tool output on its own servers. Check how your host handles private books before sharing any.

## Smoke test from this folder

Use Node 22.13 or newer, npm and Python 3. The initial dependency install requires network access or a populated package cache. Install the Python packages in an isolated environment. The included English recognition model works without downloading training data.

```sh
npm ci --prefix scripts --ignore-scripts --no-audit --no-fund
python -m pip install PyMuPDF lxml
export FOLIOFOLD_ENG="$PWD/models/eng.traineddata"
node scripts/convert.cjs --out trial examples/mixed.pdf
python scripts/check.py trial
```

On Windows PowerShell set the environment variable with `$env:FOLIOFOLD_ENG = (Resolve-Path ./models/eng.traineddata).Path`. Use a new output folder on each run. The mixed example has one English scan and one page with embedded text. The first page should be flagged for review. The other example has three chapters with selectable text.

## Proofing

Inspect report.json and transcripts.json. Correct a page by supplying its entire verified text in an edits file, using page numbers as JSON keys. Never paste editorial notes into a transcript. For example in the mixed fixture only, the text on page 2 is “Every lantern was lit.” A valid corrections object for that page follows.

```json
{"2":"Every lantern was lit."}
```

Pass `--corrections edits.json` on a new run. Alternatively pass `--image-pages 1` to keep the first page as a raster image. Image pages preserve appearance at reduced resolution. They do not have searchable text. Compare round-trip text, check the cover and chapter order visually, and test the EPUB with EPUBCheck when available. Formatting heuristics can mistake text in columns, tables or footnotes. OCR confidence alone cannot establish textual accuracy.

## Included components

FoliofoldSerif is a static adaptation of Lora under SIL OFL. DejaVu Sans and the Tesseract English data include their notices in the assets and models directories. The npm lockfile fixes the JavaScript runtime dependencies. The two example files are original demonstration material created for Foliofold.
