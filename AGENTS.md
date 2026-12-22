# Afterglow

Build a Home Assistant display app for two Samsung TVs. Test first on the existing 65-inch Samsung CU7000 in the living room. The 75-inch Samsung QN90H Neo QLED is on order for the family room. Validate it separately after delivery. Protect normal viewing, especially the Xbox. No additional HDMI hardware is planned. Keep the HA credentials in HA. The LAN bridge can run on an existing computer.

## Design test for every feature

Joy, personality and originality are core requirements. A beautiful idle screen and a small delightful interaction matter as much as functional correctness. For each change, describe what the user sees from the couch, what feels specific to this home, and what disappears when the interaction ends. Cut decoration that competes with the picture. No permanent logos, dashboards, tooltips, clocks or status dots on art.

The sailboat travels between prints. Each postcard gets a stamp cut from the image already hanging on the wall. A confirmed remote press leaves an ink postmark. Give future features that kind of visual logic. Design for a D-pad first and check readability from a distance.

## Product direction

- The TV is a controllable display. Art and temporary messages are the first two uses. Keep room selection, authentication, visibility, command handling and acknowledgments separate from artwork rendering. Add typed messages for future views. Never execute arbitrary scripts or HA service calls from a received payload.
- Collections can belong to people or describe themes and seasons. Anyone in the room can choose a folder. Each TV should remember its own selection.
- Future optional living art should look still to someone watching. Compare the scene now and ten minutes later. Use a seeded clock and sparse redraws for generative work. For a traditional piece, opt in per artwork and move only a tiny authored layer, such as a reflection. Always retain a still version. Suspend work offscreen. No generic zooms, loops or warping entire paintings.
- Verify signed installation, real remote navigation, screen saver behavior, app suspend and resume, true output resolution, network recovery and HA launch on the CU7000 before promising any of them. Check the QN90H separately. Never force an input switch to recover from a missing heartbeat.

## Local collaboration

Read README.md and ART.md. Work locally. Keep .local, dist, personal art, certificates, tokens, home addresses and LAN details out of commits and review material. Never commit or push without approval. Run the Python tests and JS syntax checks after changes.
