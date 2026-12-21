# Review and implementation brief for Claude Fable

Work with Codex on Afterglow in this local checkout. Start by reading AGENTS.md, README.md, server.py, tv/ and home-assistant/. Do not read .local/, dist/, user secrets or certificate files. Review the prototype independently. Record concrete findings, grouped by severity with file references, in REVIEW.md.

Own the next TV-facing iteration in tv/ and its tests. Give the collection picker a memorable, couch-readable design that preserves the current artwork until OK. Make slow requests and failed images recover gracefully. Verify D-pad, Back, stale messages, suspend and resume. Preserve the quiet idle image, the stamp and the ink confirmation. Keep very slow art as future scope. Communicate proposed bridge protocol changes in REVIEW.md before editing shared interfaces.

Codex owns server.py, HA packages, installation and integration tests. Flag assumptions about Samsung hardware explicitly. Run the available local tests. End with changes made, unresolved findings and a short device test plan. No publishing, pushing, credential changes or live household actions.
