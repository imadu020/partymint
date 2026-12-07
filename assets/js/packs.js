/* PartyMint custom quiz packs — hosts write their own Quiz Battle
 * question packs (the feature Jackbox-style games charge for). Packs
 * live in this browser's localStorage, on this device only: no
 * account, no server, nothing is uploaded. A pack can be exported as
 * a .json file and imported on another device — that file is the
 * host's own content, shared by the host, never by us.
 * Loaded by the builder page and the app in the browser, and by the
 * Node unit tests (tests/packs.test.mjs) — the same testable-module
 * pattern as store.js / logic.js, so the code that ships is the code
 * that is tested. */
(function (global) {
  "use strict";

  var PACKS_KEY = "pm-packs";
  var FORMAT = "partymint-quiz-pack";
  var FORMAT_VERSION = 1;
  var MAX_PACKS = 20;
  var MAX_QUESTIONS = 50;
  var NAME_MAX = 60;
  var Q_MAX = 300;
  var OPT_MAX = 120;

  /* Storage is injectable so the Node tests can pass a fake; in the
   * browser it defaults to this device's localStorage. Every access
   * is guarded — private mode / disabled storage just means no packs. */
  function storage(custom) {
    if (custom) return custom;
    try { return global.localStorage || null; } catch (e) { return null; }
  }
  function readAll(custom) {
    var s = storage(custom); if (!s) return [];
    try {
      var raw = s.getItem(PACKS_KEY);
      var parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  }
  function writeAll(packs, custom) {
    var s = storage(custom); if (!s) return false;
    try { s.setItem(PACKS_KEY, JSON.stringify(packs)); return true; } catch (e) { return false; }
  }

  function makeId() {
    return "p" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  }
  function isPackId(id) {
    return typeof id === "string" && /^p[a-z0-9]{4,24}$/.test(id);
  }

  /* ---------------- validation ----------------
   * The same bar the built-in banks in data.js pass: a non-empty
   * question, exactly 4 non-empty options, all options distinct, and
   * exactly one marked correct answer (the `a` index, 0–3). Returns
   * { ok, errors:[human-readable reasons] } — callers must show the
   * reasons; an invalid pack is refused, never silently fixed. */
  function validateQuestion(q, idx) {
    var errors = [];
    var where = "Question " + (idx + 1);
    if (!q || typeof q !== "object") { errors.push(where + ": not a question object."); return errors; }
    if (typeof q.q !== "string" || !q.q.trim()) errors.push(where + ": the question text is empty.");
    else if (q.q.trim().length > Q_MAX) errors.push(where + ": the question text is over " + Q_MAX + " characters.");
    if (!Array.isArray(q.o) || q.o.length !== 4) {
      errors.push(where + ": it must have exactly 4 options.");
    } else {
      var seen = {};
      q.o.forEach(function (o, i) {
        if (typeof o !== "string" || !o.trim()) errors.push(where + ": option " + (i + 1) + " is empty.");
        else if (o.trim().length > OPT_MAX) errors.push(where + ": option " + (i + 1) + " is over " + OPT_MAX + " characters.");
        var key = typeof o === "string" ? o.trim().toLowerCase() : "";
        if (key) {
          if (seen[key]) errors.push(where + ": options must all be different — \"" + o.trim() + "\" appears twice.");
          seen[key] = 1;
        }
      });
    }
    if (typeof q.a !== "number" || !isFinite(q.a) || Math.floor(q.a) !== q.a || q.a < 0 || q.a > 3) {
      errors.push(where + ": exactly one correct answer must be marked (option 1–4).");
    }
    return errors;
  }
  function validatePack(pack) {
    var errors = [];
    if (!pack || typeof pack !== "object") return { ok: false, errors: ["That is not a quiz pack."] };
    if (typeof pack.name !== "string" || !pack.name.trim()) errors.push("The pack needs a name.");
    else if (pack.name.trim().length > NAME_MAX) errors.push("The pack name is over " + NAME_MAX + " characters.");
    if (!Array.isArray(pack.questions) || !pack.questions.length) {
      errors.push("The pack needs at least 1 question.");
    } else {
      if (pack.questions.length > MAX_QUESTIONS) {
        errors.push("A pack can hold at most " + MAX_QUESTIONS + " questions (this one has " + pack.questions.length + ").");
      }
      pack.questions.forEach(function (q, i) {
        validateQuestion(q, i).forEach(function (e) { errors.push(e); });
      });
    }
    return { ok: errors.length === 0, errors: errors };
  }

  /* Normalise a VALID pack into the stored shape (trimmed strings).
   * Only call after validatePack passes. */
  function cleanPack(pack, id) {
    return {
      id: isPackId(id) ? id : (isPackId(pack.id) ? pack.id : makeId()),
      name: pack.name.trim().slice(0, NAME_MAX),
      questions: pack.questions.map(function (q) {
        return {
          q: q.q.trim().slice(0, Q_MAX),
          o: q.o.map(function (o) { return o.trim().slice(0, OPT_MAX); }),
          a: q.a
        };
      })
    };
  }

  /* ---------------- CRUD (device-local) ---------------- */
  function listPacks(custom) {
    return readAll(custom).filter(function (p) {
      return p && isPackId(p.id) && validatePack(p).ok;
    }).map(function (p) { return cleanPack(p, p.id); });
  }
  function getPack(id, custom) {
    var all = listPacks(custom);
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i];
    return null;
  }
  function createPack(input, custom) {
    var v = validatePack(input);
    if (!v.ok) return { ok: false, errors: v.errors };
    var all = listPacks(custom);
    if (all.length >= MAX_PACKS) {
      return { ok: false, errors: ["This device already holds " + MAX_PACKS + " packs — delete one first."] };
    }
    var pack = cleanPack(input, null);
    all.push(pack);
    if (!writeAll(all, custom)) return { ok: false, errors: ["Could not save — this browser's storage is unavailable."] };
    return { ok: true, pack: pack };
  }
  function updatePack(id, input, custom) {
    var all = listPacks(custom);
    var idx = -1;
    all.forEach(function (p, i) { if (p.id === id) idx = i; });
    if (idx < 0) return { ok: false, errors: ["That pack no longer exists on this device."] };
    var v = validatePack(input);
    if (!v.ok) return { ok: false, errors: v.errors };
    var pack = cleanPack(input, id);
    all[idx] = pack;
    if (!writeAll(all, custom)) return { ok: false, errors: ["Could not save — this browser's storage is unavailable."] };
    return { ok: true, pack: pack };
  }
  function deletePack(id, custom) {
    var all = listPacks(custom);
    var kept = all.filter(function (p) { return p.id !== id; });
    if (kept.length === all.length) return false;
    return writeAll(kept, custom);
  }

  /* ---------------- export / import (the second surface) ----------------
   * Export is a plain JSON file the host saves and shares themselves.
   * Import re-validates everything and refuses bad files with the
   * reason — a refused import changes nothing on the device. */
  function exportPack(pack) {
    var v = validatePack(pack);
    if (!v.ok) return { ok: false, errors: v.errors };
    var clean = cleanPack(pack, pack.id);
    return {
      ok: true,
      filename: clean.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) + ".quiz-pack.json",
      json: JSON.stringify({ app: FORMAT, version: FORMAT_VERSION, pack: { name: clean.name, questions: clean.questions } }, null, 2)
    };
  }
  function parseImport(text) {
    var data;
    try { data = JSON.parse(text); }
    catch (e) { return { ok: false, errors: ["That file is not valid JSON — it is not a PartyMint quiz pack file."] }; }
    if (!data || typeof data !== "object" || data.app !== FORMAT || !data.pack) {
      return { ok: false, errors: ["That file is not a PartyMint quiz pack (missing the pack marker). Export the pack from PartyMint and import that file."] };
    }
    var v = validatePack(data.pack);
    if (!v.ok) return { ok: false, errors: v.errors };
    return { ok: true, pack: cleanPack(data.pack, null) };
  }
  function importPack(text, custom) {
    var parsed = parseImport(text);
    if (!parsed.ok) return parsed;
    var all = listPacks(custom);
    if (all.length >= MAX_PACKS) {
      return { ok: false, errors: ["This device already holds " + MAX_PACKS + " packs — delete one first."] };
    }
    all.push(parsed.pack); // fresh id on this device: imports never overwrite an existing pack
    if (!writeAll(all, custom)) return { ok: false, errors: ["Could not save — this browser's storage is unavailable."] };
    return { ok: true, pack: parsed.pack };
  }

  var api = {
    PACKS_KEY: PACKS_KEY,
    FORMAT: FORMAT,
    MAX_PACKS: MAX_PACKS,
    MAX_QUESTIONS: MAX_QUESTIONS,
    isPackId: isPackId,
    validateQuestion: validateQuestion,
    validatePack: validatePack,
    listPacks: listPacks,
    getPack: getPack,
    createPack: createPack,
    updatePack: updatePack,
    deletePack: deletePack,
    exportPack: exportPack,
    parseImport: parseImport,
    importPack: importPack
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  global.PMPacks = api;
})(typeof window !== "undefined" ? window : globalThis);
