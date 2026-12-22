# Afterglow on Home Assistant OS

The local app runs the Python bridge independently of Home Assistant Core. It serves the authenticated API on TCP 8787. Use a trusted LAN and reserve the host address. The bridge uses plain HTTP. Keep this port private.

## Install

1. Create an `afterglow` folder in the Yellow's `local_apps` Samba share. Copy this directory's Dockerfile and config.yaml there, plus server.py and the gallery directory from the repository root. Keep the folder free of secrets and signed packages. Only these two application inputs enter the image.
2. Refresh the app store and install Afterglow under Local apps. Before starting it, put the existing bridge's private `.local/keys.json` and optional `.local/choices.json` in `app_configs/local_afterglow/` using encrypted Samba. Use a new empty directory for a fresh setup. The first startup generates any missing keys file. Never replace an established keys file during an update.
3. Start the app, enable Start on boot and Watchdog, and check the log. A GET to `/tv/living` without credentials should return 401. Verify the authenticated endpoint before switching TVs.
4. Use the matching private keys on the signing Mac. Prepare and sign the TV package following the repository README with the Yellow as the bridge address. Reinstall it on the corresponding TV and confirm fresh `active` and `report_age_ms` values from the Yellow's `/control/living` endpoint. Update any existing HA REST commands and sensors to use that address.
5. Put private collections in `app_configs/local_afterglow/art/` and restart just the app to refresh the catalog. Protect that directory and its backups. The keys there grant access to the gallery and controls.

## Updates and recovery

Copy the changed sources, increment the app version in config.yaml, refresh the store and update the local app. The app's own configuration mount persists across image rebuilds. Back it up before removing or reinstalling the app. An app restart resets rotation timers, pause and pending postcards. The collection selection persists per room.
