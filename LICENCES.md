# PartyMint — third-party licences

PartyMint's own code and content (quiz questions, word lists, bluff bank,
artwork) were written for this project. The two vendored libraries below
are used unmodified.

## PeerJS client — MIT
- File: `assets/js/vendor/peerjs.min.js`
- Copyright (c) 2015 Michelle Bu and Eric Zhang, http://peerjs.com
- Full licence text: `assets/js/vendor/PEERJS-LICENCE.txt`
- Used for WebRTC signalling via the free PeerJS Cloud broker
  (0.peerjs.com) — the same pattern as Playpocket's Aether Vale co-op.
  PartyMint has no server of its own.

## qrcode (node-qrcode browser bundle) — MIT
- File: `assets/js/vendor/qrcode.min.js`
- The `qrcode` package by Ryan Day and contributors, MIT licence.
- Used only to draw the room join-link QR code in the host's lobby,
  entirely on the host's device.

## Connection services (not code)
- PeerJS Cloud broker (0.peerjs.com) — free public signalling directory.
- Google STUN servers (stun.l.google.com) — free NAT traversal help.
Neither sees game content; game data travels directly between browsers
over encrypted WebRTC data channels.
