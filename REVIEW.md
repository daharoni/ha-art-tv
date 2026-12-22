# Independent review of the Afterglow prototype

Claude Fable reviewed by reading AGENTS.md, README.md, ART.md, server.py, tv/, home-assistant/afterglow.yaml and tests/smoke.cjs. Fable performed a static review. Codex ran the local checks below. No hardware was touched. `.local/`, `dist/`, keys and certificates were not read. Line references are to the prototype before this iteration unless a finding says it is fixed.

## High

1. **A failed image caused a request storm and a permanent panel.** tv/app.js:48–58 cleared `pending` after an error and left `painted` unchanged, so every 1.5 s poll downloaded the same 4K file again and called `showInfo()`. The details panel never left the art. Fixed in this iteration.
2. **An image that never decodes froze the gallery.** tv/app.js:36–38 waited on `onload` or `onerror` with no time limit. `pending` then blocked every later picture. Fixed with a 10 s limit.
3. **Back exited the app while a postcard was showing.** tv/app.js:142–146 ran before the postcard check. Fixed. Back now sets the card aside without acknowledging it.
4. **Replies from before a suspend were applied after resume.** tv/app.js:118–137 had no way to tell an old reply from a new one. A postcard reply frozen in transit would show an expired note for its full `ms`. Queued key presses also ran after resume. Fixed with an epoch counter, an age limit, an aborted in-flight request and a cleared queue.
5. **The TV key and all traffic are plain HTTP.** server.py:149–225 and the README say so. The room key is also stored in the signed package. A room key allows access to all collections and to that room’s messages, reports and controls. Keep it on the trusted LAN as documented.

## Medium

6. **Every HTTP error read as "Waiting for bridge".** tv/app.js:131–133. A wrong key (401) or a rejected command (400) looked like a network fault. Fixed. Refusals now show their status.
7. **No poll backoff.** tv/app.js:135 retried a dead bridge every 1.5 s forever. Fixed. It doubles to a 15 s ceiling and resets on success, resume or a key press.
8. **Unbounded command queue.** tv/app.js:119. Mashing a key behind a slow bridge queued a 6 s wait per press. Fixed with a cap of four.
9. **A picture that arrives during a slow load waited for the next poll.** tv/app.js:49. Fixed. The newest item is painted as soon as the slow one finishes.
10. **`inset` in the postcard border needs Chromium 87.** tv/index.html:20. config.xml allows Tizen 6.0, which I believe ships Chromium 76. Fixed with explicit edges. The engine versions are an assumption until checked on the TVs.
11. **Photos are sent with `no-store` and read whole into memory.** server.py:152–164 and 198. Each showing downloads up to several megabytes again. Proposal for Codex below.
12. **The hidden report can lose a race.** tv/app.js:164–169. A visible report already in flight can land after the hidden one, so HA sees the room active for up to 10 s more. The client now aborts the in-flight request first, which narrows this. Codex added per-page report sequencing to the client and bridge.
13. **`showing` is null while a failed picture leaves the previous one up.** server.py:106–112 only accepts `art` or the note ID. The TV is showing art, but HA reads idle. Fixed by reporting art while the previous print remains up.
14. **The art folder is scanned once at start.** server.py:270. Documented in the README. A collection removed on disk still appears until restart and then 404s. The client now handles this quietly.
15. **`paint()` blocks the main thread.** tv/coast.js:63–67 touches every pixel with a seeded generator. Fast on a desktop and unmeasured on the CU7000. Key presses will lag during a coastal print change if it is slow.

## Low

16. tv/app.js:73 used `current.index` to find the print title instead of the number in the key. Fixed.
17. Auto repeat is ignored (tv/app.js:140), so holding a direction does not scroll. Kept deliberately.
18. An acknowledgment that failed gave no feedback. Fixed. The card footer now reads "Not sent yet. Press OK again".
19. tests/smoke.cjs needs a live demo and a native canvas package. There was no offline client test. Added tests/tv.cjs.
20. The canvas is 1920 × 1080 while the gallery files are 4K (tv/index.html:32). True output resolution of a web app on each TV is unverified.
21. Postcard `ms` was not reduced by network delay, so a note could stay up to 6 s past its expiry. Fixed. The request's round trip is subtracted.
22. New in this iteration: while the drawer is open the client holds the old picture, so a rotation during browsing makes `report` send `showing: null` until the drawer closes. HA reads idle for up to 15 s. Unresolved. Protocol proposal 2 covers it.

