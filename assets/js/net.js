/* PartyMint transport — PeerJS cloud broker, host-authoritative.
 * The host's browser IS the server: it owns a PMEngine.Room and relays
 * personalised views to each guest over PeerJS data connections.
 * Guests keep no game state; they render the host's views and send
 * inputs. Broker override for local testing: ?broker=host:port:path
 * (defaults to the free PeerJS cloud, 0.peerjs.com:443, path "/").
 */
(function (global) {
  "use strict";

  var PREFIX = "pm-";

  function brokerOpts() {
    var qs = new URLSearchParams(global.location.search);
    var b = qs.get("broker");
    if (b) {
      var parts = b.split(":");
      return { host: parts[0], port: Number(parts[1] || 9000), path: "/" + (parts[2] || ""), secure: false };
    }
    return { host: "0.peerjs.com", port: 443, path: "/", secure: true };
  }

  function iceServers() {
    return { iceServers: [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }] };
  }

  /* ---------------- Host side ---------------- */
  function HostSession(code, room, handlers) {
    this.code = code;
    this.room = room;
    this.handlers = handlers || {};
    this.conns = {}; // guestId -> DataConnection
    this.peer = new global.Peer(PREFIX + code, Object.assign(brokerOpts(), { config: iceServers() }));
    var self = this;
    this.peer.on("open", function () { self.handlers.onReady && self.handlers.onReady(); });
    this.peer.on("error", function (err) { self.handlers.onError && self.handlers.onError(err); });
    this.peer.on("connection", function (conn) { self._accept(conn); });
  }
  HostSession.prototype._accept = function (conn) {
    var self = this;
    conn.on("data", function (msg) {
      if (!msg || typeof msg !== "object") return;
      if (msg.t === "join") {
        var p = self.room.addPlayer(conn.peer, msg.name, msg.color);
        if (!p) {
          try { conn.send({ v: 1, t: "error", msg: "This room is full (8 players)." }); } catch (e) {}
          return;
        }
        self.conns[conn.peer] = conn;
        self.room.emitViews();
        return;
      }
      if (self.conns[conn.peer]) self.room.handleMessage(conn.peer, msg);
    });
    conn.on("close", function () {
      delete self.conns[conn.peer];
      self.room.removePlayer(conn.peer);
    });
    conn.on("error", function () {
      delete self.conns[conn.peer];
      self.room.removePlayer(conn.peer);
    });
  };
  /* Called by app.js: route engine output to connections. */
  HostSession.prototype.dispatch = function (target, msg) {
    var self = this;
    if (target === "*") {
      Object.keys(this.conns).forEach(function (id) { self._send(id, msg); });
      // The host player is local: hand it straight to the UI handler.
      this.handlers.onLocal && this.handlers.onLocal(msg);
      return;
    }
    if (target === "host") { this.handlers.onLocal && this.handlers.onLocal(msg); return; }
    this._send(target, msg);
  };
  HostSession.prototype._send = function (id, msg) {
    var c = this.conns[id];
    if (c && c.open) { try { c.send(msg); } catch (e) {} }
  };
  HostSession.prototype.destroy = function () {
    try { this.peer.destroy(); } catch (e) {}
  };

  /* ---------------- Guest side ---------------- */
  function GuestSession(code, profile, handlers) {
    this.code = code;
    this.handlers = handlers || {};
    this.peer = new global.Peer(Object.assign(brokerOpts(), { config: iceServers() }));
    var self = this;
    this.peer.on("open", function () {
      self.conn = self.peer.connect(PREFIX + code, { reliable: true });
      self.conn.on("open", function () {
        self.conn.send({ v: 1, t: "join", name: profile.name, color: profile.color });
        self.handlers.onJoined && self.handlers.onJoined();
      });
      self.conn.on("data", function (msg) { self.handlers.onMessage && self.handlers.onMessage(msg); });
      self.conn.on("close", function () { self.handlers.onClosed && self.handlers.onClosed("The host closed the room."); });
      self.conn.on("error", function () { self.handlers.onClosed && self.handlers.onClosed("Connection to the host was lost."); });
    });
    this.peer.on("error", function (err) {
      var msg = err && err.type === "peer-unavailable"
        ? "No room with that code is open. Check the code and try again."
        : "Could not reach the game network. Check your connection and try again.";
      self.handlers.onError && self.handlers.onError(msg);
    });
  }
  GuestSession.prototype.send = function (msg) {
    if (this.conn && this.conn.open) { try { this.conn.send(msg); } catch (e) {} }
  };
  GuestSession.prototype.destroy = function () {
    try { this.peer.destroy(); } catch (e) {}
  };

  global.PMNet = { HostSession: HostSession, GuestSession: GuestSession, PREFIX: PREFIX };
})(window);
