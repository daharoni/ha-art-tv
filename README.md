# Afterglow · ha-art-tv

A local art gallery and household post for Samsung TVs. A signed build has run on the CU7000 with a Home Assistant Yellow bridge. Validate launch and power behavior separately on each display.

## First two displays

| Room | Samsung TV | Rollout |
| --- | --- | --- |
| Living room | 65″ CU7000 | Already here. First target for signed installation, remote navigation, power and recovery tests. |
| Family room | 75″ QN90H Neo QLED | Purchased, delivery expected about two days after purchase. Repeat the device tests separately before enabling any automation. Protect Xbox viewing. |

## Studies in light

Build the offline preview with `node tools/studio.cjs` (requires @napi-rs/canvas) and open `.local/Afterglow.html`. No TV or HA connection is used. Scrub through a day in Painted hours or Tidelands, hang a Paper tides collage, or choose Monet and move the picture light. The postcard preview stays on this page.

TV 0.1.7 uses the lamp position for the broad wash and the small shadow under each detected paint ridge. Direction, warmth and spread each range from 0 to 200. At 100 the lamp is centered with the original warm color and beam width. Higher values move it right, warm it or widen it. These settings persist per room. The new stationery choices keep the existing acknowledgement behavior. Older TVs display the classic note and static artwork.

## Art tasting

Run `node tools/tasting.cjs` with @napi-rs/canvas and open `.local/Art tasting.html`. Compare 12 trios using the living room’s fill framing. Choose one favorite or pass, mark other contenders, and add notes. The browser remembers progress if local storage is available. Save picks exports a private JSON shortlist with the titles and notes. The exercise makes no changes to the TV or HA.

## Try the gallery