## Changes made in this iteration

Files touched: tv/app.js, tv/index.html, tests/tv.cjs (new), tests/smoke.cjs (two lines).

**Collection drawer.** From the couch: Up or Down slides in a soft shadow over the left half of the screen. Collections are cream paper tags with a punched hole, the same paper as the postcard. The focused tag sits in the middle at about 60 px type on a 1080p surface, with up to two neighbours above and below. A small sailboat in the coastal print's colours is moored beside the focused tag and leans the other way on each press. A line under the tag reads "↑ ↓ Browse · OK Hang · Back Cancel", or "On the wall now" for the hanging one. The right half of the picture is never covered. The artwork does not change while browsing, and scheduled rotation waits until the drawer closes.

OK sends the choice and the line reads "Hanging…". When the bridge has confirmed and the first picture of the new collection is painted, the other tags leave, the chosen tag gets a rust "HUNG" ink postmark and everything disappears after 1.4 s. If the bridge does not answer within 6 s, the drawer reads "No confirmation. Check the wall." and stays open for another try. If the bridge confirms but the picture fails, the drawer closes without a postmark and the details panel explains. Back closes the drawer with nothing sent. It closes by itself after 15 s. The details panel no longer appears after a collection change.

**Recovery.** A picture that fails to download or decode leaves the previous one hanging. It is retried after 5 s, 15 s, 45 s and then every 60 s. Nothing appears on the art by itself. OK shows "This picture would not load. The last one stays up." A missing bridge is mentioned once and polled with backoff.

**Back, stale replies, suspend and resume.** Back removes one layer at a time: drawer, details, postcard, then exit from bare art. On hide the client drops queued presses, closes overlays, aborts the in-flight request and sends a hidden report. On resume it asks for fresh state at once and ignores anything older.

**Preserved.** The idle image has no overlays. The stamp is still cut from the picture on the wall. The "SEEN" mark still appears only after the bridge confirms the acknowledgment.

**Behaviour changes to know about.** OK on the collection that is already hanging now closes the drawer instead of restarting that collection at its first picture. Back on a postcard sets it aside on that TV until a new postcard arrives. A quick dismissal before the next report may leave HA without a shown receipt.

## Bridge follow-up

Codex added numbered reports per page load, with the eight most recent clients remembered per room. Old clients remain compatible but lack ordering protection. An older visible report from the same page can no longer undo a newer hidden report. A failed image leaves the previous print visible and the client reports art. HA cannot yet distinguish that fallback from the requested print.

Consider conditional image requests after measuring repeat transfers. Keep authentication checks on every request. A future dismissal receipt could distinguish Back from expiry.

## Samsung hardware assumptions, all unverified

- Back arrives as key code 10009 without `registerKey`, and the arrow and OK codes are 37 to 40 and 13.
- `visibilitychange` fires on input switch, Home and power off, and the hidden report has time to leave before the app is frozen.
- Timers and fetches freeze during suspend and continue on resume. The stale-reply guard is written for that.
- The web engine on both TVs supports `AbortController`, async functions, eight-digit hex colours, inline SVG and CSS transitions. Tizen 6.0 would be the oldest allowed by config.xml.
- `vw` units resolve against a 1920-wide surface on both sets, so the type sizes above hold.
- A 4K JPEG downloads and decodes within the 20 s and 10 s limits over the home network.
- The system screen saver behaviour over a still image is unknown on both TVs. Nothing here disables it.

## Local checks

Codex ran the Python bridge and HA template tests, offline JavaScript tests, syntax checks and the demo smoke test. The smoke test covered all 21 works, postcard acknowledgment and hiding. A headless Chrome check caught a wrapped picker hint, which was shortened and checked again. HA itself and Tizen hardware remain untested.

## Device test plan, CU7000 first

