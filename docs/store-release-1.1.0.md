# Store release 1.1.0

Updated 2026-10-01. Do not confuse uploaded builds or review submission with public availability.

## Backend replacement check — 2026-10-01

The user approved the scoped Wrangler permission grant. The Worker is live at `https://berlin-public-community.iustin-nitza.workers.dev`; EU-jurisdiction D1 contains all 32 legacy reports with exact source/destination fingerprint equality. Live creation/replacement, summary privacy, validation, and database-backed health pass; the synthetic cutover report was removed. The public endpoint is configured locally and in EAS production, and the updated privacy policy is published.

Fresh store checks confirm iOS 1.1.0 is PREPARE_FOR_SUBMISSION with VALID build 9 attached, and Android 1.1.0 (31) is Available on Google Play, released September 13, with no unpublished changes. Both binaries still embed Supabase configuration. Neither endpoint can be changed remotely: the app has no Expo OTA runtime.

Standalone iOS build 10 passes iOS 27 iPhone/iPad startup, map, community-read, favorite-persistence, and category-toggle checks. Signed iOS/Android attempts and retries exhausted disk space; no signed migration artifact is ready, uploaded, or submitted. Disposable compiler-cache cleanup preserved build 9 artifacts; failed Android attempts consumed versionCodes 33 and 34. Automatic workspace cleanup restored approximately 7.6 GB, but the native-build recovery rule requires owner direction before another attempt. Retry one platform at a time and use a higher Android versionCode. ASC API auth works; the browser session needs sign-in to recheck privacy/agreements. Keep the source project and existing exports intact.

## Latest App Store recovery status

- September 22 rejection: version 1.1.0/build 8 crashed at launch on iOS 27 because the generated app had no scene-lifecycle integration.
- Fixed with Expo 57.0.26 and the supported scene plugin; regenerated and tested a standalone Release app on iOS 27 iPhone and iPad simulators. See `release-qa-1.1.0.md` for evidence and test scope.
- Replacement build **9**, `967b5d67-77cf-4b49-ba60-308edd344c26`, uploaded locally through ASC and processed **VALID**. It is attached to version `1be6aa43-6298-450f-bf3d-2b82da7c697d` (1.1.0).
- Existing submission `90394766-2410-494f-967b-fd796d65f22d` has unresolved issues. Do not create a duplicate submission or describe this build as resubmitted/published yet.
- Resubmission held: the existing Supabase project `berlin-public` is paused, leaving community status unavailable. Permission requested to resume the existing Free project, then verify reporting before recovering the existing review submission. Automatic release after approval remains the intended release mode.

The September 13 store records below are historical.

## Google Play

