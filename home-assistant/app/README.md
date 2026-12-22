# Afterglow on Home Assistant OS

The local app runs the Python bridge independently of Home Assistant Core. It serves the authenticated API on TCP 8787. Use a trusted LAN and reserve the host address. The bridge uses plain HTTP. Keep this port private.

## Install

1. Create an `afterglow` folder in the Yellow's `local_apps` Samba share. Copy this directory's Dockerfile and config.yaml there, plus server.py, samsung_wake.py, backlight.py and the gallery directory from the repository root. Keep the folder free of secrets and signed packages. Keep all pairing files in the private configuration mount.
2. Refresh the app store and install Afterglow under Local apps. Before starting it, put the existing bridge's private `.local/keys.json` and optional `.local/choices.json` in `app_configs/local_afterglow/` using encrypted Samba. Use a new empty directory for a fresh setup. The first startup generates any missing keys file. Never replace an established keys file during an update.
3. Start the app, enable Start on boot and Watchdog, and check the log. A GET to `/tv/living` without credentials should return 401. Verify the authenticated endpoint before switching TVs.
4. Use the matching private keys on the signing Mac. Prepare and sign the TV package following the repository README with the Yellow as the bridge address. Reinstall it on the corresponding TV and confirm fresh `active` and `report_age_ms` values from the Yellow's `/control/living` endpoint. Update any existing HA REST commands and sensors to use that address.
5. Put private collections in `app_configs/local_afterglow/art/` and restart just the app to refresh the catalog. Protect that directory and its backups. The keys there grant access to the gallery and controls.

## Updates and recovery

Copy the changed sources, increment the app version in config.yaml, refresh the store and update the local app. The app's own configuration mount persists across image rebuilds. Back it up before removing or reinstalling the app. An app restart resets rotation timers, pause and pending postcards. The collection selection persists per room.

## Optional living-room IP Remote

On the CU7000 enable IP Remote and Power On with Mobile. Use an existing trusted Samsung IP Remote pairing. Via encrypted Samba place `living-wake.json` in `app_configs/local_afterglow/`. Its fields are the reserved IPv4 address `host`, the paired `token`, the SHA-256 hex `fingerprint` of the TV's DER certificate on port 1516 and an independent random `wake_key` (generate with `python3 -c 'import secrets; print(secrets.token_urlsafe(40))'`). Protect the file and backups. A certificate change requires manual verification. No automatic enrollment or fallback.

Set `afterglow_wake_auth` in HA secrets.yaml to `"Bearer YOUR_WAKE_KEY"`. Keep TCP 8788 private to the Supervisor network. Never publish it on the LAN. Restart the app after provisioning. Check `rest_command.afterglow_panel_status` from HA with response data enabled. Expect powerOn while viewing and powerOff in reachable standby. This GET never requests a power change. Only the manual wake script should call the internal POST. Do not bind that REST command directly to a button or automation as that skips HA's additional guards. Without a pairing file the listener stays off. Define a dummy secret if loading the dashboard package without wake.

## Physical dimming on the living-room CU7000

Bridge 0.4.0 uses the pairing above. To opt in, place an empty `cu7000-backlight.enabled` file beside `living-wake.json` in the private configuration mount and restart the app. Remove the flag and restart to disable. A pending restoration is still processed. No pairing, demo mode or no opt-in means software dimming only for new sessions.

The authenticated living-room control response includes `backlight` with state and verified original/current panel values while tracking. The HA target stays in `brightness`. The TV reports its remaining software adjustment in `applied`. Check for `idle` after exit. If `pending` persists, check power, connectivity and the TV input's Movie profile. Keep the private `living-restore.json` intact. It includes the TV pin and the saved levels. Allow the worker to finish before removing the app or replacing a pairing. If the Yellow is unavailable, use the TV's Brightness setting in the original profile to restore the saved value manually.