1. Install the signed living room build. Up and Down open the drawer. Read the focused tag and the hint line from the couch. Check that the boat leans and the right half of the art is clear.
2. Browse past both ends of the list. Confirm the picture does not change. Press OK and watch for "HUNG" when the new picture appears. Press Back from the drawer and confirm nothing changed.
3. Stop the bridge. Choose a collection and confirm the "No confirmation. Check the wall." line within about 6 s. Leave it for a minute, confirm one quiet "Waiting for bridge" and no panel left on the art. Start the bridge and confirm recovery within 15 s.
4. Rename one art file on the bridge machine while it runs, then step to it. The previous picture should stay. OK should show the "would not load" line.
5. Send a postcard. Check the stamp matches the picture. Press Back and confirm the card leaves and the app stays open. Send another, press OK and watch for "SEEN". Confirm HA shows `acknowledged`.
6. With a postcard showing, switch to HDMI and back after its expiry. No old card should appear. Confirm the HA sensor goes idle within about 10 s plus its poll.
7. Press Home, wait five minutes and return. The art should be current within two seconds, with no overlay.
8. Press Back on bare art and confirm the app exits. Leave the app idle for an hour and note what the screen saver does.
9. Repeat on the QN90H with its own build. Start with the Xbox running on HDMI and confirm nothing in Afterglow changes the input.

## CU7000 deployment and follow-up

The living room TV accepted the signed 0.1.2 update. With the Mac bridge stopped, Home Assistant launched the app via the TV's local application endpoint. The TV reported the app running and visible. The Yellow received fresh reports and the displayed postcard ID. HA successfully changed collections, stepped both ways, paused, resumed, changed the interval and cleared a card. Changing the family room bridge selection left living room state alone. The dashboard was tested with a live switch to Night garden, a postcard and a return to Modern masters.

Claude Fable helped plan the room selector, authored the Night garden generator and independently reviewed the commands. Direct playback now checks for fresh reports and validates intervals. The card requires a matching room receipt before clearing its draft. Family room setup allows selecting the first collection in advance. Launch and postcards remain hidden there until pairing.

Remaining device checks include physical OK on the remote, extended idle and screen protection, color and framing at couch distance, standby wake and HDMI recovery. Repeat device tests on the QN90H before allowing any automatic input changes. Presence-based power rules remain disabled.

## CU7000 observation run · Afterglow 0.1.6

During one manual cycle the recorder took 100 samples about three seconds apart. Neither the recording nor the summary sends controls. The control-status GET allows the bridge's ordinary clock-driven rotation and postcard expiry to advance. No raw home logs belong in this repository.

| Observation | Evidence | Consequence |
| --- | --- | --- |
| Art was visible | The app endpoint and the bridge agreed in all 90 comparable samples, including 27 visible and 63 hidden. Ten app reads failed during the power transition. | Require fresh positive evidence from both to describe art as visible. Treat missing data as unknown. |
| A background app can remain running | In 51 samples Afterglow was running but hidden, including all 18 samples where the device reported standby. | Running alone establishes neither foreground nor power. |
| The input label persisted | The same HDMI label appeared during art, YouTube, and while both apps were hidden. The HA player had no source attribute value throughout. | An input label or two hidden apps cannot establish an idle screen. |
| Standby remained reachable | Both HA entities agreed on off in all 18 explicit standby samples. Samsung continued to answer the application endpoint. | The current reachability veto can block a legitimate wake. Do not simply remove that veto. |
| Power-up readings disagreed | Samsung first reported on about 30 seconds before both HA entities reported on. Only two positive on readings occurred in that interval, with eight missing device reads between them. The app endpoints had ten consecutive failed samples around startup. | HA off plus a failed app probe can overlap a manual startup. Never launch automatically on that combination. |

The device observations do not establish the exact time of the remote press. They do not cover overnight standby, a network outage, CEC wake, or the QN90H. Keep automatic wake off pending further tests. No app control or automation changes were made during this diagnostic.

The first HDMI step did not establish an active console signal. After a manual power-on from art, Smart Hub appeared for about 20 seconds before a live stream started automatically. The service was unidentified. The final input read TV with both monitored apps hidden. No reliable signal marked the transition from Home to playback. Treat both as protected viewing. A timed delay cannot establish that the screen is idle. A wake packet alone could leave live content playing instead of art.

### Active Nintendo Switch follow-up

The observer selected the powered-on Nintendo Switch. All 12 samples reported HDMI3 and both apps hidden, with the bridge inactive. The first six reported Game picture mode and the last six Movie. The cause of the change is unconfirmed. Game is a useful reason to block automation. Its absence cannot establish that the console is idle. No TV controls were sent.