From this folder, run `python3 server.py` with Python 3.9 or newer. Open [Family room](http://127.0.0.1:8787/) and [Living room](http://127.0.0.1:8787/?living) in separate windows. The demo is loopback only and uses the public token demo. Keep it local. Close the server with Control-C.

- Left and right change pieces. Up or down opens the collection picker. Use up or down again to browse. OK hangs a new collection. Back or Escape cancels. Back from the art exits on Tizen.
- In the picker on the current collection, Left or Right toggles Fill screen and Framed. OK saves the choice on this display. Back cancels. Living defaults to Fill and family to Framed. Fill crops edges to 16∶9 without stretching. Framed preserves the entire composition.
- OK on art shows details. OK again pauses or resumes rotation. Rotation defaults to 30 minutes. Try `python3 server.py --seconds 15` for a quick preview.
- Add a folder per person, theme or season to `.local/art/`. Put JPEG, PNG or WebP files directly inside it and restart the bridge. Use a two-digit prefix and a space to set order. The folder name becomes the collection. Pacific coast is reserved. The chosen collection persists per room. Demo and LAN choices are separate. All rooms can see all collections.
- The 108 JPEGs in `gallery/` and three built-in prints form twenty collections. The prototype draws to a 1920 × 1080 canvas. The 4K files also work independently. See ART.md for dimensions and provenance.

In a second terminal, try a message. OK stamps it as seen. Back puts it away without sending an acknowledgment. It also expires on its own.

```sh
curl -H 'Authorization: Bearer demo' -H 'Content-Type: application/json' \
  -d '{"action":"postcard","text":"Pancakes are ready.","seconds":45}' \
  http://127.0.0.1:8787/control/family

curl -H 'Authorization: Bearer demo' http://127.0.0.1:8787/control/family
```

## Living art and the dashboard

With TV 0.1.10 and bridge 0.8.1, choose **Painted hours** for three slowly changing waterfront paintings and a monthly canvas or **Tidelands** for graphic landscapes. Each scene follows the TV clock. **Drawn** in the room panel shows the last local minute rendered on the TV. Pause holds it. The readout disappears on a still fallback. The bridge returns this as `living_minute` only for a fresh, visible report matching the current item. The interval controls how long a piece hangs. Choose three hours for a longer visit.

The panel view uses the browser width for playback, lighting and covers. **House post** opens the room’s postcard. **Daily schedule** includes daylight resume where configured. Phones stack the controls above the grid. After updating the card and covers, change the Lovelace resource version and refresh open tabs.

### Keep and curate

**Keep on wall** stops timed rotation and lets the painting evolve. **Pause** freezes both. Release restarts the usual interval. Next, Previous and selecting another collection also release the work. Each room saves its hold, ratings and rotation interval across restarts. Selecting a new hold resumes a paused painting.

**Find art** searches by artist, work and collection. Choose a result to keep it in the selected room. This does not wake the TV. The finder uses thumbnail strips generated by `node tools/dashboard-art.cjs <output-directory>`. Copy the covers, all `folio-*.jpg` strips and `folio-index.json` to HA alongside the card. Only bundled art goes into these assets. Matching older copies of public works can use the strips. Personal works are listed by title.

Open **Art book** in HA to rate the current piece, play favorites, undo ratings or download a shortlist for future acquisitions. On the TV press OK, then Down, browse with Left and Right and press OK to apply. Back cancels. Love adds to favorites. More like this records a request for future curation. Less often gives a work a one-in-three chance on a forward pass, with a fallback when all works would be skipped. Never show skips it until restored. Each work has one rating per room. Renaming a file gives it a new identity.

### Seasons and the monthly canvas

The Local sky automation in `home-assistant/dashboard.yaml` uses the existing authenticated REST command. Set the weather entity to your own outdoor conditions. HA supplies the weather category and the local minutes of next sunrise and sunset on startup, on condition changes and every ten minutes. The TV uses its own local date and time. Keep the time zones aligned. After 30 minutes without updates the bridge drops the weather and the TV uses seeded fronts and an approximate northern solar year.

Use **River through the year** or **Monthly canvas** in the offline studio. Drag the date slider or tap a month. The sky menu simulates conditions locally. Live returns to the Mac clock. No weather history is fetched.

In HA choose **Art book → The monthly canvas** to hang this month or revisit a completed edition from the previous two years. The former changes daily and starts a new composition next month. The latter stays on the last day of the selected month until released. When the current monthly canvas is selected, **Mark today with a sail** adds a little boat. Take it back the same day or let it become part of that room’s edition. The Yellow stores the marked dates in local choices. The offline studio has its own temporary sails, twelve clickable month-end previews and **Save this painting** for a PNG without room lighting. Editions are generated from the date, so future renderer changes could affect reproductions.

## Shuffle collections

On the HA dashboard choose a room and tap **Shuffle** beside Collections. The current collection starts checked. Tap covers or **Select all**, then **Play shuffle**. **Edit shuffle** opens the set again. **Cancel** discards edits. Outside the editor, tap a single cover to return to ordinary playback. On the TV, hanging a different collection also ends shuffle.

Before applying per-room ratings, the Yellow deals every artwork from the chosen collections once in random order before reshuffling, avoiding an immediate repeat at the boundary. A larger collection contributes more works. The timer and Next advance the same sequence. Previous retraces the current and preceding cycle and stops at the earliest available work. Pause holds timed rotation. The title, index, lamp treatment and living artwork all follow the actual source collection. Each room remembers its selection across restarts and begins a fresh shuffle with the available collections. A restart clears navigation history.

The HA action is `script.afterglow_shuffle` with a room and a list of two or more distinct collection names. On the bridge, POST to the room's control endpoint with `{"action":"shuffle","collections":["Tidelands","Paper tides"]}`. Control status returns the selected names in `shuffle` or an empty list in single mode. No TV package change is needed.

## Try the CU7000 first

For an always-on bridge on Home Assistant Yellow, follow the [local app installation guide](home-assistant/app/README.md). The steps below also work on an existing always-on computer on a trusted private LAN. This small HTTP bridge has no transport encryption. Anyone able to intercept its traffic could see keys, messages and images. Restrict access to trusted devices. Never expose it to the internet. The first run creates .local/keys.json. Each TV build contains only its own room key. The bridge needs no HA account token. Keep the generated folders and signed packages private.

Replace 192.168.1.50 with the bridge machine's address. Prepare the package on the same machine so the keys match. If building elsewhere, securely transfer only the private prepared room directory. The LAN service serves the TV API only.

```sh
python3 server.py --prepare living --url http://192.168.1.50:8787
python3 server.py --bind 192.168.1.50
```

1. Follow Samsung's [TV setup](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-device.html) and [certificate guide](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/creating-certificates.html). Enable Developer Mode with the developer computer's IP, reboot, connect in Device Manager and register the TV DUID in your Samsung TV certificate profile. Use Permit to install applications as directed.
2. In a separate terminal with Tizen CLI and the Samsung TV tools installed, run the following from the project folder. Replace the profile, target and widget filename with your actual values. Rebuild after changing TV code, keys or the bridge address.

   ```sh
   cd dist/living
   tizen package -t wgt -s YOUR_PROFILE -- .
   tizen install -n YOUR_WIDGET.wgt -t YOUR_TARGET
   tizen run -p HaArtTV001.Afterglow -t YOUR_TARGET
   ```

3. Verify the picker, postcard, OK and receipt. Switch to HDMI and confirm visible clears within about 10 seconds plus the HA poll delay. Check long idle periods for the system screen saver. Leave normal screen protection enabled. Repeat for family with its own package and TV certificate registration. The two room builds use the same application ID on separate TVs.

## Home Assistant

Merge home-assistant/afterglow.yaml as a [package](https://www.home-assistant.io/docs/configuration/packages/), replacing all sample addresses. In HA secrets.yaml add `afterglow_auth: "Bearer REPLACE_WITH_CONTROL_KEY"` using the control value in the bridge's keys.json. Validate configuration before reloading or restarting HA. Try Developer Tools → Actions.

```yaml
action: rest_command.afterglow
data:
  room: living
  command:
    action: select
    collection: "Monet • Haystacks"
```

Use family or living. The command object accepts select with collection, next, previous, pause, resume, interval with seconds from 5 through 86400, postcard with text up to 120 characters and optional paper (classic, airmail or midnight) and seconds from 1 through 3600, or clear. Each new postcard replaces the previous one. The interval and pause settings last until restart.

Both sensors report recent client visibility. They do not measure physical TV power. Match last_postcard against last_shown to check the client reported it visible, and against acknowledged to check OK. IDs persist until superseded or the server restarts. A visible report cannot prove someone saw the picture.

### Dashboard

Load [dashboard.yaml](home-assistant/dashboard.yaml) as a second package alongside afterglow.yaml. Set the living room media player entity in both that file and [dashboard.json](home-assistant/dashboard.json). In HA secrets.yaml set `afterglow_app_url` to `http://TV_IP:8001/api/v2/applications/HaArtTV001.Afterglow`, `afterglow_gallery_url` to `http://BRIDGE_IP:8787/tv/living` and `afterglow_living_auth` to the living room bearer value. Set `afterglow_wake_auth` per the [private wake setup](home-assistant/app/README.md#optional-living-room-ip-remote). Also define `afterglow_living_url` and `afterglow_family_url` as `http://BRIDGE_IP:8787/control/living` and `http://BRIDGE_IP:8787/control/family`. Validate and check that the room sensors and scripts loaded.

With the canvas dependency installed, run `node tools/dashboard-art.cjs PATH_TO_WWW/afterglow`. Copy [afterglow-card.js](home-assistant/afterglow-card.js) beside the eighteen generated covers. Add `/local/afterglow/afterglow-card.js` as a JavaScript module resource. Only put public art there. Create a new HA dashboard with the views in dashboard.json. Reload the browser after adding the module.

Use the room buttons above the gallery to change destinations. Each room has an independent draft and receipt. The unpaired family room allows choosing its opening collection on the bridge. Launch and messaging stay hidden until configured. The four shared scripts accept `room` with `living` (default for existing callers) or `family`.

- `script.afterglow_playback` accepts `operation` with `previous`, `next`, `pause`, `resume`, `clear` or `interval`. For `interval` supply `seconds` between 5 and 86400. Clear removes the pending postcard.
- `script.afterglow_launch` sends one local app request to a powered TV and waits for visibility. The dashboard asks for confirmation because this can interrupt viewing. Do not use this manual action as a presence automation.
- `script.afterglow_collection` takes `collection` from the gallery sensor and can set up the next viewing while the app is closed.
- `script.afterglow_postcard` accepts `message` and optional `seconds`. It checks for a recent visible client. The dashboard keeps drafts in the browser. Treat sent messages as household data visible to HA and the display.

### Connecting the second display

Install a signed family build with its own key. Test HDMI, suspend and launch independently. In dashboard.yaml replace `media_player.family_room_afterglow_tv` with the verified entity and add `rest_command.afterglow_open_family_app` using the same settings as `afterglow_open_app` with a separate family app URL secret. Only then set `family_tv` beside `tv` in the Lovelace card configuration. Neither TV should share the other TV's app URL. There is no family room power action.

### Art brightness and picture light

Use bridge 0.2.3 or newer and TV app 0.1.5 or newer. The bridge uses its local time zone (HA Supervisor supplies TZ on the Yellow). In the dashboard, drag **Art brightness** to hold a manual value from 1–150% for that room. **Auto** returns to the schedule. Open **Daily schedule** to edit each target. Defaults are 75% at 7 am, 90% at 10 am, 55% at 6 pm and 30% at 10 pm. Each transition takes 15 minutes, including the morning fade from the night setting. Restoring defaults returns to Auto. The clock does not wake or switch the TV.

**Picture light** adds a warm overhead falloff. Its strength and **Paint texture** each range from 0–200%. The latter estimates glints on 41 selected paintings (TV app 0.1.8) using narrow, low-chroma ridges. The strength is tuned per reproduction. Run `node tests/texture.cjs` with the canvas dependency to verify both framings against the gallery. Try the slider around 50–100%. Compare the sky in *Wheat Field with Cypresses* at 0% and 100%. The estimate can also accentuate fine grain. No changes are baked into the originals. Menus and postcards remain legible above both effects. New rooms start with the lamp off. Per-room choices persist in choices.json.

Use `script.afterglow_brightness` with `room`, `setting` and `level`. Settings are `light` (manual percentage or auto), `morning`, `day`, `evening`, `night`, `defaults` (auto), `lamp` (quoted on/off), `glow` and `texture`. The brightness sensor reports the target, with `applied`, `lit` and `texture` from recent TV reports. Brightness percentages describe digital image intensity. They do not measure panel luminance. Above 100% digital gain can clip highlights.

### Physical light on the CU7000

The living room supports [optional physical dimming](home-assistant/app/README.md#physical-dimming-on-the-living-room-cu7000) via [Samsung IP Remote](https://github.com/TheFab21/ha-samsungtv-smart/blob/main/IP_Control_Protocol_Reference.md). The same slider and Auto schedule drive both layers. Only fresh gallery reports and a running, visible Samsung app in the TV input's Movie profile qualify. Other profiles and the family room use the software shade. An HDMI label can persist during art and will conservatively block physical dimming.

The Yellow saves the existing backlight before dimming. A 75% target with an original setting of 5 uses level 4 and about 94% software brightness. This is an approximate visual match, not a calibrated luminance or wattage measurement. Targets above 100% use software boost only. On exit or loss of fresh reports, restoration requires the same profile and a matching value. Standby, a profile change or a network outage can delay it. An unexpected backlight value takes priority over the saved setting. No input switch or wake is used for recovery.

### Observation-only CU7000 diagnostic

Run `python3 tools/observe.py --seconds 900` on a trusted Mac on the same LAN. No HA configuration changes are needed. The recorder uses existing credentials and never pairs, wakes, changes inputs, sends keys or launches an app. A sample reads Samsung's device state and app endpoints, the bridge's living-room status and HA's media player and remote. Samsung IP Remote uses one authenticated POST with the fixed read method `getTVStates`. It checks the previously paired certificate before sending the token. The [SamsungTV Smart IP Control reference](https://github.com/TheFab21/ha-samsungtv-smart/blob/main/IP_Control_Protocol_Reference.md) describes the protocol.

Use private files in `.local/` only. The existing `keys.json` needs the bridge control key. `panel.json` holds the paired IP Remote token as `token` and the SHA-256 hex fingerprint of the panel certificate as `fingerprint`. In `observe.json`, set `tv`, `bridge` and `ha` to hostnames without ports, `entity` to the common HA player/remote entity suffix, and `ha_token_file` to the local HA credential file path. The bridge and HA use trusted LAN HTTP. Keep all credentials and observations private.

Start with art visible. Hold Smart Hub, YouTube, HDMI and art for at least 20 seconds each, then leave the set off for 60 seconds. Turn it on with the remote and let it settle without input for another 30 seconds. Note actual screens and local times independently. A Home overlay may leave the previous app visible underneath. An empty HDMI input and playing content are different tests.

The recorder samples every three seconds until the deadline or Ctrl-C. Each read is timed separately. The reads run concurrently and can capture different moments during a transition. View the grouped timeline with `python3 tools/observe.py --summary .local/observations/FILE.jsonl` using the filename printed at startup. The local timestamps and activity patterns are sensitive. The recorder omits media titles, artwork, messages, tokens and raw replies. Standby may make some endpoints unreachable. A timeout alone says nothing about power. Never use these values alone to authorize an automatic input switch.

### Living room wake and daylight resume

Configure both the media player and remote entity IDs in dashboard.yaml and resume.yaml. The card expects matching entity names in the two domains. Manual wake requires the [Yellow IP Remote setup](home-assistant/app/README.md#optional-living-room-ip-remote) with bridge 0.3.2 or later. Use a working `afterglow_app_url` whose GET returns a boolean `visible`.

**Turn on & open Afterglow** requires confirmation, both HA entities off for 15 seconds, idle art and two direct standby checks. The Yellow sends one explicit power-on, then HA waits up to a minute for both power entities or visible art before a fresh readiness check (up to 15 seconds). Already visible art needs no launch. Otherwise the script can launch once after Samsung reports the TV input, a non-game picture mode and hidden YouTube and Afterglow, with no conflicting HA activity. Only a fresh gallery report confirms success. If confirmation fails, check the screen before doing anything else. A failed launch can leave the TV on. Stale HDMI labels can prevent a launch and other apps can still go undetected. Use only when present. During startup the script can repeat the read-only readiness check once after a conflicting app report, timeout or brief loss of HA power readings. Persistent app or input conflicts leave the screen alone. No mute, volume, power toggle or repeated launch commands are sent. Smart Hub can play a preview with sound.

For the separate optional resume.yaml package, store the living room Wi-Fi MAC as `afterglow_living_mac` in HA secrets and verify Wake-on-LAN is available.

**Daylight resume** starts off. Its observer pairs an on-to-off transition with visible art at shutdown or an idle transition up to ten seconds beforehand. A continuous hour off on both entities, someone home and 09:00–20:00 local time qualify one attempt per day. A restart or reload drops pending waits. The first eligible event consumes the day even in observation mode or on failure. Inspect the Daylight resume automation trace. When enabled it sends only a magic packet and waits for visible art. No automatic app POST, input change, retries or power-off. The TV can restore another source. Test last-app resume from standby under supervision before enabling it. Leave it off if the TV does not reliably resume art.

### Alternative SamsungTV Smart launch and standby example

The optional [schedule package](home-assistant/schedule.example.yaml) uses [SamsungTV Smart](https://github.com/TheFab21/ha-samsungtv-smart) through its HA actions. We reviewed [revision a532cf2](https://github.com/TheFab21/ha-samsungtv-smart/tree/a532cf22e64e78af81eda71ddb289d53abce662b). Its root LICENSE and individual file notices differ. No upstream code is bundled. Keep pairing, Wake-on-LAN and local WebSocket or REST communication in that integration. The bridge never sends TV keys.

1. On the CU7000, install and open the signed widget manually. Add `{"Afterglow":"HaArtTV001.Afterglow"}` to the integration's App list, merging with existing entries. If the app isn't discovered, try **Additional apps to detect** with the same mapping. Check the actual ID on the TV.
2. In HA Developer Tools, compare `source`, `input_source`, `app_name`, `app_id` and the visibility sensor on Smart Hub, Afterglow and HDMI. Replace the example TV entity throughout. Keep both automations disabled until the values distinguish these cases reliably. A generic TV/HDMI label alone is ambiguous. If Smart Hub isn't identifiable, launch manually.
3. With the TV already on Smart Hub, run `script.afterglow_living_open`. The script waits five seconds for a stable source and launches once by app ID. It waits up to 45 seconds for both TV identity and bridge visibility. If the TV ignores the command, inspect the trace. For a separate supervised test, change only the script's media_content_id to `HaArtTV001.Afterglow@run_app_rest`. Never add a method suffix to the App list. Sideloaded apps may be unavailable through both methods.
4. Try the same script from standby. A wake can restore the previous input. The script stops if the TV reports anything other than the configured hub after waking. Verify that HDMI remains undisturbed and that losing the bridge never leads to a second launch.
5. While the gallery is visible, run `script.afterglow_living_close` and switch to HDMI during the 11-second check. The TV should stay on. Repeat without switching and verify standby. The sensor and a new bridge request must agree with the TV, with a visibility report less than three seconds old. Stale TV state can still race a power command. Keep manual power control if results vary.

The 07:00 automation starts only from off. Midnight calls the guarded close script. Both start disabled on every HA restart. No family room power or source actions are included.

## Development

Run `python3 -m unittest discover -s tests -v`, `node --check tv/app.js` and `node --check tv/coast.js` and `node tests/tv.cjs`. Install PyYAML and Jinja2 to include the HA template tests. They evaluate the package guards without running HA. For the optional simulated display test install the dependency in ART.md and run `node tests/smoke.cjs` while a fresh default demo is running with exactly the bundled collections. It uses a mock DOM and a real canvas. It changes demo state. It does not test browser CSS, Tizen signing, hardware or a live HA installation.

For a browser test, install playwright-core and Chrome and run `node tests/dashboard.cjs PATH_TO_WWW/afterglow` with the generated covers. The test checks both rooms with simulated HA actions.

See AGENTS.md for design intent and FABLE.md for the local collaboration plan. Git ignores `.local/art/` so private collections stay local. A personal folder with the same name as a bundled collection takes precedence. Only put artwork intended for publication in `gallery/`.
