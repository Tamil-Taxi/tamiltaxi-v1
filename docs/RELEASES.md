# Releases

Every version of the two apps sent to Google Play, every staging deploy of the API and admin, and the changes waiting
for the next one. GitHub mirrors this file: each entry with a `Release:` line becomes a
[GitHub release](https://github.com/Tamil-Taxi/tamiltaxi-v1/releases) with that tag (`scripts/sync_github.py`, run
by `.github/workflows/github-sync.yml` on every push to `main` that changes it). Upcoming work is in
[ROADMAP.md](ROADMAP.md); how the two fit together: [GITHUB.md](GITHUB.md).

**Keep it current:**
- Commit an app change (`apps/passenger`, `apps/driver`, or `packages/*` when an app uses it): add it under that
  app's **Next release** in the same commit. App fixes and features ship together in the next release. One line per
  change, `- **Short title:** what changed`; a fix starts `Fix · ` (`- **Fix · Short title:** …`). Each line is a
  card on the app releases board, Fix or Feature.
- Upload a bundle: raise `version:` in the app's `pubspec.yaml`, turn **Next release** into a version entry with its
  `Release:` line (tag `passenger-vX.Y.Z+N` / `driver-vX.Y.Z+N` at the commit the bundle was built from), start a new
  empty **Next release**, and add the next version's milestone in [ROADMAP.md](ROADMAP.md).
- Commit an API or admin change: add it under **Staging › Next deploy** in the same commit (or the docs commit right
  after, with the hash).
- Deploy to staging: turn **Next deploy** into an entry under **Staging** (tag `staging-YYYY-MM-DD`, `.2` for a second
  deploy that day) next to the full record in [using.tech.md](tech-docs/using.tech.md) §9b, and start a new empty
  **Next deploy**.
