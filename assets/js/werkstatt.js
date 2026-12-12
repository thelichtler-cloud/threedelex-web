// threedelex – Werkstatt-Welt: Menü am Handy, Düsenbahn (einmal zeichnen), Drehansicht ohne Automatik.
(function () {
  var ruhig = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Menü
  var knopf = document.querySelector(".menue-knopf"), nav = document.getElementById("hauptmenue");
  if (knopf && nav) {
    function zu() { nav.classList.remove("offen"); knopf.setAttribute("aria-expanded", "false"); }
    knopf.addEventListener("click", function (e) {
      e.stopPropagation();
      var auf = nav.classList.toggle("offen"); knopf.setAttribute("aria-expanded", auf ? "true" : "false");
    });
    document.addEventListener("click", function (e) { if (!nav.contains(e.target)) zu(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && nav.classList.contains("offen")) { zu(); knopf.focus(); } });
  }

  // Düsenbahn: jeder Abschnitt der Linie wird einmal gezeichnet, wenn sein Schritt erscheint
  var schritte = document.querySelectorAll(".anl-schritt");
  if (ruhig || !("IntersectionObserver" in window)) {
    schritte.forEach(function (s) { s.classList.add("gezeichnet"); });
  } else {
    var io = new IntersectionObserver(function (e) {
      e.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add("gezeichnet"); io.unobserve(x.target); } });
    }, { rootMargin: "0px 0px -25% 0px" });
    schritte.forEach(function (s) { io.observe(s); });
  }

  // Düsenbahn endet am Abo-Knopf: Länge senkrecht und waagerecht aus der Lage des Knopfs
  var letzter = document.querySelector(".anl-schritt.letzter"), abo = letzter && letzter.querySelector(".k-abo.gross"), nrEl = letzter && letzter.querySelector(".nr");
  function bahn() {
    if (!abo || !nrEl) return;
    var li = letzter.getBoundingClientRect(), k = abo.getBoundingClientRect(), n = nrEl.getBoundingClientRect();
    var mitteX = n.left + n.width / 2 - li.left;
    letzter.style.setProperty("--bahn-ende", Math.max(0, k.top + k.height / 2 + 2 - n.bottom) + "px");
    letzter.style.setProperty("--bahn-breite", Math.max(0, k.left - li.left - mitteX + 2) + "px");
  }
  bahn(); window.addEventListener("resize", bahn); window.addEventListener("load", bahn);

  // Drehansicht: nur auf Ziehen, Wischen oder Pfeiltasten, keine Automatik
  document.querySelectorAll(".drehteil[data-bilder]").forEach(function (b) {
    var muster = b.getAttribute("data-bilder"), n = parseInt(b.getAttribute("data-anzahl"), 10) || 36;
    var img = b.querySelector("img"), winkel = b.querySelector(".winkel"), bilder = [], pos = parseInt(b.getAttribute("data-start"), 10) || 0, geladen = false, start = null, startPos = 0;
    function laden() {
      if (geladen) return; geladen = true;
      for (var i = 0; i < n; i++) { var im = new Image(); im.src = muster.replace("##", (i < 10 ? "0" : "") + i); bilder.push(im); }
    }
    function zeige(p) {
      pos = ((p % n) + n) % n;
      var k = Math.round(pos) % n;
      if (bilder[k] && bilder[k].complete) img.src = bilder[k].src;
      var grad = Math.round(k * 360 / n);
      if (winkel) winkel.textContent = String(grad).padStart(3, "0") + "°";
      img.alt = "Sirup-Halter 2 × 4, um " + grad + " Grad gedreht";
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (e) { if (e[0].isIntersecting) laden(); }, { rootMargin: "400px" }).observe(b);
    } else laden();
    b.addEventListener("pointerdown", function (e) { laden(); start = e.clientX; startPos = pos; b.classList.add("benutzt"); b.setPointerCapture(e.pointerId); });
    b.addEventListener("pointermove", function (e) { if (start === null) return; zeige(startPos - (e.clientX - start) / (b.clientWidth / n) * 1.2); });
    ["pointerup", "pointercancel"].forEach(function (ev) { b.addEventListener(ev, function () { start = null; }); });
    b.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault(); laden(); b.classList.add("benutzt"); zeige(pos + (e.key === "ArrowRight" ? 1 : -1));
      }
    });
  });
})();
