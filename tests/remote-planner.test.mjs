import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const P = require("../assets/js/remote-planner.js");

let pass = 0, fail = 0;
function ok(cond, label) { if (cond) pass++; else { fail++; console.log("FAIL:", label); } }

// player clamping to the app's real room limits (2-8, host included)
ok(P.clampPlayers(1) === 2, "clamp low");
ok(P.clampPlayers(9) === 8, "clamp high");
ok(P.clampPlayers("x") === 2, "clamp junk");
ok(P.clampPlayers(5) === 5, "clamp mid");

// per-game minimums match the app (solo practice quiz/word; draw/bluff need a guest)
ok(P.GAMES.quiz.min === 1 && P.GAMES.word.min === 1, "solo practice games");
ok(P.GAMES.draw.min === 2 && P.GAMES.bluff.min === 2, "guest-needed games");

// 2-player plan leads with head-to-head games, bluff last
const two = P.plan(2, "zoom", 30);
ok(two.games[0].name === "Quiz Battle", "2p first game");
ok(two.verdict.includes("2 people can play"), "2p verdict");
ok(two.steps.some(s => s.includes("no screen-share needed")), "remote no-share step");
ok(two.steps.some(s => s.includes("host tab open")), "host-tab honesty");
ok(two.invite.includes("no app and no sign-up"), "invite text");

// big group leads with bluff/draw; same-room steps mention QR
const six = P.plan(6, "room", 60);
ok(six.games[0].name === "Bluff" && six.games.length === 4, "6p order+count");
ok(six.steps.some(s => s.includes("QR")), "room QR step");
ok(six.remote === false, "room not remote");

// short session = 2 games; bad inputs fall back safely
ok(P.plan(4, "discord", 15).games.length === 2, "15min = 2 games");
ok(P.plan(4, "nope", 999).where === "zoom" && P.plan(4, "nope", 999).minutes === 30, "fallbacks");
ok(P.plan(8, "call", 90).perGameMinutes === 23, "per-game minutes");

console.log(`remote-planner: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
