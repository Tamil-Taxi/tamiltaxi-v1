# System design notes

What we learn about how real-time ride-hailing systems are built, compared with what Tamil Taxi does, and the
optimizations that follow. [using.tech.md](using.tech.md) says what the system **is**; this file says what we
**learned** and what we might **change**, and when.

**How to keep it:** each time we find something (a talk, a blog post, a competitor's app, a load test, a production
problem), add a dated entry to section 3 and put any optimization it suggests in the backlog (section 4) with a trigger.
When a backlog item ships, mark it **Done (date)** and describe the change in `using.tech.md`.

Last updated: 27 Dec 2026 (the "Design Uber with a CTO" video compared; Rust for driver locations weighed again, not yet). Earlier, 14 Dec 2026 (SD-2 done: "cars nearby" shared per hexagon for 5 s, one read per ring; load test again: RAM no longer the limit, the API's core is, at ~1,000 drivers + 2,000 riders on a t3a.small; a t3a.small is ~25% slower than a t3.small for our API, SD-37 added; nginx in place of Caddy: about 68 KB per open socket against Caddy's 170 KB side by side, SD-34 done; the rider app connects only during a trip, riders on Home hold no socket). Earlier, 12 Dec 2026 (the target architecture redrawn: five services from one codebase, auto scaling, queues, CI/CD, monitoring and backups; Rust for the hot services weighed, not yet; SD-36 added; earlier the same day, load test of one t3.small: about 3,600 open connections and 240 bookings a minute, RAM for connections runs out first; SD-34 and SD-35 added, SD-2 measured). Earlier, 11 Dec 2026 (SD-31's server half shipped: every offer and search round stored and shown on the admin trip page; Namma Yatri's ops dashboard compared with our admin: ten admin ideas on the ROADMAP, and SD-31's server half can ship first without an app release; earlier the same day, Namma Yatri's architecture read from its open-source code, SD-28 to SD-32 added). Earlier, 7 Dec 2026 (online drivers whose app went quiet: the online switch needs a server-side liveness check; SD-27 added). Earlier, 10 Nov 2026 (SD-26: driver map payload with Chennai's 100 zones; a big metro as one city: search, zone pushes and body size fixed; SD-24 and SD-25 added; earlier, 9 Nov 2026: domain events for side effects, starting with the WhatsApp welcomes; SD-23 added; earlier, 5 Nov 2026: Red Taxi's outstation pricing compared, round trips now priced by time; live surge guarded against fake demand; SD-20 to SD-22 added; earlier, 10 Oct: offers go to several drivers at once, Rapido style; SD-17 added; earlier, 6 Oct: created from two talks: Uber's real-time map, and the "design Uber" interview answer; ride OTP: decided one code per rider; SD-1, SD-3 and SD-5 done)

---

## 1. Principles

1. **Push, don't poll.** The server sends changes when they happen. Polling is only a fallback while the socket is
   down, plus one catch-up poll after each reconnect.
2. **H3 for anything "near".** Search hexagon rings around a point; never measure distance to every driver.
3. **Catch-up instead of guaranteed delivery.** Socket.IO delivers at most once. After a reconnect the apps re-read
   state over HTTP (trip, open offers, chat), so a missed push costs a few seconds, not a stuck screen.
4. **An honest map.** Live mode shows only real free drivers. No phantom cars, ever. Positions are rounded to about
   55 m and headings to 15°, and a car's marker id changes every hour, so riders can't follow a driver home. Gliding
   only fills the seconds between real fixes; it never invents cars or stretches far past the last fix (40 m).
5. **Cheapest thing that works.** One t3.small runs everything. An optimization waits for a measured need or a
   scaling stage ([COST_AND_SCALING.md](../COST_AND_SCALING.md) §7).

## 2. Real-time channels today

| Data | Path | Rate | Fallback |
|---|---|---|---|
| Driver GPS → server | Socket.IO `driver:location` | every 5 s, or after 20 m moved (at most every 2 s) | HTTP heartbeat every 30 s; up to 500 fixes buffered on the phone and sent in one batch |
| Driver index | Redis set `h3:drv:<kind>:<res-8 cell>` + `driver:alive:<id>` (90 s TTL) | each fix | stale members pruned during searches |
| Driver position → rider (on a trip) | `trip.location` to room `trip:<id>`; the app glides the car between fixes (`VehicleGlide`) | each accepted fix (~5 s) | `driverLocation` in `GET /trips/:id` / `/trips/active` (restore, every poll) |
| Trip status | `trip.updated` / `trip.no_drivers` pushes | on change | rider polls `GET /trips/:id` every 8 s **only while the socket is down**, once after reconnect |
| Offers → driver | `trip.offer` push + FCM (app in background or killed) | on dispatch | `currentOffers` poll every 15 s while the socket is down |
| Free vehicles near a pickup (P-07, P-10, P-12) | `GET /drivers/nearby`, **polled**; hourly marker ids, cars glide ~1.8 s to each new place | every 15 s while shown | keeps the last list |
| Driver demand map | `GET /demand/hotspots`, polled; server cache 60 s | every 2 min | — |
| Surge | `DemandService` every 60 s, res-7 cells, k-ring smoothed | 60 s | — |

Transport facts: the apps use the websocket transport only (no long-polling), so a load balancer needs no sticky
sessions. There is one API process and no Socket.IO Redis adapter yet. One region (ap-south-1, Mumbai).

## 3. Learnings log

### 6 Oct 2026: Uber's real-time map

Source: "The Genius System Behind the Uber App's Real-Time Map" (YouTube, `gHIs0Mdow8M`); background: Uber's RAMEN and
H3 engineering posts.

What Uber does:

- **Polling hurt them.** At one point 80 % of the app's requests were polls. Polls that find nothing are wasted load,
  drain battery, carry header overhead, and slowed cold start because several polls competed before the UI could draw.
- **Push pipeline (RAMEN):** *Fireball* decides **when** to push (listens to events and drops location changes too
  small to matter); the API gateway decides **what** (adds locale, OS and so on to the payload); RAMEN servers decide
  **how** (first SSE, now gRPC both ways, with at-least-once delivery).
- **H3 instead of distance checks:** a point maps to a hexagon; "nearby" is the k-ring (k = 1 → 7 cells). Cost goes
  from O(all drivers) to O(k² + drivers found). Hexagons avoid the corner bias of squares. The same grid serves surge,
  ETA and demand forecasting.
- **Edge servers** near users cut ~100 ms per request on 4G compared with a server 10,000 km away.
- **Smooth markers:** dead reckoning (keep the last speed and direction to predict where the car is now) blended with
  measured fixes by a Kalman filter, so cars glide instead of jumping when fixes are late or sparse.
- **Phantom cars:** people claim Uber shows cars that don't exist to avoid an empty map. Uber denies it.

How Tamil Taxi compares:

| Uber idea | Tamil Taxi | Verdict |
|---|---|---|
| Push instead of polling | Trip status, offers, driver GPS and chat are pushed over Socket.IO; offers also go by FCM. Polling only while the socket is down | **Matches** |
| Polling waste | Two polls remain on purpose: nearby vehicles (15 s) and the demand map (2 min, server-cached) | Fine at this size; nearby needs the cache in SD-2 before launch |
| Fireball (when to push) | The driver app filters (5 s / 20 m); the server forwards every accepted fix to the trip room. `DispatchService` and `NotifierService` decide event pushes | Enough while only the trip's rider watches a driver; see SD-11 |
| Gateway enrichment (what to push) | Pushes carry the full trip JSON; the app needs no follow-up read | Fine |
| At-least-once delivery | Socket.IO is at most once; we catch up over HTTP after reconnects. Trip JSON has no `updatedAt`, so apps order updates by status rank | Gap: SD-4 |
| H3 k-ring search | `DriverLocationService.nearby`: pickup res-8 cell, then ring 1, ring 2 … up to the radius; **stops after the first ring with enough drivers**. Res 7 for surge and demand, res 9/8/7 for learned ETA | **Matches**, including the O(k² + m) cost |
| Edge servers | One EC2 in Mumbai, ~1,000 km from Coimbatore | Not needed: the round trip is small next to 4G latency. Revisit only for far-away cities |
| Dead reckoning + Kalman filter | The rider's driver marker **jumps** to each fix (~5 s apart). Heading comes from the last two points (3 m threshold); the GPS heading the server sends is ignored. Nearby markers jump every 15 s and have no ids | **Biggest gap** then; fixed the same day (SD-1, SD-3, SD-5) |
| Phantom cars | None in live mode. Mock mode (`TT_LIVE_API=false`) shows a fixed demo mix | Keep it so (principle 4) |

Numbers worth keeping:

- Driver GPS costs about 7 Redis round trips per fix on the server. 1,000 online drivers at one fix per 5 s is
  200 fixes/s, about 1,400 Redis ops/s: easy for one Redis. Ingest is not a bottleneck before stage 3.
- `GET /drivers/nearby` runs `nearby()` for 6 vehicle kinds (3 km → up to 5 rings, 61 cells), then 2 Redis calls per
  driver found, one after another, then `lastFix` again for each returned car. Not cached. Every rider on Home calls it
  every 15 s. This is the hottest read path today.

### 6 Oct 2026: the "design Uber" interview answer

Source: "Uber - System Design Interview Question (Ride Sharing Service)" (YouTube, Tech Prep). It is a textbook
design for 100 M daily users, so it shows the shape of the system rather than Uber's real setup.

What it proposes:

- **Scope:** ride request (pickup, drop, nearby drivers, fare estimates), matching, live tracking with ETA, push
  notifications. Needs: scale with regional spikes, 24/7 availability (switching apps costs riders nothing), low
  latency on poor mobile networks.
- **Data:** riders, drivers, vehicles, fares (base + surge multiplier, each estimate stored with an id), rides
  (status requested → accepted → completed / cancelled), payments.
- **REST:** `POST /fares/estimate` → `POST /rides/request {fareId}` → `PUT /rides/:id/accept`, with the user's id from
  the JWT, never from the body.
- **Transport:** long polling (simple, heavy), SSE (server → client only), WebSocket (both ways, the usual choice),
  QUIC / HTTP/3 (faster setup, no head-of-line blocking, copes with packet loss; Uber uses it in production).
- **Driver location flow:** driver WebSocket servers → a location queue → location service → geohash → Redis with
  expiry for inactive drivers. Updates every 10–15 s.
- **Indexing options:** geohash (simple, cells change size with latitude), quadtree (adapts to density, complex),
  H3 (even neighbours, best for k-nearest). The talk picks geohash for simplicity.
- **Ride flow:** the rider's socket server subscribes to a per-rider Kafka topic; the booking goes to a driver
  assignment queue (decouples booking from matching); matching searches the pickup cell, then neighbours; drivers are
  scored; a Redis lock offers the ride to one driver at a time with a 15 s timeout; FCM / APNs for pushes; accept is
  an atomic status change; the rider is told through their topic.
- **Scaling and operations:** Redis Cluster + Sentinel, Postgres read replicas then sharding, socket servers behind
  sticky sessions or TCP load balancing with heartbeats, JWT + role checks, TLS, encryption at rest, Prometheus +
  Grafana, central JSON logs with alerts.

How Tamil Taxi compares:

| Interview design | Tamil Taxi | Verdict |
|---|---|---|
| Fare estimate → book by fare id | `POST /fares/quote` → `POST /trips`. Booking **re-prices on the server** (no quote id): the client can't tamper with the price, but if surge moves between P-10 and booking the rider pays the new price | Fine while surge is off by default; SD-13 when live surge is on |
| Duplicate bookings | Redis `NX` booking lock per passenger + "you already have a trip in progress" (409 `TRIP_IN_PROGRESS`) | **Matches** |
| Assignment queue | Bookings wait in a Redis pending set; a batch runs every `batchWindowMs` (2 s); offer timeouts and re-searches are durable Redis jobs; a Redis lock lets one API instance run a batch | **Matches**, plus batch assignment so two riders never get one driver |
| One driver at a time, 15 s timeout | Since 10 Oct 2026 `offerFanOut` (3) drivers see each request at once, `offerSeconds` = 15 each; a driver may hold up to `maxOpenOffers` (3) requests; accept is a guarded `updateMany` (only one driver's write wins) and `claimBusy` keeps one active trip per driver | **Differs on purpose** (see 10 Oct below); `offerFanOut` 1 matches |
| Driver scoring | Road ETA (cached per hex pair, one Route Matrix call), 7-day offer record, idle time, women-driver preference, booking preferences | Ahead of the textbook |
| Geohash / quadtree / H3 | H3 res 8 sets in Redis (Redis `GEOSEARCH` was used first and removed on 25 Sep 2026) | Already on the better option |
| Location queue + location service | The gateway calls `LocationIngestService` directly (no queue) | Fine at this size; SD-15 when a second consumer or bursts appear |
| GPS every 10–15 s | Every 5 s (20 m moved, at most every 2 s) | Smoother tracking for more uploads; SD-6 slows parked drivers |
| Per-rider Kafka topic | Socket.IO rooms `user:<id>`, `driver:<id>`, `trip:<id>` in one process | Same idea. The Redis adapter (SD-8) is our version of the shared broker |
| WebSocket vs QUIC | Socket.IO, websocket only. Caddy published UDP 443 (HTTP/3); nginx (since 14 Dec 2026) serves HTTP/1.1 and HTTP/2 only, but the apps use `package:http` (`dart:io`, HTTP/1.1 only). Whether the AWS security group lets UDP 443 in is not checked | SD-14 if riders on weak networks see slow calls |
| Sticky sessions, heartbeats | Not needed (websocket-only clients); Socket.IO pings by default; the apps reconnect after 1 s and catch up | **Matches** |
| 24/7 availability | One EC2 runs everything; Redis has AOF on; no Postgres replica, no failover, no automated off-box backup yet | **Gap**, accepted for the pilot; SD-16 before public launch |
| Monitoring and logs | `/health`, `/health/ready`; plain Nest logs on the box; no metrics or alerts | **Gap**: SD-16 |
| JWT + roles, TLS | JWT with `@Roles` guards, sockets checked on connect, TLS at nginx (Caddy until 14 Dec 2026), S3 with SSE | **Matches** |

### 6 Oct 2026: a new ride OTP every trip, or the same one?

Source: a social post claiming Uber makes a new OTP for every ride while Rapido reuses one per rider (Rapido's current
behaviour not checked by us). Its argument: an OTP read out in a crowd can be overheard, and a fixed code can be
replayed later, while a per-ride code dies with the ride.

What the ride OTP really protects: the **right rider gets into the right car** (two people waiting at a mall gate),
the **driver can't start the meter before the rider is in** (fare fraud, fake trips), and the start is **proof the
rider was there** (disputes, safety). Against those, a fixed code's weak point is less the stranger in the crowd (they
would need to be at your next pickup when your car comes) and more that **every driver who ever drove you knows it
for good**. A fixed code is quicker for regulars (no need to open the app with a helmet on), which is the trade-off.

| Question | Tamil Taxi | Verdict |
|---|---|---|
| New code per trip? | Was yes (`randomInt(1000, 10000)` per booking). **Since 6 Oct 2026: one code per rider** (see the decision below) | Owner's choice: speed |
| Can the driver see it? | No: stripped from every driver response and from `trip.updated` to the trip room (`hideOtp`); the public tracking link doesn't carry it | **Good** |
| Guessing | 5 tries a minute per trip, then locked (`TripOtpGuard`, 429 `OTP_LOCKED`); only the assigned driver can try. Guessing ~9,000 codes at that rate takes hours, far longer than any pickup wait | **Good** |
| Valid how long? | Only while the trip waits to start (ride) or to be delivered (parcel, the receiver's code) | **Good** |
| Fixed codes in the repo | `4829` (ride) and `7153` (delivery) exist only in mock mode and tests | Fine |
| Lock screen | The rider's push says "Share OTP 1234 to start"; on a locked phone Android shows it unless the user hides sensitive content. Uber and Ola do the same | No change |

**Decision (6 Oct 2026, owner): one ride OTP per rider, Rapido style.** Speed over security in the trip-start flow:
riders remember their code and needn't look at the phone at the car; overhearing is rare, and when it happens an admin
changes the code (`POST /admin/users/:id/ride-otp`, user page › Ride OTP › Change), which also moves the rider's rides
that haven't started. What we kept from the safer model: drivers still never receive the code from the API, guessing
is still limited to 5 tries a minute, and parcels (the receiver's code) and rides booked for someone else still get a
one-time code, so a rider's own code is never handed to another person. Known cost: every driver who has driven a
rider knows that rider's code. If abuse shows up (trips started without the rider), revisit: a new code per ride, or
a rider-side "new code" button.

### 10 Oct 2026: one driver at a time, or several at once?

Source: the owner's question after reading our dispatch. Uber (and the interview answer above) offers a ride to one
driver at a time; Rapido and Namma Yatri send it to several nearby drivers, and the first to accept gets it.

| | One at a time | Several at once |
|---|---|---|
| Rider's wait | Each ignored offer costs a full `offerSeconds`: 5 drivers who ignore it = 75 s before the next search | The quickest of N drivers answers; an ignored offer costs nothing while others still have it |
| Who gets it | Always the best-ranked driver who says yes | Often the fastest tapper, not always the nearest |
| Drivers | Never tap Accept and lose | Sometimes lose a race (the card closes); more request pushes |
| Ranking | Every offer is answered or ignored | Losing a race must not count as ignored (it doesn't: only declines and timeouts are recorded) |

**Decision (10 Oct 2026, owner): several at once.** `offerFanOut` starts at 3 (a starting value, tune it in admin ›
Settings › Dispatch & ETA, 1–10; 1 = the old behaviour). Supply is sparse at launch, so a fast "yes" from anyone near matters more than giving
the nearest driver first say. The batch assignment still puts each driver first
in only one rider's queue. Revisit when supply is dense: with many drivers close by, one at a time sends the nearest
car and spends fewer driver taps. Gap found: a driver who loses the race sees the card vanish with no reason (SD-17).

### 15 Oct 2026: out-of-city drops and reminder pushes (Rapido, Ola)

Source: the owner's phone. Rapido: a local search for a town beyond the city opens "Book Outstation Instead" with
Continue as Outstation / Change Drop, instead of failing later. Ola: a few minutes after the owner looked up Ooty and
didn't book, a push "Siva, Ooty? Drivers are available. Confirm now to get an Ola Outstation cab right at your
doorstep."; another app pushed "Native Poga Plan Ah? Just tap. Book One-Way Drop!" before a festival.

| | Them | Us (15 Oct 2026) |
|---|---|---|
| Drop beyond the city | Sheet at once on the search screen | Same idea: `OutstationOfferSheet` on P-08 / P-09 (P-10 as a fallback); recents checked with `GET /geo/check` |
| Looked up, didn't book | One push minutes later, named and about the place | `reminder.search` job after `searchReminderDelayMin` (10), only if no trip was booked since the quote |
| Usual trips | Not seen yet | `reminder.routine-scan` every 5 min: the same drop at the same time on ≥ 3 days in 28 → a push 15 min before |
| Festival pushes | Marketing pushes to everyone | Admin › Automations › Campaigns: scheduled topic push that opens Outstation, Rentals, Parcel or Home |
| Not annoying | Unknown | Quiet hours (22:00–08:00 IST), at most 2 reminders a rider a day, one per place a day, own Android channel |

14 Nov 2026: the sheet never opened from typing. P-08's search was limited to the city's rectangle (28 Sep), so
Ooty was never listed; only recents and map pins reached it. The drop search now leans towards the pickup instead of
stopping at the city edge (the pickup field and place pickers stay inside the city).

Learned: reminders only pay off if they are rare and right; we log each one (`Reminder`) and show "booked within an
hour" per kind in the admin, so we can switch off what doesn't convert. Gaps: no in-app opt-out (only the Android
channel, SD-18); campaigns go to every rider, not per city (SD-19).

### 5 Nov 2026: fake demand to make an area surge

Source: the owner's question. Ride apps' surge has a well-known abuse: drivers book from spare phones (or log off
together) so an area looks short of drivers and its fares go up. With 0% commission the whole surge goes to the
driver, so the reason to try it is stronger here than on a commission app.

| | Before | Now (5 Nov 2026) |
|---|---|---|
| Who counts as demand | Every rider who booked in the hex in the window, once each | Riders with a finished ride or delivery, never an account that is also a driver |
| Booked and cancelled at once | Still counted for the whole window | Taken back out: a rider's cancel within 60 s of the search, before any driver took it |
| Drivers logging off together | Fewer free drivers → higher ratio → surge | Drivers heard from in the hex within the window still count as supply, offline or not |
| Hard limits | One count per rider, `surgeMinRequests`, cap `maxMultiplier` (1.5) | Unchanged |

Learned: count only demand that is costly to fake. A finished trip costs a real fare, so it is a much better test of a
real rider than a phone number. Supply should be measured over the same window as demand, so it can't drop out from
under it in a minute. Cost: a driver who really ends their shift still counts for up to `demandWindowMin`, so surge
starts a little later (riders pay less, never more). Brand-new riders still show on the driver map, through its
last-hour bookings. Next: SD-20 to SD-22.

### 5 Nov 2026: Red Taxi's outstation pricing (one way vs round trip)

Source: Red Taxi on the owner's phone (no booking made), from near Pattanam to Pollachi (40 km), Tiruppur (50 km)
and Ooty (111 km), leaving at about 6:20 am.

| | Red Taxi | Us before | Us now (5 Nov 2026) |
|---|---|---|---|
| Leave | now + 15 min, up to 60 days ahead | now, up to 7 days | unchanged |
| Default return | leaving + the drive both ways (Pollachi +1 h 51 m, Ooty +6 h 46 m), within 10 days | the next day, 6 pm | straight back, Red Taxi style |
| One way | both ways charged ("Both up and down amount will be applicable"): GoTaxi ₹1,050 Pollachi, ₹2,583 Ooty | route km (≥ 60) × ₹14 + ₹300: ₹1,140, ~₹1,870 | unchanged |
| Round trip, straight back | only a little over one way: GoTaxi ₹1,216 Pollachi | 250 km × ₹11 + ₹300 = ₹3,050 | 81 km × ₹11 + ₹300 = ₹1,191 |
| Waiting there | ~₹80–145 an hour (GoTaxi Pollachi: ₹1,371 at 3 h 51 m, ₹2,184 at 9 h 50 m, ₹2,520 at 13 h 49 m) | nothing per hour; 250 km a calendar day | ₹90 / 100 / 130 an hour |
| Next morning / 2 days | ₹3,125 / ₹5,325 | 2 / 3 calendar days: ₹6,100 / ₹9,150 | 24-hour blocks: ~₹3,175 / ~₹5,635 |
| SUV-class | much flatter with time, a day-rate shape | per km like the cabs | unchanged shape |

Learned: riders compare the first price they see, and for us that was a 2-day price for a trip they hadn't chosen.
Time is what a round trip costs the driver once the km are paid, so price the wait, not a km allowance nobody
drives; count days in 24-hour blocks so an overnight trip isn't two days. Once time is in the price, a late return
has to be charged at the end (we give 30 min free for ETA error), or riders book the shortest stay. Gaps: Red Taxi
lets riders book 60 days ahead (we allow 7), and their fare breakdown is only shown after "Confirm pickup", so the
exact hourly rule is a fit to their prices, not their formula.

### 9 Nov 2026: side effects as domain events, not service calls

The owner asked for event-driven code (NestJS events guide, docs.nestjs.com/application/events). First use: the
WhatsApp welcomes. Users, drivers and the three approval paths only emit `rider.signed-up`, `driver.registered` and
`driver.approved` (`src/core/events/domain-events.ts`); the WhatsApp module listens. Before, users, drivers and the
notifier each injected the WhatsApp service, so every new side effect touched the module where the thing happened.

Ours today vs a bus: EventEmitter2 is in-process and in memory. Emitting never waits for a listener and a failing
listener is only logged, which is right for "nice to have" effects (a welcome message). But an event emitted just
before a restart is lost, and with two API instances each listener runs only where the event was emitted. That is
fine on one box (Stage 1). Learned: keep the event names and payload classes stable now, so moving to a durable
transport later changes the emitter, not the modules. Next: SD-23 when an effect must not be lost.

### 10 Nov 2026: a big metro (Chennai) as one city

Before adding Chennai the owner asked whether one service area that big breaks anything. Chennai with its suburbs
(Tambaram, Avadi, OMR to Kelambakkam, Sriperumbudur) is about 1,800–2,500 km², or 2,400–3,400 res-8 hexes. The
Coimbatore seed (an 18 km circle) is already 1,261, so Chennai is two to three times that, not a different scale.

What doesn't grow with the city: the service check (one hex looked up in an in-memory set), matching (5 → 15 km from
the pickup, not the whole city), live surge and learned ETA (per hex), and the apps (they get the outline, never the
hex list). Rapido and Ola also run one city per metro with one fare table.

What did grow: everything that treated "the city" as one place. Place search used one rectangle around every city
(with Coimbatore and Chennai, most of Tamil Nadu). Busy-zone nudges and a one-zone Surge now pushed every driver in
the city. And Express's 100 KB body limit stopped a service area over ~5,600 hexes from saving. All three were fixed
the same day: search per city, pushes only to drivers within dispatch reach of the zone, 512 KB bodies. Learned: one
city per metro, with zones for its parts; anything a rider or driver acts on should follow where they are, not the
whole city. Left: SD-24 (zones as big as their city), SD-25 (search follows the phone into another city).

### 7 Dec 2026: drivers "online" for days whose app had stopped

The admin's Drivers › Online now listed three drivers while the Live map showed one. Two of them had sent no GPS for
two days. `Driver.isOnline` was only ever cleared by the driver tapping Offline (or an admin or a document decision),
so a driver whose app was killed, or whose phone died or lost signal, stayed online in the database forever. Dispatch
never offered them rides, because it only uses drivers with a fresh `driver:alive` heartbeat (90 s); the online
counts, badges and the busy-zone nudges (which skip online drivers) used the stale flag. The third driver was really
online, near Veppambaattu outside the Chennai service area: nothing checked where a driver went online.

Learned: an "online" switch set by the client is a promise the client has to keep, and the server has to notice when
it stops. Uber, Ola and Rapido all take a driver offline after a few minutes without location. Our version: a sweep
every 2 minutes takes offline the drivers with no fix for 10 minutes and no trip. The catch is an app that is alive
but out of reach: it may never hear that it went offline, and our app doesn't ask again on reconnect. So the sweep
leaves a mark, and that app's next upload puts the driver back online by itself. Going online is now refused further
than the widest search radius (15 km) from every service area, since dispatch can never reach a driver further out.
Left: SD-27 (tell the driver they went offline).

### 11 Dec 2026: Namma Yatri's architecture, read from its code

Source: Namma Yatri's open-source repos (AGPL-3.0: ideas only, no code): the `nammayatri` monorepo as of 26 Sep 2026
(its `.cursor/docs`, dhall configs and Haskell sources), the Rust `location-tracking-service` and
`notification-service` (Dec 2026), and the 2023 Android `LocationUpdateService.java`. The full write-up with diagrams
is in the git-ignored `docs/private/nammayatri-arch/`.

What they do:

- **Two platforms over Beckn.** The rider side (BAP, `rider-app`) and the driver side (BPP,
  `dynamic-offer-driver-app`) are separate Haskell services with separate schemas, and talk only through Beckn calls
  and callbacks (`search` → `on_search` … `confirm` → `on_confirm`). Search returns fare estimates without asking any
  driver; the driver search starts at `select`. The split is what makes them part of the ONDC network; it isn't there
  for speed.
- **Driver GPS in a Rust service (LTS).** Phones post batches of points (the 2023 app: every ~20 s or 25–30 m, with
  the rates sent by the server). A free driver goes into a Redis GEO key for the current 2-minute bucket
  (`lts:dl:off_ride:loc:{merchant}:{vehicle}:{city}:{bucket}`), and the whole key expires later; "nearby" is a
  `GEOSEARCH` over the last 4 buckets. Stale drivers age out with no clean-up. On-ride points go to a list per driver
  for the final distance, and every point also goes to Kafka.
- **The allocator is its own process**, running repeating jobs from a Redis scheduler (a sorted set plus Streams
  consumer groups). Each batch widens the radius, applies the gates (search still open, a cap on open requests per
  driver, eligibility, wallet, go-home, blocks), ranks by road distance plus 7-day acceptance, cancellation and idle
  time, and notifies N drivers. The settings (`driver_pool_config`) have one row per city × tier × trip distance ×
  area × time band. A driver finishing a ride near the pickup can be offered the next one ("forward batching"). Each
  request sent is a `search_request_for_driver` row with `rendered_at` and `responded_at`.
- **Their own push path for ride requests.** They measured FCM's TP99 at about 0.7 s, with failures and no delivery
  signal (Jan 2024: 6.9 M pushes a day to 57,000 drivers). So a Rust gRPC service keeps a stream open to each driver,
  queues each push in a Redis stream per driver and resends it until the app ACKs. FCM still sends a copy, and the app
  drops the duplicate by id.
- **Redis-first storage.** Writes land in Redis and in 128 Redis streams that drainers replay into Postgres (and
  Kafka); reads go to Redis first, then Postgres. They run in two clouds (AWS and GCP); Postgres is replicated
  between them, Redis is not.
- **Surge is a ClickHouse job** every few minutes per geohash-5 cell (~24 km²). It writes supply ÷ demand and the
  quote acceptance rate to Redis with a TTL, and ignores cells with fewer than 4 searches.
- **The rider's view of the car is polled:** each status call goes rider-app → the BPP's tracking URL → LTS.

How Tamil Taxi compares: we already work their way on ranking (`driver-rank.ts`, which cites their intelligent pool),
the per-driver cap (`maxOpenOffers`), blocks after a cancel (`driver-blocks.service.ts`), durable Redis jobs
(`core/jobs/jobs.service.ts`) and quiet drivers (`quiet-drivers.ts`; their GPS health check pushes and then texts the
driver, which is our SD-27). We are ahead on two things: rider tracking is pushed (`trip.location`), and surge is finer
and fresher (H3 res-7 every 60 s, `geo/demand.service.ts`). We are behind on five: dispatch settings are one global row
(`settings.defaults.ts`), drivers on a trip are never offered the next ride, nothing records whether an offer reached
the phone, GPS rates are fixed in `driver_location.dart`, and the H3 driver sets need stale members pruned during
searches.

Verdict: keep the monolith. The BAP/BPP split, Haskell and NammaDSL, Redis-first writes with drainers, a second
cloud, Kafka with ClickHouse, and a push server of our own each solve problems of 100 M+ rides or of being an ONDC
network. If we join ONDC one day, an adapter module at the edge (their ACL pattern) is enough. Take the small ideas:
SD-28 to SD-32.

### 11 Dec 2026: Namma Yatri's ops dashboard, next to our admin

Source: the dashboard API specs in the same `nammayatri` monorepo (`Backend/app/dashboard/`, and the
`spec/ProviderPlatform` and `spec/RiderPlatform` YAML of the two platforms, about 1,000 endpoints); the dashboard
screens themselves aren't open source. The git-ignored `docs/private/nammayatri-arch/` has the write-up with mockups.

What they do:

- **Every staff request is checked and kept.** Dashboard servers sit in front of the two platforms: a capability
  check (roles bundle capabilities, a per-person DENY wins), operator × city access, an optional scope down to one
  zone or route, then a transaction row with the request (secrets hidden), the response, the error and the driver or
  ride it touched. Fleet owners, operators, police partners and volunteers have their own logins.
- **A ride can be explained afterwards.** `flowDebug` lays out the stages across both sides, every search try and
  every driver quote with its distance to the pickup; `nearby` lists the drivers around a ride, and scheduled
  bookings can be assigned by hand.
- **Pricing changes are staged.** Surge configs move DRAFT → SHADOW (worked out and logged next to the real price,
  never charged) → ACTIVE; fare-policy changes have a dry-run diff and a second approver; a health view shows the
  share of prices surged, the average multiplier and the most-surged areas per city.
- **Support tools:** a test ride request to one driver's phone, a phone number change, SOS hand-off to ERSS (112) and
  an SOP library.

How Tamil Taxi compares: our admin already matches the day-to-day (trips, approvals and documents, live map,
missed rides, campaigns, roles with city scope, an audit row for every change). The gaps: who was offered a ride
lives only in Redis for 15 minutes (`dispatch:<trip>:offers`), so a missed ride can't be explained afterwards; staff
can't steer a ride to a driver; fare and setting changes apply at once with no preview of their effect; an SOS has
no live link or record of who was called; a phone number can't be changed.

Verdict: skip the money, rule-engine and multi-operator parts (no commission, one operator). The ten ideas worth
taking are one ROADMAP item ("Admin ideas from Namma Yatri's dashboard"). The first, a stored offer log shown on the
trip page, is the server half of SD-31 and needs no app release.

### 12 Dec 2026: load test of one t3.small

What we did: a copy of staging on a fresh t3.small (the same images, Postgres, Redis, admin and Caddy with TLS, no
Google key) and a second machine running simulated apps (`scripts/loadtest/`). Simulated drivers keep a socket, send
GPS every 5 s and run whole trips; simulated riders keep a socket, poll nearby cars every 15 s on Home, book, follow the
trip and rate. Steps rise until latency, errors, matching or sockets miss their targets.

| Test | Load | Result |
|---|---|---|
| Open apps | 1,000 drivers + 2,000 riders (3,000 sockets) | Pass: p95 109 ms, API 78% of its core, 193 MB RAM free |
| Open apps | 1,200 + 2,400 (3,600 sockets) | Pass at the edge: p95 220 ms, API 89%, 75 MB RAM free |
| Open apps | 1,350 + 2,700 (4,050 sockets) | Collapse: RAM gone, sockets dropped, p95 4 s, 23% errors |
| GPS only | 1,000 drivers, no riders | API 23% of its core |
| Bookings | 1,000 drivers + 1,000 riders, 240 bookings a minute | Pass: all matched, driver assigned p50 4.3 s, p95 16 s |
| Bookings | the same, 300 a minute | Fail: API 98%, p95 563 ms, assigned p95 32 s |

What we learned:

- **Open connections run out first, in RAM.** Caddy holds about 230 KB per open connection (TLS plus websocket copy
  buffers): 800 MB at 3,600 sockets, more than the API (~60 KB each). The 26 Sep estimate (300–500 drivers) was too
  low; it came from one cheap endpoint.
- **Riders polling nearby cars cost more than drivers' GPS.** A fix costs the API about 1.15 ms of CPU, a nearby call
  about 4 ms. With 2 riders on Home per driver, nearby was ~70% of the API's CPU. SD-2 is the biggest CPU saving.
- **Bookings are not the limit.** A whole ride (quote to rating, with its GPS pushes) costs about 80 ms of API CPU;
  240 a minute is far more than a fleet this size can drive (1,000 drivers, half busy on 25-minute trips, make about
  20 a minute).
- **Past the limit it fails all at once.** When RAM ran out, sockets dropped and every client reconnected together,
  which took down what was left. Nothing sheds load or slows down gracefully today (SD-35).

In trips: with 25-minute trips, half the fleet busy at the peak and the busiest hour 10% of the day, one t3.small
carries about 12,000 trips a day in the test's mix (1,000 drivers, 2 riders polling each) and about 20,000 in a likelier
one (fewer riders on Home, so about 1,600 drivers fit in the RAM). Not tested: Google Maps calls, FCM pushes, phones
on mobile networks (more reconnects and TLS handshakes). Backlog: SD-2 gets this evidence; SD-34 and SD-35 added.

### 12 Dec 2026: the target architecture, and Rust for the hot services?

The owner asked for the future architecture with microservices, auto scaling, queues, CI/CD, monitoring and backups,
and whether some services should be written in Rust for speed. The diagram
([future-architecture.excalidraw](future-architecture.excalidraw)) now draws five services from one codebase: api,
realtime and worker are one image started in different roles, and admin and routing are their own images. Each scales
on its own signal (requests, open sockets, waiting jobs). It also draws BullMQ with an outbox, CI/CD with an approval
before production, CloudWatch alarms, backups copied to Hyderabad, and the options for each choice. A service per
domain (trips, fares, users, each with its own database) is left out: at our size it buys nothing and costs
distributed transactions.

Rust, weighed against the load test:

- **Node's speed isn't the first limit.** RAM per open connection is, and most of it is Caddy's TLS buffers (~230 KB
  against the API's ~60 KB); then riders polling nearby cars (~4 ms of CPU a call). SD-34, SD-2 and SD-8 fix both for
  far less than a rewrite.
- **The servers that run our code are a small part of the bill.** At Stage 3 they are about $66 of a ~$320 AWS month;
  the rest is the fixed price of two zones (RDS Multi-AZ, ElastiCache, NAT, ALB), which a faster language doesn't
  change. At larger scale, Google place search is most of the running cost.
- **A second language means the rules twice.** The driver index, alive and busy marks and trip phases would be written
  in TypeScript and Rust, and most contributors know TypeScript and Dart.
- **Where it does pay:** narrow, hot, stable paths with a simple contract. Namma Yatri wrote exactly two in Rust,
  location tracking and a push gateway, at about 57,000 drivers and 6.9 M pushes a day.

Verdict: stay on TypeScript. Keep location ingest behind a clean contract (socket events in; Redis keys and the GPS
stream out) so it can be rewritten when its trigger fires (SD-36).

### 14 Dec 2026: fewer and cheaper open connections

The load test showed RAM for open connections as one server's first limit, and most of it was Caddy's. Two changes:

- **Riders on Home hold no socket.** The rider app kept its socket up whenever it was open, but on Home it carried
  only `trip.updated` for trips booked for later (their push carries the same) and safety checks (only during a
  trip). Riders polling nearby cars were two-thirds of the test's sockets. The rider app (0.1.6) now connects from
  booking to the rating. With half of 1,000 drivers busy, that is ~500 rider sockets instead of ~2,000.
- **nginx in place of Caddy.** Side by side on one machine, 2,000 idle TLS websockets through each to the same
  upstream: nginx grew ~136 MB (~68 KB a socket, with `ssl_buffer_size 4k`; 72 KB without), Caddy ~332 MB (~170 KB).
  The load test's 230 KB for Caddy had real traffic on top, so expect nginx at ~90 KB there. Most of what is left is
  the kernel's TCP buffers (two sockets per proxied connection) and the API's own ~60 KB. Costs of the switch:
  certificates are no longer automatic in the proxy (certbot renews them, nginx reloads on a change), and nginx
  resolves the API's address every 5 s instead of per request (a redeploy can give a few seconds of 502).

Together they take RAM off the list of limits; the load test the same day (next entry) measured what comes next.

### 14 Dec 2026: load test again: nginx, rider 0.1.6, and t3a vs t3

The 12 Dec plans on a t3a.small target (staging's type since the 12 Dec move) with nginx, the API at `52f83df`.
New runner switches: `--rider-socket trip` (rider 0.1.6) and `--rider-own-connection` (one HTTPS connection per
rider, as phones; the 12 Dec run shared a pool).

| Test | Load | Result |
|---|---|---|
| Open apps, old rider app | 500 + 1,000 | Pass: p95 42 ms, API 50% |
| Open apps, old rider app | 1,000 + 2,000 | Edge (failed by 21 ms): p95 521 ms, API 97%, 664 MB free, nginx 228 MB |
| Open apps, old rider app | 1,200 + 2,400 / 1,350 + 2,700 | Fail: nearby calls time out (45–52% errors), API 100%; still 514 / 465 MB free |
| Open apps, rider 0.1.6, own connections | 1,000 + 2,000 | Pass: p95 412 ms, API 97%, 787 MB free |
| Open apps, rider 0.1.6, own connections | 1,500 + 3,000 | Fail: 71% errors, API 92%, nginx 59% CPU (reconnects) |
| Bookings, rider 0.1.6 | 1,000 + 1,000, 30 → 180 a minute | Pass: all matched, assigned p95 4.9–5.9 s, API 75 → 93% |
| Bookings, rider 0.1.6 | 240 a minute | Collapse: 0.3% matched, p95 7.8 s, API 106% |
| Open apps on a **t3.small** | 1,000 + 2,000 | Pass: p95 82 ms, API 77% (12 Dec: 78%, 109 ms) |

What we learned:

- **RAM is no longer the first limit.** nginx held ~76 KB a connection at 3,000 and ~90 KB at 4,050 (Caddy ~230 KB);
  where Caddy collapsed, 465 MB stayed free.
- **The API's single core is.** Past ~97% the event loop falls behind, nearby calls hit the 10 s timeout and errors
  climb; it still fails all at once, just later and without dropping sockets first (SD-35 stays open).
- **A t3a.small (AMD EPYC) is ~25% slower than a t3.small (Intel Xeon) for our API**: the same load took 97% of the
  core on one, 77% on the other, and the 12 Dec run matches the t3.small. The move to the t3a.small (12 Dec, about
  ₹650 a month cheaper) gave up that much CPU without anyone noticing. SD-37.
- **Rider 0.1.6 changes little for CPU:** riders on Home still poll nearby every 15 s (the main cost, SD-2); its socket
  per booking (connect and auth) fits easily at 180 bookings a minute. It saves RAM and the riders' battery.
- **Bookings:** 180 a minute on a t3a.small (240 on 12 Dec's t3.small), far more than 1,000 drivers can drive.

Backlog: SD-2 is the first CPU saving (nearby ~70% of the API's CPU); SD-37 added.

### 14 Dec 2026, afternoon: load test after SD-2 on a t3.small

The same plans on a t3.small target, the API at `c2a0b32` (SD-2: "cars nearby" shared per hexagon for 5 s, one read
per ring), nginx.

| Test | Load | Result |
|---|---|---|
| Open apps, rider 0.1.6, own connections | 1,000 + 2,000 | Pass: p95 14 ms, API 41% (morning, t3a.small, no SD-2: 97%) |
| Open apps, rider 0.1.6, own connections | 2,000 + 4,000 | Pass: p95 44 ms, API 74%, 634 MB free |
| Open apps, rider 0.1.6, own connections | 3,000 + 6,000 | Edge: p95 301 ms, API 93%, 442 MB free |
| Open apps, rider 0.1.6, own connections | 4,000 + 8,000 | Fail: p95 6.2 s, 81% errors |
| Open apps, old rider app (socket on Home) | 2,000 + 4,000 | Pass: p95 76 ms, API 72%, 325 MB free (nginx 437 MB) |
| Open apps, old rider app | 3,000 + 6,000 | Fail: p95 1.3 s, API 94%, 135 MB free (nginx 618 MB) |
| Bookings, rider 0.1.6 | 1,000 + 1,000, 30 → 240 a minute | Pass: all matched, assigned p95 4.9–14.6 s, API 43 → 66% |
| Bookings, rider 0.1.6 | 300 a minute | Fail on dispatch only: assigned p95 26 s, 99.8% matched, API 82% |

What we learned:

- **SD-2 and the t3.small together roughly halved the API's CPU per open app** (1,000 + 2,000: 97% → 41%), and the
  same server now holds about twice the people: ~6,000 with today's rider app, ~9,000 at the edge with rider 0.1.6.
- **With the old rider app RAM comes back as the limit** (9,000 sockets left 135 MB); rider 0.1.6 keeps ~300 MB more
  free at the same size. CPU and RAM now run out at about the same point, so the next step needs both: SD-8 (a second
  API process for the second core) and then more RAM or a second server.
- **Bookings stay far ahead of supply:** 240 a minute on 1,000 drivers, where real trips let 1,000 drivers drive ~20.

### 27 Dec 2026: "Design Uber with a CTO" (Akhil Sharma), and Rust for driver locations again

Source: [video](https://www.youtube.com/watch?v=Jx-SMZrBXio) (captions read in full). An interview answer sized for the
whole of Uber: 2,500 trips a second at the peak, 4 million drivers online, 1 million GPS writes a second, 8 million
open connections. Its split follows from three loads: GPS that may be lost (memory only), trip changes that may not
(one database transaction), and cars, which can't be scaled at all. No language is named.

| The video | Tamil Taxi today |
|---|---|
| Latest positions in memory, H3 cells, search ring by ring, entries expire (15 s) | Same: Redis sets per res-8 cell, `driver:alive` 90 s |
| Matching in 3 s batches that only proposes | Same: 2 s batches, then offers; the accept decides |
| Accept: trip and driver change in one transaction | Redis claim on the driver, then a guarded Postgres update on the trip. Two stores, not one transaction; a claim left behind by a crash is released when the driver's trip is checked (`DriversService`) |
| Outbox for side effects | Durable jobs for timers; events in process (SD-23) |
| Quote id fixes the price | Re-priced at booking (SD-13) |
| Surge smoothed over time and neighbours, held and faded when it fails | Smoothed over neighbours and a window; the last value is kept only until its Redis key expires (`SURGE_TTL_S`), then no surge |
| Shed load by priority, trips in progress first; random back-off | Rate limits only; the socket retries with Socket.IO's default jitter (SD-35) |
| Separate location, matching, trip and pricing services | Modules in one process |

The owner asked whether 500 online drivers would exhaust the server, and whether to move driver locations to a Rust
service. From the 14 Dec load tests (t3.small): 500 drivers send ~100 fixes a second, about 12% of the API's core;
2,000 drivers + 4,000 riders passed at 74% of the core with 634 MB free. Not covered by those tests: Google, FCM and
real mobile networks. **Verdict unchanged:** the boundary is right, the rewrite is early. Order: SD-35, SD-6, SD-7,
SD-8, and SD-36 (Rust) only at its trigger.

What runs out first is Google's free Routes Pro calls: 670 on 27 Dec against about 1,170 a day (35,000 a month).
See [COST_AND_SCALING.md](../COST_AND_SCALING.md) §3 and §6.

---

## 4. Optimization backlog

Status: **Open** unless marked. Effort: S (hours), M (a day or two), L (a week or more).

| ID | Change | Why | Trigger | Effort |
|---|---|---|---|---|
| SD-1 | **Done (6 Oct 2026):** `VehicleGlide` (tamiltaxi_data). ~~Glide the rider's driver marker~~ (P-13, P-16, PP-08, PP-09): animate from the old to the new position over about one fix interval, **along the route polyline** (`trackOnPath` already gives progress on the leg). If no fix comes, keep going at the last speed for at most one interval, then hold (dead reckoning without overshoot). Use the GPS `hdg` from `trip.location` when the car moves, the last heading when it stands | The most visible quality gap against Uber, Ola and Rapido. Apps only, no server change, no extra cost | Next UI polish pass | M |
| SD-2 | **Done (14 Dec 2026):** answers shared per (res-8 cell, kinds) for 5 s in the API process (`SharedAnswers`), each ring read with two `MGET`s, the heading from the same fix. ~~**Faster `GET /drivers/nearby`:**~~ cache the answer per (pickup res-8 cell, rides or parcels) for ~5 s so riders in one hexagon share one computation; read each ring's drivers with one pipelined `MGET driver:alive:*` + busy check instead of 2 serial calls per driver; return the heading from the fix `nearby()` already read instead of calling `lastFix` again | Hottest read path; cost grows with riders × drivers. Load test 12 Dec 2026: ~4 ms of API CPU per call, ~70% of the API's CPU with 2 riders on Home per online driver | Before public launch, or when Home traffic shows in latency | S |
| SD-3 | **Done (6 Oct 2026):** hourly HMAC marker ids, `TtMap` glides cars ~1.8 s. ~~Nearby markers that move instead of blink:~~ give each car a short-lived id (hash of driver id + a daily secret) so the app can glide it between polls; key Google markers by that id, not by list index (`vehicle-$i` can hand one marker to a different car between polls) | Smooth map at no extra request cost; still no real ids exposed | With SD-1 | S |
| SD-4 | **Order and dedupe pushes:** add `updatedAt` (or a version number) to the trip JSON and every trip event; apps drop anything older than what they hold | Our cheap answer to RAMEN's ordered, at-least-once delivery. Already in using.tech.md §10 "Trip `updatedAt`" | Next API change to trips | S |
| SD-5 | **Done (6 Oct 2026):** `driverLocation` in `GET /trips/:id` and `/trips/active`. ~~Driver position in the catch-up read:~~ include the driver's last fix in `GET /trips/:id` for the trip's rider while a driver is assigned | After reconnecting or reopening the app, the car shows at once instead of after the next fix | With SD-1 | S |
| SD-6 | **Slower GPS while parked and free:** with no trip, speed under 1 m/s and under 10 m moved, send every 15 s instead of 5 s (alive TTL is 90 s; arrival checks trust fixes up to 30 s). Keep 5 s during a trip | Most online drivers are waiting: about a third of the uploads, writes and battery for them | When driver battery complaints or ingest load show up | S |
| SD-7 | **One round trip per fix:** fold the ingest's Redis reads and writes (`driver:cell`, alive, busy, session, trip phase) into one Lua script or pipeline | ~7 round trips → 1–2 | Stage 3 (thousands of online drivers) | M |
| SD-8 | **Second API process:** Socket.IO Redis adapter (`@socket.io/redis-adapter`) so room emits reach sockets on any process. No sticky sessions needed (websocket-only clients) | One Node process is the first limit (COST_AND_SCALING §7) | Stage 3 | M |
| SD-9 | **Push nearby cars instead of polling:** riders on Home join rooms for their pickup cell's k-ring (`hex:<cell>`); free drivers' moves go to those rooms, filtered as in SD-11 | Uber-style live map without polls | Only if SD-2's polling becomes too heavy; probably stage 4 | L |
| SD-10 | **Kalman filter** on positions (app display, or the server's breadcrumbs for distance) | Removes GPS jitter beyond what route snapping does | Only if breadcrumbs or markers still look jumpy after SD-1 | M |
| SD-11 | **Server-side "Fireball" filter** for location pushes: emit only when the car moved ≥ 25 m, turned ≥ 30°, or 15 s passed | Matters once many riders watch the same drivers (SD-9) | With SD-9 | S |
| SD-12 | **Edge or CDN servers** | Latency from Mumbai is already low for Tamil Nadu | A city far from Mumbai, or measured slow responses | — |
| SD-13 | **Price lock:** `POST /fares/quote` returns a short-lived quote id (Redis, ~5 min) holding the priced lines; `POST /trips` books at that price when the id is valid and re-prices otherwise | The rider pays what P-10 showed even if surge moves meanwhile | When live surge is switched on in a city | S |
| SD-14 | **HTTP/2 and HTTP/3 for app calls:** `cronet_http` on Android behind the same `http.Client`; open UDP 443 in the security group | Faster setup and less head-of-line blocking on lossy 4G; the socket stays as it is | Riders or drivers on weak networks report slow screens | S–M |
| SD-15 | **Location stream:** the gateway appends fixes to a Redis Stream; consumers (dispatch index, trip room, breadcrumbs, safety) read it. Not Kafka (cost) | Absorbs bursts and lets new consumers (analytics, ETA learning) read GPS without slowing ingest | A second heavy consumer, or ingest latency under load | M |
| SD-16 | **Launch-grade operations:** nightly `pg_dump` to S3 (already in the launch checklist), an external uptime check with alerts (free tier), JSON logs shipped off the box, and a restore drill | One box and no off-box backup means one disk failure loses everything | Before public launch | S–M |
| SD-17 | **Tell the driver who lost the race:** send `trip.offer_closed` with a reason when another driver took the request, and show "Another driver took this ride" instead of a card that just vanishes (or a 409 "no longer available" after tapping Accept) | Losing races is normal with several drivers at once; a reason keeps drivers from thinking the app glitched | Drivers ask where requests went, or before raising `offerFanOut` | S |
| SD-18 | **Reminder opt-out in the app:** an Account › Notifications switch for "Trip suggestions" (stored on the user, checked before every reminder and campaign), besides the Android channel | Riders who find reminders pushy can stop them without losing trip updates; Play policy friendly | First complaint about reminders, or before marketing pushes grow | S |
| SD-20 | **Rider location at booking:** the rider app sends the phone's GPS fix (and Android's mock-location flag) with `POST /trips`; a booking counts toward live demand only when the phone is within ~2 km of the pickup and the fix isn't mocked. Booking for someone elsewhere still works, it just doesn't move surge | Demand should come from people who are there | Next rider app release that touches booking | S |
| SD-21 | **Unusual-demand alerts in the admin:** flag hexes whose surge came with few finished trips, many quick cancels or many new accounts, and show them on Live / Missed rides | Lets an admin look before riders pay a surge that wasn't real | When live surge is on in a city with real volume | M |
| SD-23 | **Durable domain events:** keep the event names and classes, but write each event to an outbox table in the same transaction (or a Redis Stream) and have listeners read from it with retries; existing older direct calls (fares → reminders) move to events too | In-memory events vanish on a restart and run on one instance only | A listener whose effect must not be lost (payments, refunds), or a second API instance | M |
| SD-22 | **Rider–driver link signals:** flag rider accounts whose phone keeps being where a driver's phone is, or whose first trips were all with one driver; such riders stop counting as demand | The usual sign of a driver using a second phone | With SD-21 | M |
| SD-24 | **Zones as big as their city:** a city-wide Surge now copies every service hex into its zone, but a zone saved with its cells is capped at 5,000 hexes (`ArrayMaxSize` in `zone.dto.ts`); raise the cap to the city's 20,000, or store a city-wide zone with no cells | Over 5,000 the city-wide zone's cells can't be saved again | A city over 5,000 hexes (≈ 3,700 km²) | S |
| SD-25 | **Search follows the phone:** the rider app sends its GPS (or the city picked) as a `near` point with pickup searches, so place search uses the city the phone is in; today it falls back to the last map pin (`rider:lastpin`) | A rider searching a pickup in a city they haven't opened the map in yet gets their old city's places | Riders using the app in a second city | S |
| SD-27 | **Tell a quiet driver they went offline:** a push "You're offline: we stopped getting your location" when the quiet-driver sweep takes a driver offline, and the driver app asking `GET /drivers/me` on reconnect (offline if the server says so) instead of relying on the sweep's mark | A driver whose app died thinks they are still waiting for rides | Drivers asking why they got no rides, or quiet sweeps showing up often in the logs | S |
| SD-26 | **Driver map only when it changed:** send the driver map's `ETag` back (`If-None-Match`) so an unchanged map is a 304, or send zones only when their version changes | Chennai's 100 zones make `GET /demand/hotspots` 134 KB (51 KB gzipped) every 2 minutes, about 1.5 MB an hour of a driver's data | Chennai drivers online, or a driver data-use complaint | S |
| SD-19 | **Campaigns per city:** subscribe phones to a `passengers-<cityId>` topic (from their last pickup) and let a campaign pick cities | A Pongal push for Coimbatore shouldn't reach a second city with other festivals | When a second city goes live | S |
| SD-28 | **Driver index in time buckets:** write each free driver into `h3:drv:<kind>:<cell>:<bucket>` (a 2-minute bucket) with a TTL of two buckets, read the current and previous bucket, and drop the per-search pruning of stale members (Namma Yatri's LTS does this with Redis GEO keys) | Stale drivers vanish when their bucket expires, so searches stop paying for clean-up | Stage 3, or pruning showing up in nearby or dispatch time | M |
| SD-29 | **Dispatch settings per city:** let a city override `searchRadiusKm`, `maxSearchRadiusKm`, `searchExpandSeconds`, `offerFanOut` and `offerSeconds` (later per vehicle), falling back to the global row; edit them in admin › Settings | A dense metro and a small town shouldn't share one radius or fan-out. Namma Yatri keys `driver_pool_config` by city, tier, trip distance, area and time band | A second live city with clearly different driver density | M |
| SD-30 | **Offer the next ride before the drop:** dispatch also considers drivers on a trip whose drop is a few minutes and a short distance from the new pickup (tunable), with a smaller radius and at most one ride queued behind the current one | More supply exactly when supply is thin; Namma Yatri's "forward batching" | Missed rides (no drivers) while busy drivers were about to drop off nearby | L |
| SD-31 | **Offer delivery receipts:** the driver app acks `trip.offer` and reports when the card was shown; store sent, delivered, shown and answered times and the channel (socket or FCM) per offer, and show the funnel and delivery time in admin. The server half (a row per offer with its answer, shown on the trip page) needs no app release and can ship first. **Server half done (11 Dec 2026):** `TripOffer` / `TripSearch` and the admin trip page's Who got this ride; delivered and shown times still need the driver app | Nothing tells us today whether an offer reached the phone. Namma Yatri built a push service after measuring FCM (TP99 ≈ 0.7 s, failures) and records `rendered_at` for every request | Drivers saying they miss requests, or before raising `offerFanOut` | S–M |
| SD-32 | **GPS rates from the server:** the driver app reads its interval and minimum distance, free and on a trip, from app-config instead of the values fixed in `driver_location.dart` (5 s, 20 m) | Battery against freshness (and SD-6) can be tuned without a Play release; Namma Yatri's app reads these from server settings | With SD-6, or the first battery complaint | S |
| SD-33 | **Dispatch log and nearby list at scale:** read the admin trip page's "Drivers near the pickup" from the pickup's city or an H3 index of last fixes instead of every approved driver of the vehicle; keep `TripOffer` / `TripSearch` rows for a few months (or roll them up per day) | The list reads `driver:lastfix`, `driver:alive` and `driver:busy` for every approved driver of the trip's vehicles on each 10 s refresh, platform wide; the log adds 5–15 rows per trip with no retention (11 Dec 2026 review) | About 1,000 approved drivers of one vehicle, a second busy city, or the log tables past a few million rows | S–M |
| SD-34 | **Done (14 Dec 2026):** nginx in place of Caddy, ~68 KB a socket against ~170 KB side by side; and the rider app holds a socket only during a trip (0.1.6). ~~**Less memory per open connection:**~~ Caddy holds about 230 KB per socket (TLS plus websocket copy buffers), 800 MB at 3,600 connections on the 2 GB box. Measure nginx in its place (it is known to use far less per connection), TLS on an ALB, or simply more RAM (t3.medium) | Open connections are the first limit of one server (load test 12 Dec 2026) | Peak open connections (drivers + riders) above ~2,500, or when choosing the next server size | M |
| SD-35 | **Fail slowly, not all at once:** past the limit RAM ran out, sockets dropped and every client reconnecting together took the rest down (1,350 drivers + 2,700 riders: p95 4 s, 23% errors). Cap open connections per process, answer polls with 503 + `Retry-After` when the event loop lags, check the apps' reconnect back-off, and add a swap file as a last cushion | One overload shouldn't become an outage | Before public launch (swap, back-off); the rest with SD-8 | S |
| SD-36 | **Location ingest in Rust:** move the GPS path (fixes from driver sockets → H3 driver index, alive and busy marks, the GPS stream) out of the realtime service into a small Rust service speaking the same Socket.IO protocol, so the apps don't change, and writing the same Redis keys and events | A fix costs ~1.15 ms of Node CPU and each socket ~60 KB; Rust would cut both several times over. Namma Yatri runs its location tracking in Rust (12 Dec 2026 review) | realtime tasks are the biggest compute line, or GPS above ~10,000 fixes a second, once SD-7, SD-8 and SD-34 are done | L |
| SD-37 | **Done (14 Dec 2026):** staging on a t3.small. ~~**Server type for CPU:**~~ a t3.small (Intel Xeon) does the API's work in ~25% less CPU than the t3a.small (AMD EPYC) staging moved to on 12 Dec 2026 (same load: 77% against 97% of the core). About ₹650 a month more with GST. Also worth measuring: t4g.small (Graviton, cheaper than both, needs arm64 images) | The API's one core is the first limit (load test 14 Dec 2026) | When peak API CPU passes ~60%, or before a launch push (reels) | S |