- App: `4975257907426970417`, package `com.blobstudio.berlinpublic`.
- Production release 1.1.0 uses versionCode **31**. EAS build: `17116113-ebd6-4c77-b20f-8807437975e6` (finished).
- Uploaded bundle accepted; target SDK 36, minimum API 24, existing device support preserved.
- Sent five changes together for review: production full rollout, English description, phone screenshot correction, current privacy policy URL, and corrected Data safety questionnaire. The review was restarted to include the listing corrections. Automatic quick checks completed; console confirms **Your changes are now in review**. Managed publishing is off.
- [Publishing overview](https://play.google.com/console/u/1/developers/5687902761139331902/app/4975257907426970417/publishing).

Data safety now declares optional installation IDs and community reports, plus address-search queries and approximate map-area data sent to providers, for app functionality. Data is encrypted in transit. The app has no account creation or advertising tracking. Provider/service and user-initiated transfer exemptions were applied to the sharing question. No ephemeral-retention exemption was claimed for provider requests because their complete retention behavior is not under our control.

The policy and report-deletion request link point to the current repository privacy policy. Deletion requests cover community reports we can identify; this is not a promise to delete independent provider logs.

The English full description was refreshed to explain voting, optional location, and the distinction between cached amenity information and offline maps. Removed the old "No signal? Still works" marketing screenshot from the listing submitted for review. The original app icon is explicitly named `ChatGPT Image Oct 26, 2025, 07_51_00 PM.png`; it and the feature graphic containing that artwork were labeled as AI-created/edited through Play's asset declaration. The five remaining screenshots retain their existing labels. Canonical description: `metadata/google-play/en-US/full-description.txt`.

## App Store

- App: **6811594594**, Berlin Public.
- Version: `1be6aa43-6298-450f-bf3d-2b82da7c697d`, **1.1.0**, automatic release after approval.
- EAS build: `99576d4b-8221-4cd2-9a3e-d8fc95a80edf` (finished).
- Build **5**: `8df47c70-ee74-444e-af32-3b1a0f893324`, processed **VALID** and attached to the version.
- English listing, free pricing, Navigation/Travel categories, age rating, availability, three iPhone and three iPad screenshots are configured.
- Review contact uses Iustin Nita, contact@blobstudio.dev, and the existing RunWeather review phone number as explicitly requested. No login is required.
- Public API validation: zero blocking errors. Empty What's New is a warning on this first App Store release.
- Browser regulatory section checked: non-trader status is inherited; medical-device requirement does not apply to this Navigation/Travel app with no medical content. China ICP and Vietnam game license entries are not claimed.
- **WAITING_FOR_REVIEW:** the user explicitly approved the final privacy certification, the browser confirmed the label was published by Iustin Nita, and `asc review submit` successfully submitted version 1.1.0/build 5.
- Review submission: `5a57c0b4-ef79-4e2d-a240-0d98a294af6f`, submitted `2026-09-13T15:10:38.369Z`. `asc review status` independently confirms WAITING_FOR_REVIEW. Automatic release after approval remains configured.
- [App Privacy](https://appstoreconnect.apple.com/apps/6811594594/distribution/privacy).

The published Apple privacy label declares Other User Content and Device ID, used for app functionality, linked to the installation, without tracking. Native geocoder data collected independently by Apple is outside the app developer's disclosure responsibility under Apple's framework guidance. Device GPS is processed locally; the app does not upload a GPS history. The privacy policy describes map tile requests and providers' operational logs.

## Disclosure references

- [Google Play data safety definitions](https://support.google.com/googleplay/android-developer/answer/10787469): off-device requests, pseudonymous identifiers, ephemeral processing, and sharing exemptions.
- [Apple app privacy details](https://developer.apple.com/app-store/app-privacy-details/): collection definition and Apple framework/service responsibility.
- [OpenFreeMap privacy](https://openfreemap.org/privacy/): anonymized operational logs, no regular IP logging, and temporary IP logging for security incidents.

## Remaining operational limits

- Android tile loading is improved but intermittent provider timeouts and slow cold loads were observed; cached amenity browsing remains available. See the QA report for scope.
- Community reports are unverified suggestions keyed by an anonymous installation ID, not identity-backed votes. Limits: per installation, per IP, and per-IP writes (30/min) on the Cloudflare Worker.
- QA cleanup: restored iPhone system appearance; Android networking is on. Stopped this session's Metro processes on 8082/8083 and scoped Argent services for the iPhone, iPad and Android emulator. The unrelated RunWeather Metro on 8081 was left alone.

## Resubmission after rejections (2026-11-15)

Rejections: 5.1.1(iv) on build 5 (Sep 19), Skip bypassed the location prompt; 2.1(a) on build 8 (Sep 22), crash on launch on iOS 27 because the app had no UIScene lifecycle.

- Fixes: `expo-build-properties` `ios.enableSceneSupport` (EXExpoAppSceneDelegate); every onboarding exit calls `requestForegroundPermissionsAsync`; no Skip on the location slide.
- Community backend moved from Supabase to the Cloudflare Worker + D1. Worker deployed (version fa9d21fb), `/health` ok.
- iOS build 1.1.0 (10): signed locally (`.asc/build-10-signed.sh`), VALID, attached to version 1.1.0. Tested on iOS 27 simulators (iPhone 17 Pro Max, iPad Air 11 M3) and on a real iPhone via TestFlight (internal group "Internal Testers").
- Review notes explain both fixes. Attachment: `berlin-public-1.1.0-10-ios27-fresh-install.mp4` (fresh install, onboarding, system prompt, map). The ASC web reply was not posted (no web session).
- Existing submission `90394766-2410-494f-967b-fd796d65f22d`: rejected item marked resolved, resubmitted 2026-11-15T12:32Z. `asc review status`: WAITING_FOR_REVIEW.
- Android 1.1.0 (versionCode 36, EAS cloud build): internal testing, then promoted to production with a 10% staged rollout (about 3 of 27 active installs). Sent for Google review 2026-11-15. Raise the rollout in Play Console after review if vitals stay clean.

## Build 11 after the newest rejection (prepared 2026-12-22)

The text of the newest rejection was not available when this was prepared, so build 11 fixes every review risk that an audit of build 10 found. Compare the list with Apple's message before resubmitting.

Fixed in the app:

- 5.1.1(iv): after a rotation or window resize, Skip could sit beside the location message and Continue never appeared. The location slide text no longer asks the user to allow access.
- 5.1.1(ii): vague location purpose string, and Expo's default strings for Always location and motion.
- 2.1(a): "Book online" did nothing for 5 of 6 BBQ areas; Retry was hidden behind other banners when loading failed; the location button took a user in California to an empty map; Distance sorting ignored taps without location; a dropped connection could keep the app loading forever.
- 1.5: no contact option in the app.
- 2.1(a), iPad: after a turn from landscape to portrait (or when the window got taller), the closed filter panel and an empty details panel slid into view over the map, and an invisible layer blocked every tap on the map screen. Build 10 has this too.
- iPad: on first launch the area beside the "Tap any marker" hint ignored taps; in a short window the "Select a place" chooser sat behind the search bar; in a narrow window or with large text the Contact label in Settings was squeezed.
- First map after an install: MapLibre compiles its shaders on the main thread, which stops the screen for seconds. The loading sign disappeared just before that; now it stays until the map is drawn, and the "Tap any marker" hint waits for it too.
- 5.1.1(i): the app asked a Google server (`clients3.google.com`) every minute whether the internet works. The privacy policy did not mention it. The check is gone; it also showed "You're offline" on every network that blocks that server.
- 2.1(a): after a failed first download the app stayed empty until the user tapped Retry. It now tries failed categories again after 15 seconds, then after longer pauses of up to a minute.
- 2.1(a): on a network with a sign-in page, or after one failed secure connection, the map stayed on "Map failed to load" until the user tapped Retry, because MapLibre never repeats that request. The app now opens the map again by itself.
- 2.1(a): on a start without a connection, a day or more after the last use, "Map failed to load" could cover a saved map that worked. The card also promised saved places on a first start, when there are none. A favorite did not open while the map was missing.
- Privacy policy: it now names the maps apps that receive a destination, and says that a Google backup on Android may keep a copy of the local data.
- iPhone is portrait only. iPad keeps all orientations.

Steps that need the owner, in this order:

1. Read Apple's message in App Store Connect and compare it with the list above.
2. Merge the change to `main`, so `SUPPORT.md` and the updated privacy policy are public.
3. In App Store Connect, set the Support URL and Marketing URL to `https://github.com/iustin-nita/berlin-public/blob/main/SUPPORT.md`. The old page leads with a Google Play badge (guideline 2.3.10). Update the description from `metadata/version/1.1.0/en-US.json`.
4. Upload `metadata/screenshots/iphone-store/02-details.png` as iPhone screenshot 2. The previous file showed a blue development bar ("Refreshing...") at the top, so check the uploaded one. The new file is a capture of the release build on iPhone / iOS 27.
5. Run `npm ci` and `npm run prebuild:ios`, then archive and sign build **11**. Check `extra.communityApiUrl` in the archived `EXConstants.bundle/app.config`.
6. Install build 11 from TestFlight: fresh install, deny location, browse, open details, restart.
7. Attach build 11, answer in the Resolution Center, and resubmit the existing submission.

Suggested review notes:

> Build 11 is a new build that fixes the reported issue. On first launch the app shows a short introduction, and both Skip and Continue lead to the system location prompt. Location is optional: after "Don't Allow" the map, list, details, favorites and search all work. All places are in Berlin, Germany. If you allow location outside Berlin, the app shows the city centre and hides distances. No account is needed. Support: contact@blobstudio.dev.

Owner decision: guideline 5.1.1(i) asks the privacy policy to confirm that service providers protect data equally. The policy does not say this, because only the owner can make that statement.
