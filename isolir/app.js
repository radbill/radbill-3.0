(function () {
  "use strict";

  var cfg = window.ISOLIR_CONFIG || {};
  var toastTimer = null;

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showToast(message) {
    var toast = $("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.classList.remove("show");
    }, 2000);
  }

  function copyText(text, label) {
    var clean = String(text || "").trim();
    if (!clean) return;

    function done() {
      showToast((label || "Nomor") + " disalin");
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(clean).then(done).catch(function () {
        fallbackCopy(clean, done);
      });
    } else {
      fallbackCopy(clean, done);
    }
  }

  function fallbackCopy(text, onSuccess) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    try {
      if (document.execCommand("copy")) onSuccess();
    } catch (_) {
      // ignore
    }
    document.body.removeChild(ta);
  }

  // Brand
  var brand = cfg.brand || {};
  if (brand.name) {
    if ($("brand-name")) $("brand-name").textContent = brand.name;
    document.title = "Layanan Diisolir — " + brand.name;
  }
  if (brand.tagline && $("brand-tagline")) {
    $("brand-tagline").textContent = brand.tagline;
  }
  if (brand.logoFile && $("brand-mark")) {
    var img = document.createElement("img");
    img.src = brand.logoFile;
    img.alt = brand.name || "Logo ISP";
    $("brand-mark").innerHTML = "";
    $("brand-mark").appendChild(img);
  }

  // Content
  var content = cfg.content || {};
  if (content.badge && $("status-badge")) $("status-badge").textContent = content.badge;
  if (content.headline && $("headline")) $("headline").textContent = content.headline;
  if (content.subheadline && $("subheadline")) $("subheadline").textContent = content.subheadline;
  if (content.solutionHeading && $("solution-heading")) {
    $("solution-heading").textContent = content.solutionHeading;
  }
  if (content.bannerText && $("banner-text")) $("banner-text").textContent = content.bannerText;

  if (Array.isArray(content.solutions) && content.solutions.length > 0 && $("solution-list")) {
    $("solution-list").innerHTML = content.solutions
      .map(function (item, idx) {
        return (
          '<div class="solution-item">' +
          '<span class="solution-num">' +
          (idx + 1) +
          "</span>" +
          "<span>" +
          escapeHtml(item) +
          "</span>" +
          "</div>"
        );
      })
      .join("");
  }

  // Support contacts
  var support = cfg.support || {};
  var contactEl = $("contact-info");
  if (contactEl) {
    var chips = [];
    if (support.whatsapp) {
      chips.push(
        '<button type="button" class="contact-chip" data-copy="' +
          escapeHtml(support.whatsapp) +
          '" data-label="WhatsApp CS">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>' +
          "<span>WA: " +
          escapeHtml(support.whatsapp) +
          "</span>" +
          "</button>"
      );
    }
    if (support.phone) {
      chips.push(
        '<button type="button" class="contact-chip" data-copy="' +
          escapeHtml(support.phone) +
          '" data-label="Call Center">' +
          '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path></svg>' +
          "<span>" +
          escapeHtml(support.phone) +
          "</span>" +
          "</button>"
      );
    }
    if (support.hours) {
      chips.push('<span class="contact-hours">Jam layanan: ' + escapeHtml(support.hours) + "</span>");
    }
    contactEl.innerHTML = chips.join("");
  }

  // Footer
  var footer = cfg.footer || {};
  if (footer.left && $("footer-left")) $("footer-left").textContent = footer.left;
  if (footer.right && $("footer-right")) $("footer-right").textContent = footer.right;

  // Events
  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-copy]");
    if (!btn) return;
    copyText(btn.getAttribute("data-copy"), btn.getAttribute("data-label"));
  });
})();
