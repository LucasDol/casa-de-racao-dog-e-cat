/* ============================================================
   Casa de Ração Dog e Cat, vitrine estilo stories.
   Roda sozinha, mouse sobre ela nao pausa; so segurar pausa
   e soltar retoma de onde parou. Sem dependencias.
   ============================================================ */
(function () {
  "use strict";
  var motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  var reduceMotion = motionQuery.matches;
  if (motionQuery.addEventListener) {
    motionQuery.addEventListener("change", function (e) { reduceMotion = e.matches; });
  }

  /* ============================================================
     Vitrine estilo stories, máquina de estados simples.

     Estados: "playing" (rola sozinha), "holding" (dedo ou mouse
     segurando, parada onde está), "waiting" (soltou, aguardando
     800 ms para retomar). O estado atual fica em data-state no
     viewport, para dar para conferir de fora.

     Regras que evitam o estado preso da versão anterior:
     - o loop de animação roda sempre; fora da tela ou com a aba
       oculta ele só não avança, mas nunca morre;
     - mouse sobre a vitrine, parado ou se movendo, não pausa;
     - foco comum de teclado também não pausa;
     - só segurar (pointerdown/touch pressionado) congela a
       barrinha onde está; soltar retoma de onde parou;
     - arrastar move direto e, ao soltar, retoma após 800 ms;
     - toque rápido sem arrastar clica no cartão, como stories;
       segurar ou arrastar não vira clique no link do cartão.
     Com movimento reduzido o autoplay só fica mais lento.
     ============================================================ */
  var viewport = document.getElementById("showcaseViewport");
  var track = document.getElementById("showcaseTrack");
  if (viewport && track) {
    function dwellMs() { return reduceMotion ? 3300 : 2200; } // reduced-motion desacelera, nao trava
    var TRANSITION = 550;      // ms deslizando até o próximo cartão
    var RESUME_DELAY = 800;    // ms entre soltar e voltar a rodar
    var DRAG_THRESHOLD = 7;    // px para virar arrasto, não toque

    var count = Math.floor(track.children.length / 2); // conjunto original; o resto é cópia p/ loop
    var index = 0;             // cartão atual
    var phase = "dwell";       // "dwell" (parado) ou "move" (deslizando)
    var phaseStart = null;     // início da fase, já descontadas as pausas
    var fromX = 0, toX = 0;    // origem/destino do deslize
    var holding = false;
    var resumeAt = 0;
    var onScreen = true;
    var expectedX = 0, selfScrollUntil = 0;
    var rafScheduled = false, lastFrameAt = 0;
    var state = "";
    var activePointer = null;
    var selfScroll = false;    // rolagem feita pelo próprio código

    var progressBars = [];
    var progressBox = document.getElementById("storiesProgress");
    if (progressBox) {
      for (var si = 0; si < count; si++) {
        var seg = document.createElement("i");
        seg.appendChild(document.createElement("b"));
        progressBox.appendChild(seg);
        progressBars.push(seg.firstChild);
      }
    }
    function targetFor(i) {
      var items = track.children;
      if (!items[i] || !items[0]) return 0;
      return items[i].offsetLeft - items[0].offsetLeft;
    }
    function paintProgress(fill) {
      progressBars.forEach(function (bar, i) {
        var f = i < index ? 1 : (i === index ? fill : 0);
        bar.style.width = (Math.max(0, Math.min(1, f)) * 100).toFixed(1) + "%";
      });
    }
    function setScroll(x) {
      selfScroll = true;
      expectedX = x;
      selfScrollUntil = performance.now() + 250;
      viewport.scrollLeft = x;
      requestAnimationFrame(function () { selfScroll = false; });
    }
    function setState(next) {
      if (state !== next) { state = next; viewport.setAttribute("data-state", next); }
    }
    function easeInOut(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
    function syncIndexFromScroll() {
      var x = viewport.scrollLeft, best = 0, bestDist = Infinity;
      for (var i = 0; i < count; i++) {
        var d = Math.abs(targetFor(i) - x);
        if (d < bestDist) { bestDist = d; best = i; }
      }
      index = best;
    }
    function scheduleFrame() {
      if (!rafScheduled) { rafScheduled = true; requestAnimationFrame(frame); }
    }
    function frame(now) {
      rafScheduled = false;
      lastFrameAt = now;
      var canPlay = count > 1 && onScreen && !document.hidden &&
                    !holding && now >= resumeAt;
      if (!canPlay) {
        phaseStart = null; // congela o relógio da fase; retoma de onde parou
        setState(holding ? "holding" : "waiting");
        scheduleFrame();
        return;
      }
      if (phaseStart === null) phaseStart = now - (phase === "dwell" ? dwellElapsed : moveElapsed);
      var elapsed = now - phaseStart;
      if (phase === "dwell") {
        dwellElapsed = elapsed;
        paintProgress(elapsed / dwellMs());
        if (elapsed >= dwellMs()) {
          phase = "move"; moveElapsed = 0; phaseStart = now;
          fromX = viewport.scrollLeft;
          toX = targetFor(index + 1); // index+1 == count cai na cópia do primeiro: loop sem salto
          paintProgress(1);
        }
      } else {
        moveElapsed = elapsed;
        var t = Math.min(1, elapsed / TRANSITION);
        setScroll(fromX + (toX - fromX) * easeInOut(t));
        if (t >= 1) {
          index += 1;
          if (index >= count) { index = 0; setScroll(targetFor(0)); }
          phase = "dwell"; dwellElapsed = 0; phaseStart = now;
          paintProgress(0);
        }
      }
      setState("playing");
      scheduleFrame();
    }
    var dwellElapsed = 0, moveElapsed = 0;

    setScroll(0);
    paintProgress(0);
    setState("waiting");
    scheduleFrame();
    // Watchdog: se o rAF for estrangulado (janela oclusa no Chrome),
    // um timer mantem a maquina andando enquanto a aba estiver visivel.
    setInterval(function () {
      var now = performance.now();
      checkOnScreen();
      if (!document.hidden && now - lastFrameAt > 700) frame(now);
    }, 500);
    document.addEventListener("visibilitychange", function () {
      phaseStart = null; // volta da aba oculta sem salto de relogio
      if (!document.hidden) { checkOnScreen(); scheduleFrame(); }
    });

    var resizeTimer = null;
    window.addEventListener("resize", function () {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        if (phase === "dwell") setScroll(targetFor(index));
      }, 150);
    });
    function checkOnScreen() {
      var r = viewport.getBoundingClientRect();
      onScreen = r.bottom > -80 && r.top < window.innerHeight + 80 && r.right > 0 && r.left < window.innerWidth;
    }
    checkOnScreen();
    window.addEventListener("scroll", checkOnScreen, { passive: true });
    window.addEventListener("resize", checkOnScreen);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function () { checkOnScreen(); },
        { rootMargin: "80px 0px" }).observe(viewport);
    }

    // Hover e foco comum nao pausam: so segurar pausa, igual stories.

    // Rolagem da pessoa (roda, dedo): manda na posição e pausa um instante
    viewport.addEventListener("scroll", function () {
      if (holding) return;
      if (selfScroll || performance.now() < selfScrollUntil ||
          Math.abs(viewport.scrollLeft - expectedX) <= 2) return;
      resumeAt = performance.now() + RESUME_DELAY;
      phase = "dwell"; dwellElapsed = 0; phaseStart = null;
      syncIndexFromScroll();
      paintProgress(0);
    }, { passive: true });

    // Segurar pausa, arrastar navega, toque rápido clica
    var startX = 0, startOffset = 0, dragged = false, suppressClick = false, pointerDownAt = 0;

    viewport.addEventListener("pointerdown", function (e) {
      if (activePointer !== null) return;
      activePointer = e.pointerId;
      holding = true;
      pointerDownAt = performance.now();
      dragged = false;
      startX = e.clientX;
      startOffset = viewport.scrollLeft;
      viewport.classList.add("dragging");
      if (e.pointerType === "mouse") {
        try { viewport.setPointerCapture(e.pointerId); } catch (err) {}
      }
    });
    viewport.addEventListener("pointermove", function (e) {
      if (!holding || e.pointerId !== activePointer || e.pointerType !== "mouse") return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > DRAG_THRESHOLD) dragged = true;
      if (dragged) setScroll(startOffset - dx);
    });
    function endPointer(e) {
      if (!holding || (e && e.pointerId !== undefined && e.pointerId !== activePointer)) return;
      var now = performance.now();
      var moved = dragged || Math.abs(viewport.scrollLeft - startOffset) > DRAG_THRESHOLD;
      var heldLong = now - pointerDownAt >= 350;
      holding = false;
      activePointer = null;
      viewport.classList.remove("dragging");
      if (moved || heldLong) {
        suppressClick = true;
        setTimeout(function () { suppressClick = false; }, 350);
      }
      if (moved) {
        syncIndexFromScroll();
        phase = "dwell"; dwellElapsed = 0; phaseStart = null;
        paintProgress(0);
        resumeAt = now + RESUME_DELAY;
      } else {
        // Soltou o hold: retoma exatamente de onde a barrinha parou.
        resumeAt = now;
      }
      dragged = false;
    }
    viewport.addEventListener("pointerup", endPointer);
    viewport.addEventListener("pointercancel", endPointer);
    viewport.addEventListener("lostpointercapture", endPointer);
    viewport.addEventListener("click", function (e) {
      if (suppressClick) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    viewport.addEventListener("dragstart", function (e) { e.preventDefault(); });
    viewport.addEventListener("contextmenu", function (e) {
      if (holding || suppressClick) e.preventDefault(); // segurar nao abre menu do link
    });

    // Teclado: setas navegam um cartão por vez e retomam em 800 ms
    viewport.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      e.preventDefault();
      index = (index + (e.key === "ArrowRight" ? 1 : -1) + count) % count;
      phase = "dwell"; dwellElapsed = 0; phaseStart = null;
      setScroll(targetFor(index));
      paintProgress(0);
      resumeAt = performance.now() + RESUME_DELAY;
    });

  }
})();
