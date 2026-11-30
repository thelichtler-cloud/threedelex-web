/* threedelex – geschützte Angebotsseiten (/angebote/).
   Der Inhalt liegt nur verschlüsselt in angebote/pakete/<id>.bin. Entschlüsselt wird hier im Browser:
   PBKDF2-SHA256 (≥ 600.000 Runden, Salt je Paket) → AES-256-GCM, Kopf als AAD. Kein Server, keine externen Anfragen.
   Format und Normalisierung wie in homepage/werkzeuge/angebot_verschluesseln.mjs. */
(function () {
  "use strict";
  var PRAEFIX = "threedelex-angebote-v1:", MIN_RUNDEN = 600000;
  var form = document.getElementById("angebot-form");
  if (!form) return;
  var feldNr = document.getElementById("angebot-nummer"), feldPw = document.getElementById("angebot-passwort");
  var knopf = form.querySelector("button[type=submit]"), meldung = document.getElementById("angebot-meldung");
  var anmeldung = document.getElementById("angebot-anmeldung"), ziel = document.getElementById("angebot-inhalt");
  var norm = function (s) { return s.toUpperCase().replace(/[^A-Z0-9]/g, ""); };

  // „Passwort anzeigen“: schaltet das Feld zwischen verdeckt und lesbar um.
  var zeigen = document.getElementById("angebot-zeigen");
  function sichtbar(an) {
    feldPw.type = an ? "text" : "password";
    if (zeigen) { zeigen.setAttribute("aria-pressed", an ? "true" : "false"); zeigen.textContent = an ? "Passwort verbergen" : "Passwort anzeigen"; }
  }
  if (zeigen) zeigen.addEventListener("click", function () { sichtbar(feldPw.type === "password"); feldPw.focus(); });

  var FALSCH = "Angebotsnummer oder Passwort passen nicht zusammen. Bitte beides noch einmal mit dem Angebot (PDF) vergleichen.";
  function zeige(text) { meldung.textContent = text; meldung.hidden = !text; }

  if (!(window.crypto && crypto.subtle && window.TextEncoder && window.fetch)) {
    zeige("Dieser Browser kann das Angebot nicht öffnen. Bitte einen aktuellen Browser verwenden.");
    knopf.disabled = true; return;
  }
  // Nummer darf in der Adresse stehen (z. B. /angebote/#A-JJJJ-NNN), das Passwort nie.
  var h = decodeURIComponent(location.hash.slice(1));
  if (/^[A-Za-z]-?\d{4}-?\d{3}$/.test(h)) { feldNr.value = h.toUpperCase(); }

  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ("0" + b.toString(16)).slice(-2); }).join(""); }

  async function oeffnen(nummer, passwort) {
    var enc = new TextEncoder();
    var id = hex(await crypto.subtle.digest("SHA-256", enc.encode(PRAEFIX + norm(nummer)))).slice(0, 32);
    var antwort;
    try { antwort = await fetch("pakete/" + id + ".bin", { cache: "no-store" }); }
    catch (e) { throw new Error("Keine Verbindung. Bitte später noch einmal versuchen."); }
    if (antwort.status === 404) throw new Error(FALSCH);
    if (!antwort.ok) throw new Error("Das Angebot lässt sich gerade nicht laden. Bitte später noch einmal versuchen.");
    var b = new Uint8Array(await antwort.arrayBuffer());
    if (b.length < 60 || String.fromCharCode(b[0], b[1], b[2], b[3]) !== "TDXA" || b[4] !== 1) throw new Error(FALSCH);
    var runden = ((b[6] << 24) >>> 0) + (b[7] << 16) + (b[8] << 8) + b[9];
    if (runden < MIN_RUNDEN) throw new Error(FALSCH);
    var kopf = b.subarray(0, 38), salt = b.subarray(10, 26), iv = b.subarray(26, 38);
    var roh = await crypto.subtle.importKey("raw", enc.encode(norm(passwort)), "PBKDF2", false, ["deriveKey"]);
    var schl = await crypto.subtle.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: salt, iterations: runden }, roh, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    var klar;
    try { klar = await crypto.subtle.decrypt({ name: "AES-GCM", iv: iv, additionalData: kopf }, schl, b.subarray(38)); }
    catch (e) { throw new Error(FALSCH); }
    if (b[5] & 1) {
      if (!window.DecompressionStream) throw new Error("Dieser Browser ist zu alt für das Angebot. Bitte einen aktuellen Browser verwenden.");
      klar = await new Response(new Blob([klar]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    }
    return new TextDecoder().decode(klar);
  }

  // Fragment einsetzen: erst Markup und Stil, dann die Skripte der Reihe nach (nur von dieser Seite).
  async function einsetzen(html) {
    var t = document.createElement("template");
    t.innerHTML = html;
    var skripte = Array.prototype.slice.call(t.content.querySelectorAll("script"));
    skripte.forEach(function (s) { s.remove(); });
    ziel.replaceChildren(t.content);
    anmeldung.hidden = true; ziel.hidden = false;
    var sk = document.querySelector(".seitenkopf"); if (sk) sk.hidden = true;
    document.title = "Angebot · threedelex";
    window.scrollTo(0, 0);
    for (var i = 0; i < skripte.length; i++) {
      var alt = skripte[i], neu = document.createElement("script");
      if (alt.hasAttribute("src")) {
        var url = new URL(alt.getAttribute("src"), location.href);
        if (url.origin !== location.origin) continue;
        neu.src = url.href;
        await new Promise(function (ok, fehl) { neu.onload = ok; neu.onerror = fehl; document.body.appendChild(neu); });
      } else {
        neu.textContent = alt.textContent;
        document.body.appendChild(neu);
      }
    }
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    zeige("");
    if (!norm(feldNr.value) || !norm(feldPw.value)) { zeige("Bitte Angebotsnummer und Passwort eingeben."); return; }
    knopf.disabled = true;
    var alt = knopf.innerHTML;
    knopf.textContent = "Wird geöffnet …";
    try {
      var html = await oeffnen(feldNr.value, feldPw.value);
      feldPw.value = ""; sichtbar(false);
      await einsetzen(html);
    } catch (fehler) {
      zeige(fehler && fehler.message ? fehler.message : FALSCH);
      feldPw.select();
    } finally {
      knopf.disabled = false; knopf.innerHTML = alt;
    }
  });
})();
