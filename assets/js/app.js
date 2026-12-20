/* PartyMint app — one page, two roles.
 * Host: runs PMEngine.Room locally, guests connect over PeerJS.
 * Guest: renders the host's personalised views, sends inputs.
 * Both roles render from the same view objects (viewFor), so the big
 * screen and the phones always agree. */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var COLORS = ["#651FFF", "#FF1744", "#00BFA5", "#FF6A00", "#2979FF", "#FFD500", "#C51162", "#00C853"];
  var profile = {
    name: localStorage.getItem("pm-name") || "",
    color: localStorage.getItem("pm-color") || COLORS[0]
  };

  var mode = null;           // 'host' | 'guest'
  var room = null;           // host only: PMEngine.Room
  var hostSession = null;    // host only
  var guestSession = null;   // guest only
  var myId = null;           // 'host' for host; own peer id for guests (set on first view: view.you)
  var myView = null;
  var phaseKey = "";
  var deadline = 0;
  var tickTimer = null;
  var lastTickSecond = -1;
  /* Device memory (store.js): the host's saved game + settings, the
   * last party's roster and recent final scores — this browser only. */
  var savedSettings = typeof PMStore !== "undefined" ? PMStore.loadSettings() : null;
  var selectedGame = savedSettings ? savedSettings.game : "quiz";
  var lastGame = null; // podium views carry no game name; remember it from play
  var lobbyView = null; // last lobby view, so a gamecard click can refresh Start

  /* ---------------- generic UI helpers ---------------- */
  function show(screenId) {
    ["scr-home", "scr-lobby", "scr-game", "scr-podium"].forEach(function (id) {
      $("#" + id).hidden = id !== screenId;
    });
    window.scrollTo(0, 0);
  }
  function toast(msg, ms) {
    var t = $("#toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.classList.remove("show"); }, ms || 3200);
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function chips(players, sortByScore) {
    var list = players.slice();
    if (sortByScore) list = PMLogic.podium(list);
    return list.map(function (p) {
      return '<span class="chip' + (p.connected ? "" : " off") + (p.waiting ? " wait" : "") + '">' +
        '<i style="background:' + esc(p.color) + '"></i>' + esc(p.name) +
        (typeof p.score === "number" ? '<b>' + p.score + "</b>" : "") +
        (p.waiting ? "<em>next game</em>" : "") + "</span>";
    }).join("");
  }
  function startCountdown(limitMs) {
    deadline = Date.now() + (limitMs || 0);
    lastTickSecond = -1;
    clearInterval(tickTimer);
    tickTimer = setInterval(tick, 200);
    tick();
  }
  function tick() {
    var bar = $("#timerbar i"), label = $("#timelabel");
    if (!bar) { clearInterval(tickTimer); return; }
    var left = Math.max(0, deadline - Date.now());
    var total = Number(bar.parentElement.dataset.total || 1);
    bar.style.width = Math.min(100, (left / total) * 100) + "%";
    if (label) label.textContent = Math.ceil(left / 1000) + "s";
    var sec = Math.ceil(left / 1000);
    if (sec <= 3 && sec >= 1 && sec !== lastTickSecond && left > 0) { lastTickSecond = sec; PMSfx.play("tick"); }
    if (left <= 0) clearInterval(tickTimer);
  }

  /* ---------------- sending inputs ---------------- */
  function sendInput(msg) {
    if (mode === "host" && room) room.handleMessage("host", msg);
    else if (guestSession) guestSession.send(Object.assign({ v: 1 }, msg));
  }

  /* ---------------- home screen ---------------- */
  function initHome() {
    var nameEl = $("#name");
    nameEl.value = profile.name;
    var sw = $("#swatches");
    sw.innerHTML = COLORS.map(function (c) {
      return '<button type="button" class="sw' + (c === profile.color ? " sel" : "") + '" data-color="' + c + '" style="background:' + c + '" aria-label="Pick colour ' + c + '" aria-pressed="' + (c === profile.color ? "true" : "false") + '"></button>';
    }).join("");
    sw.addEventListener("click", function (e) {
      var b = e.target.closest(".sw"); if (!b) return;
      profile.color = b.dataset.color;
      localStorage.setItem("pm-color", profile.color);
      $$(".sw", sw).forEach(function (x) { x.classList.toggle("sel", x === b); x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      PMSfx.play("click");
    });
    nameEl.addEventListener("change", function () {
      profile.name = PMLogic.filterText(nameEl.value.trim()).slice(0, 16);
      nameEl.value = profile.name;
      localStorage.setItem("pm-name", profile.name);
    });
    var qs = new URLSearchParams(location.search);
    if (qs.get("room")) $("#joincode").value = PMLogic.normaliseCode(qs.get("room"));
    $("#btn-create").addEventListener("click", function () {
      if (!saveName()) return;
      createRoom(0);
    });
    $("#btn-join").addEventListener("click", function () {
      if (!saveName()) return;
      var code = PMLogic.normaliseCode($("#joincode").value);
      if (!PMLogic.isValidRoomCode(code)) { toast("Enter the 4-letter room code from the host's screen."); return; }
      joinRoom(code);
    });
    $("#joincode").addEventListener("input", function () {
      this.value = PMLogic.normaliseCode(this.value).slice(0, 4);
    });
    $("#btn-forget").addEventListener("click", function () {
      if (typeof PMStore === "undefined") return;
      PMStore.clearParty();
      renderMemory();
      toast("Saved party and results cleared from this device.");
    });
    renderMemory();
    function saveName() {
      profile.name = PMLogic.filterText($("#name").value.trim()).slice(0, 16);
      $("#name").value = profile.name;
      if (!profile.name) { toast("Give yourself a player name first."); $("#name").focus(); return false; }
      localStorage.setItem("pm-name", profile.name);
      return true;
    }
  }

  /* ---------------- home: your last party (device memory) ---------------- */
  function renderMemory() {
    var card = $("#memory-card");
    if (!card || typeof PMStore === "undefined") return;
    var roster = PMStore.loadRoster();
    var history = PMStore.loadHistory();
    if (!roster.length && !history.length) { card.hidden = true; return; }
    card.hidden = false;
    $("#memory-roster-block").hidden = !roster.length;
    if (roster.length) {
      $("#memory-roster").innerHTML = chips(roster.map(function (p) {
        return { name: p.name, color: p.color, connected: true };
      }), false);
    }
    var titles = { quiz: "🧠 Quiz Battle", draw: "✏️ Draw & Guess", wordrace: "🔤 Word Race", bluff: "🎭 Bluff" };
    $("#memory-results").innerHTML = history.slice(0, 5).map(function (h) {
      var when = new Date(h.at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
      var line = h.standings.map(function (s, i) {
        return i === 0 ? "<b>" + esc(s.name) + " " + s.score + "</b>" : esc(s.name) + " " + s.score;
      }).join(" · ");
      return '<li><span class="mg">' + (titles[h.game] || h.game) + "</span>" + line +
        '<span class="mw">' + esc(when) + "</span></li>";
    }).join("");
  }

  /* ---------------- host ---------------- */
  function createRoom(attempt) {
    var code = PMLogic.genRoomCode();
    mode = "host"; myId = "host";
    room = new PMEngine.Room({
      code: code,
      send: function (target, msg) {
        if (hostSession) hostSession.dispatch(target, msg);
        else if (target === "host" || target === "*") onHostLocal(msg);
      }
    });
    room.addPlayer("host", profile.name, profile.color);
    hostSession = new PMNet.HostSession(code, room, {
      onReady: function () {
        phaseKey = "";
        render(room.viewFor("host"));
        toast("Room " + code + " is open — share the code!");
      },
      onError: function (err) {
        if (err && err.type === "unavailable-id" && attempt < 4) {
          try { hostSession.destroy(); } catch (e) {}
          createRoom(attempt + 1);
          return;
        }
        toast("Could not open the room. Check your connection and try again.");
      },
      onLocal: onHostLocal
    });
    window.addEventListener("beforeunload", hostWarn);
  }
  function hostWarn(e) { e.preventDefault(); e.returnValue = ""; }
  function onHostLocal(msg) {
    if (!msg) return;
    if (msg.t === "view") render(msg.view);
    else if (msg.t === "stroke") drawRemoteStroke(msg.seg);
    else if (msg.t === "clear") clearRemoteCanvas();
    else if (msg.t === "canvas") replayCanvas(msg.strokes);
    else if (msg.t === "error") toast(msg.msg);
  }

  /* ---------------- guest ---------------- */
  function joinRoom(code) {
    mode = "guest";
    guestSession = new PMNet.GuestSession(code, profile, {
      onJoined: function () { toast("Connected! Waiting for the room…"); },
      onMessage: function (msg) {
        if (!msg) return;
        if (msg.t === "view") { myId = msg.view.you; render(msg.view); }
        else if (msg.t === "stroke") drawRemoteStroke(msg.seg);
        else if (msg.t === "clear") clearRemoteCanvas();
        else if (msg.t === "canvas") replayCanvas(msg.strokes);
        else if (msg.t === "error") toast(msg.msg);
      },
      onClosed: function (why) {
        toast(why + " The room has ended.", 5000);
        setTimeout(function () { location.href = location.pathname; }, 1600);
      },
      onError: function (msg) { toast(msg, 5000); }
    });
  }

  /* ---------------- rendering ---------------- */
  function render(view) {
    if (!view) return;
    var prevPhase = myView ? myView.phase + "/" + (myView.gphase || "") : "";
    myView = view;
    var key = view.phase + "|" + (view.game || "") + "|" + (view.gphase || "") + "|" +
      (view.idx != null ? view.idx : "") + "|" + (view.round || "") + "|" +
      (view.drawer ? view.drawer.id : "") + "|" +
      (view.yourAnswer != null ? "a" : "") + (view.yourWord ? "w" : "") +
      (view.yourBluff ? "b" : "") + (view.yourVote ? "v" : "") + (view.youGuessed ? "g" : "");
    var phaseChanged = key !== phaseKey;
    phaseKey = key;

    if (view.phase === "lobby") { renderLobby(view, phaseChanged); return; }
    if (view.phase === "podium") { renderPodium(view); return; }
    // playing
    if (view.game) lastGame = view.game;
    show("scr-game");
    $("#roster").innerHTML = chips(view.players, true);
    var title = { quiz: "Quiz Battle", draw: "Draw & Guess", wordrace: "Word Race", bluff: "Bluff" }[view.game] || "Game";
    $("#game-title").textContent = title;
    if (phaseChanged) {
      buildGame(view);
      if (view.limitMs) {
        $("#timerbar").dataset.total = view.limitMs;
        startCountdown(view.limitMs);
      } else {
        clearInterval(tickTimer);
        $("#timerbar i").style.width = "0%";
        $("#timelabel").textContent = "";
      }
      if (view.gphase === "reveal") PMSfx.play(view.game === "quiz" || view.game === "bluff" ? "reveal" : "send");
    } else {
      updateGame(view);
    }
    if (prevPhase !== view.phase + "/" + (view.gphase || "") && view.gphase === "question") PMSfx.play("join");
  }

  function renderLobby(view, fresh) {
    show("scr-lobby");
    $("#room-code").textContent = view.code;
    $("#lobby-players").innerHTML = chips(view.players, false);
    if (typeof PMStore !== "undefined") PMStore.saveRoster(view.players);
    var joinUrl = location.origin + location.pathname + "?room=" + view.code;
    $("#join-link").textContent = joinUrl;
    if (fresh || renderLobby._qrFor !== view.code) {
      renderLobby._qrFor = view.code;
      var box = $("#qr");
      box.innerHTML = "";
      try {
        QRCode.toString(joinUrl, { type: "svg", margin: 1 }, function (err, svg) {
          if (!err && svg) box.innerHTML = svg;
        });
      } catch (e) { box.textContent = ""; }
    }
    var isHost = mode === "host";
    $("#host-controls").hidden = !isHost;
    $("#guest-wait").hidden = isHost;
    if (isHost) {
      lobbyView = view;
      updateStartState(view);
    }
  }

  /* Start gating: 2+ players can start anything. A lone host may start
   * a solo practice round of Quiz Battle or Word Race (both advance when
   * every active player has answered, so one player is enough); Draw &
   * Guess and Bluff need other players and stay gated. */
  function updateStartState(view) {
    if (!view) return;
    var btn = $("#btn-start"), hint = $("#start-hint");
    if (!btn || !hint) return;
    var n = view.players.filter(function (p) { return p.connected; }).length;
    if (n >= 2) {
      btn.disabled = false;
      hint.textContent = n + " players in. Pick a game and start!";
    } else if (n === 1 && (selectedGame === "quiz" || selectedGame === "wordrace")) {
      btn.disabled = false;
      hint.textContent = "Just you here — start a solo practice round of " +
        (selectedGame === "quiz" ? "Quiz Battle" : "Word Race") +
        ", or share the code to play with friends.";
    } else {
      btn.disabled = true;
      hint.textContent = "You need at least one guest to start. Share the code or the QR.";
    }
  }

  function renderPodium(view) {
    show("scr-podium");
    var standings = PMLogic.podium(view.players.filter(function (p) { return p.connected || p.score > 0; }));
    if (typeof PMStore !== "undefined" && lastGame && standings.length) {
      PMStore.recordResult({
        game: lastGame,
        standings: standings.map(function (p) { return { name: p.name, score: p.score }; })
      });
    }
    var medals = ["🥇", "🥈", "🥉"];
    $("#podium-list").innerHTML = standings.map(function (p, i) {
      return '<li class="pod-row' + (i === 0 ? " win" : "") + '"><span class="medal">' + (medals[i] || (i + 1) + ".") + "</span>" +
        '<i style="background:' + esc(p.color) + '"></i><span class="pname">' + esc(p.name) + "</span><b>" + p.score + "</b></li>";
    }).join("");
    if (!renderPodium._played || renderPodium._key !== standings.map(function (p) { return p.id + p.score; }).join()) {
      renderPodium._key = standings.map(function (p) { return p.id + p.score; }).join();
      renderPodium._played = true;
      PMSfx.play("win");
    }
    $("#podium-host").hidden = mode !== "host";
    $("#podium-guest").hidden = mode === "host";
  }

  /* ---------------- game screens ---------------- */
  function buildGame(view) {
    var b = $("#game-body");
    if (view.game === "quiz") return buildQuiz(b, view);
    if (view.game === "draw") return buildDraw(b, view);
    if (view.game === "wordrace") return buildWordRace(b, view);
    if (view.game === "bluff") return buildBluff(b, view);
  }
  function updateGame(view) {
    var b = $("#game-body");
    if (view.game === "quiz" && view.gphase === "question") {
      var el = $("[data-dyn='answered']", b);
      if (el) el.textContent = view.answered + " of " + view.playersActive + " answered";
    }
    if (view.game === "draw") {
      var feed = $("#feed", b);
      if (feed) { feed.innerHTML = feedHtml(view); feed.scrollTop = feed.scrollHeight; }
      var gc = $("[data-dyn='guessed']", b);
      if (gc) gc.textContent = view.guessedCount + " guessed it";
    }
    if (view.game === "wordrace" && view.gphase === "submit") {
      var s = $("[data-dyn='submitted']", b);
      if (s) s.textContent = view.submitted + " of " + view.playersActive + " in";
    }
    if (view.game === "bluff") {
      var s2 = $("[data-dyn='submitted']", b);
      if (s2) s2.textContent = (view.gphase === "write" ? view.submitted : view.voted) + " of " + view.playersActive + (view.gphase === "write" ? " bluffs in" : " votes in");
    }
  }

  /* --- Quiz --- */
  function buildQuiz(b, view) {
    if (view.gphase === "question") {
      b.innerHTML =
        '<p class="qcount">Question ' + (view.idx + 1) + " of " + view.total + "</p>" +
        '<h2 class="qtext">' + esc(view.q) + "</h2>" +
        '<div class="opts">' + view.options.map(function (o, i) {
          return '<button type="button" class="opt" data-i="' + i + '"' + (view.yourAnswer != null ? " disabled" : "") + ">" + esc(o) + "</button>";
        }).join("") + "</div>" +
        '<p class="dyn" data-dyn="answered">' + view.answered + " of " + view.playersActive + " answered</p>" +
        (view.yourAnswer != null ? '<p class="note">Locked in — waiting for the others…</p>' : "");
      $$(".opt", b).forEach(function (btn) {
        btn.addEventListener("click", function () {
          sendInput({ t: "answer", choice: Number(btn.dataset.i) });
          PMSfx.play("click");
          $$(".opt", b).forEach(function (x) { x.disabled = true; });
          btn.classList.add("mine");
        });
      });
      var mine = $$(".opt", b)[view.yourAnswer];
      if (mine) mine.classList.add("mine");
    } else if (view.gphase === "reveal") {
      var you = view.players.filter(function (p) { return p.id === myId; })[0];
      var gained = view.gained && view.gained[myId];
      b.innerHTML =
        '<p class="qcount">Question ' + (view.idx + 1) + " of " + view.total + "</p>" +
        '<h2 class="qtext">' + esc(view.q) + "</h2>" +
        '<div class="opts">' + view.options.map(function (o, i) {
          var cls = "opt";
          if (i === view.correct) cls += " right";
          else if (i === view.yourAnswer) cls += " wrongpick";
          return '<button type="button" class="' + cls + '" disabled>' + esc(o) + "</button>";
        }).join("") + "</div>" +
        '<p class="gain">' + (gained ? "+" + gained + " points!" : view.yourAnswer == null ? "No answer — no points." : "Not this time.") + "</p>";
      if (gained) PMSfx.play("correct"); else if (view.yourAnswer != null) PMSfx.play("wrong");
    }
  }

  /* --- Draw & Guess --- */
  var drawCtx = null, drawing = false, lastPt = null, brush = { color: "#222222", w: 0.012 };
  function feedHtml(view) {
    return view.feed.map(function (f) {
      return '<p class="feed-' + f.kind + '"><b>' + esc(f.name) + ":</b> " + esc(f.text) + "</p>";
    }).join("") || '<p class="feed-empty">Guesses will appear here.</p>';
  }
  function buildDraw(b, view) {
    if (view.gphase === "pick") {
      if (view.isDrawer && view.words) {
        b.innerHTML = '<h2 class="qtext">Pick a word to draw</h2><div class="opts">' +
          view.words.map(function (w) { return '<button type="button" class="opt wordpick">' + esc(w) + "</button>"; }).join("") + "</div>";
        $$(".wordpick", b).forEach(function (btn) {
          btn.addEventListener("click", function () { sendInput({ t: "pick", word: btn.textContent }); PMSfx.play("click"); });
        });
      } else {
        b.innerHTML = '<h2 class="qtext">' + esc(view.drawer.name) + " is picking a word…</h2><p class='note'>Get ready to guess!</p>";
      }
      return;
    }
    if (view.gphase === "reveal") {
      b.innerHTML = '<h2 class="qtext">The word was: ' + esc(view.word) + "</h2>" +
        '<p class="gain">' + Object.keys(view.gained || {}).map(function (pid) {
          var p = view.players.filter(function (x) { return x.id === pid; })[0];
          return p ? esc(p.name) + " +" + view.gained[pid] : "";
        }).filter(Boolean).join(" · ") + "</p>";
      return;
    }
    // draw phase
    var isDrawer = view.isDrawer;
    b.innerHTML =
      '<div class="drawwrap">' +
      '<div class="drawmain">' +
      (isDrawer ? '<p class="drawword">Draw: <b>' + esc(view.word) + "</b></p>"
                : '<p class="drawword">Word: <b class="blanks">' + esc(view.blanks) + "</b> · " + esc(view.drawer.name) + ' is drawing · <span data-dyn="guessed">' + view.guessedCount + " guessed it</span></p>") +
      '<canvas id="cv" width="800" height="560" role="img" aria-label="Live drawing canvas"></canvas>' +
      (isDrawer ? '<div class="tools">' +
        ["#222222", "#FF1744", "#2979FF", "#00C853", "#FF6A00", "#651FFF", "#FFD500", "#FFFFFF"].map(function (c) {
          return '<button type="button" class="sw2' + (brush.color === c ? " sel" : "") + '" data-c="' + c + '" style="background:' + c + '" aria-label="Brush colour"></button>';
        }).join("") +
        '<button type="button" class="toolbtn" id="brush-s">Thin</button>' +
        '<button type="button" class="toolbtn" id="brush-l">Thick</button>' +
        '<button type="button" class="toolbtn" id="cv-clear">Clear</button></div>' : "") +
      "</div>" +
      '<div class="drawside"><div id="feed">' + feedHtml(view) + "</div>" +
      (isDrawer || view.youGuessed ? "" :
        '<form id="guessform"><input type="text" id="guessin" maxlength="40" placeholder="Type your guess…" autocomplete="off" aria-label="Your guess"><button type="submit">Guess</button></form>') +
      (view.youGuessed ? '<p class="note">You got it! Watch the others.</p>' : "") +
      "</div></div>";
    var cv = $("#cv", b);
    drawCtx = cv.getContext("2d");
    drawCtx.lineCap = "round"; drawCtx.lineJoin = "round";
    drawCtx.fillStyle = "#ffffff"; drawCtx.fillRect(0, 0, cv.width, cv.height);
    if (!isDrawer) sendInput({ t: "sync" });
    if (isDrawer) {
      $$(".sw2", b).forEach(function (btn) {
        btn.addEventListener("click", function () {
          brush.color = btn.dataset.c;
          $$(".sw2", b).forEach(function (x) { x.classList.toggle("sel", x === btn); });
        });
      });
      $("#brush-s").addEventListener("click", function () { brush.w = 0.007; });
      $("#brush-l").addEventListener("click", function () { brush.w = 0.02; });
      $("#cv-clear").addEventListener("click", function () {
        drawCtx.fillStyle = "#ffffff"; drawCtx.fillRect(0, 0, cv.width, cv.height);
        sendInput({ t: "clear" });
      });
      var pt = function (e) {
        var r = cv.getBoundingClientRect();
        return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
      };
      cv.addEventListener("pointerdown", function (e) {
        drawing = true; lastPt = pt(e); cv.setPointerCapture(e.pointerId);
      });
      cv.addEventListener("pointermove", function (e) {
        if (!drawing) return;
        var p = pt(e);
        var seg = { x1: lastPt.x, y1: lastPt.y, x2: p.x, y2: p.y, c: brush.color, w: brush.w };
        paintSeg(seg);
        sendInput({ t: "stroke", seg: seg });
        lastPt = p;
      });
      ["pointerup", "pointercancel", "pointerleave"].forEach(function (ev) {
        cv.addEventListener(ev, function () { drawing = false; });
      });
    }
    var gf = $("#guessform", b);
    if (gf) gf.addEventListener("submit", function (e) {
      e.preventDefault();
      /* Capture the input BEFORE sendInput: a correct guess makes the
       * engine synchronously rebuild this DOM, so re-querying #guessin
       * afterwards can return null and throw. Setting .value on the
       * captured (possibly detached) node is harmless. */
      var inp = $("#guessin");
      var v = inp ? inp.value.trim() : "";
      if (v) { sendInput({ t: "guess", text: v }); PMSfx.play("send"); }
      if (inp) inp.value = "";
    });
    var feed = $("#feed", b);
    if (feed) feed.scrollTop = feed.scrollHeight;
  }
  function paintSeg(seg) {
    if (!drawCtx) return;
    var cv = drawCtx.canvas;
    drawCtx.strokeStyle = seg.c;
    drawCtx.lineWidth = Math.max(1, seg.w * cv.width);
    drawCtx.beginPath();
    drawCtx.moveTo(seg.x1 * cv.width, seg.y1 * cv.height);
    drawCtx.lineTo(seg.x2 * cv.width, seg.y2 * cv.height);
    drawCtx.stroke();
  }
  function drawRemoteStroke(seg) { paintSeg(seg); }
  function clearRemoteCanvas() {
    if (!drawCtx) return;
    drawCtx.fillStyle = "#ffffff";
    drawCtx.fillRect(0, 0, drawCtx.canvas.width, drawCtx.canvas.height);
  }
  function replayCanvas(strokes) {
    clearRemoteCanvas();
    (strokes || []).forEach(paintSeg);
  }

  /* --- Word Race --- */
  function buildWordRace(b, view) {
    if (view.gphase === "submit") {
      b.innerHTML =
        '<p class="qcount">Round ' + view.round + " of " + view.rounds + "</p>" +
        '<h2 class="qtext">' + esc(view.category) + ' starting with <span class="bigletter">' + esc(view.letter) + "</span></h2>" +
        (view.yourWord
          ? '<p class="gain">Locked in: ' + esc(view.yourWord) + "</p>"
          : '<form id="wrform"><input type="text" id="wrin" maxlength="30" placeholder="Your word…" autocomplete="off" aria-label="Your word"><button type="submit">Lock it in</button></form>' +
            '<p class="note">It must be a real ' + esc(view.category.toLowerCase()) + ' word in our word list, starting with ' + esc(view.letter) + '. Same word as someone else = both get 0.</p>') +
        '<p class="dyn" data-dyn="submitted">' + view.submitted + " of " + view.playersActive + " in</p>";
      var f = $("#wrform", b);
      if (f) f.addEventListener("submit", function (e) {
        e.preventDefault();
        /* Capture before sendInput — the engine may rebuild this DOM
         * synchronously (see the guess form). */
        var inp = $("#wrin");
        var v = inp ? inp.value.trim() : "";
        if (v) { sendInput({ t: "word", text: v }); PMSfx.play("send"); }
      });
    } else if (view.gphase === "results") {
      b.innerHTML =
        '<p class="qcount">Round ' + view.round + " of " + view.rounds + " — results</p>" +
        '<h2 class="qtext">' + esc(view.category) + " · " + esc(view.letter) + "</h2>" +
        '<div class="rows">' + view.rows.map(function (r) {
          var tag = r.verdict === "ok" ? "+" + r.points : r.verdict === "dup" ? "cancelled — duplicate" : "not counted (" + esc(r.reason.replace(/-/g, " ")) + ")";
          return '<p class="resrow ' + r.verdict + '"><b>' + esc(r.name) + ":</b> " + esc(r.answer) + ' <span>' + tag + "</span></p>";
        }).join("") + "</div>";
    }
  }

  /* --- Bluff --- */
  function buildBluff(b, view) {
    if (view.gphase === "write") {
      b.innerHTML =
        '<p class="qcount">Round ' + view.round + " of " + view.rounds + "</p>" +
        '<h2 class="qtext">' + esc(view.q) + "</h2>" +
        (view.yourBluff
          ? '<p class="gain">Your bluff is in: “' + esc(view.yourBluff) + '”</p>'
          : '<form id="blform"><input type="text" id="blin" maxlength="80" placeholder="Invent a believable fake answer…" autocomplete="off" aria-label="Your bluff"><button type="submit">Send bluff</button></form>' +
            '<p class="note">You score 200 for every player who believes your bluff. Don\'t write the real answer!</p>') +
        '<p class="dyn" data-dyn="submitted">' + view.submitted + " of " + view.playersActive + " bluffs in</p>";
      var f = $("#blform", b);
      if (f) f.addEventListener("submit", function (e) {
        e.preventDefault();
        /* Capture before sendInput — the engine may rebuild this DOM
         * synchronously (see the guess form). */
        var inp = $("#blin");
        var v = inp ? inp.value.trim() : "";
        if (v) { sendInput({ t: "bluff", text: v }); PMSfx.play("send"); }
      });
    } else if (view.gphase === "vote") {
      b.innerHTML =
        '<p class="qcount">Round ' + view.round + " of " + view.rounds + " — vote</p>" +
        '<h2 class="qtext">' + esc(view.q) + "</h2>" +
        '<p class="note">Which one is the REAL answer?</p>' +
        '<div class="opts">' + view.options.map(function (o) {
          return '<button type="button" class="opt voteopt' + (view.yourVote === o.id ? " mine" : "") + '" data-id="' + o.id + '"' + (view.yourVote ? " disabled" : "") + ">" + esc(o.text) + (o.mine ? ' <em>(your bluff)</em>' : "") + "</button>";
        }).join("") + "</div>" +
        '<p class="dyn" data-dyn="submitted">' + view.voted + " of " + view.playersActive + " votes in</p>";
      $$(".voteopt", b).forEach(function (btn) {
        btn.addEventListener("click", function () {
          sendInput({ t: "vote", id: btn.dataset.id });
          PMSfx.play("click");
        });
      });
    } else if (view.gphase === "reveal") {
      b.innerHTML =
        '<p class="qcount">Round ' + view.round + " of " + view.rounds + " — the truth</p>" +
        '<h2 class="qtext">' + esc(view.q) + "</h2>" +
        '<div class="rows">' + view.rows.map(function (r) {
          return '<p class="resrow ' + (r.real ? "ok" : "") + '"><b>' + esc(r.text) + "</b> — " +
            (r.real ? "the REAL answer" : "bluff by " + esc(r.authorName || "?")) +
            (r.voters.length ? " · fooled/picked by: " + r.voters.map(esc).join(", ") : " · nobody picked it") +
            (r.points ? " · +" + r.points : "") + "</p>";
        }).join("") + "</div>" +
        '<p class="note">Why it\'s true: ' + esc(view.fact) + "</p>" +
        (view.gained && view.gained[myId] ? '<p class="gain">+' + view.gained[myId] + " points!</p>" : "");
    }
  }

  /* ---------------- lobby controls ---------------- */
  function persistSettings() {
    if (typeof PMStore === "undefined") return;
    PMStore.saveSettings({
      game: selectedGame,
      quiz: { category: $("#set-quiz-cat").value, questions: Number($("#set-quiz-n").value), seconds: Number($("#set-quiz-s").value) },
      draw: { seconds: Number($("#set-draw-s").value) },
      wordrace: { rounds: Number($("#set-wr-n").value) },
      bluff: { rounds: Number($("#set-bluff-n").value) }
    });
  }
  function applySavedSettings() {
    if (!savedSettings) return;
    selectedGame = savedSettings.game;
    $$(".gamecard").forEach(function (x) { x.classList.toggle("sel", x.dataset.game === selectedGame); x.setAttribute("aria-pressed", x.dataset.game === selectedGame ? "true" : "false"); });
    $$(".settings").forEach(function (s) { s.hidden = s.dataset.for !== selectedGame; });
    $("#set-quiz-cat").value = savedSettings.quiz.category;
    if (!$("#set-quiz-cat").value) $("#set-quiz-cat").value = "mixed"; // saved pack was deleted — fall back, never a blank picker
    $("#set-quiz-n").value = String(savedSettings.quiz.questions);
    $("#set-quiz-s").value = String(savedSettings.quiz.seconds);
    $("#set-draw-s").value = String(savedSettings.draw.seconds);
    $("#set-wr-n").value = String(savedSettings.wordrace.rounds);
    $("#set-bluff-n").value = String(savedSettings.bluff.rounds);
  }
  /* Custom packs (packs.js) join the quiz category picker as their
   * own group — built-in categories are untouched. */
  function populatePackOptions() {
    var sel = $("#set-quiz-cat");
    if (!sel || typeof PMPacks === "undefined") return;
    var old = $("#quiz-packs", sel);
    if (old) old.remove();
    var packs = PMPacks.listPacks();
    if (!packs.length) return;
    var group = document.createElement("optgroup");
    group.id = "quiz-packs";
    group.label = "My packs (this device)";
    packs.forEach(function (p) {
      var opt = document.createElement("option");
      opt.value = "pack:" + p.id;
      opt.textContent = "★ " + p.name + " (" + p.questions.length + " questions)";
      group.appendChild(opt);
    });
    sel.appendChild(group);
  }
  function initLobbyControls() {
    populatePackOptions();
    $$(".gamecard").forEach(function (card) {
      card.addEventListener("click", function () {
        selectedGame = card.dataset.game;
        $$(".gamecard").forEach(function (x) { x.classList.toggle("sel", x === card); x.setAttribute("aria-pressed", x === card ? "true" : "false"); });
        $$(".settings").forEach(function (s) { s.hidden = s.dataset.for !== selectedGame; });
        PMSfx.play("click");
        persistSettings();
        if (mode === "host") updateStartState(lobbyView);
      });
    });
    $$(".settings select").forEach(function (sel) {
      sel.addEventListener("change", persistSettings);
    });
    applySavedSettings();
    /* Deep link from a game guide (/?game=draw): preselect that game in
     * the lobby so the visitor lands on the game they came for. An
     * unknown value is ignored; saved settings still apply otherwise. */
    var wantGame = new URLSearchParams(location.search).get("game");
    if (["quiz", "draw", "wordrace", "bluff"].indexOf(wantGame) >= 0) {
      selectedGame = wantGame;
      $$(".gamecard").forEach(function (x) { x.classList.toggle("sel", x.dataset.game === selectedGame); x.setAttribute("aria-pressed", x.dataset.game === selectedGame ? "true" : "false"); });
      $$(".settings").forEach(function (s) { s.hidden = s.dataset.for !== selectedGame; });
    }
    $("#btn-copy").addEventListener("click", function () {
      var url = $("#join-link").textContent;
      if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast("Join link copied!"); });
    });
    $("#btn-start").addEventListener("click", function () {
      if (!room) return;
      var settings = {};
      if (selectedGame === "quiz") {
        settings = { category: $("#set-quiz-cat").value, questions: Number($("#set-quiz-n").value), seconds: Number($("#set-quiz-s").value) };
        if (settings.category.indexOf("pack:") === 0) {
          var pack = typeof PMPacks !== "undefined" ? PMPacks.getPack(settings.category.slice(5)) : null;
          if (!pack) { toast("That custom pack is no longer on this device. Pick another category or rebuild it in the Quiz Builder."); return; }
          settings.packQuestions = pack.questions;
        }
      } else if (selectedGame === "draw") {
        settings = { seconds: Number($("#set-draw-s").value) };
      } else if (selectedGame === "wordrace") {
        settings = { rounds: Number($("#set-wr-n").value), seconds: 30 };
      } else if (selectedGame === "bluff") {
        settings = { rounds: Number($("#set-bluff-n").value), seconds: 45 };
      }
      PMSfx.play("join");
      room.startGame(selectedGame, settings);
    });
    $("#btn-again").addEventListener("click", function () {
      if (room) { room.endToLobby(); }
    });
    $("#mute").addEventListener("click", function () {
      var m = PMSfx.toggleMute();
      this.textContent = m ? "🔇" : "🔊";
    });
    if (PMSfx.muted) $("#mute").textContent = "🔇";
  }

  document.addEventListener("DOMContentLoaded", function () {
    initHome();
    initLobbyControls();
    show("scr-home");
  });
})();
