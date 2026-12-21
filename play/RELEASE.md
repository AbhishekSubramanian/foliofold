# From preview to a Play release

This build is a preview. No Play Console listing or production signing key was created. The application ID is `app.foliofold.reader`, version code 1. The min SDK is 26 and the target SDK is 36. An up-to-date Android System WebView is necessary even on devices that meet the minimum SDK.

## Before assigning a permanent application ID

1. Confirm the publisher, brand, support contact and application ID you intend to own. No store-name or trademark clearance was performed. If changing the package ID, change applicationId in the app Gradle file. Leave the namespace intact unless moving the Java class too. Update the version code with every release.
2. Use a current Android Studio release with Platform 36 and JDK 17. Build and run from the supplied source. Use the latest supported dependency patches, repeat the regression tests and inspect the merged manifest. The provided build requests no network or general storage permission.
3. Review the bundled third-party licences. Replace the publisher, policy date and contact fields in the privacy draft. Host the completed policy at a public, stable HTTPS URL. Put that address in Play Console and include the same policy text or link inside the app. The studio already includes an in-app privacy summary under **? → Privacy and storage**. Keep the summary, release behaviour and Data safety answers consistent.
4. Choose **Build → Generate Signed Bundle / APK → Android App Bundle**. Create or select your private upload key and store it and its backups securely outside this project. Enrol in Play App Signing and use the signed release AAB for the internal track. Never submit the preview APK or the unsigned reference AAB. A different signing certificate can require uninstalling a preview first. Export books before doing so.
5. Fill out Data safety, target audience, content rating, ads, app access, support contact and other applicable Play Console declarations. Review the listing draft and supplied screenshots on an actual phone. No login is required. The built-in sample is available for reviewers. Confirm that no private books, author names or third-party covers appear in promotional assets.
6. Use the internal test track and Play pre-launch reports. Follow the applicable closed testing rules. For personal developer accounts created after 13 November 2023, Google currently specifies at least 12 continuously opted-in testers for 14 days before applying for production access. Recheck policies on the day you submit.
7. Start with a staged release after device testing and approval. Monitor Android vitals and user support reports for crashes, freezes, OCR errors and failed saves. No third-party analytics or crash collection SDK is included.

## Real-device acceptance checklist

- On a Pixel and a lower-memory Android phone, launch in airplane mode. Test the sample and a long book. Import from Downloads and a document provider. Check cancelled selectors, multiple images, order, rotation, partial scans, corrupt files and passwords.
- Check OCR against several clear and difficult pages. Confirm a correction. Preserve a diagram as an image. Reopen each saved format and compare punctuation, paragraphs, graphics and links. Compare ZIP entries byte for byte with expected exports.
- Save each format with Android’s document picker, cancel a save, retry, test insufficient disk space and evaluate a large volume. Delete any incomplete export after a failed write. Test provider support for the output mode and MIME types.
- Test Android Back, focus mode, cutouts, keyboard, landscape, multi-window, process death and interrupted saves. Verify shelf reopening after a restart. Check that deleting a shelf item removes the corresponding in-app notes.
- Test font scaling, TalkBack navigation, accessibility labels, contrast, motor accessibility and zoom. Verify the standalone reader in multiple browsers. Send an approved test EPUB through Amazon and inspect it on Kindle.
- Check throughput, memory and app responsiveness with target-size scans. Lower batch limits or split large jobs if devices run short of memory. WebView and renderer processes can be terminated under pressure.
- Recheck SDK requirements, privacy declarations, dependency advisories and third-party notices before each release.

## Primary references

- [Target API levels](https://support.google.com/googleplay/android-developer/answer/11926878)
- [Sign your app](https://developer.android.com/studio/publish/app-signing)
- [Testing requirements for new personal accounts](https://support.google.com/googleplay/android-developer/answer/14151465)
- [Google Play user data policy](https://support.google.com/googleplay/android-developer/answer/10144311)
- [Preview asset specifications](https://support.google.com/googleplay/android-developer/answer/9866151)
- [Android system document picker](https://developer.android.com/guide/topics/providers/document-provider)
- [EPUB 3.3 specification](https://www.w3.org/TR/epub-33/)
- [EPUBCheck](https://www.w3.org/publishing/epubcheck/)
- [Tesseract scan quality guidance](https://tesseract-ocr.github.io/tessdoc/ImproveQuality.html)
- [Amazon Send to Kindle](https://www.amazon.com/sendtokindle)
