# Afterglow · ha-art-tv

A local art gallery and household post for Samsung TVs. This is a working desktop prototype and unsigned Tizen web app source. Hardware installation, Home Assistant behavior, power control and app launch still need testing.

## Try the gallery

From this folder, run `python3 server.py` with Python 3.9 or newer. Open [Family room](http://127.0.0.1:8787/) and [Living room](http://127.0.0.1:8787/?living) in separate windows. The demo is loopback only and uses the public token demo. Keep it local. Close the server with Control-C.

- Left and right change pieces. Up or down opens the collection picker. Use up or down again to browse. OK selects. Back or Escape cancels. Back from the art exits on Tizen.
- OK on art shows details. OK again pauses or resumes rotation. Rotation defaults to 30 minutes. Try `python3 server.py --seconds 15` for a quick preview.
- Add a folder per person, theme or season to `.local/art/`. Put JPEG, PNG or WebP files directly inside it and restart the bridge. Use a two-digit prefix and a space to set order. The folder name becomes the collection. Pacific coast is reserved. The chosen collection persists per room. Demo and LAN choices are separate. All rooms can see all collections.
- The 18 JPEGs in `gallery/` are 3840 × 2160. The prototype draws to a 1920 × 1080 canvas. The 4K files also work independently. See ART.md for dimensions and provenance.

In a second terminal, try a message. OK stamps it as seen. It also expires on its own.

```sh
curl -H 'Authorization: Bearer demo' -H 'Content-Type: application/json' \
  -d '{"action":"postcard","text":"Pancakes are ready.","seconds":45}' \
  http://127.0.0.1:8787/control/family

curl -H 'Authorization: Bearer demo' http://127.0.0.1:8787/control/family
```

## Try the CU7000 first

Use an existing always-on machine on a trusted private LAN. This small HTTP bridge has no transport encryption. Anyone able to intercept its traffic could see keys, messages and images. Restrict access to trusted devices. Never expose it to the internet. The first run creates .local/keys.json. Each TV build contains only its own room key. The bridge needs no HA account token. Keep the generated folders and signed packages private.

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

Merge home-assistant/afterglow.yaml as a [package](https://www.home-assistant.io/docs/configuration/packages/), replacing all three sample addresses. In HA secrets.yaml add `afterglow_auth: "Bearer REPLACE_WITH_CONTROL_KEY"` using the control value in the bridge's keys.json. Validate configuration before reloading or restarting HA. Try Developer Tools → Actions.

```yaml
action: rest_command.afterglow
data:
  room: living
  command:
    action: select
    collection: "Monet • Haystacks"
```

Use family or living. The command object accepts select with collection, next, previous, pause, resume, interval with seconds from 5 through 86400, postcard with text up to 120 characters and optional seconds from 1 through 3600, or clear. Each new postcard replaces the previous one. The interval and pause settings last until restart.

Both sensors report recent client visibility. They do not measure physical TV power. Match last_postcard against last_shown to check the client reported it visible, and against acknowledged to check OK. IDs persist until superseded or the server restarts. A visible report cannot prove someone saw the picture.

The optional schedule.example.yaml is disabled on startup. Adapt it only after testing the TV integration and real source names. The morning example powers on an off TV at 7 and selects Afterglow only if the current source is Smart Hub and the app appears in source_list. The midnight example requires both app visibility and a matching TV source. If sideloaded apps cannot be selected, use manual launch and leave the example disabled. The bridge cannot wake or foreground an app. Status can lag on input changes.

## Development

Run `python3 -m unittest discover -s tests -v`, `node --check tv/app.js` and `node --check tv/coast.js`. For the optional simulated display test install the dependency in ART.md and run `node tests/smoke.cjs` while a fresh default demo is running with exactly the bundled collections. It uses a mock DOM and a real canvas. It changes demo state. It does not test browser CSS, Tizen signing, hardware or a live HA installation.

See AGENTS.md for design intent and FABLE.md for the local collaboration plan. Git ignores `.local/art/` so private collections stay local. A personal folder with the same name as a bundled collection takes precedence. Only put artwork intended for publication in `gallery/`.