- The owner names the date of each Play release; until then changes keep collecting under **Next release**.
- A Play status changes (review passed, rolled out, production): update the entry's **Status**.
- After changing an app's entries, run `python3 scripts/sync_release_board.py`: it updates the
  [app releases board](https://github.com/orgs/Tamil-Taxi/projects/2), which must always match the apps
  ([GITHUB.md](GITHUB.md) §9b). The post-commit hook in `scripts/git-hooks` runs it for you.

`version: X.Y.Z+N` in `pubspec.yaml`: `X.Y.Z` is the version name people see, `N` the version code. Play refuses a
version code it has seen before, so raise `N` for every upload. Versions below 1.0 and staging deploys show as
pre-releases on GitHub.

---

## Tamil Taxi (rider) · `com.tamiltaxi.passenger`

### Next release: 0.1.7 (code 8)

- **Fix · Version on Account:** Account and About show the installed version; they said 0.1.3 since that release.
- **Cab rates by the km:** the fare details show Mini ₹26, Sedan ₹30 and SUV ₹60 a km next to the distance; the server already
  charges them, 0.1.6 still shows the old rate beside the right amount.
- **Fix · No route calls before a drop is chosen:** Home asked for a ride and a parcel route on every location fix; now the
  route is fetched once the rider picks a drop.
- **Fix · Fewer address lookups:** the phone's address is looked up again only after it moves over 50 m, and a map pin's after
  it has stopped for 0.6 s.
- **Bike and Scooty rates:** the fare details show ₹15 a km next to the distance; the server already charges it.
- **Popups:** a picture with one button the admin makes for the rider's city shows over Home, once a start; the button
  opens its link and hides it for good, × hides it until the app is opened again.

### 0.1.6 (code 7) · 14 Dec 2026

Release: `passenger-v0.1.6+7` at `27904ed`

- **Track:** Production (India). **Status:** live on Google Play 14 Dec 2026 (Play Console: "Available on Google
  Play, released on Dec 14 2:05 PM", the production track's latest release, full rollout; sent for review the same day).
  Bundle `dist/tamiltaxi-passenger-0.1.6-7.aab` (upload key, 65.0 MB; 12.8 MB to install, 1.2 MB as an update; same
  devices as 0.1.5). No new permissions or plugins; Data safety unchanged.
- **Built from** `27904ed`.
- **Release notes:** "A new floating tab bar for Ride, Parcel, Activity and Account. Every map with a route shows
  the same clear pickup and drop pins, and Choose a ride now shows the drivers around you even when none of the type
  you picked is near. The app also stays connected only while you book or ride, which saves battery and data."

- **Floating tab bar:** Ride, Parcel, Activity and Account sit in a white rounded bar lifted off the bottom edge
  (16 dp from the sides, 12 dp above the gesture bar), with the active tab in a coral tint and labels on every tab.
  Screens run on behind it to the bottom edge; a soft white fade under it keeps text behind from clashing, and every
  tab's list ends clear of it. Home's sheet opens to the same height as before. Large system text is capped at 1.4×
  in the bar so the labels fit. The driver app keeps its flat bar.
- **Same route pins on every map:** every map with a route shows the pickup as the navy person pin and the drop as
  the flag pin, as on "Choose a ride" (P-10), instead of the old green dot and red pin: parcel "Choose a vehicle"
  (PP-06), Outstation (P-35), the driver on the way (P-13, PP-08), the trip and parcel in progress (P-16, PP-09),
  Share trip (P-18) and Trip details (P-22). Outstation's route also keeps drawing itself like P-10's. On P-13 the
  "3 min" bubble sits above the pin; on PP-08, once the driver is at the pickup, the vehicle alone marks it.
- **Live connection only during a trip:** the app holds its live connection to the server only from booking to the
  rating, not all the time it is open, so riders on Home use no server memory (more riders and drivers fit on one
  server) and less battery and data. A trip booked for later that gets its driver while the app is open still opens
  by itself, from its notification; safety checks outside a trip come as notifications.
- **Fix · Cars on Choose a ride:** P-10's map shows the free drivers who could take the selected ride (as before) and,
  when none of that type is near, every free driver around instead of an empty map (Home showed them, P-10 didn't).

### 0.1.5 (code 6) · 13 Dec 2026

Release: `passenger-v0.1.5+6` at `ede8f8e`

- **Track:** Production (India). **Status:** live on Google Play 13 Dec 2026 (Play Console: the production track's
  latest release, Active). Bundle built 13 Dec 2026, `dist/tamiltaxi-passenger-0.1.5-6.aab` (upload key, 65.0 MB). No
  new permissions or plugins; Data safety unchanged.
- **Built from** `ede8f8e` (app code as at `86c8d3d`).
- **Release notes:** "Notifications now show Tamil Taxi's car and pin, easy to spot in the status bar. The third
  gender choice reads "Other"."

- **Fix · Notification icon from the current logo:** the status bar and notifications show the logo's car and pin in white
  instead of the old "தமிழ் Taxi" lettering from before the 13 Oct logo (unreadable that small).
- **Gender "Other" (P-05):** the third choice reads "Other" instead of "Prefer not to say" (same stored value), as in
  the driver app.

### 0.1.4 (code 5) · 13 Dec 2026

Release: `passenger-v0.1.4+5` at `ea418fb`

- **Track:** Production (India). **Status:** live at 100% on Google Play 13 Dec 2026 (Play Console). Bundle built 13
  Dec 2026, `dist/tamiltaxi-passenger-0.1.4-5.aab` (upload key, 65.0 MB). No new permissions (the SMS autofill uses Google's SMS User Consent, which
  needs none); Data safety unchanged (see [play-store/passenger.md](play-store/passenger.md), "Not collected"). The API
  it needs (`GET /app-config` `apps`) is on staging since 13 Dec. The website's privacy text (WATX and StartMessaging)
  is live since the 13 Dec push.
- **Built from** `ea418fb` (app code as at `cc059f2`).
- **Release notes:** "Home's map now opens where you are, not in another city. Replies from support show on your
  tickets in Help & support, and their notification opens it. If WhatsApp can't deliver your login code, it comes by
  SMS and fills in with one tap. And when an update is needed, the app tells you and opens Google Play."

- **Login codes by SMS, as the backup:** codes still come on WhatsApp (P-03 "WhatsApp number", P-04 "OTP on
  WhatsApp", filled in from WhatsApp as before). When WhatsApp can't take a code and it comes by SMS instead, Android
  asks "Allow Tamil Taxi to read this message?" and one tap fills the code and signs in (Google's SMS User Consent, no
  SMS permission; new plugin `packages/tamiltaxi_sms_otp` next to `tamiltaxi_whatsapp_otp`). The privacy text names
  StartMessaging for those SMS next to WATX (dated 13 December 2026).
- **Support's replies:** My tickets (Help & support) shows support's message under a ticket ("Reply: …") and in full
  when it is opened ("Reply from Tamil Taxi"). Tapping the reply's notification opens Help & support (not during a
  trip). Older versions get the notification but don't show the reply on the ticket.
- **Fix · Home opens where you are:** the map no longer starts in another city (Virudhunagar) and slides to the rider.
  The app keeps the last located point on the phone and opens Home there; on a first start it uses the first
  service city. The phone's first GPS fix moves the map at once, without waiting for the address.
- **Update needed (S-09):** when this version is older than the rider app's minimum (admin Settings › Apps), the app
  shows only "Tamil Taxi needs to be updated" with the logo, the version on the phone and **Update now** (opens the
  Google Play listing), checked at start-up. The version is read from the installed build, so it can't drift.
  Versions before this one can't show the screen and keep working.

### 0.1.3 (code 4) · 14 Nov 2026

Release: `passenger-v0.1.3+4` at `63888a0`

- **Track:** Production (India). **Status:** live on Google Play (the owner confirmed it on 13 Dec 2026). Bundle built
  14 Nov 2026, `dist/tamiltaxi-passenger-0.1.3-4.aab` (upload key, 64.9 MB). No new permissions; Data safety unchanged (Google Play's in-app review
  sheet sends us nothing). The API it needs (place search from the first letter, popular places) is on staging
  since 14 Nov. The store screenshots still show the older Choose a ride and map; retake them when convenient.
- **Built from** `63888a0`.
- **Release notes:** "Choose a ride, redesigned: your route above every ride, with the distance and time at a glance.
  Search places from the first letter, and type any town to book an outstation cab. New riders see popular places on
  Home. Maps in Google's own look. Outstation round trips start as same-day trips, with waiting shown clearly. Home
  asks for your location again after sign-in."

- Fix · Account shows the app's version (it said 0.1.0 since the first release).
- Home: the Home, Work and + shortcuts under "Where are you going?" use the main coral, like its pin (they were a
  darker shade).
- Place searches (Where are you going, Outstation, the place pickers) start from the first letter: no more "Type at
  least 4 letters". Results come a second after you stop typing, so the app asks Google once per pause.
- Fix · After signing in, the app asks for location on Home again. The notification prompt that appears at sign-in used to
  cancel it, so location was only asked when the locate button was tapped. Now the location prompt follows right after.
- Fix · Maps: the ETA bubble on "Driver on the way" and the labels on "Not in your area yet" stay on their place while the
  map is dragged, instead of trailing behind it and catching up after.
- Outstation round trips start "straight back": the return is leaving plus the drive there and back (Pollachi and
  back: about 1 h 50 min), not the next evening, so the first price is for a same-day trip. Tap the return to stay
  longer; the earliest return is the drive both ways. The fare shows the waiting there as its own line, and the notes
  say what waiting costs an hour and that coming back later than chosen is added at the end, the first 30 min free.
- Google Play's review sheet (stars and an optional review, without leaving the app) may appear after submitting a
  ride rating or tapping Done on a delivered parcel. Google decides whether it shows: only on installs from Play, and
  only a few times a year per person. Not after Skip.
- Home banners: with two or more, each banner is a little narrower (90% of the width) and shorter, and the start of the
  next one shows at the edge, so riders can see there is more to swipe. A single banner stays full width. The × that
  closes a banner is smaller and lighter.
- Choose a ride: the ride list opens high with every ride in view and the route in the map above it, and drags down to
  give the route more of the screen (like Namma Yatri). Wherever the list stops, the map smoothly re-frames the whole
  route in the space left above it; the map stays still while the list is being dragged. The route is a dark, slightly thicker line that is easy to see on the map, and the pickup and drop name
  chips are smaller.
- New riders see popular places on Home (stations, bus stands, the airport, malls and big hospitals in their city,
  nearest first) where their recent places will be, so the first ride is one tap away. Their own places take over
  as they ride. Needs the API's `GET /places/popular`.
- A new map look: warm sand-coloured land, highways in a soft coral with their road numbers, and landmarks shown (the
  airport, railway and bus stations, hospitals, temples, parks), so the map is easier to read. Was a plain grey map.
- No Auto Priority: Choose a ride lists Bike, Scooty, Auto, Mini, Sedan and SUV. (The API stops quoting it, so
  installed versions already stop showing it.)
- Choose a ride looks like Namma Yatri's: the pickup over the drop in a slim pill at the top (tap it to change
  either), the distance and time under "Choose a ride", and on the map just a small navy pin at each end (a person
  at the pickup, a flag at the drop) instead of the place name chips.
- Maps use Google's own look, like Namma Yatri's: blue-grey main roads, white side streets, yellow highway shields
  and Google's place icons. Replaces the warm sand map from earlier in this release. The Google logo is hidden under
  the sheet or below the screen's edge.

### 0.1.2 (code 3) · 4 Nov 2026

Release: `passenger-v0.1.2+3` at `104ae0d`

- **Track:** Production (India). **Status:** live on Google Play 4 Nov 2026 (public listing updated that day).
  Bundle `dist/tamiltaxi-passenger-0.1.2-3.aab` (upload key, 64.9 MB, down from 103.1 MB without the Didit SDK).
  The Closed testing (Alpha) track was paused the same day, so former testers get production (their phones showed
  "(Beta)" and couldn't install). Before sending it for
  review, take "Optional identity check for a Verified badge" out of the store description and update the
  **Data safety** form (Other info: gender only; Photos: parcel photo and support screenshot; no microphone; see
  play-store/passenger.md).
- **Built from** `104ae0d`.
- **Release notes:** "A lighter app: a smaller download and no identity check to do. Clearer maps: towns no longer
  show as dark patches at mid zoom. Tamil Taxi now connects to its own address, tamiltaxi.co.in."

- Fix · Maps: towns no longer show as dark grey patches at mid zoom (built-up areas are left out of the map style).
- Talks to the server at `api.tamiltaxi.co.in` instead of the sslip.io address.
- No identity check for riders: Account › Verify identity and the Verified badge are gone, and the Didit SDK is
  out of the app (a smaller APK, no microphone permission).

### 0.1.1 (code 2) · 2 Nov 2026

Release: `passenger-v0.1.1+2` at `edacaa4`

- **Track:** Production (India), the first production release. **Status:** live on Google Play: sent for review
  2 Nov 2026 with managed publishing on, published by the owner, public listing seen 3 Nov 2026
  ([play.google.com](https://play.google.com/store/apps/details?id=com.tamiltaxi.passenger)). Bundle
  `dist/tamiltaxi-passenger-0.1.1-2.aab` (upload key, all checks passed).
- **Built from** `edacaa4`.
- **Release notes:** "Tamil Taxi is live in Coimbatore: book bike, auto and cab rides, send parcels, and book house
  shifting. Autos charge the Tamil Nadu government fare. Drivers keep 100% of every fare: 0% commission."
- `0907cbe` In-app privacy text: sign-in codes come on WhatsApp; ride reminders.
- `824a1c1` Sign-in screens ask for the WhatsApp number.
- `7a6adce` Parcels in town like Porter: **Scooty** added (up to 20 kg; a 5–20 kg parcel picks it), **Truck** removed
  from the in-town list (still in Packers & Movers and To another town).
- `336f5bd` Packers & Movers redesigned like Porter (riders found step 1 hard to use): step 1 asks only where, with
  Ground floor · Lift · No lift and a floor sheet; how big the home is moves to step 2 with the items, each size
  showing the vehicle and helpers; items go in one line ("2 chairs", "Fridge - single door").
- `33d87de` Fix · Packers & Movers step 3 cleaned up: the 7 days in one row (weekends +10%), vehicle and packing as simple
  lists, no rows running off the screen; "Pickup truck" instead of "Pickup" in the move's text and price lines.
- `bad701e` Autos at the Tamil Nadu government fare (₹50 for 1.8 km, then ₹25 a km; Auto Priority 1.2× that;
  Parcel on Auto ₹55 minimum): the in-app rates, so P-11 shows "× ₹25"; no "Time charge ₹0" line on P-11 / P-22.
- `1840740` Fix · Autos' night fare (10 pm–5 am, 1.5×) is labelled "Night fare" on P-11, P-22 and the receipt (0.1.0 shows
  it as "Peak time 1.5x").
- `8944b2a` Fix · P-11 "Things to know" mentions the 18 km/h time charge only for fares that have one (not autos).

### 0.1.0 (code 1) · 16 Oct 2026

Release: `passenger-v0.1.0+1` at `42008b6`

- **Track:** Closed testing – Alpha (India). **Status:** sent for review 16 Oct 2026.
- **Built from** `42008b6` plus the upload-key signing and HTTPS-only release builds (committed a minute later as
  `56e3442` and `8ebcea4`).
- **Release notes:** "First release of Tamil Taxi: bike, auto and cab rides, parcels and house shifting in
  Coimbatore, with 0% commission for drivers."

---

## Tamil Taxi Driver · `com.tamiltaxi.driver`

### Next release: 0.1.11 (code 13)

### 0.1.10 (code 12) · 2 Jan 2027

Release: `driver-v0.1.10+12` at `fb71d04`

- **Track:** Production (India). **Status:** live on Google Play 2 Jan 2027 (public listing shows 0.1.10); the driver
  app's minimum version since that day, so 0.1.5 to 0.1.9 must update
  (`dist/tamiltaxi-driver-0.1.10-12.aab`, upload key, 66.1 MB). No new permissions or plugins.
- **Built from** `fb71d04` (`kDriverAppVersion` 0.1.10). All driver app tests pass. Not checked on a phone yet. Popups
  need the API at `705bf87` or later (on staging since 2 Jan 2027).
- **Release notes:** (one bullet per line on Play) (English) "• Fixed: on some phones a ride request closed after 2 seconds. It now stays for the full time • A ride given by our support team opens by itself" (Tamil) "• சரிசெய்தது: சில போன்களில் ரைடு கோரிக்கை 2 விநாடியில் மறைந்தது. இப்போது முழு நேரமும் இருக்கும் • எங்கள் சப்போர்ட் குழு தரும் ரைடு தானாகத் திறக்கும்"

- **Fix · Request card closing after 2 seconds:** on phones with animations switched off ("Remove animations", or a battery
  saver that does it) a new request closed after about 1.5 s with "You missed a ride request"; it now stays its full time.
- **Rides given by support:** a ride support assigned after a phone call opens by itself, also while the driver is offline;
  0.1.9 shows it only after the app is closed and opened again.
- **Popups:** a picture with one button the admin makes for the driver's city and status (approved or waiting) shows
  over Home, once a start; the button opens its link (a WhatsApp group link opens WhatsApp) and hides it for good, ×
  hides it until the app is opened again.

### 0.1.9 (code 11) · 31 Dec 2026

Release: `driver-v0.1.9+11` at `935246a`

- **Track:** Production (India). **Status:** live on Google Play 31 Dec 2026 (public listing shows 0.1.9), full rollout
  (`dist/tamiltaxi-driver-0.1.9-11.aab`, upload key, 66.1 MB). No new permissions; one new plugin (`share_plus`).
- **Built from** `935246a` (`kDriverAppVersion` 0.1.9). All driver app tests pass. Not checked on a phone yet. It needs the API
  at `ef18b41` or later (on staging since 31 Dec 2026): an older API refuses the position sent with the phone number,
  so sign-in fails.
- **Release notes:** (one bullet per line on Play) (English) "• Full app in Tamil: choose தமிழ் on the welcome screen or in Account › Language • New Bike and Scooty rates: ₹15 a km, ₹20 at night • Clearer Rate card • Stay online while using other apps; back online if you reopen within 30 minutes • Share the app with other drivers from Account • New sign-ups: location is checked before the OTP • Fixed: Permissions page getting stuck on some phones • Fixed: Home showing “under review” after approval" (Tamil) "• முழு ஆப்பும் தமிழில்: முதல் திரையில் அல்லது Account › Language-இல் தமிழ் தேர்ந்தெடுங்கள் • பைக், ஸ்கூட்டி புதிய கட்டணம்: கி.மீ-க்கு ₹15, இரவில் ₹20 • தெளிவான கட்டண அட்டை • வேறு ஆப் பயன்படுத்தினாலும் ஆன்லைனில் இருப்பீர்கள்; 30 நிமிடத்துக்குள் திறந்தால் தானாக ஆன்லைன் • ஆப்பை மற்ற டிரைவர்களுக்குப் பகிரலாம் • புதிதாகச் சேர்பவர்களுக்கு OTP-க்கு முன் லொகேஷன் சரிபார்ப்பு • சரிசெய்தது: அனுமதிகள் பக்கம் சில போன்களில் நிற்பது • சரிசெய்தது: ஒப்புதலுக்குப் பிறகும் “under review” காட்டுவது"

- **Tamil language:** the whole app in Tamil: screens, request card over other apps, notifications, error messages and the
  voice that reads requests. English until the driver picks தமிழ் on the welcome screen or in Account › Language. Terms
  and Privacy stay in English.
- **No sign-up outside our cities:** the phone number page checks the location before the OTP. Further than 15 km from every
  service area, no OTP is sent and the app says which cities we run in. Approved drivers can log in from anywhere.
- **Bike and Scooty rates:** rides and parcels at ₹15 a km (at least ₹50), and ₹20 a km (at least ₹60) from 10 pm to 6 am, on the Rate card and
  in the Meter.
- **Clearer Rate card:** the rate per km for the day and the night, one under the other, then what a 3, 5, 7, 10, 15 and
  20 km trip pays, for every vehicle.
- **Refer a driver:** Account › Refer a driver opens the phone's share sheet with a short message and the app's Google Play
  link, in the app's language. No code, no reward.
- **Privacy policy:** says the location is also checked at sign-in, before the OTP, and that this check is not saved.
- **Sign-in says only "OTP":** the phone number and OTP pages no longer say the code comes on WhatsApp.
- **Fix · Stuck on "under review" after approval:** Home kept the old status until Android closed the app completely, even after
  Check status said "You're approved!". Now the app asks again when the driver comes back to it, every 30 s while Home is
  open and they wait, on a review notification, and after logging in again.
- **Fix · Stuck on the Permissions page:** some phones can't turn on "Display over other apps" (low-memory Android Go phones
  don't have it) or "No battery limits", so Continue never opened. Now one of those that is still off after two tries
  no longer stops the driver; location and notifications are always needed. Android Go phones aren't asked for Display over other apps.
- **Fix · Stays online in the background:** with other apps in front, a phone that gave no GPS for 10 minutes took the driver
  offline. Now the app keeps telling the server it is running, with the last position, while Location is on.
- **Fix · Back online after the phone closes the app:** opened again within 30 minutes, the app goes back online by itself
  ("You're back online"). After Go offline, or later than that, it opens offline as before.

### 0.1.8 (code 10) · 28 Dec 2026

Release: `driver-v0.1.8+10` at `56c523a`

- **Track:** Production (India). **Status:** live on Google Play 28 Dec 2026 (Play Console: "Last published on December 28, 2026"), full
  rollout; not a required update, the minimum stays 0.1.7 (`dist/tamiltaxi-driver-0.1.8-10.aab`, upload key, 65.7 MB). No new permissions or plugins.
- **Built from** `56c523a` (`kDriverAppVersion` 0.1.8). All driver app tests pass. Not checked on a phone: a photo taken when
  Android closes the app behind the camera. It works with the API on staging now (`3169c3c`): it shows the flat Bike and Scooty rate until the rates by
  distance are deployed (Staging › Next deploy), then those, with no app update.
- **Release notes:** "Profile photo and document uploads are fixed: if your phone closes the app while the camera is open, you
  come back to the same page with your photo ready to send. The Rate card and Meter are also ready for Bike and Scooty
  rates by distance."


- **Privacy policy:** says approved drivers get a welcome message on WhatsApp.
- **Fix · Profile photo and document uploads:** phones low on memory close the app while the camera is open, so it started again
  at Home and the photo was lost; now it opens the same page again with the photo taken, ready to send.
- **Bike and Scooty rates by distance:** the Rate card and the Meter show and charge ₹11, ₹7, ₹8 and ₹10 a km by distance, with the
  night fare (11 pm to 6 am).

### 0.1.7 (code 9) · 27 Dec 2026

Release: `driver-v0.1.7+9` at `2183424`

- **Track:** Production (India). **Status:** live on Google Play 27 Dec 2026 (public listing shows 0.1.7), full rollout; the
  driver app's minimum version since that day, so 0.1.5 and 0.1.6 must update
  (`dist/tamiltaxi-driver-0.1.7-9.aab`, upload key, 65.6 MB). No new permissions; one new plugin of our own
  (`packages/tamiltaxi_offer_ring`). The API it needs is on staging since 27 Dec (`4dd3a43`).
- **Built from** `2183424` (`kDriverAppVersion` 0.1.7). Checked on a phone (Nothing A001, Android 16, on vibrate with Bedtime mode on, a test build of the ring): it rang with
  the app open, behind other apps for the full 30 s, and on the lock screen, and stopped on accept and on the rider's
  cancel. Not checked: the screen off when the request comes, and the app closed.
- **Release notes:** "New requests now ring loudly until you answer, even when your phone is on silent. The screen stays
  on while you are online. Sedan and SUV drivers can also get smaller cab trips, with a badge showing the cab booked;
  switch them on or off in Account > Services. Car owners can invite you to drive their car, and you choose to accept
  or not. Trip maps have clearer pickup and drop pins."

- **Fix · Loud ring for every request:** a new request rings with Tamil Taxi's own ringtone until the driver accepts, declines
  or its time runs out, with the app open, behind other apps or closed. It plays on the phone's alarm volume, so it is heard on
  silent or vibrate too. With the app open there was only the spoken voice before (nothing with the voice off or the media
  volume down), and in the background one short notification sound. The ring goes low while the request is read aloud and
  during a phone call. New plugin `packages/tamiltaxi_offer_ring`; no new permission.
- **Fix · Phone no longer locks by itself while online:** the screen stays on while the driver is online, with the
  bubble over other apps or with Tamil Taxi open, so a request can be accepted without unlocking the phone first. The
  power button still locks it, and offline the phone locks as usual.
- **Same route pins as the rider app:** the trip maps show the pickup as the navy person pin and the drop as the
  flag pin instead of the green dot and red pin: going to the pickup (D-16), the ride in progress (D-18), the
  delivery in progress (D-21) and the meter's "trip so far" map (D-42, the person pin where the meter started). At a
  parcel or Packers & Movers pickup the vehicle alone marks the spot, so no pin peeks out from behind it.
- **Cab rates by the km:** trip details show Mini ₹26, Sedan ₹30 and SUV ₹60 a km next to the distance; the server already
  charges them.

- **Smaller cab trips for bigger cabs:** a Sedan driver also gets Mini trips and an SUV driver Mini and Sedan trips, at
  the fare of the cab the rider booked. Each request has a badge, "Mini trip", "Sedan trip" or "SUV trip"; saying no
  to a smaller cab's trip doesn't lower the driver's place in the queue. A Mini never gets a Sedan or SUV trip.
- **Choose which cab trips you get:** Account › Services has a Mini trips switch for Sedan and SUV drivers and a Sedan
  trips switch for SUV drivers. On by default; switch one off, or pause it for 30 minutes, 2 or 4 hours.
- **Car owner invites:** a car owner using Tamil Taxi Operator can invite a driver by phone number. The driver sees the
  invite on Home and in Account › Car owner, with exactly what the owner will see (car, trips, fares, live location while
  online, never the passenger), and accepts, declines or leaves later. Two drivers of one owner can share a car in shifts.
- **Privacy policy:** says what a car owner sees after the driver accepts.
- **Fix · Collect screen on small phones:** "Delivered · OTP verified" no longer runs off the edge on a narrow screen or with
  large text; it wraps.

### 0.1.6 (code 8) · 13 Dec 2026

Release: `driver-v0.1.6+8` at `ede8f8e`

- **Track:** Production (India). **Status:** live on Google Play 13 Dec 2026 (Play Console: the production track's
  latest release, Active). Bundle built 13 Dec 2026, `dist/tamiltaxi-driver-0.1.6-8.aab` (upload key, 65.5 MB). No new
  permissions or plugins. **Data safety:** add date of birth and the
  vehicle's make, year and fuel to Personal info › Other info before sending it for review
  ([play-store/driver.md](play-store/driver.md)). The API it needs (vehicle make, year, fuel and date of birth) is on
  staging since 13 Dec (`a6f7f24`).
- **Built from** `ede8f8e` (`kDriverAppVersion` 0.1.6).
- **Release notes:** "Sign-up is now two short steps: about you, then your vehicle, with its make and model from a
  list, the year, the fuel and the colour. Account › Vehicle shows your vehicle, RC and insurance in one place, where
  you can fix details or change vehicle. Already signed up? The app asks once for anything missing. Notifications show
  Tamil Taxi's car and pin, and the High demand label sits on the busiest spot when you zoom in."

- **Sign-up in two steps (needs the API from 13 Dec 2026):** D-06 "About you" asks name, date of birth (from a date
  picker, 18 or older), gender, city, emergency contact and UPI; then D-06b "Your vehicle" (new, step 4 of 4) asks
  the make and model from a list for the vehicle type (searchable, with Other), the year from a list, the fuel as
  chips (Petrol + CNG, Petrol + LPG and Hybrid where the type has them), the colour as swatches with Other, and the
  number plate, spaced as it's typed (`TN 38 DS 4313`). Riders see "Maruti Suzuki Wagon R".
- **Gender "Other":** the third choice reads "Other" instead of "Prefer not to say" (same stored value).
- **Account › Vehicle (D-25):** an overview of the vehicle (plate, make and model, year, fuel, colour, with "To add"
  where something is missing), the RC and insurance status, and Change vehicle. Edit vehicle (D-25b) fixes the
  details; a new plate asks first, takes the driver offline and asks for the new vehicle's RC.
- **Fix · Notification icon from the current logo:** the status bar and notifications (pushes, location sharing, ride
  requests) show the logo's car and pin in white instead of the old "தமிழ் Taxi" lettering.
- **Fix · "High demand" label on the right spot:** zoomed in, where the demand hex gives way to its smaller busy hexes, the
  label now sits on the busiest of them instead of floating where the big hex's top edge was.
- **Asked once on Home (D-14g):** drivers who signed up before 0.1.6 get one "Add a few details" sheet for what's
  missing (date of birth, make, year, fuel), never during a ride request or a job. Add now opens the form (D-25c);
  Later closes it for good, and the details stay in Account › Vehicle.

### 0.1.5 (code 7) · 13 Dec 2026

Release: `driver-v0.1.5+7` at `ea418fb`

- **Track:** Production (India). **Status:** live at 100% on Google Play 13 Dec 2026 (Play Console). Bundle built 13
  Dec 2026, `dist/tamiltaxi-driver-0.1.5-7.aab` (upload key, 65.0 MB). No new permissions (the SMS autofill uses Google's SMS User Consent, which needs
  none); Data safety unchanged. The API it needs (`GET /app-config` `apps`) is on staging since 13 Dec.
- **Built from** `ea418fb` (app code as at `4a4f1b8`; `kDriverAppVersion` 0.1.5).
- **Release notes:** "Replies from support show on your tickets in Help & support, and their notification opens it.
  If WhatsApp can't deliver your login code, it comes by SMS and fills in with one tap. And when an update is needed,
  the app tells you and opens Google Play."

- **Login codes by SMS, as the backup:** codes still come on WhatsApp (D-03 "WhatsApp number", D-03b "OTP on
  WhatsApp", filled in from WhatsApp as before). When WhatsApp can't take a code and it comes by SMS instead, Android
  asks "Allow Tamil Taxi Driver to read this message?" and one tap fills the code and signs in (Google's SMS User
  Consent, no SMS permission; new plugin `packages/tamiltaxi_sms_otp` next to `tamiltaxi_whatsapp_otp`). The privacy
  text names StartMessaging for those SMS next to WATX (dated 13 December 2026).
- **Support's replies:** My tickets (Account › Help & support) shows support's message under a ticket ("Reply: …")
  and in full when it is opened ("Reply from Tamil Taxi"). Tapping the reply's notification opens Help & support (not
  during a job). Older versions get the notification but don't show the reply on the ticket.
- **Update needed (S-18):** when this version is older than the driver app's minimum (admin Settings › Apps), the
  app shows only "Tamil Taxi Driver needs to be updated" with the logo, the version on the phone and **Update now**
  (opens the Google Play listing), checked at start-up. The version is read from the installed build, so it can't
  drift. Versions before this one can't show the screen and keep working.

### 0.1.4 (code 6) · 14 Nov 2026

Release: `driver-v0.1.4+6` at `63888a0`

- **Track:** Production (India). **Status:** live on Google Play (the owner confirmed it on 13 Dec 2026). Bundle built
  14 Nov 2026, `dist/tamiltaxi-driver-0.1.4-6.aab` (upload key, 64.9 MB). No new permissions or plugins since 0.1.3; Data safety unchanged.
- **Built from** `63888a0`.
- **Release notes:** "Maps in Google's own look, with a darker route that is easier to see on every trip. A cleaner
  demand map when you zoom in. Add an area searches from the first letter. Tamil Taxi stays free for drivers: the
  old plan screens are gone from the app."

- Add an area (Go To) searches from the first letter, a second after you stop typing, like the rider app; no more
  "Keep typing to search".
- Fix · Home map: zoomed in, a busy area's small hexagons replace the big one instead of sitting on top of it, so
  the demand map is a clean honeycomb (the two outlines no longer cross).
- Trip maps (to the pickup, the ride, deliveries, the Meter's route): the route is a dark, slightly thicker line,
  easier to see on the map.
- A new map look on every map: warm sand-coloured land, highways in a soft coral with their road numbers, and
  landmarks shown (the airport, railway and bus stations, hospitals, temples, parks). Was a plain grey map.
- Fix · Maps that frame their places above a panel (the Surge and High demand areas map) frame them against the panel's
  final height, not the height it had a moment before.
- No driver plans in the app: the Plan tab, Choose a plan, UPI Autopay, "Payment failed" and the plan states on Home
  (grace, expired, paused) are removed, along with the plan prices on Choose vehicle and the "Plan & Autopay" help
  topic. Plans were already switched off, so drivers see no change.
- No Auto Priority: an auto driver's Rate card shows Auto and Parcels, and Services says "Passengers, in town" for
  auto rides.
- Maps use Google's own look (blue-grey main roads, white side streets, yellow highway shields, Google's place icons),
  like the rider app. Replaces the warm sand map from earlier in this release. The Google logo is hidden under the
  panels or below the screen's edge.

### 0.1.3 (code 5) · 10 Nov 2026

Release: `driver-v0.1.3+5` at `fba9a6b`

- **Track:** Production (India). **Status:** live on Google Play 10 Nov 2026, replaced by 0.1.4 on 14 Nov (Play
  Console). Bundle built 10 Nov 2026, `dist/tamiltaxi-driver-0.1.3-5.aab` (upload key, 65.2 MB). No new permissions since 0.1.2, and the Data safety answers already
  cover the Meter (precise location, earnings per trip). Upload the new store screenshots with it.
- **Built from** `fba9a6b`.
- **Release notes:** "New Meter: for a passenger picked up off the app, the GPS meter counts the fare at the app's
  rates, even without internet, and shows your UPI QR at the end. New drivers can use the app while their documents
  are checked; Go online opens once approved. Choose your city at sign-up. Surge and High demand chips show where to
  go, with directions. A cleaner Home map, and Go offline asks first."

- Meter: a new **Meter** tab next to Home (and a Meter button on the Home map) for a passenger picked up off the app.
  Start meter takes the driver offline and counts the distance by GPS, with no internet needed; the fare is the app's
  own for that distance at the driver's rates (autos: the government fare, and the night fare at night). It keeps
  counting with the screen off and carries on if the app is closed; End trip shows the fare, its lines and the UPI QR
  with the amount. The running meter shows where the trip started (a small map with the way driven, and the address)
  so the passenger can check it. Meter trips count in Earnings (marked "Meter"); with no internet they are kept on
  the phone and sent once online.
- Before approval: after the OTP and the vehicle and details steps, new drivers land on Home and can use the app
  (Meter, Earnings, Rate card, Account). A banner that can't be closed says what is left ("Verify your documents to
  go online · 3 left" → Verify now; "Documents under review"; "1 document needs a new upload") and Go online stays
  locked until an admin approves them. The approval says "You're approved! Go online to get requests."
- Account: Documents and Vehicle details are one item, **Vehicle & documents** (the vehicle with Edit on top of the
  documents).
- Fix · Sign-up step 3: **City** is a dropdown of our cities with the one nearest the phone picked to start with; the driver
  can choose another, and it is saved as their city. (It always said Virudhunagar: the first city on the server.)
  Needs the API from Staging › 10 Nov (second), deployed.
- Fix · Maps: zone and demand labels on Home, the pins on Surge / High demand areas and the "location lost" mark stay on
  their place while the map is dragged, instead of trailing behind it and catching up after. A tap on a pin still
  shows its area.
- Home map: zones look cleaner. A thin 1 px hexagon edge (was 3 px) with a light tint; busy areas are coral like the
  demand hexes (were brown), pickup points a lighter blue. Zone names show when zoomed out to the city too (short:
  "Airport", "Singanallur"), and sit on the zone's top edge instead of covering it or the car. The zone the driver
  is in always gets its label: zones off screen no longer use up the 5 places.
- Home map, zoomed out: labels are smaller and never cover a zone (a label over the zone next to its own is left
  out), the "High demand" label sits on its area's top edge instead of in the middle, and a phone set to large text
  makes them only a little bigger. Zones in view get their labels: ones off screen no longer take the places.
- Surge and High demand: two chips over the Home map show how many areas each has now. Each opens a map of those
  areas with a list, nearest first: the fare ("1.3x fare · ends in 1 h 54 min"), the distance and directions. With
  no surge it says so and offers the busy areas.
- Fix · Home map: a zone whose top edge is out of view (under the Today card) has its label as high as is still in view,
  inside the zone, instead of hidden under the card.
- Go offline asks first ("Go offline?" with Stay online), so a tap while putting the phone in a pocket doesn't end
  the shift.
- Outstation round trips: the request card says how long the trip is away ("Round trip · 9 h 40 min", days past 24
  hours) instead of "same day", and the fare shows the waiting there and a late return as their own lines. Rate card:
  round trip per km there and back, waiting per hour, allowance per 24 hours (no "km a day").
- Google Play's review sheet (stars and an optional review, without leaving the app) may appear on going offline
  after a day with rides, when no request can come in under it. Google decides whether it shows: only on installs from
  Play, and only a few times a year per person.

### 0.1.2 (code 4) · 4 Nov 2026

Release: `driver-v0.1.2+4` at `d4d3a5f`

- **Track:** Production (India). **Status:** live on Google Play, released 4 Nov 2026 1:28 PM; 19,543 supported
  devices. Bundle `dist/tamiltaxi-driver-0.1.2-4.aab` (upload key, about 64 MB, down from 102.6 MB without the Didit
  SDK). The Closed testing (Alpha) track was paused the same day. The first upload, code 3
  (`d84e246`), lost 426 devices on Play's review screen: without the SDK the camera permission made a back camera
  required. Code 4 declares the camera optional again; code 3 is never released. Before sending it for review, update the driver's **Data safety** form (no
  ID-check scans or selfie, no microphone; see play-store/driver.md).
- **Built from** `d4d3a5f`.
- **Release notes:** "Simpler sign-up: upload your driving licence and Aadhaar, and our team checks them with your
  profile photo. No selfie before going online. The Home map now shows surge, busy areas, no-pickup zones and
  pickup points: tap one to see the fare, the hours and directions. A slimmer Home panel leaves more room for the
  map."

- Registration: the identity check is by hand only (Didit is gone). The driver uploads the driving licence and
  Aadhaar, and the profile photo is the face an admin matches to them. The Didit SDK is out of the app (a smaller
  APK, no microphone permission).
- The app sends its version (`x-app-version`, `kDriverAppVersion`), so the server knows it can upload them.
- Fix · Account › Documents counts what it shows (it said "5 of 4 verified" for a driver checked by hand).
- Fix · Maps: towns no longer show as dark grey patches at mid zoom (built-up areas are left out of the map style).
- Talks to the server at `api.tamiltaxi.co.in` instead of the sslip.io address.
- No daily selfie before going online (S-13 and D-09 removed), and no Verified badge on request cards.
- Home map: the admin **zones** live now, outlined and labelled (surge in violet with its multiplier, busy areas, no
  pickups / drops in red, pickup points in blue); a surge for other vehicles isn't shown. **Tap** a zone or a demand
  hex for what it means, when it runs and Directions.
- Home panel is slimmer while online ("You're online" and a small Go offline on one row, then Go To / Stay In), so
  the map has more room.
- Fix · A new profile photo shows "being checked" until an admin approves it, and it can be taken any time (it used to wait
  for the identity check, so a driver approved without one could never add the photo needed to go online).

### 0.1.1 (code 2) · 2 Nov 2026

Release: `driver-v0.1.1+2` at `edacaa4`

- **Track:** Production (India), the first production release (production access granted by 2 Nov 2026).
  **Status:** live on Google Play: sent for review 2 Nov 2026 with managed publishing on, published with the rider
  app, public listing seen 3 Nov 2026
  ([play.google.com](https://play.google.com/store/apps/details?id=com.tamiltaxi.driver)). Bundle
  `dist/tamiltaxi-driver-0.1.1-2.aab` (upload key, all checks passed).
- **Built from** `edacaa4`.
- **Release notes:** "Tamil Taxi Driver is live in Coimbatore: take ride, parcel and house-shifting requests and keep
  100% of every fare. 0% commission, no subscription. New: a permissions check so requests always reach you, Scooty
  parcels up to 20 kg, and auto rates at the Tamil Nadu government fare."
- `09f6669` Fix · D-06 Personal details shows the service city (it was empty for new sign-ups).
- `2b006a6` D-03c Permissions after the OTP and at start-up: precise location, notifications, display over other apps,
  full-screen alerts and no battery limits must all be allowed to continue. Adds the
  `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS` permission (see [driver.md](play-store/driver.md), "Other permissions").
- `7a6adce` Scooter drivers get Scooty parcels (up to 20 kg): Services and the Rate card say so. Truck drivers: no
  parcels in town; Services shows "Big loads" (Packers & Movers and goods to another town).
- `bad701e` Auto rates at the Tamil Nadu government fare in the app; the Rate card and D-23b trip details show no ₹0
  time charge.
- `1840740` Rate card: auto tabs show the government night fare (booked 10 pm to 5 am, 1.5×); D-23b says
  "Night fare" for it.

### 0.1.0 (code 1) · 16 Oct 2026

Release: `driver-v0.1.0+1` at `824a1c1`

- **Track:** Closed testing – Alpha (India). **Status:** available to testers (installed from Play on the test phone
  16 Oct 2026).
- **Built from** `824a1c1`.
- **Release notes:** "First release of Tamil Taxi Driver: get ride, parcel and house-shifting requests in Coimbatore
  and keep 100% of every fare. 0% commission, no subscription."

---

## Website · `apps/web`

The owner's host publishes the website on every push to `main` (see [using.tech.md](tech-docs/using.tech.md) §6e),
so it has no versions: changes wait here until the next push.

### Next push

- Drivers' WhatsApp group page (`/links/drivers-group-wa/`): opens the Coimbatore drivers' group invite by itself, for
  the button in the WhatsApp message inviting drivers (Meta refuses WhatsApp links in buttons).
- Privacy policy dated 31 December 2026: the driver app also checks the location at sign-in, before the code is sent, and
  does not save it.
- Links page (`/links/`) for the Instagram bio: the logo and slogan, then Book a ride and Drive with us (each app
  on Google Play), Visit our website, Contribute and Chat on WhatsApp (with the WhatsApp logo), without the site
  header and footer.
- The GitHub links (header code link, footer, Why it's free, Contributors page) open the repo's new home,
  [Tamil-Taxi/tamiltaxi-v1](https://github.com/Tamil-Taxi/tamiltaxi-v1).
- Contributors page (`/contributors/`): a photo card for each contributor, the volunteer roles (developers, DevOps,
  designers, testers, translators, outreach, support, legal), how to join, and "Apply to contribute", which opens the
  "Contribute to Tamil Taxi" Google Form. The home hero's Google Play badge and text links are now three large tiles:
  Rider app and Driver app (to each Google Play listing) and Contribute, stacked on phones. A Contribute band lower on
  the home page, a Contribute link in the top bar and a Contributors link in the footer.
- The "Coimbatore" badges are gone from the hero and the footer; the top bar still names the city.
- Privacy policy and terms dated 13 December 2026: sign-in codes come on WhatsApp through WATX, or by SMS through
  StartMessaging when WhatsApp can't take them, with the same date and wording on the apps' legal screens.
- `338de20` Home page redesigned after uber.com/in and cumta.tn.gov.in: dark header and hero, service cards with the
  vehicle art, How to ride, Deliver, Safety and Pink Taxi, the Government's vision (the 2026 manifesto's "Tamil Taxi
  app" promise, photo slot empty until the owner supplies an official photo), Drive, FAQ, Get the app, a full footer,
  text size A / A+ / A++, a phone menu, and Organization / FAQPage structured data. Every page says Tamil Taxi is
  independent of the Government of Tamil Nadu.
- `fc65e04` The Clean White logo, as in the apps: in a white header and on a white tile in the footer; new app icons,
  favicon and social preview image (the old "TamilTaxi" wordmark and kolam icons are gone).
- Both apps are live on Google Play: the "Coming soon to Google Play" buttons now say "Get it on Google Play" and open
  each app's listing (`site.onPlayStore`).
- The download buttons are Google's official "Get it on Google Play" badge, and the footer links both apps ("For
  riders" / "For drivers"; it had only the rider app), with Google's trademark line.
- Privacy and terms (dated 4 November 2026), the home page and the FAQ: the driver identity check is done by hand
  (licence and Aadhaar matched to the profile photo); no Didit, no live or daily selfie, no rider Verified badge.

---

## Staging · API and admin on the staging server

Each deploy's backups, checks and rollback images are in [using.tech.md](tech-docs/using.tech.md) §9b. The first
deploys (26–29 Sep 2026: first start, Didit and HTTPS, the first 28 Sep deploy, `DEV_OTP_CODE`, the move to
`/opt/tamiltaxi`) weren't recorded with a commit, so they have no release.

### Next deploy

Staging runs `705bf87` (API and admin) on a t3.small (login codes by SMS only, and only the code sent signs
in; HTTPS by nginx).

### 2 Jan 2027 · API and admin at `705bf87`, popups

Release: `staging-2027-01-02` at `705bf87`

- **Popups (API + admin):** Engage › In-app › New picture can make a popup for the rider or the driver app: a picture with
  one button that opens a link (a WhatsApp group link opens WhatsApp), for chosen cities and, for drivers, approved or
  waiting drivers. The apps show them from rider 0.1.7 and driver 0.1.10. Migration `popups`.

### 1 Jan 2027 (second) · API and admin at `1bc2949`, search any driver to assign

Release: `staging-2027-01-01.2` at `1bc2949`

- **Search any driver to assign (API + admin):** the trip page's driver list has a search by name, phone or plate. It finds
  drivers however far away, offline or (for a trip booked for later) on another trip now, and says why one can't be assigned.

### 1 Jan 2027 · API and admin at `5c69a6b`, assign a driver by hand

Release: `staging-2027-01-01` at `5c69a6b`

- **Assign a driver by hand (API + admin):** on a searching or scheduled trip's page, **Assign** gives the trip to a driver
  staff agreed it with by phone, without a request; offline drivers too. A trip booked for later goes straight to them
  when it starts (30 min before the pickup); if they can't take it, other drivers are asked and the trip is flagged.
- **Bike night fare in Settings (admin):** 1.33 can be typed, and the hint says what it does.

### 31 Dec 2026 (third) · API at `13f7f7f`, Bike and Scooty at ₹15 a km

Release: `staging-2026-12-31.3` at `13f7f7f`

- **Bike and Scooty fares (API):** rides and parcels ₹15 a km, at least ₹50; from 10 pm to 6 am ₹20 a km, at least ₹60, in every city (the
  bike taxi drivers' own rate card). Before: ₹11, ₹7, ₹8 and ₹10 a km by distance, × 1.4 from 11 pm;
  parcels about ₹5 a km from ₹30.

### 31 Dec 2026 (second) · API at `ef18b41`, no login codes for new drivers outside our cities

Release: `staging-2026-12-31.2` at `ef18b41`

- **No login codes for new drivers outside our cities (API):** `POST /auth/otp` takes the driver app's position (from 0.1.9)
  and refuses it further than 15 km from every service area. Older apps send no position and work as before.

### 31 Dec 2026 · API at `c5a1c46`, drivers come back online by themselves

Release: `staging-2026-12-31` at `c5a1c46`

- **Fix · Drivers come back online by themselves (API):** a driver with no GPS for 10 minutes is taken offline, and the app was
  told so, which stopped its GPS for good. Now the app isn't told: when GPS or signal returns, the driver is online again
  without a tap, in every app version. An app closed by the phone still opens offline.

### 28 Dec 2026 (second) · API and admin at `f3b2f76`, ride requests on the driver page

Release: `staging-2026-12-28.2` at `f3b2f76`

- **Ride requests on the driver page (API, admin):** Drivers › a driver › Trips counts the requests they were sent, accepted,
  completed, cancelled, declined, ignored, closed, passed on and skipped, for today, 7 days, 30 days or all time (kept since
  11 Dec); each figure filters the list under it.

### 28 Dec 2026 · API and admin at `972761c`, Bike and Scooty fares by distance, who got this ride by batch

Release: `staging-2026-12-28` at `972761c`

- **Bike and Scooty fares by distance (API, admin):** ₹1 + ₹11 a km to 2 km, ₹7 to 7 km, ₹8 to 15 km, then ₹10; 1.4× at night
  (11 pm to 6 am); waiting at most ₹20. City › Fares edits each stretch, Settings › Pricing & surge the night fare.
  The Bike and Scooty city rates set on 27 Dec were deleted in all 5 cities, so every city charges these.
- **Replaced driver photos and documents are deleted (API):** the old profile photo once the new one is approved, a rejected
  or re-taken photo at once, and an old document when a new one is uploaded or the plate changes. Files replaced before
  this deploy stay in storage.
- **Who got this ride, batch by batch (API, admin):** the trip page groups the drivers asked under each search batch, with its
  radius, how many drivers were free, why some were left out, how its requests ended, who was asked again and who took it
  first. Trips searched before this deploy show how many were left out, not why. Migration `20261228120000_search_left_out`.

### 27 Dec 2026 (fifth) · admin at `54ee622`, a map on every trip page

Release: `staging-2026-12-27.5` at `54ee622`

- **Map on every trip page (admin):** the Route card of a trip that hasn't finished shows its pickup, drop and quoted route on
  a map, and the driver's live position (every 10 s) while they are on it.

### 27 Dec 2026 (fourth) · admin at `6d1e6b8`, Live map stays where you leave it

Release: `staging-2026-12-27.4` at `6d1e6b8`

- **Fix · Live map stays where you leave it (admin):** after picking a driver, trip or rider from the list, every 10 s refresh
  moved and zoomed the map back to it; now it moves once per click.

### 27 Dec 2026 (third) · API at `3169c3c`, fewer paid Google route calls

Release: `staging-2026-12-27.3` at `3169c3c`

- **Fix · Fewer paid Google route calls (API):** a route only drawn on a map uses the fare route when there is one, else
  Google's cheaper route call, and the same question asked twice at once is one call. Works for the apps already
  installed; fares are unchanged.

### 27 Dec 2026 · API and admin at `a8d06d7`, WhatsApp greeting to approved drivers

Release: `staging-2026-12-27.2` at `a8d06d7`

- **WhatsApp greeting to approved drivers (API and admin):** a driver who is approved gets one Tamil WhatsApp message with
  a picture and a button to the drivers' channel. On or off in Engage › Automations. Login codes stay on SMS. Migration
  `20261227080000_driver_approved_message`.

### 27 Dec 2026 · API and admin at `4dd3a43`, car owners and smaller cab trips

Release: `staging-2026-12-27` at `4dd3a43`

- **Bigger cabs take smaller cabs' trips (API):** Mini trips go to Minis, Sedans and SUVs, Sedan trips to Sedans and
  SUVs, at the booked cab's fare. The badge that says which cab was booked is in the driver app 0.1.7;
  on 0.1.6 these trips come without it. Drivers can switch these trips off (`PUT /drivers/me/services/miniTrips` and `sedanTrips`).
- **Pushes to the staff app (API):** staff phones with the internal app Tamil Taxi Team (`apps/team` 0.1.0) hear about
  drivers ready to review, new support tickets and SOS (migration `20261226160000_staff_app`).
- **Car owners (API):** sign-in and endpoints for the new app Tamil Taxi Operator (`apps/operator` 0.1.0): a car owner invites drivers by phone
  number and, once a driver accepts, sees their car, trips, fares, documents' dates and live location, never the
  passenger (migration `20261226190000_operators`). Drivers accept in the driver app 0.1.7.
- **Two drivers, one car (API and admin):** two drivers of the same car owner can be registered with one number plate;
  only one can be online with it at a time. Drivers › Vehicles lists both.

Backup, rollback images and checks: [using.tech.md](tech-docs/using.tech.md) §9b.

### 26 Dec 2026 (second) · API and admin at `0bf3764`, campaigns to drivers

Release: `staging-2026-12-26.2` at `0bf3764`

- **Campaigns to drivers (API + admin):** Engage › Campaigns has a "Send to" switch, Rider app or Driver app; the
  list, overview and history show which app each one went to (migration `20261226100000_campaign_app`).

Backup, rollback images and checks: [using.tech.md](tech-docs/using.tech.md) §9b.

### 26 Dec 2026 · API at `2d63c98`, cab fares by the km

Release: `staging-2026-12-26` at `2d63c98`

- **Cab fares by the km only (API):** Mini ₹26, Sedan ₹30, SUV ₹60 a km, no base fare or time charge; minimum fares,
  waiting, rental and outstation prices stay.

Backup, rollback image and checks: [using.tech.md](tech-docs/using.tech.md) §9b.

### 18 Dec 2026 · admin at `bd435e9`, last location in map view

Release: `staging-2026-12-18` at `bd435e9`

- **Last location in map view (admin):** the rider and driver pages show the person's last seen location as an embedded
  Google Map pin (110 m radius wash for riders, halo pin for drivers) with the timestamp and an "Open map" link instead
  of raw `lat, lng` coordinates.

Backup, rollback image and checks: [using.tech.md](tech-docs/using.tech.md) §9b.

### 15 Dec 2026 (second) · API and admin at `2a4f2b1`, Analytics shows growth

Release: `staging-2026-12-15.2` at `2a4f2b1`

- **Analytics shows growth (API + admin):** the page opens on **Today**, hour by hour, and the period can be
  Yesterday, the last 7, 30 or 90 days, this month, last month or picked dates. It leads with new riders and new
  drivers against the same time before (today against yesterday by this time) and how many use each app in all, with
  the growth. The Sign-ins list is gone.

Backup, rollback images and checks: [using.tech.md](tech-docs/using.tech.md) §9b.

### 15 Dec 2026 · API and admin at `0822824`, admin Analytics

Release: `staging-2026-12-15` at `0822824`

- **Analytics (API + admin):** a new Analytics page under Overview for the last 7, 30 or 90 days: rider and driver
  sign-ins and new people per day, how far new riders and drivers get (from signing in to a completed trip), trips,
  fares, active riders and drivers, and a day-by-day table. A Sign-ins tab lists who signed in to each app and when.
  Staff need the new "See analytics" permission. Every sign-in is kept from this deploy on (migration
  `20261215210000_sign_ins`, which also fills in each account's first and latest sign-in so far).

Backup, rollback images and checks: [using.tech.md](tech-docs/using.tech.md) §9b.

### 14 Dec 2026 (second) · API at `482a40f`, server on a t3.small

Release: `staging-2026-12-14.2` at `482a40f`

- **Cars nearby, cheaper:** "cars nearby" on the rider's maps is shared by riders in the same area for 5 s (the cars
  can be up to 5 s old), and the driver search reads drivers in one go. It was the server's biggest CPU cost.
- **A faster server type:** staging moved from a t3a.small to a t3.small, which does the API's work in about 25% less
  CPU (load test 14 Dec 2026). About a minute offline during the switch.

Backup, rollback image and checks: [using.tech.md](tech-docs/using.tech.md) §9b.

### 14 Dec 2026 · HTTPS by nginx instead of Caddy

Release: `staging-2026-12-14.1` at `7a3acbc`

- **Room for more open apps:** the server's HTTPS front door is now nginx (certificates from Let's Encrypt, renewed by
  certbot) instead of Caddy. It holds about 2.5× less memory per open app connection, the first limit of one server.
  Same addresses and certificates' names; nothing changes in the apps.

Backup, rollback and checks: [using.tech.md](tech-docs/using.tech.md) §9b.

### 13 Dec 2026 (tenth) · setting: only the code sent signs in

Release: `staging-2026-12-13.10` at `52f83df`

- **Sign-in codes:** a phone signs in only with the code sent to it by SMS, a server setting with no new code.
  Google Play's review numbers keep their own fixed code. If the SMS can't be sent, the app now says so, so keep
  the SMS balance topped up.

Backup and checks: [using.tech.md](tech-docs/using.tech.md) §9b.

### 13 Dec 2026 (ninth) · API and admin at `52f83df`

Release: `staging-2026-12-13.9` at `52f83df`

- **"3 min away" without Google (API):** the vehicle list's ETAs on Choose a ride (P-10) come from learned speed or
  the estimate instead of Google, setting `useRoadEtaQuotes` (off). About half the Google cost of a fare search;
  dispatch still ranks drivers by Google's road ETA, so who gets the ride doesn't change.
- Admin: Settings › Driver ETA › **Road ETA on Choose a ride** turns Google back on for the vehicle list's ETAs.
- Admin build: staging builds pass `REQUIRE_MAP_IDS=1` and stop at once if the Google Maps key or a Map ID is
  missing, so a deploy can't silently drop the admin maps' style, city boundaries and Places switch again.

Backup, rollback images and checks: [using.tech.md](tech-docs/using.tech.md) §9b.

### 13 Dec 2026 (eighth) · setting: login codes by SMS only

Release: `staging-2026-12-13.8` at `ed8df2f`

- **Login codes by SMS:** every sign-in code now comes by SMS (StartMessaging) instead of WhatsApp, a server setting
  (WhatsApp's key turned off), no new code. The installed apps fill an SMS code in with one tap (rider 0.1.4, driver
  0.1.5 and later), but their sign-in screens still say "WhatsApp number" and "OTP on WhatsApp".

Backup and checks: [using.tech.md](tech-docs/using.tech.md) §9b.

### 13 Dec 2026 (seventh) · admin at `ed8df2f`, rebuilt with the Map IDs

Release: `staging-2026-12-13.7` at `ed8df2f`

- **Admin maps look as before again:** the sixth deploy's admin was built without the two Google Map IDs, so every
  admin map (Live map, Heatmap, city Zones) fell back to the built-in style, with no city boundary and no Places
  switch. Same code, rebuilt with them; the deploy steps now check the Map IDs in the build, not only the Maps key.

Backup, rollback image and checks: [using.tech.md](tech-docs/using.tech.md) §9b.

### 13 Dec 2026 (sixth) · API and admin at `ed8df2f`

Release: `staging-2026-12-13.6` at `ed8df2f`

- API: `GET /admin/drivers/:id/earnings?period=today|week|month`, a driver's earnings as their app shows them, for the
  admin driver page's Earnings tab.
- Admin: All drivers, Riders and All accounts show only a phone's last 4 digits, with an eye button on the hovered
  row for the full number; the drivers list shows initials instead of photos (no storage reads for a list page).
- Admin: the driver page in tabs (Overview, Trips, Documents, Earnings, Activity) as in the approved mockup: Driver and
  Vehicle cards with label-and-value rows and an Edit button each, the vehicle's picture, and the driver's earnings.

Backup, rollback images and checks: [using.tech.md](tech-docs/using.tech.md) §9b.

### 13 Dec 2026 (fifth) · API at `a6cca1f`

- **Driver map follows the driver (API):** the demand map, zones and suggested busy area are for the city the
  driver's GPS last placed them in (within 12 hours), not only their home city: a Coimbatore driver working in
  Chennai saw Coimbatore's busy areas ("Podanur, 419 km"). Works with the installed apps.
- API only (admin unchanged). Checked: healthy, `/health` 200 on both API names, `/v1/demand/hotspots` 200, no
  errors. Full record in [using.tech.md](tech-docs/using.tech.md) §9b.

### 13 Dec 2026 (fourth) · API and admin at `a6f7f24`

- **Vehicles for the admin panel (API):** a driver's page gets the vehicle they drive and the ones they drove
  before; a new vehicles list (search by plate, make, model or name; filter by type, fuel, driven or not); support
  can fix a driver's make, year, fuel, gender and date of birth.
- **Make and model together for riders (API):** a vehicle saved with its make (driver app 0.1.6) shows riders and
  the drivers list as "Maruti Suzuki Wagon R", not just "Wagon R".
- **Driver and vehicle apart on the driver page (admin):** a Driver card (phone, email, gender, date of birth with the
  age, works on, city, UPI, identity check, last location) and a Vehicle card (plate, make and model, type, year,
  fuel and colour, RC and insurance with their dates, the owner, Packers & Movers for trucks, and the vehicles they
  drove before). More › Edit details also fixes the make, year, fuel, gender and date of birth.
- **Drivers › Vehicles (admin, new):** every vehicle on record, searchable by plate, make, model or driver; tabs for
  All, Being driven and Nobody driving, filters for fuel and type. Vehicles from before driver app 0.1.6 show "Not
  given" for year and fuel until their driver adds them.
- **Gender "Other" (admin):** the third gender shows as "Other" (as the driver app asks it), not "Prefer not to say".
- No migration. Checked: both healthy, `/health` 200 on both API names, the new vehicles list and the drivers list
  401 without a token, admin `/login` 200 and `/drivers/vehicles` to sign-in when signed out, users, trips and
  drivers as before, no errors. Full record in [using.tech.md](tech-docs/using.tech.md) §9b.

### 13 Dec 2026 (third) · API at `63966ae`

- **Number plates in one form (API):** a plate is stored as `TN 38 DS 4313` (Bharat series `22 BH 1234 AA`) however
  it's typed, with or without spaces, dashes or capitals, so the drivers list reads the same everywhere and one plate
  typed two ways counts as taken. A plate that isn't a valid Indian plate gets "Enter a valid number plate, like TN 38
  DS 4313"; Bharat-series plates, refused before, are accepted. A migration rewrites the plates already saved (one
  that would clash with another driver's stays as typed).
- **Vehicles kept apart from drivers (API):** each vehicle is its own record (type, make, model, year, fuel, colour,
  plate) with an owner, and a driver points to the one they drive now. A new plate is another vehicle: the one left
  behind stays on record, and a plate nobody drives any more (a sold bike) can be registered by its next driver.
  Sign-up and profile edits also take make, year, fuel (as on the RC, bi-fuel Petrol + CNG / Petrol + LPG and hybrid
  too) and the driver's date of birth (18 or older; set once, then through support), for driver app 0.1.6. A
  migration copies every driver's vehicle into a record. Deleting an account clears the date of birth and lets the
  vehicle go. Apps already installed work as before.
- API only (admin unchanged). The migrations rewrote the plates and made a vehicle record for each of the 33
  drivers (3 deleted accounts left out). Checked: healthy, `/health` 200 on both API names, every active driver's
  plate in the standard form with a matching vehicle, users and trips as before, no errors. Full record in
  [using.tech.md](tech-docs/using.tech.md) §9b.

### 13 Dec 2026 (second) · admin at `fea4cf8`

- **Settings in tabs by use case (admin):** Fares & fees, Dispatch, Trips, Drivers, Safety & support and Apps, each
  its own page using the whole window. Each section shows its explanation beside its fields (two or three columns);
  the mixed sections are split (Surge / Peak & night fares, Search & offers / Driver ETA, Arrival & drop / Driver not
  moving / Long trips). "Rides for later: search from" (`scheduledDispatchLeadMin`) gets a place under Dispatch (it
  was under "Other"). Find a setting searches every tab; leaving a page with unsaved edits asks first; old
  `?section=` links open the right tab.
- Admin only, no API change. Checked: healthy, `/login` 200, every Settings tab and an old `?section=` link redirect
  to sign-in when signed out, no errors. Full record in [using.tech.md](tech-docs/using.tech.md) §9b.

### 13 Dec 2026 · API and admin at `90480cc`

- **App versions (API):** new settings `passengerLatestVersion` / `passengerMinVersion` / `passengerStoreUrl` and the
  same for the driver (no minimum by default). `GET /app-config` sends each app its `apps.<app>.minVersion` and
  `storeUrl`; apps from rider 0.1.4 / driver 0.1.5 older than the minimum show "needs to be updated".
- **Settings › Apps (admin):** a new tab next to Settings with a card per app (icon, package, Google Play link):
  latest version on Google Play, minimum version and the Play link, with what the minimum does. A minimum newer than
  the latest version, or one without a latest version, is refused. These keys no longer show on the main Settings page.
- No migration (the new settings use their defaults until saved). Checked: both healthy, `/health` 200 on both API
  names, admin `/login` 200, `GET /v1/app-config` sends `apps` with no minimum, users and trips kept, no errors.
  Full record in [using.tech.md](tech-docs/using.tech.md) §9b.

### 12 Dec 2026 · moved to a new AWS account

No code change: API at `466a028` and admin at `1210272` on a new server in a new AWS account, same IP
(65.0.233.253), names and data; full record in [using.tech.md](tech-docs/using.tech.md) §9b.

- Down about 2 minutes. Database and Redis copied at the switch (every table matched); the IP moved with it, so the
  apps and DNS needed no change.
- The server is a t3a.small (same size as before, cheaper); ports 3000–3001 (plain HTTP) are closed; nightly
  database backups to S3 are live; deleted drivers' KYC files can now be removed from S3.
- Checked: `/health` 200 on both API names, admin `/login` 200, a review-number sign-in works, push on, no errors.

### 12 Dec 2026 · API at `466a028`

Release: `staging-2026-12-12` at `466a028`

- No migration; slim release, backup `/opt/tamiltaxi/backups/20261212-466a028`; full record in
  [using.tech.md](tech-docs/using.tech.md) §9b. Admin unchanged at `1210272`.
- **Sign-ins at a launch rush (API):** the pause on wrong codes now needs more than 50 wrong codes in 10 min that
  are also more than half of all codes checked (was any 50 wrong codes, so a busy launch hour with a few typos could
  pause every sign-in for 10 min); per-IP limits on sign-in raised to 50 code requests and 100 checks per 15 min
  (was 10 and 20: mobile carriers put many phones behind one address). Per-phone limits unchanged.
- Checked: API healthy, `/health` 200 on both API names, admin `/login` 200, `POST /auth/otp` with an unknown `app`
  400, users and trips kept, no errors in the logs. No sign-in code was sent and no trips were booked.

### 11 Dec 2026 · API and admin at `1210272`

Release: `staging-2026-12-11` at `1210272`

- Migrations `20261211120000_dispatch_log` and `20261211120100_sos_handoffs` applied at start; slim release, backup
  `/opt/tamiltaxi/backups/20261211-1210272`; full record in [using.tech.md](tech-docs/using.tech.md) §9b.
- **Service cities in a fixed order (API):** `GET /cities` lists the active cities oldest first (was no set order,
  so Virudhunagar came first). The apps start a map at the first city until they know where the phone is, so the
  rider app's Home no longer opens on Virudhunagar and then slides to the rider.
- **Who got this ride (API + admin):** dispatch now keeps every search round and every driver a trip was offered to,
  with how it ended (accepted, declined, no answer, released, closed, skipped), in the database; the admin trip page
  shows it in a **Who got this ride** card with the wait for a driver. Migration `20261211120000_dispatch_log`.
  Trips booked before the deploy have no log.
- **Offer a ride by hand (API + admin):** a searching trip's page lists the drivers near the pickup (free, on a trip,
  offline, already offered, declined) with a Call link and **Offer this ride**, which sends that driver the normal
  request with their name on it in the log (the list for staff who may see drivers, the offer for staff with trips
  changes; audit logged). A ride for women drivers only is never offered to a man.
- **SOS live link and hand-offs (API + admin):** each open SOS shows the trip's live link to copy or send on WhatsApp,
  and **Handed to…** records who staff passed it to (112, the police station, a family contact, other) with a note,
  their name and the time. Recording one acknowledges an open SOS. Migration `20261211120100_sos_handoffs`. Staff who
  may only view SOS no longer see Acknowledge / Resolve buttons the API would refuse.
- Checked: both healthy, `/health` 200 on both API names, admin `/login` 200, the new admin routes 401 without a
  token, trips and users kept, no errors in the logs. No trips were booked.

### 9 Dec 2026 · API at `b09d890`

Release: `staging-2026-12-09` at `b09d890`

- No migration; slim release, backup `/opt/tamiltaxi/backups/20261209-b09d890`; full record in
  [using.tech.md](tech-docs/using.tech.md) §9b. `WATX_API_KEY` added back to the server, `JWT_EXPIRES_IN` 365d.
- **Login codes on WhatsApp again, SMS as the backup (API):** sign-in codes for both apps go on WhatsApp through
  WATX (templates `login_otp_passenger` / `login_otp_driver`, as before 3 Dec), which is what the installed apps
  (rider 0.1.3, driver 0.1.4) say and fill in from. When WATX refuses the message or can't be reached, the same code
  goes by SMS through StartMessaging. Needs `WATX_API_KEY` on the server (`STARTMESSAGING_API_KEY` stays, for the
  backup); `POST /auth/otp` uses `app` again to pick the template.
- **Sign-ins in the apps last a year (API):** rider and driver tokens are signed for `JWT_EXPIRES_IN`, now 365 days
  (was 30), so people aren't sent back to the login screen, and a paid code, every month. Admin panel sign-ins stay at
  30 days. Tokens issued before the deploy keep their 30 days; the next sign-in lasts a year.
- Admin unchanged at `6778f14`. Checked with the owner's rider sign-in: the code came on WhatsApp and signed in.
  StartMessaging's balance is ₹0, so the SMS backup fails until it is topped up.

### 7 Dec 2026 · admin at `6778f14`

Release: `staging-2026-12-07.5` at `6778f14`

- **Live map by city (admin):** the city picker (All cities too) now filters as well as moving the map: the dots,
  counts and Drivers / Trips / Riders / Surge lists show only that city's (in its service area or nearest to it).
  Before, a Chennai rider was listed while Coimbatore was picked. The page opens on the city with the most drivers
  and trips online.
- Admin only; the API stays at `c02bea0`. Full record in [using.tech.md](tech-docs/using.tech.md) §9b.

### 7 Dec 2026 · admin at `5d0e4cd`

Release: `staging-2026-12-07.4` at `5d0e4cd`

- **Heatmap by city (admin):** the page uses the full window width and has a city picker (All cities too) that moves
  the map to the city's service area and counts only that city: totals, colours, legend, Top 10 and the hour chart.
  It opens on the busiest city instead of a view over every city where the hexagons were too small to see. The legend
  no longer covers Google's logo; the map and sidebar fill the window height.
- Admin only; the API stays at `c02bea0`. Full record in [using.tech.md](tech-docs/using.tech.md) §9b.

### 7 Dec 2026 · API and admin at `c02bea0`

Release: `staging-2026-12-07.3` at `c02bea0`

- **Riders on the Live map (API):** `GET /admin/live/riders?minutes=` (1 to 1,440, default 60; needs `riders.view`)
  lists riders whose app map was open lately, newest first, with where it pointed (~110 m) and when. Each rider pin
  also goes into a Redis sorted set `riders:seen` (kept 24 h, a rider removed with the account).
- **Live map redesign (admin):** the page uses the full window width; picking a city moves the map to it (fits its
  service area; the locate button next to it fits it again). Riders whose app was open lately show as blue dots
  with when they were seen (on hover and in a Riders tab), with a 15 min / 1 h / 6 h / 24 h window, for staff who may
  see riders. A summary card (online, free, on a trip, searching, active trips, riders) and the legend sit on the
  map; the sidebar is one full-height card with tabs Drivers · Trips · Riders · Surge, linked to the map both ways.
- No migration. Backup `/opt/tamiltaxi/backups/20261207-c02bea0`; `riders:seen` backfilled once from the last day's
  rider pins; full record in [using.tech.md](tech-docs/using.tech.md) §9b.

### 7 Dec 2026 · API and admin at `2c54ad0`

Release: `staging-2026-12-07.2` at `2c54ad0`

- **Resolve a ticket with a message:** in SOS & support › Support, choosing Resolved asks for a message to the rider
  or driver (optional). It goes to their phone as a notification ("Resolved: App problem", Account channel) and is
  kept on the ticket: the Support list shows it under the ticket, and the apps from the next release show it in My
  tickets. API: `PATCH /admin/tickets/:id` takes `message` (≤ 1,000 characters), kept as `SupportTicket.reply`
  (migration `20261207090000_support_ticket_reply`); domain event `support.ticket-replied`.
- Migration applied at start (a new empty column; the 10 resolved tickets kept). Backup
  `/opt/tamiltaxi/backups/20261207-2c54ad0`; full record in [using.tech.md](tech-docs/using.tech.md) §9b.

### 7 Dec 2026 · API at `2b1a21e`

Release: `staging-2026-12-07` at `2b1a21e`

- **Quiet drivers go offline:** a driver who left the app online and stopped sending GPS (app killed, phone off, no
  signal) is taken offline after 10 minutes, unless they are on a trip. If their app was only out of reach, its next
  location puts them back online by itself. Drivers › Online now, the dashboard and driver badges now match the Live
  map within a few minutes, instead of counting drivers who went quiet days ago.
- **Going online needs a service area within reach:** drivers more than 15 km (the widest search radius) from every
  service area can't go online; the app shows "Tamil Taxi isn't running here yet. You can go online within 15 km of a
  city we serve".
- API only (the admin is unchanged at `07a733d`), no migration. The first sweep took one driver offline (no GPS for
  2 days); online drivers then matched the Live map. Backup `/opt/tamiltaxi/backups/20261207-2b1a21e`; full record in
  [using.tech.md](tech-docs/using.tech.md) §9b.

### 6 Dec 2026 · API and admin at `07a733d`

Release: `staging-2026-12-06` at `07a733d`

- Admin panel sign-in by **email and password** instead of a phone code; a phone code never gives admin access.
  Owners add staff with an email and password and reset them in Team › Staff ("Can't sign in yet" marks admins
  without one); each admin changes their own from the account menu › Email & password. The audit log never stores a
  password.
- API: `POST /auth/admin/login`, `PUT /admin/me/login`, email / password on the Team staff routes; `POST /auth/verify`
  refuses `app: admin`. Migration `20261206090000_admin_email_login` (new `AdminLogin` table). `npm run admin:login`
  sets a sign-in on the server (the first owner's, or a forgotten one).
- Migration `20261206090000_admin_email_login` applied at start; the owner's sign-in set with `admin:login`. Backup
  `/opt/tamiltaxi/backups/20261206-07a733d`; full record in [using.tech.md](tech-docs/using.tech.md) §9b.

### 3 Dec 2026 · API and admin at `62f7136`

Release: `staging-2026-12-03` at `62f7136`

- Migration `20261203120000_remove_welcome_messages` applied at start (the table was empty). Backup
  `/opt/tamiltaxi/backups/20261203-62f7136`; full record in [using.tech.md](tech-docs/using.tech.md) §9b.
- **Login codes by SMS (API):** sign-in codes for both apps and the admin panel go by SMS through StartMessaging
  ("Your verification code is 123456. Valid for 5 minutes.") instead of WhatsApp. Needs `STARTMESSAGING_API_KEY` on
  the server; `WATX_OTP_TEMPLATE_PASSENGER` / `WATX_OTP_TEMPLATE_DRIVER` are gone. Apps up to rider 0.1.3 and driver
  0.1.4 still say "OTP on WhatsApp" until their next release.
- **WATX removed (API, admin):** no WhatsApp welcome messages: Engage › Automations keeps only the push reminders,
  Engage's overview loses the WhatsApp welcomes tile and History its WhatsApp filter. Migration
  `20261203120000_remove_welcome_messages` drops the `WelcomeMessage` table and the `welcome*` settings;
  `WATX_API_KEY` is no longer read.

### 14 Nov 2026 · API and admin at `63888a0`

Release: `staging-2026-11-14` at `63888a0`

- Deployed before the rider 0.1.3 and driver 0.1.4 uploads, which search places from the first letter. Migrations
  `20261113180000_remove_driver_plans` and `20261113190000_remove_auto_priority` applied at start. Backup
  `/opt/tamiltaxi/backups/20261114-63888a0`; full record in [using.tech.md](tech-docs/using.tech.md) §9b.
- **No driver plans in the admin (admin):** Setup › Driver plans (Plans and Payments) is gone, with the Paid driver
  plans, Free trial and Grace period settings, the plan column in driver lists, the Subscriptions and Payments cards
  on a driver's page, the dashboard's Driver plans tile and the payments CSV export. The Finance permission is now
  "Cancellation fees".
- **No driver plans in the API (API):** the `subscriptions` module is gone (`GET /plans`, `/subscriptions/*`), with
  `GET` / `PATCH /admin/plans`, `GET /admin/payments`, the payments CSV, the dashboard's plan revenue and
  `driverPlansEnabled` in `GET /app-config`. Registration no longer creates a free-trial row and going online no
  longer checks a plan. The driver-approved push always says "Go online to start earning"; "Plan & Autopay" is no
  longer a driver help topic. **Migration** `20261113180000_remove_driver_plans` drops the `Plan`, `Subscription`
  and `Payment` tables (every driver's trial row) and the `driverPlansEnabled` / `trialDays` / `graceDays`
  settings. Installed driver apps (up to 0.1.3) already hide plans; their `/subscriptions/me` call on Home now gets
  a 404, which they ignore.
- **No Auto Priority in the admin (admin):** the Auto Priority vehicle is gone from vehicle lists and filters, the
  per-city fares, surge vehicles, map colours and the auto night-fare hint.
- **No Auto Priority in the API (API):** `POST /fares/quote` lists Bike, Scooty, Auto, Mini, Sedan and SUV; booking
  `AUTO_PRIORITY` is refused (400), and dispatch ranks every trip in a batch by ETA alone (no priority head start).
  **Migration** `20261113190000_remove_auto_priority` turns its trips into Auto trips (fares kept), drops it from
  "Book any" lists and surge zones (a surge for it alone becomes an Auto surge), deletes its per-city fares and
  removes the enum value. Installed rider apps show the API's quotes, so they stop offering it at once.
- **Other towns in the drop search (API):** `GET /places/autocomplete` with the pickup (`lat` / `lng`, sent by the
  rider app's "Where are you going?" drop field) no longer stops at the city's edge: results lean towards the pickup,
  so Ooty or Palakkad are listed from Coimbatore and the app's "Book outstation instead?" sheet opens for them, like
  Rapido. Searches without the pickup (the pickup field, place pickers, the admin map) stay inside one city.
  Installed rider apps get it at once.
- **Place search from the first letter (API):** `GET /places/autocomplete` answers from one character (it was four);
  only blank text looks nothing up. Installed apps still wait for four letters until their next release.

### 12 Nov 2026 (second) · API and admin at `5ec22ea`

Release: `staging-2026-11-12.2` at `5ec22ea`

- **Popular places (API):** public `GET /v1/places/popular?lat&lng` returns the city's pickup points near a point,
  nearest first, for the rider app's Home. With it, Coimbatore's starting pickup points (25: the airport, railway
  stations, bus stands, malls, big hospitals and landmarks) to add with `seed:zones coimbatore`.
- **Picture sizes in the admin (admin):** Engage › In-app shows the size to make beside Splash screen (1080 × 2400 px)
  and Home banners (1200 × 600 px). "New picture" says "Make it …", marks where the app's × sits on a banner preview,
  and checks the chosen file: "the right size", or a warning when another shape will be cut or a small picture may
  look blurry.
- **Coimbatore's popular places (data):** `seed:zones coimbatore` added 25 pickup points (with `d252fd4`'s
  "Coimbatore Airport"), so the rider app's Home has popular places in Coimbatore.

### 12 Nov 2026 · API and admin at `b897034`

Release: `staging-2026-11-12` at `b897034`

- **Riders list without unfinished sign-ups (API + admin):** Riders shows only people who finished signing up (entered
  their name, or booked a ride). Accounts that verified their phone but never entered a name, and deleted accounts,
  move behind a new **Sign-up** filter (Signed up · Unfinished sign-ups · Deleted accounts). The Dashboard's Riders
  count matches. A deleted account's name reads "Name removed" instead of "No name yet".

### 10 Nov 2026 (fifth) · admin at `292f6bf`

Release: `staging-2026-11-10.5` at `292f6bf`

Admin only.

- **Zones tab in full screen:** clicking a zone's label on the map now scrolls the list beside it to that zone (it
  did nothing in the map's full screen).

### 10 Nov 2026 (fourth) · admin at `2a830e6`

Release: `staging-2026-11-10.4` at `2a830e6`

Admin only.

- **Zones tab, search and map ↔ list:** a search box over the zone list (part of a name or a kind). Clicking a
  zone's label on the map scrolls the list to it; clicking a zone in the list moves the map to it. The picked zone is
  highlighted in both for a moment. Made for big cities like Chennai (100 zones).

### 10 Nov 2026 (third) · API at `059559b`

Release: `staging-2026-11-10.3` at `059559b`

API only, no migration; Chennai's zones were added as data.

- **Place search stays in the rider's city:** suggestions come from the city the pickup is in, else the one around
  the rider's last map pin, else the nearest city. Before, the search box covered every city at once, so a second
  city far away (Chennai) would have brought in the towns between (Salem, Trichy…) for a Coimbatore rider.
- **Driver pushes about one zone go to drivers near it:** busy-zone nudges and a Surge now over one zone skip
  drivers whose last GPS fix is more than 15 km (the dispatch reach) beyond the zone; drivers with no known position
  still get them. In a big city, a busy zone in Tambaram no longer pings drivers in Ennore. A Surge now over the
  whole city still tells all its drivers.
- **Big service areas save:** the API reads request bodies up to 512 KB (was 100 KB), so a city's service area of up
  to 20,000 hexes can be saved from the admin. Before, a big metro over ~5,600 hexes (about 4,100 km²) failed.
- **Chennai's starting zones:** 100 zones from OpenStreetMap (`seed:zones chennai`): pickup points at the airport,
  Central, Egmore, CMBT, Kilambakkam, other railway stations, bus stands and 31 metro stations; demand areas at IT
  parks, shopping streets and malls, crowded areas and big hospitals. No surge or no-service zones. Admins edit them
  on the city's Zones tab.

### 10 Nov 2026 (second) · API at `92ab7ee`

Release: `staging-2026-11-10.2` at `92ab7ee`

API only, no database change.

- **Drivers choose their city at sign-up:** `POST /drivers` and `PATCH /drivers/me` take `cityId` (an active service
  city, else 400 "Choose one of our cities"; on an edit only checked when it changes). Needed by the next driver
  app, which sends it.

### 10 Nov 2026 · API at `cd32cf6`

Release: `staging-2026-11-10` at `cd32cf6`

API only, with a database change (migration `20261110120000_meter_trips`).

- **Meter trips:** `POST /drivers/me/meter-trips` stores a trip measured with the driver app's meter (D-42) for a
  passenger picked up off the app, once per phone id (a resend is not counted twice); Earnings count them (total,
  rides, chart) and list them as meter trips. Commission saved stays on booked trips only.

### 9 Nov 2026 (third) · API and admin at `619c322`

Release: `staging-2026-11-09.3` at `619c322`

API and admin, with database changes (migrations `20261109120000_welcome_messages` and
`20261109140000_reminder_messages`; the second one adds the three reminder messages sent so far).

- **New Engage area in the admin:** one Engage item with Overview (the week's numbers, what is running, the latest
  messages), Automations, Campaigns, In-app (announcements, splash and Home banners) and History (every message that
  went out). Old links redirect.
- **Reminder messages, picked at random:** admins add as many wordings as they like for each reminder (Didn't book in
  town or outstation, Usual trip), with the rider's name, the place, the usual time or vehicle filled in. Each reminder
  picks one at random, and each wording shows how many it sent and how many riders booked after it. The messages sent
  so far are kept as the first ones.
- **No reminder for a trip that can't be booked:** a rider checking fares from a place with no service (e.g. Ooty) no
  longer gets a "Didn't book" push.
- **WhatsApp welcome messages:** one WhatsApp message per person when a rider finishes sign-up, someone registers as
  a driver, or a driver is approved. Each is switched on separately under Engage › Automations and stays off until its
  template is approved in WATX; Send test to my WhatsApp checks a template first.

### 9 Nov 2026 (second) · API and admin at `d3db661`

Release: `staging-2026-11-09.2` at `d3db661`

API and admin (no database change).

- **Driver and rider pages kept apart:** no "Driver profile / Account & rides as rider" tabs. The driver page shows
  only driving (its last location is the GPS); the rider page shows only riding: no Driver profile card, no driver
  location, no driver changes in its History. Riders now also lists drivers who booked a ride, with only their rides;
  All accounts opens a driver on their driver page. Notes are still shared between the two pages.

### 9 Nov 2026 · API and admin at `3896d94`

Release: `staging-2026-11-09` at `3896d94`

API and admin (no database change).

- **Last location with the time** on the admin user page (rider and driver) and the driver page: a driver's newest
  GPS fix, also after going offline, and a rider's map pin (their phone's location on Home unless they moved the
  pin, to about 110 m), each with an "Open map" link. Kept 30 days from the last update and deleted with the
  account. Recording starts with this deploy: no earlier locations exist.

### 5 Nov 2026 (second) · API and admin at `320e1df`

Release: `staging-2026-11-05.2` at `320e1df`

API and admin (no database change).

- **Outstation round trips priced by time** (like Red Taxi): both ways' km at the round-trip rate, the waiting there
  by the hour (Mini ₹90, Sedan ₹100, SUV ₹130) and the driver allowance per 24 hours away. No more 250 km a day:
  Pollachi and back the same morning is about ₹1,190 for a Mini instead of ₹3,050. A round trip without a return
  time comes straight back; coming back more than 30 min late adds the time at the end. Trips booked before keep
  their price.
- **Admin › City › Rentals & more:** Outstation has "Waiting ₹/hour" instead of "Round trip, km a day", and a round
  trip example under the table.

### 5 Nov 2026 · API at `e5f3f14`

Release: `staging-2026-11-05` at `e5f3f14`

API only (no database change).

- **Live surge is harder to fake:** only riders with a finished ride or delivery count as demand, never a driver's
  own account; a booking the rider cancels within a minute, before any driver took it, is taken back out; and
  drivers who went offline in the demand window still count as free drivers, so logging off together doesn't raise
  fares.

### 4 Nov 2026 (fifth) · API and admin at `cf87969`

Release: `staging-2026-11-04.5` at `cf87969`

API and admin (no database change).

- **Zones can use finer hexagons** than their city: Hexagon size in the zone editor (City size ~1 km, Fine ~400 m,
  Finest ~150 m across), so a zone can leave out streets it shouldn't cover. Fares, no-service rules, pickup points
  and the driver map match each zone at its own size. Zone stats in res 9 cities (Tiruppur) count again.

### 4 Nov 2026 (fourth) · API at `6fcc5bc`

Release: `staging-2026-11-04.4` at `6fcc5bc`

API only (no database change).

- Driver map (`/demand/hotspots`) is cut to the **driver's home city**, read from their Bearer token (a Coimbatore
  driver saw Tiruppur's service area and zones): hotspots, zones and the service-area outline carry a `cityId`.
  No token, or no home city yet: every city, as before. Works with the driver app already on Play.

### 4 Nov 2026 (third) · API at `9ac9221`

Release: `staging-2026-11-04.3` at `9ac9221`

API only (no database change).

- A blocked or deleted account's session gets **401** `ACCOUNT_BLOCKED` (was 403), so the apps sign out and show the
  welcome screen instead of retrying for ever ("Could not load your documents"); signing in again says the
  account is blocked. Works with the apps already on Play (they drop a session on 401).

### 4 Nov 2026 (second) · API and admin at `e28e30a`

Release: `staging-2026-11-04.2` at `e28e30a`

API (database change: migration `20261104120000_remove_didit`) and admin.

- **Didit removed:** identities are checked only by hand (the driver's licence and Aadhaar, verified by an admin, with
  the approved profile photo as the matching face). Gone: the Didit sessions, webhook and face match, the
  `manualIdentityCheck` setting, the **daily selfie** before going online (`dailySelfieCheckEnabled`,
  `POST /drivers/me/selfie-check`) and the riders' **Verified** badge (riders have no identity check; drivers' request
  cards no longer show one).
- The migration drops the Didit sessions table, the drivers' reference selfies, photo match scores and selfie-check
  times, and resets riders' identity status. `GET /kyc/me` stays for apps up to 0.1.1 (`isEnabled: false`).
- Admin: no Didit card, session or console link; a driver's page says whether the identity check is asked of them
  (apps from 0.1.2). The Approvals bucket "Identity in review" is now **Waiting for the photo** (licence and Aadhaar
  verified, profile photo to approve or still to come). Settings lose the daily selfie and "check by hand" switches;
  riders lose the Verified badge and filter.
- Admin Heatmap: no more "Something went wrong" when cities use different hex sizes (Tiruppur is res 9, the others
  res 8): `cellsOutline` outlines each resolution on its own (H3 can't merge them).
- API: the driver map (`GET /v1/demand/hotspots`) also lists the admin **zones live now** (`zones`: surge with its
  multiplier and vehicles, demand, no service, pickup points with the meeting spot, hours and end time, outline).

### 4 Nov 2026 · API and admin on tamiltaxi.co.in (settings only, code at `3dd117c`)

Release: `staging-2026-11-04` at `3dd117c`

Server settings, no code or database change.

- The API is at `https://api.tamiltaxi.co.in` and the admin at `https://admin.tamiltaxi.co.in`. The sslip.io names
  keep working: the apps up to 0.1.1 call `api.65-0-233-253.sslip.io`.
- Live trip share links now open on `admin.tamiltaxi.co.in`.

### 3 Nov 2026 (seventh) · API and admin at `3dd117c`

Release: `staging-2026-11-03.7` at `3dd117c`

API and admin (no database change).

- `5bc697b` `4f7a44b` Identity check by hand: the selfie is gone; it is the driving licence and Aadhaar, verified by an
  admin, with the profile photo approved as the matching face (it is also the daily-selfie face).
- Documents to review: one **Review** dialog per driver shows each upload large, with the driver's photo and name
  beside the licence and Aadhaar, Verify (valid-until date where one is printed) or Reject with one-tap reasons, then
  the next one; new profile photos are reviewed there too. Fixes "Unknown document" when verifying a licence or
  Aadhaar. The licence and Aadhaar are listed under Documents to review, not Identity in review.
- Drivers get a push only for a rejection, or once everything is approved (no "Photo received", no push per verified
  document).

### 3 Nov 2026 (sixth) · API and admin at `9fef08c`

Release: `staging-2026-11-03.6` at `9fef08c`

API and admin. Migration `20261103120000_manual_identity` (the SELFIE document type, `Driver.appVersion`) applied on
start.

- `e4989a9` `652faf8` Identity check by hand: drivers can upload their driving licence, Aadhaar and a selfie for an
  admin to verify in Documents, instead of Didit. Settings › Driver approval › **Check identity by hand** switches it
  on; driver apps from 0.1.2 also switch to it by themselves when Didit can't be used (no credits, down), so Didit never
  stops a sign-up. Drivers on older apps can't upload these: by hand they are approved on RC + insurance. A verified
  selfie is the daily-selfie face and, if there is none, the profile photo.
- Every profile photo now waits for an admin in Drivers › Approvals › Photos (no automatic face match).
- The daily selfie lets the driver through when Didit is down or out of credits.

### 3 Nov 2026 (fifth) · admin at `8b0a9b8`

Release: `staging-2026-11-03.5` at `8b0a9b8`

Admin only (no API or database change).

- `8b0a9b8` Zones and Service area tabs: full screen keeps the side content: the zone list, or the zone form while
  editing, on the left; the Save service area card and the help on the right. The map keeps its view, and Esc returns to
  the page.

### 3 Nov 2026 (fourth) · admin at `78b18a3`

Release: `staging-2026-11-03.4` at `78b18a3`

Admin only (no API or database change).

- `78b18a3` Maps: a **Places** switch (the editors' Layers menu, a button on the Heatmap) hides Google's places such as shops,
  hospitals and temples; the browser remembers the choice for every map. It appears once the second Map ID is set
  (`NEXT_PUBLIC_GOOGLE_MAP_ID_NO_PLACES`).

### 3 Nov 2026 (third) · admin at `e3a2cfe`

Release: `staging-2026-11-03.3` at `e3a2cfe`

Admin only (no API or database change).

- `e3a2cfe` City boundary: only the line now; the white tint inside the city washed the map out. The admin maps take Google's
  own default look, like Google Maps (coloured roads, water, parks and places), at the owner's request: the Cloud map
  style is just `{ "variant": "light" }` (`cloud-map-style.json`).

### 3 Nov 2026 (second) · admin at `52f4be2`

Release: `staging-2026-11-03.2` at `52f4be2`

Admin only (no API or database change).

- `52f4be2` City boundary switched on: the admin is built with the Map ID (`tamiltaxi-admin`, style
  `tamiltaxi-ui-map-layer` with the Locality layer), so the maps take the grey look from that Google Cloud style and
  outline each city's limits.
- Maps that fit themselves to a few hexagons (the Heatmap with little data) stop at zoom 14 instead of zooming to
  street level.

### 3 Nov 2026 · API and admin at `24340fe`

Release: `staging-2026-11-03` at `24340fe`

Migration `20261102120000_city_place_id` applied on start; both cities (Coimbatore, and Tiruppur, inactive) got their
place ID at start-up.

- `91db3bd` `24340fe` City boundary: the admin maps (city page, Heatmap, Live map, Dashboard, Travel speeds) outline
  each city's limits by default with Google's own boundary, like Google Maps, with a "City boundary" switch in the
  editors' Layers menu. The API looks up each city's Google place ID (when a city is made or renamed, and at start-up
  for the others). The outline appears once the admin is built with a Map ID (`NEXT_PUBLIC_GOOGLE_MAP_ID`); until then
  the maps look as before.

### 2 Nov 2026 (third) · admin at `8b0f6c8`

Release: `staging-2026-11-02.3` at `8b0f6c8`

Admin only (no API or database change).

- `8b0f6c8` Zones tab: the zone list moves to the left of the map and scrolls on its own: the column is exactly the
  map's height, the list has a thin scrollbar that stays visible and a fade while more zones are below, and the page and
  the map stay put. While a zone is edited its form takes the column and scrolls on its own; the list comes back on save
  or cancel.

### 2 Nov 2026 (second) · admin at `106f5b3`

Release: `staging-2026-11-02.2` at `106f5b3`

Admin only (no API or database change).

- `106f5b3` Zones tab: every zone in the list can be reached: the list grows with the page (it used to scroll inside a
  box the map's height with no visible scrollbar, hiding zones past the fourth) while the map stays in view beside it;
  Edit on a zone far down brings the edit form into view. Replaced by the next deploy: only the list scrolls now.

### 2 Nov 2026 · admin at `d1aadde`

Release: `staging-2026-11-02` at `d1aadde`

Admin only (no API or database change).

- `599e779` Maps easier to read: each zone kind has its own colour (surge red, high demand violet, pickup point cyan, no
  service dark slate) and every zone one solid edge; zones outside their hours fade and ended ones are only an edge; on
  the Zones tab, the heatmap and the live map the service area is a slate edge instead of a coral or grey hexagon grid,
  so roads and names show through; the Service area tab's coral is lighter with a solid edge. The zone colour picker is
  gone (the kind decides the colour).
- `d1aadde` Heatmap legend: no more "1–0 … 0–0" bands when a range has little or no data ("None in this range" instead),
  and each swatch matches the hexagons it stands for (one trip in total is the darkest colour, as on the map).

### 1 Nov 2026 (fourth) · admin at `2fb594b`

Release: `staging-2026-11-01.4` at `2fb594b`

Admin only (no API or database change).

- `2fb594b` Team: picking a city-limited person's cities scales to hundreds of cities: a search over city and state names,
  results grouped by state with "Pick all", the picked ones as removable chips and a count; the Staff table shows the
  first three cities and "+N more".

### 1 Nov 2026 (third) · API and admin at `56f879c`

Release: `staging-2026-11-01.3` at `56f879c`

Migration `staff_roles` applied on start; the one support admin (Arun Kumar) got the Support role.

- `9ca420b` Zones tab: the map and the zone list share one height (the list scrolls beside the map instead of stretching the
  map's card with an empty band), a wider list on large screens, and a surge's vehicles in short ("All except Auto,
  Auto Priority, Parcel on Auto").
- `56f879c` **Team** (Setup › Team, migration `staff_roles`): staff added by phone (no sign-in needed first) and **custom
  roles** that say what each kind of staff may view or change per area (trips, drivers and documents, riders, support
  and SOS, cities and zones, engage, plans and payments, settings, system), plus CSV exports, deleting accounts and
  "only their own cities". The API checks every admin request; sidebar and pages follow at once. Current support and
  city admins move to the ready-made roles Support and City admin. Owners only.

### 1 Nov 2026 (second) · API and admin at `6e7fdc4`

Release: `staging-2026-11-01.2` at `6e7fdc4`

Migrations `document_expiry`, `admin_levels`, `driver_city`, `zone_rules`, `zone_nudges` and `zone_meeting_point`
applied on start. The backups folder is mounted read-only into the API (`BACKUP_DIR=/backups`). No staging driver
had a trip to take a home city from, so all 14 get one when they next go online.

- `384065a` Admin **Missed rides** (Trips › Missed rides): riders who got no driver (none found, or they gave up while
  searching), by hour, vehicle and area, with the riders to call back; a **Missed today** tile on the Dashboard;
  `GET /admin/missed`. The heatmap's unmet layer now counts the same trips (it used to count every cancellation).
- `f533ae5` Driver documents get a **valid-until date** when an admin verifies them (migration `document_expiry`): the driver
  is reminded 30 and 7 days before; the day after, the document is rejected and the driver goes offline until the
  renewed one is verified. Admin: Documents › Expiring soon, "Change date", a dashboard count. Existing documents
  have no date until an admin adds one.
- `ff6a30c` Admin **Server health** (System › Server health): CPU, memory, disk, database and Redis, Google Maps calls per
  SKU against the free monthly calls, push sent and failed, the last backup. Counting starts with this deploy.
- `6b1b04f` **Admin levels** (migration `admin_levels`): owners, support admins and city admins (support with assigned cities,
  who set up only those cities). Every current admin stays an owner; people made admin in the panel start as support.
  Owners set it on the person's page under **Access**.
- `1e07eee` City page: the whole window wide, tabs as links, a new **Overview** (bookings, missed share, wait for a driver and
  drivers online, for the city and each zone; `GET /admin/cities/:id/stats`); each zone shows its 7-day numbers.
- `1836ff4` Drivers get a **home city** (migration `driver_city`: filled from each driver's latest trip; new ones get it when
  they first go online in a city; admins change it in the driver's profile). The city page has a **Drivers** tab;
  All drivers has a City column and filter.
- `8161ba9` **Zone rules** (migration `zone_rules`): zones on set days and hours or between two dates, surge for chosen
  vehicles only, no-service zones that stop only pickups or only drops, and **Surge now** (rain or a rush: a surge for
  a few hours that ends by itself and can tell the city's drivers). The apps get only the zones live now.
- `64ee3fa` **Busy-zone nudges** (migration `zone_nudges`): a demand or surge zone can push the city's offline drivers when its
  riders go unserved (2 in 15 minutes, hardly any driver free; daytime, a driver at most once an hour).
- `06a5bbb` Pickup points get a **meeting spot** (migration `zone_meeting_point`): bookings picked up inside show the driver
  "Meet at Gate 2, P1 parking".

### 1 Nov 2026 · API and admin at `96499af`

Release: `staging-2026-11-01` at `96499af`

Migration `scooty_parcel` applied on start. Staging had no city Auto fare rows, so the government rates apply as built.

- `7a6adce` Parcels in town like Porter: `SCOOTY_PARCEL` (Parcel on Scooty, up to 20 kg, scooters with Parcels on;
  migration `20261018060000_scooty_parcel`), no `TRUCK` in parcel quotes, "Book any" or the parcel map, and a truck
  parcel in town is refused. Admin: "Parcel on Scooty" label and map colour. The Play rider 0.1.0 hides the new
  Scooty quote (unknown tier) and stops showing Truck once this is deployed.
- `bad701e` Autos charge the Tamil Nadu government fare (G.O. Ms. No. 366, 27 Oct 2026): Auto ₹50 for 1.8 km, then
  ₹25 a km, no time charge; Auto Priority 1.2× that; Parcel on Auto the same with a ₹55 minimum. A city's own Auto
  rows (admin City › Fares) override these; staging has none.
- `1840740` Autos' night fare: booked 10 pm–5 am IST, the whole fare × 1.5 instead of any peak (settings
  `autoNightMultiplier` / `autoNightStartHour` / `autoNightEndHour`, admin Settings › Pricing & surge; 1.0 = off);
  `night: true` on the fare, `autoNight` on `GET /fares/rate-card`; admin trip page says "Night fare".

### 16 Oct 2026 · API at `824a1c1`

Release: `staging-2026-10-16` at `824a1c1`

Store-review numbers sign in with a fixed code and get no WhatsApp message. Admin unchanged at `74cc68b`.

### 15 Oct 2026 (3) · API and admin at `74cc68b`

Release: `staging-2026-10-15.3` at `74cc68b`

Automations: reminder pushes and festival campaigns for riders (migration `automations`). Admin sidebar in tabs,
Settings in two panes.

### 15 Oct 2026 (2) · API and admin at `a1c3b05`

Release: `staging-2026-10-15.2` at `a1c3b05`

Splash picture and Home banners set from the admin (migration `promos`).

### 15 Oct 2026 · API at `6aad7ba`

Release: `staging-2026-10-15` at `6aad7ba`

Login codes on WhatsApp through WATX. Admin unchanged at `21ed3a6`.

### 10 Oct 2026 · API and admin at `21ed3a6`

Release: `staging-2026-10-10` at `21ed3a6`

Requests go to several drivers at once, one ride OTP per rider (migration `ride_otp`), nearby-car marker ids and the
driver's position in trip reads, no Contribute block, the delivery OTP on PP-09.

### 5 Oct 2026 · API at `c893959`

Release: `staging-2026-10-05` at `c893959`

The 5 Oct flow-audit fixes: account deletion, drivers can book rides as riders (never offered their own trip), a
scheduled trip waits while the rider has one under way, "Received on UPI" is stored on the trip. No migrations.

### 3 Oct 2026 · API and admin at `e108838`

Release: `staging-2026-10-03` at `e108838`

The completed full-repo audit. Migrations `daily_selfie_check`, `trip_photos`, `ticket_attachment` and
`account_deletion`.

### 2 Oct 2026 · API and admin at `c0cf159`

Release: `staging-2026-10-02` at `c0cf159`

Ride tiers (Scooty, Auto Priority, Sedan, SUV), nearby vehicles, cab rentals, outstation and trips booked for later,
goods to another town, house shifting, per-city prices for those services. Migrations `ride_tiers`,
`ride_modes_scheduled`, `house_shifting` and `city_mode_pricing`.

### 1 Oct 2026 (2) · API and admin at `fb74b51`

Release: `staging-2026-10-01.2` at `fb74b51`

Admin screens for people (More menu, notes, history, Remind), Ctrl+K search and the new dashboard. No migrations.

### 1 Oct 2026 · API and admin at `b343de1`

Release: `staging-2026-10-01` at `b343de1`

Admin manual approval and the Approvals queue, regrouped sidebar, faster list views, the admin people API. Migrations
`admin_list_indexes` and `admin_notes`.

### 30 Sep 2026 · API and admin at `e6a91bf`

Release: `staging-2026-09-30` at `e6a91bf`

Parcels on bikes, Go To / Stay In with saved areas, the rider's extra while no driver has taken the trip. No
migrations.

### 29 Sep 2026 · API and admin at `619b77e`

Release: `staging-2026-09-29` at `619b77e`

Driver Home demand chip with area names, D-07 cards and Help, swipe to accept with voice, booking preferences
(migration `driver_booking_prefs`), stacked ride requests.

### 28 Sep 2026 (2) · API and admin at `3cc68cf`

Release: `staging-2026-09-28.2` at `3cc68cf`

The Namma Yatri comparison work: guarded trip transitions, one offer and one trip per driver, server-trusted GPS,
cancel codes and reassign, GPS breadcrumbs, waiting charge, dispatch ranking, share link, server SOS. 11 migrations.
