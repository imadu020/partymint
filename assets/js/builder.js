/* PartyMint Quiz Builder page — create, edit, delete, export and
 * import custom Quiz Battle packs. All data work goes through
 * PMPacks (packs.js); packs live in this browser's localStorage on
 * this device only. Export downloads the host's own pack as a .json
 * file — a plain file save, nothing is uploaded anywhere. */
(function () {
  "use strict";

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var editingId = null; // null = a new pack

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function showErrors(errors) {
    var box = $("#pack-errors");
    if (!errors || !errors.length) { box.hidden = true; box.innerHTML = ""; return; }
    box.hidden = false;
    box.innerHTML = "<b>That pack can't be saved yet:</b><ul>" +
      errors.map(function (e) { return "<li>" + esc(e) + "</li>"; }).join("") + "</ul>";
    box.scrollIntoView({ block: "nearest" });
  }
  function status(msg) { $("#builder-status").textContent = msg || ""; }

  /* ---------------- pack list ---------------- */
  function renderList() {
    var packs = PMPacks.listPacks();
    var wrap = $("#pack-list");
    $("#pack-empty").hidden = packs.length > 0;
    wrap.innerHTML = packs.map(function (p) {
      return '<div class="packrow"><div class="packmeta"><b>' + esc(p.name) + '</b>' +
        '<span>' + p.questions.length + " question" + (p.questions.length === 1 ? "" : "s") + "</span></div>" +
        '<div class="packbtns">' +
        '<button type="button" class="btn small" data-act="edit" data-id="' + p.id + '">Edit</button>' +
        '<button type="button" class="btn small ghost" data-act="export" data-id="' + p.id + '">Export .json</button>' +
        '<button type="button" class="btn small ghost" data-act="delete" data-id="' + p.id + '">Delete</button>' +
        "</div></div>";
    }).join("");
  }

  /* ---------------- editor ---------------- */
  function questionRow(q, idx) {
    q = q || { q: "", o: ["", "", "", ""], a: 0 };
    var div = document.createElement("div");
    div.className = "qedit";
    div.innerHTML =
      '<div class="qedit-head"><b>Question ' + (idx + 1) + '</b>' +
      '<button type="button" class="btn small ghost" data-act="delq">Remove question</button></div>' +
      '<input type="text" class="q-text" maxlength="300" placeholder="Type the question…" value="' + esc(q.q) + '">' +
      q.o.map(function (o, i) {
        return '<label class="optrow"><input type="radio" name="correct-' + idx + '" value="' + i + '"' +
          (q.a === i ? " checked" : "") + '><span class="opttag">' +
          (q.a === i ? "Correct answer" : "Mark correct") + '</span>' +
          '<input type="text" class="q-opt" maxlength="120" placeholder="Option ' + (i + 1) + '" value="' + esc(o) + '"></label>';
      }).join("");
    return div;
  }
  function renumber() {
    $$(".qedit").forEach(function (row, i) {
      $(".qedit-head b", row).textContent = "Question " + (i + 1);
      $$('input[type="radio"]', row).forEach(function (r) { r.name = "correct-" + i; });
    });
  }
  function openEditor(pack) {
    editingId = pack ? pack.id : null;
    $("#editor-title").textContent = pack ? "Edit pack" : "New pack";
    $("#pack-name").value = pack ? pack.name : "";
    var box = $("#q-list");
    box.innerHTML = "";
    var qs = pack ? pack.questions : [{ q: "", o: ["", "", "", ""], a: 0 }];
    qs.forEach(function (q, i) { box.appendChild(questionRow(q, i)); });
    showErrors(null);
    status("");
    $("#editor").hidden = false;
    $("#editor").scrollIntoView({ block: "start" });
  }
  function collect() {
    var questions = $$(".qedit").map(function (row) {
      var checked = $('input[type="radio"]:checked', row);
      return {
        q: $(".q-text", row).value,
        o: $$(".q-opt", row).map(function (i) { return i.value; }),
        a: checked ? Number(checked.value) : -1
      };
    });
    return { name: $("#pack-name").value, questions: questions };
  }
  function save() {
    var input = collect();
    var res = editingId ? PMPacks.updatePack(editingId, input) : PMPacks.createPack(input);
    if (!res.ok) { showErrors(res.errors); status(""); return; }
    editingId = res.pack.id;
    $("#editor-title").textContent = "Edit pack";
    showErrors(null);
    renderList();
    status("Saved ✓ \"" + res.pack.name + "\" is on this device. Open a room, pick Quiz Battle, and choose it under Category → My packs.");
  }

  /* ---------------- export / import ---------------- */
  function exportById(id) {
    var pack = PMPacks.getPack(id);
    if (!pack) { status("That pack is no longer on this device."); return; }
    var out = PMPacks.exportPack(pack);
    if (!out.ok) { showErrors(out.errors); return; }
    var blob = new Blob([out.json], { type: "application/json" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = out.filename; // the host's own pack file — a plain save, no ad wiring, by design
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    status("Exported \"" + pack.name + "\" — send the .json file to a friend and they can import it here.");
  }
  function importFile(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var res = PMPacks.importPack(String(reader.result || ""));
      if (!res.ok) { showErrors(res.errors); status("Import refused — nothing was changed."); return; }
      showErrors(null);
      renderList();
      status("Imported ✓ \"" + res.pack.name + "\" (" + res.pack.questions.length + " questions) is now on this device.");
    };
    reader.onerror = function () { status("That file could not be read."); };
    reader.readAsText(file);
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (typeof PMPacks === "undefined") { status("Pack storage is unavailable in this browser."); return; }
    renderList();
    $("#btn-new").addEventListener("click", function () { openEditor(null); });
    $("#pack-list").addEventListener("click", function (e) {
      var b = e.target.closest("[data-act]"); if (!b) return;
      var id = b.dataset.id;
      if (b.dataset.act === "edit") openEditor(PMPacks.getPack(id));
      else if (b.dataset.act === "export") exportById(id);
      else if (b.dataset.act === "delete") {
        if (PMPacks.deletePack(id)) {
          if (editingId === id) { editingId = null; $("#editor").hidden = true; }
          renderList();
          status("Pack deleted from this device.");
        }
      }
    });
    $("#q-list").addEventListener("click", function (e) {
      var b = e.target.closest("[data-act='delq']"); if (!b) return;
      var row = b.closest(".qedit");
      if ($$(".qedit").length <= 1) { showErrors(["A pack needs at least 1 question — add another before removing this one."]); return; }
      row.remove();
      renumber();
    });
    $("#q-list").addEventListener("change", function (e) {
      if (e.target.type !== "radio") return;
      var row = e.target.closest(".qedit");
      $$(".optrow", row).forEach(function (lab, i) {
        $(".opttag", lab).textContent = Number(e.target.value) === i ? "Correct answer" : "Mark correct";
      });
    });
    $("#btn-addq").addEventListener("click", function () {
      var box = $("#q-list");
      if ($$(".qedit").length >= PMPacks.MAX_QUESTIONS) {
        showErrors(["A pack can hold at most " + PMPacks.MAX_QUESTIONS + " questions."]);
        return;
      }
      box.appendChild(questionRow(null, $$(".qedit").length));
      renumber();
    });
    $("#btn-save").addEventListener("click", save);
    $("#import-file").addEventListener("change", function () {
      importFile(this.files && this.files[0]);
      this.value = "";
    });
  });
})();