### CU7000 supervised wake and launch · Afterglow 0.1.6

One trial began with the TV on and Afterglow closed. After remote standby, the Yellow sent a default Wake-on-LAN packet and later a subnet-directed packet. The set still reported standby after the respective 90 s and 30 s observation windows. The configured MAC matched the panel. Packet delivery was not measured.

The paired Mac then sent Samsung IP Control `powerOn`. Samsung acknowledged it and the device reported on within about 14 s. The Yellow requested Afterglow once via `rest_command.afterglow_open_app` about 15 s after powerOn. It returned HTTP 200. The bridge reported visible art around 29 s after powerOn. Both HA power entities reported off for four consecutive three-second samples despite fresh art reports. Samsung app visibility and the bridge agreed around 47 s, with HA power back on by 50 s. A transient HA app probe error resolved without another launch.

This tested the individual HA services under supervision, not the dashboard wake script or an autonomous wake. The successful power request required the Mac. Evaluate a paired, explicit power-on path on the Yellow separately. A fresh art report should veto further power and launch attempts, including during app endpoint timeouts. Keep unattended wake disabled.

The observer saw Smart Hub play a live TV clip with sound in a small preview panel before Afterglow appeared. The full live TV app did not open. The startup was audible even though the launch succeeded. The recorder did not measure preview timing or audio. Require a quiet startup in a supervised retest before enabling automatic wake. Check the TV's Home preview settings first and preserve normal viewing audio settings.

### CU7000 · Yellow IP Remote trials

The Yellow accepted the existing paired IP Remote credentials with certificate pinning. Samsung echoed numeric ID 1 as a string. Both standby and on were readable from HA. In the first supervised trial the TV's app endpoint took about 44 seconds to respond, past the initial 24-second limit. The scripted launch was skipped. A subsequent single HA launch produced visible art.

In the second trial the TV answered readiness probes after about nine seconds. HA sent the app request once and received a client error. The user saw Smart Hub or live TV. Neither the gallery nor a later app probe showed art. HA registered power-on about 34 seconds after wake. Early HTTP readiness was insufficient on this boot.

Bridge 0.3.2 separates the power request from a read-only readiness check after HA catches up. The manual script waits for both power entities and checks again before changing source. A Samsung HDMI label vetoes launch even though it can be stale. A TV input label cannot rule out every app. No audio or volume commands are used. Keep unattended switching disabled.

The supervised 0.3.2 run completed through the same HA script used by the dashboard. From standby, both HA entities were on at about 10 seconds, the single launch went out at 18 seconds, and fresh art was confirmed at 35 seconds. A subsequent check found Samsung running and visible, with the gallery report under one second old. The viewer heard a short preview with sound. No Mac TV command was needed. This is one successful run from short standby. Overnight standby and a silent start remain unverified.

### CU7000 · scheduled backlight

On the Yellow, bridge 0.4.0 used the existing 75% manual target. With Afterglow visible in TV / Movie the CU7000 read 5 before ownership and 4 while tracking. The TV client reported 93.8% software brightness. During a user switch to YouTube Samsung temporarily reported Gen_327705. The worker deferred restoration until Movie returned. Within 36 seconds of the hidden report the bridge was idle, an independent read showed 5 and the private journal was gone.

Fable flagged a picture-mode race before discarding the saved baseline, a transient brightness dip on failed reads, startup recovery failures and excessive schedule polling. Version 0.4.1 rechecks the profile and value before yielding to manual adjustments, retains verified compensation through dropped reads, exposes check_restore in living-room control status when a pending journal cannot start, and groups fade changes by integer panel step while tracking. It checks deferred restoration more frequently during app transitions. Samsung has no atomic compare-and-set here. A profile switch during the final write can still race the checks. A remote adjustment to the same numeric level as the worker's own write is indistinguishable.

The second supervised trial on 0.4.1 repeated 5 → 4 → 5 at the unchanged 75% slider position. About 19 seconds after Afterglow went hidden the worker was idle, the CU7000 read 5 in Movie and the restore file was gone. Samsung confirmed YouTube visible. These are two individual app switches, not a timing guarantee. Auto scheduling and interrupted writes were tested offline. Power loss, HDMI transitions and overnight recovery still need live testing.

