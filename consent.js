/*
 * Consentimento + Pixel da Meta para um site estático.
 *
 * - Uma resposta guardada por finalidade (aqui: publicidade).
 * - O Pixel só carrega depois de um "Aceitar" explícito; recusa ou sinal de
 *   privacidade do navegador (GPC) bloqueiam o envio.
 * - O aviso aparece para todos os visitantes (ASK_EVERYWHERE = true).
 */
(function () {
  "use strict";

  var PIXEL_ID = "1635256824950948";
  var REFUSAL_DAYS = 183;
  var GRANT_DAYS = 365;
  var DAY_MS = 86400000;
  var CHANGE_EVENT = "consent-change";
  var ASK_EVERYWHERE = true;

  var PURPOSES = [
    {
      key: "advertising",
      title: "Publicidade",
      detail: "Publicidade, fornecido pela Meta.",
      help: "Mede quais anúncios trazem visitas e conversas para este site."
    }
  ];

  var unsaved = {};

  function keyOf(purpose) {
    return "cookie_consent_" + purpose;
  }

  function gpc() {
    return navigator.globalPrivacyControl === true;
  }

  function storedAnswer(purpose) {
    if (unsaved[purpose]) return { choice: unsaved[purpose], stale: false };
    try {
      var saved = JSON.parse(localStorage.getItem(keyOf(purpose)) || "null");
      if (!saved || (saved.choice !== "granted" && saved.choice !== "denied")) return null;
      if (typeof saved.at !== "number") return null;
      var limit = (saved.choice === "denied" ? REFUSAL_DAYS : GRANT_DAYS) * DAY_MS;
      return { choice: saved.choice, stale: Date.now() - saved.at >= limit };
    } catch (e) {
      return null;
    }
  }

  function storedChoice(purpose) {
    var answer = storedAnswer(purpose);
    if (!answer) return null;
    // Uma recusa antiga faz o aviso perguntar de novo, mas nunca reativa a medição.
    return answer.stale && answer.choice === "granted" ? null : answer.choice;
  }

  function readChoice(purpose) {
    return gpc() ? "denied" : storedChoice(purpose);
  }

  function needsAnswer() {
    if (!ASK_EVERYWHERE || gpc()) return false;
    for (var i = 0; i < PURPOSES.length; i++) {
      var answer = storedAnswer(PURPOSES[i].key);
      if (!answer || answer.stale) return true;
    }
    return false;
  }

  function saveChoices(choices) {
    Object.keys(choices).forEach(function (purpose) {
      var known = PURPOSES.some(function (p) { return p.key === purpose; });
      if (!known) return;
      try {
        localStorage.setItem(keyOf(purpose), JSON.stringify({ choice: choices[purpose], at: Date.now() }));
        delete unsaved[purpose];
      } catch (e) {
        unsaved[purpose] = choices[purpose];
      }
    });
    window.dispatchEvent(new Event(CHANGE_EVENT));
  }

  function onConsentChange(listener) {
    var onStorage = function (event) {
      var changed = PURPOSES.filter(function (p) {
        return event.key === null || event.key === keyOf(p.key);
      });
      if (!changed.length) return;
      changed.forEach(function (p) { delete unsaved[p.key]; });
      listener();
    };
    window.addEventListener(CHANGE_EVENT, listener);
    window.addEventListener("storage", onStorage);
    return function () {
      window.removeEventListener(CHANGE_EVENT, listener);
      window.removeEventListener("storage", onStorage);
    };
  }

  /* ------------------------------------------------------------------ *
   * Pixel da Meta — carregado somente com a permissão de publicidade.
   * ------------------------------------------------------------------ */
  var pixelStarted = false;
  var pageViewId = "pv_" + Date.now() + "_" + Math.random().toString(36).slice(2, 10);

  function startPixel() {
    if (pixelStarted) return;
    pixelStarted = true;

    var f = window;
    var n = (f.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    });
    if (!f._fbq) f._fbq = n;
    n.push = n;
    n.loaded = true;
    n.version = "2.0";
    n.queue = [];

    var tag = document.createElement("script");
    tag.async = true;
    tag.src = "https://connect.facebook.net/en_US/fbevents.js";
    var first = document.getElementsByTagName("script")[0];
    first.parentNode.insertBefore(tag, first);

    n("init", PIXEL_ID, {}, { agent: "lovable" });
    n("track", "PageView", {}, { eventID: pageViewId });
  }

  function applyPixel() {
    var choice = readChoice("advertising");
    if (choice === "granted") {
      if (!pixelStarted) startPixel();
      else window.fbq("consent", "grant");
    } else if (pixelStarted) {
      window.fbq("consent", "revoke");
    }
  }

  /* ------------------------------------------------------------------ *
   * Interface do aviso
   * ------------------------------------------------------------------ */
  var STYLE = [
    ".cc-backdrop{position:fixed;inset:0;background:rgba(0,0,0,.74);z-index:90}",
    ".cc-panel{position:fixed;z-index:91;left:50%;top:50%;transform:translate(-50%,-50%);",
    "width:min(440px,calc(100vw - 32px));max-height:calc(100vh - 32px);overflow:auto;",
    "background:#111;border:1px solid #2e2e2e;border-radius:20px;padding:22px;",
    "color:#fff;font-family:system-ui,-apple-system,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;",
    "box-shadow:0 18px 60px rgba(0,0,0,.6)}",
    ".cc-panel[data-plain='true']{top:auto;bottom:calc(16px + env(safe-area-inset-bottom,0px));",
    "transform:translateX(-50%);box-shadow:none}",
    ".cc-title{margin:0 0 10px;font-size:1.15rem;font-weight:700}",
    ".cc-desc{margin:0 0 8px;font-size:.94rem;line-height:1.55;color:#c9c9c9}",
    ".cc-desc a{color:#fff}",
    ".cc-note{margin:0 0 18px;font-size:.94rem;line-height:1.55;color:#c9c9c9}",
    ".cc-actions{display:flex;gap:12px}",
    ".cc-btn{flex:1;appearance:none;border:1px solid #4d4d4d;background:#1d1d1d;color:#fff;",
    "font:inherit;font-size:1rem;font-weight:700;padding:14px 16px;border-radius:999px;cursor:pointer}",
    ".cc-btn:hover{background:#262626}",
    ".cc-btn:focus-visible{outline:3px solid #fff;outline-offset:3px}",
    ".cc-quiet{display:block;margin:14px auto 0;background:none;border:0;color:#9a9a9a;",
    "font:inherit;font-size:.85rem;text-decoration:underline;cursor:pointer;padding:4px 8px}",
    ".cc-quiet:hover{color:#fff}",
    ".cc-quiet:focus-visible{outline:3px solid #fff;outline-offset:3px}",
    ".cc-row{display:flex;align-items:flex-start;gap:14px;padding:14px 0;border-top:1px solid #262626}",
    ".cc-row-text{flex:1;min-width:0}",
    ".cc-row-text strong{display:block;font-size:.98rem;font-weight:700}",
    ".cc-row-text small{display:block;margin-top:3px;font-size:.85rem;line-height:1.45;color:#a8a8a8}",
    ".cc-always{font-size:.85rem;color:#7f7f7f;flex:none;padding-top:4px}",
    ".cc-switch{appearance:none;-webkit-appearance:none;position:relative;flex:none;width:46px;height:28px;",
    "border-radius:999px;background:#3a3a3a;border:1px solid #5a5a5a;cursor:pointer;margin:0}",
    ".cc-switch::after{content:'';position:absolute;top:3px;left:3px;width:20px;height:20px;",
    "border-radius:50%;background:#fff;transition:transform .15s ease}",
    ".cc-switch:checked{background:#25d366;border-color:#25d366}",
    ".cc-switch:checked::after{transform:translateX(18px)}",
    ".cc-switch:disabled{opacity:.45;cursor:not-allowed}",
    ".cc-switch:focus-visible{outline:3px solid #fff;outline-offset:3px}",
    ".cc-gpc{margin:0 0 6px;font-size:.85rem;line-height:1.45;color:#e6b45a}"
  ].join("");

  var page = document.getElementById("page");
  var policyPage = document.body.hasAttribute("data-policy-page");
  var root = null;
  var panel = null;
  var backdrop = null;
  var settingsOpen = false;
  var blocking = false;
  var lastFocused = null;

  function focusables() {
    return Array.prototype.slice.call(
      panel.querySelectorAll('button, [href], input:not([disabled]), [tabindex]:not([tabindex="-1"])')
    ).filter(function (node) { return node.offsetParent !== null || node === document.activeElement; });
  }

  function onKeydown(event) {
    if (!blocking) return;
    if (event.key === "Tab") {
      var items = focusables();
      if (!items.length) return;
      var first = items[0];
      var last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
      return;
    }
    // Escape não fecha: o visitante precisa escolher.
    if (event.key === "Escape") event.preventDefault();
  }

  function lockScroll(locked) {
    document.documentElement.style.overflow = locked ? "hidden" : "";
    document.body.style.overflow = locked ? "hidden" : "";
  }

  function padPolicyPage() {
    if (!policyPage) return;
    var height = panel ? panel.offsetHeight : 0;
    document.body.style.paddingBottom = height ? height + 32 + "px" : "";
  }

  function setBlocking(next) {
    if (next && !blocking) lastFocused = document.activeElement;
    blocking = next;
    if (page) page.inert = next;
    lockScroll(next);
    if (next) {
      var items = focusables();
      if (items.length) items[0].focus();
    } else if (lastFocused && lastFocused.focus && document.contains(lastFocused)) {
      lastFocused.focus();
    }
    if (!next) lastFocused = null;
  }

  function closePanel() {
    if (root && root.parentNode) root.parentNode.removeChild(root);
    root = null;
    panel = null;
    backdrop = null;
    settingsOpen = false;
    setBlocking(false);
    padPolicyPage();
  }

  function quietButton(label, onClick) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = "cc-quiet";
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  function buildBanner() {
    panel.innerHTML = "";

    var title = document.createElement("h2");
    title.className = "cc-title";
    title.id = "cc-title";
    title.textContent = "Privacidade";

    var desc = document.createElement("p");
    desc.className = "cc-desc";
    desc.id = "cc-desc";
    desc.textContent =
      "Usamos um código de publicidade para saber quais anúncios trazem visitas e conversas para este site. " +
      "Escolha se ele pode ser ativado. Você pode mudar depois em Configurações de cookies. ";

    var policyLink = document.createElement("a");
    policyLink.href = "/privacidade.html";
    policyLink.textContent = "Leia a política de privacidade.";
    desc.appendChild(policyLink);

    var note = document.createElement("p");
    note.className = "cc-note";
    note.textContent = "Isso nos ajuda a melhorar o site e medir nossa publicidade.";

    var actions = document.createElement("div");
    actions.className = "cc-actions";

    var reject = document.createElement("button");
    reject.type = "button";
    reject.className = "cc-btn";
    reject.textContent = "Rejeitar tudo";
    reject.addEventListener("click", function () {
      saveChoices({ advertising: "denied" });
      closePanel();
    });

    var accept = document.createElement("button");
    accept.type = "button";
    accept.className = "cc-btn";
    accept.textContent = "Aceitar tudo";
    accept.addEventListener("click", function () {
      saveChoices({ advertising: "granted" });
      closePanel();
    });

    actions.appendChild(reject);
    actions.appendChild(accept);

    panel.appendChild(title);
    panel.appendChild(desc);
    panel.appendChild(note);
    panel.appendChild(actions);
    panel.appendChild(quietButton("Configurações de cookies", function () {
      openSettings(blocking);
    }));

    panel.setAttribute("aria-labelledby", "cc-title");
    panel.setAttribute("aria-describedby", "cc-desc");
  }

  function buildSettings() {
    panel.innerHTML = "";

    var title = document.createElement("h2");
    title.className = "cc-title";
    title.id = "cc-title";
    title.textContent = "Configurações de cookies";

    panel.appendChild(title);

    if (gpc()) {
      var gpcNote = document.createElement("p");
      gpcNote.className = "cc-gpc";
      gpcNote.textContent =
        "O sinal de privacidade do seu navegador está ativo, então a publicidade fica desativada.";
      panel.appendChild(gpcNote);
    }

    var necessary = document.createElement("div");
    necessary.className = "cc-row";
    necessary.innerHTML =
      '<span class="cc-row-text"><strong>Necessários</strong>' +
      "<small>Necessários para o site funcionar e para guardar a sua escolha.</small></span>" +
      '<span class="cc-always">Sempre ativo</span>';
    panel.appendChild(necessary);

    var switches = [];

    PURPOSES.forEach(function (purpose) {
      var row = document.createElement("label");
      row.className = "cc-row";

      var text = document.createElement("span");
      text.className = "cc-row-text";
      var strong = document.createElement("strong");
      strong.textContent = purpose.title;
      var small = document.createElement("small");
      small.textContent = purpose.detail + " " + purpose.help;
      text.appendChild(strong);
      text.appendChild(small);

      var input = document.createElement("input");
      input.type = "checkbox";
      input.className = "cc-switch";
      input.setAttribute("role", "switch");
      input.checked = readChoice(purpose.key) === "granted";
      input.disabled = gpc();

      row.appendChild(text);
      row.appendChild(input);
      panel.appendChild(row);
      switches.push({ purpose: purpose.key, input: input });
    });

    var actions = document.createElement("div");
    actions.className = "cc-actions";
    actions.style.marginTop = "18px";

    var save = document.createElement("button");
    save.type = "button";
    save.className = "cc-btn";
    save.textContent = "Salvar";
    save.addEventListener("click", function () {
      var choices = {};
      switches.forEach(function (entry) {
        choices[entry.purpose] = entry.input.checked && !gpc() ? "granted" : "denied";
      });
      saveChoices(choices);
      closePanel();
    });

    actions.appendChild(save);
    panel.appendChild(actions);

    panel.appendChild(quietButton("Voltar", function () {
      if (blocking) {
        settingsOpen = false;
        buildBanner();
        padPolicyPage();
        var items = focusables();
        if (items.length) items[0].focus();
      } else {
        closePanel();
      }
    }));

    panel.setAttribute("aria-labelledby", "cc-title");
    panel.removeAttribute("aria-describedby");
  }

  function ensureRoot() {
    if (root) return;
    root = document.createElement("div");
    root.className = "cc-root";
    document.body.appendChild(root);

    if (policyPage) {
      panel = document.createElement("div");
      panel.className = "cc-panel";
      panel.setAttribute("data-plain", "true");
      root.appendChild(panel);
    } else {
      backdrop = document.createElement("div");
      backdrop.className = "cc-backdrop";
      panel = document.createElement("div");
      panel.className = "cc-panel";
      panel.setAttribute("role", "dialog");
      panel.setAttribute("aria-modal", "true");
      root.appendChild(backdrop);
      root.appendChild(panel);
    }
    padPolicyPage();
  }

  function openSettings(fromBanner) {
    ensureRoot();
    settingsOpen = true;
    buildSettings();
    padPolicyPage();
    setBlocking(!!fromBanner && !policyPage);
    var items = focusables();
    if (items.length) items[0].focus();
  }

  function openBanner() {
    ensureRoot();
    settingsOpen = false;
    buildBanner();
    padPolicyPage();
    setBlocking(!policyPage);
  }

  /* ------------------------------------------------------------------ *
   * Início
   * ------------------------------------------------------------------ */
  var styleTag = document.createElement("style");
  styleTag.textContent = STYLE;
  document.head.appendChild(styleTag);

  onConsentChange(function () {
    applyPixel();
    if (settingsOpen && panel) {
      buildSettings();
      padPolicyPage();
    }
  });

  applyPixel();

  if (needsAnswer()) openBanner();

  var settingsLink = document.getElementById("cc-settings-link");
  if (settingsLink) {
    settingsLink.addEventListener("click", function (event) {
      event.preventDefault();
      if (settingsOpen) return;
      openSettings(false);
    });
  }

  window.addEventListener("resize", padPolicyPage);
})();
