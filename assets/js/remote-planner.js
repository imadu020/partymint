/* PartyMint remote game-night planner — pure logic, shared by the page and tests.
   Player limits mirror the app: rooms hold 2-8 (host included); Quiz Battle and
   Word Race also run solo as practice; Draw & Guess and Bluff need a guest. */
(function (global) {
  "use strict";

  var GAMES = {
    quiz: { name: "Quiz Battle", min: 1, best: "2-8", note: "fast answers score more; also runs solo as practice" },
    word: { name: "Word Race", min: 1, best: "2-8", note: "unique words win; also runs solo as practice" },
    draw: { name: "Draw & Guess", min: 2, best: "3-8", note: "one draws, everyone else guesses" },
    bluff: { name: "Bluff", min: 2, best: "4-8", note: "invent a fake answer, spot the real one; funniest with 4+" }
  };

  function clampPlayers(n) {
    n = Math.round(Number(n)) || 2;
    return Math.max(2, Math.min(8, n));
  }

  function orderFor(players) {
    if (players <= 2) return ["quiz", "word", "draw", "bluff"];
    if (players === 3) return ["quiz", "draw", "word", "bluff"];
    return ["bluff", "draw", "quiz", "word"];
  }

  function plan(players, where, minutes) {
    players = clampPlayers(players);
    minutes = [15, 30, 60, 90].indexOf(Number(minutes)) >= 0 ? Number(minutes) : 30;
    where = ["room", "zoom", "discord", "call"].indexOf(where) >= 0 ? where : "zoom";
    var order = orderFor(players);
    var count = minutes <= 15 ? 2 : minutes <= 30 ? 3 : 4;
    var games = order.slice(0, count).map(function (id) {
      return { id: id, name: GAMES[id].name, best: GAMES[id].best, note: GAMES[id].note };
    });
    var perGame = Math.round(minutes / count);
    var remote = where !== "room";
    var steps;
    if (!remote) {
      steps = [
        "Host opens PartyMint on the biggest screen and taps Create a room.",
        "Everyone else scans the QR code or types the 4-letter code on their phone - no app, no account.",
        "Host picks the first game below and starts; nobody rejoins between games."
      ];
    } else {
      var callName = where === "zoom" ? "Zoom" : where === "discord" ? "Discord" : "your video call";
      steps = [
        "Start the " + callName + " call first, so everyone can talk and laugh.",
        "Host opens PartyMint in a browser tab and taps Create a room, then pastes the join link (or the 4-letter code) into the call chat.",
        "Each player opens the link on their own phone or computer and picks a name - no app, no account, and no screen-share needed: prompts, answers and scores show on every player's own screen.",
        "Optional: the host can screen-share the room so the group also has one shared board and podium.",
        "Keep the host tab open until the party ends - the host's browser is the room, so closing it ends the game for everyone."
      ];
    }
    var verdict = players === 2
      ? "Yes - 2 people can play. Quiz Battle and Word Race are the strongest head-to-head games; Draw & Guess works too, and Bluff is playable but funniest with 4 or more."
      : "Yes - " + players + " players fit one room (PartyMint holds 2-8, host included), and all four games work at this size.";
    var invite = "Game night on PartyMint - free party games in the browser, no app and no sign-up.\n" +
      (remote ? "Join the call, then open the room link I paste in the chat (or go to partymint.pages.dev and enter the 4-letter code).\n"
              : "Bring your phone - scan the QR code on the host screen, or go to partymint.pages.dev and enter the 4-letter code.\n") +
      "Plan (" + minutes + " min, " + players + " players): " + games.map(function (g) { return g.name; }).join(" -> ") + ".";
    return {
      players: players, where: where, minutes: minutes, remote: remote,
      games: games, perGameMinutes: perGame, steps: steps,
      verdict: verdict, invite: invite
    };
  }

  var api = { GAMES: GAMES, clampPlayers: clampPlayers, orderFor: orderFor, plan: plan };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.PartyMintRemotePlanner = api;
})(typeof window !== "undefined" ? window : globalThis);
