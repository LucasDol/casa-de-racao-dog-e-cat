/* ============================================================
   Casa de Ração Dog e Cat, script principal, sem dependências.
   Organização: movimento reduzido e imagens, letreiro, horário
   de funcionamento, filtro de categorias, copiar endereço,
   faq, navegação, progresso de leitura e efeitos de cursor.
   A vitrine stories fica em js/vitrine.js. Nenhum dado é coletado ou enviado, nada
   é salvo no navegador. Sem JS a página continua utilizável.
   ============================================================ */
(function () {
  "use strict";
  document.documentElement.classList.add("js");

  var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduceMotion = motionQuery.matches;
  if (motionQuery.addEventListener) {
    motionQuery.addEventListener("change", function (e) { reduceMotion = e.matches; });
  }

  // Imagem que falhar some sem deixar caixa vazia no layout.
  // A logo e SVG inline, nao depende de arquivo.
  document.querySelectorAll("img").forEach(function (img) {
    function failed() { img.classList.add("img-failed"); }
    img.addEventListener("error", failed);
    img.addEventListener("load", function () { img.classList.remove("img-failed"); });
    if (img.complete && img.naturalWidth === 0 && img.currentSrc) failed();
  });

  // Letreiro da fachada: itens no HTML, JS duplica para o loop fechar
  var marqueeTrack = document.getElementById("marqueeTrack");
  if (marqueeTrack) {
    Array.prototype.slice.call(marqueeTrack.children).forEach(function (item) {
      var clone = item.cloneNode(true);
      clone.setAttribute("aria-hidden", "true");
      marqueeTrack.appendChild(clone);
    });
  }

  // Horário da loja: seg a sáb 9h-20h40, dom 9h-15h (horário de Rio das Ostras)
  var HOURS = { 0: [9 * 60, 15 * 60], 1: [9 * 60, 20 * 60 + 40], 2: [9 * 60, 20 * 60 + 40],
                3: [9 * 60, 20 * 60 + 40], 4: [9 * 60, 20 * 60 + 40], 5: [9 * 60, 20 * 60 + 40],
                6: [9 * 60, 20 * 60 + 40] };
  var DAYS = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

  function fmt(min) {
    var h = Math.floor(min / 60), m = min % 60;
    return m === 0 ? h + "h" : h + "h" + (m < 10 ? "0" : "") + m;
  }

  function nowInRio() {
    try {
      var parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "America/Sao_Paulo", weekday: "short", hour: "numeric", minute: "numeric", hour12: false
      }).formatToParts(new Date());
      var map = {};
      parts.forEach(function (p) { map[p.type] = p.value; });
      var wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[map.weekday];
      var hour = parseInt(map.hour, 10) % 24;
      return { day: wd, minutes: hour * 60 + parseInt(map.minute, 10) };
    } catch (e) {
      var d = new Date();
      return { day: d.getDay(), minutes: d.getHours() * 60 + d.getMinutes() };
    }
  }

  function updateStatus() {
    var now = nowInRio();
    var today = HOURS[now.day];
    var open = now.minutes >= today[0] && now.minutes < today[1];
    var label;
    if (open) {
      label = "Aberto agora, até às " + fmt(today[1]);
    } else if (now.minutes < today[0]) {
      label = "Fechado agora. Abre hoje às " + fmt(today[0]);
    } else {
      var next = (now.day + 1) % 7;
      label = "Fechado agora. Abre " + (next === 0 ? "domingo" : DAYS[next]) + " às " + fmt(HOURS[next][0]);
    }
    [["statusDot", "statusText"], ["visitStatusDot", "visitStatusText"]].forEach(function (pair) {
      var dot = document.getElementById(pair[0]);
      var text = document.getElementById(pair[1]);
      if (dot) dot.className = "status-dot " + (open ? "open" : "closed");
      if (text) text.textContent = label;
    });
    document.querySelectorAll(".hours tr").forEach(function (row) {
      var days = (row.getAttribute("data-days") || "").split(" ");
      row.classList.toggle("today", days.indexOf(String(now.day)) !== -1);
    });
  }


  // Filtro de categorias por pet
  var filterBtns = document.querySelectorAll(".filter-group button[data-filter]");
  var cards = document.querySelectorAll(".cat[data-pet]");
  var filterCount = document.getElementById("filterCount");
  function applyFilter(kind) {
    var visible = 0;
    var order = 0;
    cards.forEach(function (card) {
      var show = kind === "all" || card.getAttribute("data-pet").split(" ").indexOf(kind) !== -1;
      card.hidden = !show;
      if (show) {
        visible++;
        if (!reduceMotion) {
          card.classList.remove("cat-in");
          void card.offsetWidth;
          card.style.animationDelay = (order++ * 55) + "ms";
          card.classList.add("cat-in");
        }
      }
    });
    filterBtns.forEach(function (btn) {
      btn.setAttribute("aria-pressed", btn.getAttribute("data-filter") === kind ? "true" : "false");
    });
    if (filterCount) {
      filterCount.textContent = kind === "all"
        ? visible + " categorias na loja"
        : visible + (visible === 1 ? " categoria" : " categorias") + (kind === "dog" ? " para cães" : kind === "cat" ? " para gatos" : " para passarinhos");
    }
  }
  filterBtns.forEach(function (btn) {
    btn.addEventListener("click", function () { applyFilter(btn.getAttribute("data-filter")); });
  });

  // Tocar no próprio endereço copia, com retorno visual e para leitor de tela
  var copyBtn = document.getElementById("addressCopy");
  if (copyBtn) {
    var copyTimer = null;
    copyBtn.addEventListener("click", function () {
      var address = "Casa de Ração Dog e Cat, Rua Santa Catarina, 117, Rio das Ostras, RJ";
      var feedback = document.getElementById("copyFeedback");
      function done(ok) {
        copyBtn.classList.toggle("copied", ok);
        if (feedback) feedback.textContent = ok ? "Endereço copiado." : "Não deu para copiar automaticamente.";
        clearTimeout(copyTimer);
        copyTimer = setTimeout(function () {
          copyBtn.classList.remove("copied");
          if (feedback) feedback.textContent = "";
        }, 2600);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(address).then(function () { done(true); }, function () { done(false); });
      } else {
        var ta = document.createElement("textarea");
        ta.value = address; ta.setAttribute("readonly", ""); ta.style.position = "absolute"; ta.style.left = "-9999px";
        document.body.appendChild(ta); ta.select();
        var ok = false;
        try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
        document.body.removeChild(ta); done(ok);
      }
    });
  }

  // FAQ: abrir uma fecha as outras
  var faqItems = document.querySelectorAll(".faq details");
  faqItems.forEach(function (item) {
    item.addEventListener("toggle", function () {
      if (item.open) faqItems.forEach(function (other) { if (other !== item) other.open = false; });
    });
  });

  // Navegação do cabeçalho acompanha a seção visível
  if ("IntersectionObserver" in window) {
    var spyLinks = document.querySelectorAll(".site-nav a[data-spy]");
    var spy = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          spyLinks.forEach(function (link) {
            var on = link.getAttribute("data-spy") === entry.target.id;
            link.classList.toggle("active", on);
            if (on) link.setAttribute("aria-current", "true"); else link.removeAttribute("aria-current");
          });
        }
      });
    }, { rootMargin: "-30% 0px -60% 0px" });
    ["vitrine", "categorias", "visitar"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) spy.observe(el);
    });
  }

  // Barra de progresso de leitura e sombra do cabeçalho ao rolar
  var progress = document.getElementById("scrollProgress");
  var siteHeader = document.getElementById("siteHeader");
  var ticking = false;
  function onScrollFrame() {
    ticking = false;
    var max = document.documentElement.scrollHeight - window.innerHeight;
    if (progress) {
      var ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      progress.style.transform = "scaleX(" + ratio + ")";
    }
    if (siteHeader) siteHeader.classList.toggle("scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", function () {
    if (!ticking) { ticking = true; window.requestAnimationFrame(onScrollFrame); }
  }, { passive: true });
  onScrollFrame();

  /* Cursor: spotlight e parallax hairline (só mouse/trackpad) */
  if (!reduceMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.querySelectorAll("[data-spot]").forEach(function (zone) {
      zone.addEventListener("pointermove", function (e) {
        var r = zone.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width;
        var y = (e.clientY - r.top) / r.height;
        zone.style.setProperty("--hx", (x * 100).toFixed(1) + "%");
        zone.style.setProperty("--hy", (y * 100).toFixed(1) + "%");
        zone.style.setProperty("--mx", (x - 0.5).toFixed(3));
        zone.style.setProperty("--my", (y - 0.5).toFixed(3));
      });
      zone.addEventListener("pointerleave", function () {
        zone.style.setProperty("--mx", "0");
        zone.style.setProperty("--my", "0");
      });
    });
    document.querySelectorAll(".cat, .showcase-card").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty("--cx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
        card.style.setProperty("--cy", ((e.clientY - r.top) / r.height * 100).toFixed(1) + "%");
      });
    });
  }

  updateStatus();
  setInterval(updateStatus, 60000);
})();
