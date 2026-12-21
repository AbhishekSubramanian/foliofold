# Components and notices

Foliofold includes an original demonstration story, an illustrated studio interface and a local conversion engine. No third-party novel is included. Check dependencies and notices again before a commercial release.

- PDF.js 5.6.205 from Mozilla contributors supplies parsing and rendering. Its Apache 2.0 terms and bundled CMap, standard font and WebAssembly component notices are included in the studio’s help panel. [Project](https://github.com/mozilla/pdf.js)
- Tesseract.js Core 7.0.0 and its embedded LSTM WebAssembly runtime provide OCR. [Project](https://github.com/naptha/tesseract.js-core). The English trained data comes from [tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast) as distributed with Debian. See licenses/eng.txt and licenses/Apache-2.0.txt.
- FoliofoldSerif uses the regular, italic and bold Lora typefaces under the SIL Open Font License. The family and PostScript names were changed. The copyright and licence in assets/Lora-OFL.txt accompany the fonts. DejaVu Sans is used for additional PDF characters. See assets/DejaVu-license.txt.
- The Node CLI uses @napi-rs/canvas 0.1.100 under its MIT licence. Its native binaries are installed by npm for the host system. They do not ship in the Android client. The npm lockfile records dependent modules.
- Gradle wrapper 8.13 is distributed under Apache 2.0. See licenses/Apache-2.0.txt and [Gradle](https://github.com/gradle/gradle).
- Google Play and Amazon Kindle are third-party services. No affiliation or endorsement is implied.
