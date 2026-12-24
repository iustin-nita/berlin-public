# Privacy Policy for Berlin Public

**Last updated:** December 23, 2026

Berlin Public is provided by Iustin Nita (Blob Studio). You can contact us at contact@blobstudio.dev about privacy, access to your data, or deletion requests.

## Location and search

Location access is optional and is requested while you use the app. Your location is used on your device to position the map and calculate straight-line distances to amenities. The app does not send your live location to our community reporting database. You can deny or revoke location access in your device settings and continue browsing Berlin's amenities.

Address searches use your device's geocoding service, which may send your search to Apple or Google. Loading a map requests tiles for the area you view from OpenFreeMap. If you allow location access, this includes the area around you when you are in Berlin. When you open directions, the destination is passed to Citymapper, Google Maps or Apple Maps, depending on what is available on your device; that app handles its own location permissions and data processing.

## Community reports

No account is required. When you open an amenity, the app sends the amenity's identifier and a randomly generated installation identifier to our Cloudflare Workers API, to load the shared status and your own earlier report. When you report an amenity as working or not working, the app sends the amenity's identifier and coordinates, your selected status, and the same installation identifier. The API records the submission time and stores the report in Cloudflare D1. This identifier lets a later report replace your previous report for the same amenity. It is not your advertising identifier, name, email address, or live location. Public status responses include shared totals, the latest report's status and time, and your own vote; they do not include other installation identifiers or individual report rows.

Earlier app builds use Supabase. Existing reports are migrated to D1 with their installation identifiers and timestamps so your prior vote remains associated with the same installation after an app update. The legacy Supabase project and private migration backups may retain existing reports during the transition; deletion requests also cover these copies. Please update the app to use the replacement service.

Community report data is used to calculate shared status summaries. Reports from the last 60 days contribute to the displayed summary; this display window does not automatically delete older database records. Uninstalling the app removes its local data but does not delete reports already submitted. Contact us for help with a deletion request; we may need information to identify your reports without collecting unnecessary personal data.

## Data stored on your device

Favorites, filter and sort preferences, onboarding preferences, the installation identifier, and cached public amenity data are stored locally. Cached amenity data remains available after a successful download. Map tiles, address search, live refreshes, and community reports need connectivity. The app does not offer a complete offline map download. On Android, your Google backup may keep a copy of this data and restore it when you reinstall the app.

## Service providers

The app connects to Berlin's public GIS services for amenity data, OpenFreeMap for map styles and tiles, and Cloudflare for community reports. Earlier app builds connect to Supabase for reports. These services receive network information such as your IP address when a request is made and may maintain operational logs under their own policies. The community API uses your installation identifier and IP address for short-lived rate limiting to limit abuse; it does not store IP addresses in report records or log report payloads. Our D1 database uses Cloudflare's EU jurisdiction setting for database storage and execution, but network/API processing is not restricted to the EU. External navigation apps and your device's geocoding provider process requests under their own policies.

The app includes no advertising, analytics, or cross-app tracking SDK. We do not sell personal data.

## Your choices and rights

You can use the app without submitting reports, revoke location permission, remove favorites, and uninstall the app to remove local data. Depending on applicable law, you may request access, correction, deletion, restriction or portability of personal data, object to processing, and complain to a data protection authority. Contact contact@blobstudio.dev to make a request.

## Request deletion of community reports

To request deletion of your Berlin Public community reports, email [contact@blobstudio.dev](mailto:contact@blobstudio.dev) with the subject “Berlin Public data deletion”. Include the amenity names or locations, approximate submission dates, and the statuses you reported so we can identify the relevant records. Do not send passwords or unrelated personal information. We may ask for additional non-sensitive details to identify the reports.

Once the reports are identified, we will delete their installation identifier, amenity reference and coordinates, status, and submission timestamp from our community database. The 60-day summary window is not a deletion schedule. Requests do not remove other users’ reports or public amenity datasets. Service providers may retain operational logs under their own retention policies. Remove favorites and cached data locally by uninstalling the app.

## Changes

We will update the date on this page when this policy changes.