### CU7000 · manual wake during a startup power transition

The Yellow confirmed wake. Both HA entities reported on at about 7 seconds, off at 17 seconds and on again at 27 seconds. The readiness result at 18 seconds was other_app. The script stopped before any launch. A separate manual launch a minute after wake succeeded. The trace cannot distinguish an actual resumed app from a transient Samsung response.

The HA script now allows one additional read-only readiness check after a short delay and renewed HA power confirmation. Persistent app or input conflicts give the dashboard a reason to show. The power request and launch each remain limited to one. The regression covers the decision branches and dashboard response offline. The updated script still needs a supervised wake test.

### Creative update · CU7000 0.1.7 and Yellow 0.5.0

Installed the signed living room package in place. Samsung reported version 0.1.7 running and visible after HA launch. The Yellow served 18 collections. The dashboard script accepted the direction setting and selected Tidelands. The gallery sensor identified The long sandbar with a fresh visible report. Verified the two public covers and the new card module served by HA. The installed brightness sensor lacks the extended levels attributes. The card's existing REST fallback returned all settings, including direction, warmth and spread.

The desktop suite exercised 91 works, 32 relief-enabled paintings, new stationery, clock changes and still fallback. A fresh TV report confirms the app is showing art but cannot distinguish a live canvas drawing from its noon JPEG fallback. Check the changing tide, postcard appearance and light direction from the couch.

### Per-room shuffle · Yellow 0.6.0

The bridge randomizes the selected artworks without replacement. Each view retains the original folder, item and index for Tidelands and the paint treatment. Tests cover wraparound, previous and forward history, timed advances, pause, missing collections, rejected selections and rollback on save failure. The dashboard browser test covers editing, clearing, selecting, cancellation and single playback on a narrow screen.

HA's overall configuration check initially passed while script validation rejected an empty object selector. Removed that selector and verified the actual service registration and repair status. Exercised the dashboard action through HA in the inactive family room, verified the selected list and independent living state, then restored single playback. The card reads the shuffle list via the existing authenticated status action.

### Water and Weather, Painted hours and panel layout · Yellow 0.7.0, TV 0.1.8

Verified the museum files against the acquisition checksums and compared the Yellow copies byte for byte. Supervisor returned an empty error during the update. A separate check showed the new version started. Restored and verified the living room interval after the add-on restart. Check the interval separately after future upgrades.

Samsung confirmed the new package running and visible. HA received a Tidelands frame and two successive local minutes from Painted hours. The offline canvas test checks opacity, deterministic replay and change across adjacent minutes for each new scene. The redraw is synchronous. Remote responsiveness during that redraw still needs a physical timing check.

Checked the deployed dashboard with the HA sidebar open at 1280 × 800, 1366 × 768, 1680 × 1050 and 1920 × 1080. All 20 covers fit the available height. Browser tests also cover draft retention, visible feedback inside the modal, schedule access without the brightness sensor, mobile width and shuffle editing.

### Seasons and curation · bridge 0.8.1 and TV 0.1.10

The Yellow accepted the sky automation and delivered the current condition and solar anchors to both rooms. The CU7000 on 0.1.9 reported the monthly painting, then two successive minutes of the river under Keep on wall. The earlier renderer took 2.6–3.2 seconds for those river frames. The signed 0.1.10 package installed, but the panel returned to standby before confirming a new frame. Verify the next visible river report and compare `draw_slice_ms` with `draw_ms`. These measure JavaScript wall time and exclude final display latency.

The revised brush pass yields between groups of strokes and swaps in a complete canvas. Run `node tests/redraw.cjs` after building the studio to exercise input during painting, preservation of the previous frame and cancellation on navigation. Slowed Chrome accepted the menu key during painting. The longest measured step was under 100 ms in two runs. This is not a hardware measurement.

In HA the live finder returned 111 works and populated every thumbnail. The public title index covers legacy copies without publishing private images. All four landscape sizes retained the 20 covers. Bridge tests exercise stale ratings, temporary folder loss, restoring hidden works, favorites, interval persistence, archive release, weather expiry and day marks. Studio checks include leap-day replay, year navigation, monthly thumbnails, sail removal and PNG download.
