/* PartyMint — ad loader. Exactly ONE Native banner per page (existing
   Adsterra Native key preserved 20 Dec 2026; banners + Smartlink removed).
   Privacy page carries no slot and does not load this file.
   Empty slots remove themselves — nothing shows. */
window.ADS_CONFIG = {
  slots: {
    "page-native": "<script async fetchpriority=\"high\" data-cfasync=\"false\" src=\"https://bicea.org/21/7c4a09d289cfde7e0679d0e7c368e688/invoke.js\"><\/script><div id=\"container-7c4a09d289cfde7e0679d0e7c368e688\"></div>"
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
    box.querySelectorAll("script").forEach(function (old) {
      var s = document.createElement("script");
      for (var i = 0; i < old.attributes.length; i++) s.setAttribute(old.attributes[i].name, old.attributes[i].value);
      s.textContent = old.textContent;
      old.replaceWith(s);
    });
    slot.classList.add("filled");
    return true;
  }
  function run() {
    document.querySelectorAll(".ad-slot[data-slot]").forEach(function (slot) {
      if (!fill(slot)) setTimeout(function () { slot.remove(); }, 4500);
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run);
  else run();
})();
