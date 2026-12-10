/* PartyMint — ad loader. Adsterra wired 5 Dec 2026 (site 6255159);
   per-format keys corrected 10 Dec 2026 (see ADS_FIX_10DEC.md).
   page-top = 728x90 banner · page-bottom = 300x250 banner + Native banner
   (below content). Empty slots remove themselves — nothing shows. */
window.ADS_CONFIG = {
  slots: {
    "page-top": "<script>atOptions={'key':'b205635e31721ca20919d083d468e1c8','format':'iframe','height':90,'width':728,'params':{}};</script><script data-cfasync=\"false\" src=\"https://bicea.org/22/b205635e31721ca20919d083d468e1c8/invoke.js\"></script>",
    "page-bottom": "<script>atOptions={'key':'580c7feb6adb74f456e7ceb6ee57bfdd','format':'iframe','height':250,'width':300,'params':{}};</script><script data-cfasync=\"false\" src=\"https://bicea.org/22/580c7feb6adb74f456e7ceb6ee57bfdd/invoke.js\"></script><script async fetchpriority=\"high\" data-cfasync=\"false\" src=\"https://bicea.org/21/7c4a09d289cfde7e0679d0e7c368e688/invoke.js\"></script><div id=\"container-7c4a09d289cfde7e0679d0e7c368e688\"></div>"
  }
};
(function () {
  var cfg = window.ADS_CONFIG || { slots: {} };
  function fill(slot) {
    var code = cfg.slots[slot.getAttribute("data-slot")];
    if (!code) return false;
    var label = document.createElement("div");
    label.className = "ad-label";
    label.textContent = "Advertisement";
    slot.appendChild(label);
    var box = document.createElement("div");
    box.innerHTML = code;
    slot.appendChild(box);
    /* Adsterra codes are script tags — re-run them so they execute */
    box.querySelectorAll("script").forEach(function (old) {
      var s = document.createElement("script");
      for (var i = 0; i < old.attributes.length; i++) {
        s.setAttribute(old.attributes[i].name, old.attributes[i].value);
      }
      s.textContent = old.textContent;
      old.replaceWith(s);
    });
    slot.classList.add("filled");
    return true;
  }
  function run() {
    document.querySelectorAll(".ad-slot[data-slot]").forEach(function (slot) {
      if (!fill(slot)) {
        /* No code yet: remove the empty slot so no blank box ever shows */
        setTimeout(function () { slot.remove(); }, 4500);
      }
    });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run);
  } else { run(); }
})();
