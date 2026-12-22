/* EVA International Spa — interactions */
(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  // Horizontal finger swipes; vertical movement is left to the page scroll.
  const onSwipe = (el, onLeft, onRight) => {
    let x0 = null, y0 = null;
    el.addEventListener("pointerdown", (e) => { if (e.pointerType !== "mouse") { x0 = e.clientX; y0 = e.clientY; } });
    el.addEventListener("pointercancel", () => { x0 = null; });
    el.addEventListener("pointerup", (e) => {
      if (x0 === null) return;
      const dx = e.clientX - x0, dy = e.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) (dx < 0 ? onLeft : onRight)();
    });
  };

  /* ---------- Smooth scroll ---------- */
  let lenis = null;
  if (window.Lenis && !reduceMotion) {
    lenis = new Lenis({ duration: 1.25, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true });
    const raf = (time) => { lenis.raf(time); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
  }

  // Sections stop just below the fixed header, so their top is never hidden behind it.
  const scrollToTarget = (target) => {
    const offset = typeof target === "number" ? 0 : -$("#header").offsetHeight;
    if (lenis) lenis.scrollTo(target, { offset, duration: 1.6 });
    else window.scrollTo({ top: typeof target === "number" ? target : target.getBoundingClientRect().top + window.scrollY + offset, behavior: "smooth" });
  };

  // Delegated, so links rebuilt from saved content (like the footer massages) scroll smoothly too.
  document.addEventListener("click", (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute("href");
    if (id === "#") return;
    const el = id === "#top" ? 0 : $(id);
    if (el === null) return;
    e.preventDefault();
    closeMenu();
    scrollToTarget(el);
  });

  /* ---------- Relaxing music ----------
     Browsers refuse sound until the visitor touches the page, so it starts by itself where that is
     allowed. Otherwise the opening curtain asks for a tap, and that tap starts it.
     Turning it off lasts for this visit; the next visit plays it again. */
  const musicBtn = $("#musicBtn");
  const music = new Audio();
  music.preload = "none"; // nothing is downloaded until it is about to play
  music.loop = true;
  music.src = "/assets/relaxing-music.mp3";
  const MUSIC_VOLUME = 0.6;
  let fade = 0;
  let resumeMusic = false;
  let musicOff = false;
  try { musicOff = sessionStorage.getItem("eva-music") === "off"; } catch (e) { /* storage blocked */ }

  const fadeTo = (target, ms, done) => {
    cancelAnimationFrame(fade);
    const from = music.volume;
    const t0 = performance.now();
    const step = (t) => {
      const p = Math.min(1, Math.max(0, (t - t0) / ms));
      music.volume = from + (target - from) * p; // iPhones ignore this; the file itself is quiet
      if (p < 1) fade = requestAnimationFrame(step);
      else if (done) done();
    };
    fade = requestAnimationFrame(step);
  };
  const showMusic = (on) => {
    musicBtn.classList.toggle("is-playing", on);
    const label = on ? "Turn music off" : "Turn music on";
    musicBtn.setAttribute("aria-label", label);
    musicBtn.title = label;
  };
  // Also covers the phone pausing it, for example when headphones are unplugged.
  music.addEventListener("pause", () => showMusic(false));
  const playMusic = () => {
    if (music.paused) music.volume = 0;
    return music.play().then(() => { showMusic(true); fadeTo(MUSIC_VOLUME, 2500); stopWaiting(); });
  };

  const GESTURES = ["pointerup", "click", "keydown"];
  const onGesture = (e) => {
    // The button decides for itself, and a call or WhatsApp tap leaves the page anyway.
    if (e.target.closest && e.target.closest('#musicBtn, a[href^="tel:"], a[href*="wa.me/"]')) return;
    playMusic().catch(() => { /* not allowed yet, wait for the next one */ });
  };
  const stopWaiting = () => GESTURES.forEach((type) => document.removeEventListener(type, onGesture, true));
  let musicBlocked = Promise.resolve(false);
  if (!musicOff) {
    GESTURES.forEach((type) => document.addEventListener(type, onGesture, true));
    musicBlocked = playMusic().then(() => false, (err) => err.name === "NotAllowedError");
  }

  musicBtn.addEventListener("click", () => {
    const turnOn = !musicBtn.classList.contains("is-playing");
    stopWaiting();
    try { sessionStorage.setItem("eva-music", turnOn ? "on" : "off"); } catch (e) { /* storage blocked */ }
    if (turnOn) playMusic().catch(() => showMusic(false));
    else { showMusic(false); fadeTo(0, 500, () => music.pause()); }
  });

  // Silence while the visitor is in WhatsApp, on a call or in another tab.
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      resumeMusic = musicBtn.classList.contains("is-playing");
      cancelAnimationFrame(fade);
      music.pause();
    } else if (resumeMusic) {
      resumeMusic = false;
      playMusic().catch(() => showMusic(false));
    }
  });

  /* ---------- Opening curtain + hero intro ---------- */
  const heroImg = $(".hero__media img");
  const intro = $("#intro");
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const heroReady = new Promise((resolve) => {
    if (heroImg.complete && heroImg.naturalWidth) return resolve();
    heroImg.addEventListener("load", resolve, { once: true });
    heroImg.addEventListener("error", resolve, { once: true });
    setTimeout(resolve, 4500);
  });
  const start = () => requestAnimationFrame(() => document.body.classList.add("is-loaded"));

  let introSeen = false;
  try { introSeen = sessionStorage.getItem("eva-intro") === "1"; } catch (e) { /* storage blocked */ }

  // The answer is instant when sound is refused; a slow download must not hold the page back.
  Promise.race([musicBlocked, wait(400).then(() => false)]).then((askForTap) => {
    if (!askForTap && (introSeen || reduceMotion)) {
      intro.remove();
      heroReady.then(start);
      return;
    }
    document.body.classList.add("is-locked");
    lenis && lenis.stop();
    if (askForTap) {
      intro.classList.add("is-asking");
      intro.removeAttribute("aria-hidden");
      $("#introEnter").focus({ preventScroll: true });
    }
    // Nobody gets stuck: without a tap the curtain still opens, and the first tap after that starts the music.
    const tapped = new Promise((r) => intro.addEventListener("click", r, { once: true }));
    Promise.all([heroReady, Promise.race([wait(askForTap ? 8000 : 2000), tapped])]).then(() => {
      intro.classList.add("is-done");
      start();
      document.body.classList.remove("is-locked");
      lenis && lenis.start();
      try { sessionStorage.setItem("eva-intro", "1"); } catch (e) { /* storage blocked */ }
      setTimeout(() => intro.remove(), 1500);
    });
  });

  /* ---------- Hero: depth that follows the cursor ---------- */
  const heroFrame = $(".hero__frame");
  if (!reduceMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    $("#hero").addEventListener("pointermove", (e) => {
      const x = e.clientX / window.innerWidth - 0.5;
      const y = e.clientY / window.innerHeight - 0.5;
      heroFrame.style.translate = `${x * -22}px ${y * -14}px`;
    });
    $("#hero").addEventListener("pointerleave", () => { heroFrame.style.translate = ""; });
  }

  /* ---------- Scroll-driven UI ---------- */
  const header = $("#header");
  const hero = $("#hero");
  const heroMedia = $(".hero__media");
  const heroLayers = $$(".hero__logo, .hero__content, .hero__corner");
  const floatBtn = $("#floatReserve");
  const floatWa = $("#floatWa");
  const dock = $("#dock");
  const toTop = $("#toTop");
  const parallaxEls = $$("[data-parallax]");
  const storyPath = $("#storyLine");
  const stories = $(".stories");

  let pathLength = 0;
  if (storyPath) {
    pathLength = storyPath.getTotalLength();
    storyPath.style.strokeDasharray = pathLength;
    storyPath.style.strokeDashoffset = pathLength;
  }

  const onScroll = () => {
    const y = window.scrollY;
    const vh = window.innerHeight;
    const heroH = hero.offsetHeight;

    header.classList.toggle("is-solid", y > heroH - 90);
    const pastHero = y > heroH * 0.85;
    floatBtn.classList.toggle("is-visible", pastHero && !isNearFooter());
    floatWa.classList.toggle("is-visible", pastHero);
    // The footer has its own booking links, so the dock steps aside there.
    dock.classList.toggle("is-visible", pastHero && !isNearFooter());
    toTop.classList.toggle("is-visible", y > vh * 1.2);

    if (!reduceMotion && y < heroH) {
      const p = y / heroH;
      heroMedia.style.transform = `translate3d(0, ${y * 0.35}px, 0)`;
      // Leave the layers untouched at the very top so the intro fade-in still plays.
      heroLayers.forEach((el) => {
        el.style.opacity = y > 0 ? String(1 - p * 1.6) : "";
        el.style.translate = y > 0 ? `0 ${y * 0.18}px` : "";
      });
    }

    if (!reduceMotion) {
      parallaxEls.forEach((el) => {
        const r = el.parentElement.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        const speed = parseFloat(el.dataset.parallax) || 0;
        const offset = (r.top + r.height / 2 - vh / 2) * speed;
        el.style.transform = `translate3d(0, ${offset}px, 0)`;
      });
    }

    if (storyPath && stories) {
      const r = stories.getBoundingClientRect();
      const progress = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.2)));
      storyPath.style.strokeDashoffset = String(pathLength * (1 - progress));
    }
  };

  const footer = $(".footer");
  const isNearFooter = () => footer.getBoundingClientRect().top < window.innerHeight - 40;

  if (lenis) lenis.on("scroll", onScroll);
  else window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  toTop.addEventListener("click", () => scrollToTarget(0));

  /* ---------- Reveal on scroll ---------- */
  // Stagger siblings that reveal together.
  $$(".world__head, .stories__head, .story__text, .rituals__head, .breathe__content, .visit__text, .voices .container-narrow, .enquiry__head, .areas__head, .areas__foot, .faq__head").forEach((group) => {
    $$("[data-reveal]", group).forEach((el, i) => el.style.setProperty("--d", `${i * 0.09}s`));
  });
  $$(".ritual").forEach((el, i) => el.style.setProperty("--d", `${(i % 4) * 0.06}s`));
  $$(".faq__item").forEach((el, i) => el.style.setProperty("--d", `${(i % 4) * 0.06}s`));

  const io = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-in");
        io.unobserve(entry.target);
      }
    });
  }, { rootMargin: "0px 0px -10% 0px", threshold: 0.08 });
  $$("[data-reveal]").forEach((el) => io.observe(el));
  window.evaReveal = (els) => els.forEach((el) => io.observe(el));

  /* ---------- Suite showcase ---------- */
  const showImgs = $$(".showcase__img");
  const thumbs = $$(".thumb");
  const caption = $(".showcase__caption");
  let showIndex = 0;
  let showTimer = null;

  const loadShow = (img) => { if (img.dataset.src) { img.src = img.dataset.src; img.removeAttribute("data-src"); } };

  const setShow = (i) => {
    if (i === showIndex) return;
    showIndex = i;
    loadShow(showImgs[i]);
    loadShow(showImgs[(i + 1) % showImgs.length]);
    showImgs.forEach((img, n) => img.classList.toggle("is-active", n === i));
    thumbs.forEach((t, n) => { t.classList.toggle("is-active", n === i); t.setAttribute("aria-selected", String(n === i)); });
    $("#showCount").textContent = String(i + 1).padStart(2, "0");
    caption.classList.add("is-swapping");
    setTimeout(() => {
      $("#showEyebrow").textContent = thumbs[i].dataset.eyebrow;
      $("#showName").textContent = thumbs[i].dataset.name;
      caption.classList.remove("is-swapping");
    }, 350);
  };

  const autoShow = () => {
    clearInterval(showTimer);
    if (!reduceMotion) showTimer = setInterval(() => setShow((showIndex + 1) % showImgs.length), 6000);
  };

  thumbs.forEach((t) => t.addEventListener("click", () => { setShow(Number(t.dataset.index)); autoShow(); }));
  onSwipe($(".showcase__stage"),
    () => { setShow((showIndex + 1) % showImgs.length); autoShow(); },
    () => { setShow((showIndex - 1 + showImgs.length) % showImgs.length); autoShow(); });
  new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) { loadShow(showImgs[1]); autoShow(); }
    else clearInterval(showTimer);
  }, { threshold: 0.3 }).observe($(".showcase"));

  /* ---------- Ritual hover image ---------- */
  const float = $("#ritualFloat");
  const floatImg = $("img", float);
  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (canHover && float) {
    let fx = 0, fy = 0, tx = 0, ty = 0, running = false;
    const follow = () => {
      fx += (tx - fx) * 0.14;
      fy += (ty - fy) * 0.14;
      float.style.transform = `translate3d(${fx}px, ${fy}px, 0) translate(-50%, -50%) rotate(${(tx - fx) * 0.02}deg)`;
      if (running) requestAnimationFrame(follow);
    };
    // Delegated, so rows rebuilt from saved content keep working.
    const list = $(".ritual-list");
    let current = null;
    list.addEventListener("mouseover", (e) => {
      const row = e.target.closest(".ritual");
      if (!row || row === current) return;
      current = row;
      floatImg.src = row.dataset.img;
      if (!float.classList.contains("is-visible")) { tx = fx = e.clientX + 160; ty = fy = e.clientY; }
      float.classList.add("is-visible");
      if (!running) { running = true; requestAnimationFrame(follow); }
    });
    list.addEventListener("mousemove", (e) => { tx = e.clientX + 160; ty = e.clientY; });
    list.addEventListener("mouseleave", () => { current = null; running = false; float.classList.remove("is-visible"); });
    // Warm the cache so the first hover is instant.
    new IntersectionObserver(([entry], obs) => {
      if (!entry.isIntersecting) return;
      $$(".ritual").forEach((row) => { const i = new Image(); i.src = row.dataset.img; });
      obs.disconnect();
    }).observe($(".rituals"));
  }

  /* ---------- Guest voices ---------- */
  // Slides are looked up each time, so reviews saved in the admin panel can replace them.
  const voiceCount = () => $$(".voice").length || 1;
  let voiceIndex = 0;
  let voiceTimer = null;
  const setVoice = (i) => {
    voiceIndex = i;
    $$(".voice").forEach((v, n) => v.classList.toggle("is-active", n === i));
    $$(".voices__dots button").forEach((d, n) => d.classList.toggle("is-active", n === i));
  };
  const autoVoice = () => {
    clearInterval(voiceTimer);
    if (!reduceMotion) voiceTimer = setInterval(() => setVoice((voiceIndex + 1) % voiceCount()), 7000);
  };
  $(".voices__dots").addEventListener("click", (e) => {
    const dot = e.target.closest("button");
    if (!dot) return;
    setVoice($$(".voices__dots button").indexOf(dot));
    autoVoice();
  });
  onSwipe($(".voices__track"),
    () => { setVoice((voiceIndex + 1) % voiceCount()); autoVoice(); },
    () => { setVoice((voiceIndex - 1 + voiceCount()) % voiceCount()); autoVoice(); });
  window.evaResetVoices = () => { setVoice(0); autoVoice(); };
  autoVoice();

  /* ---------- Menu ---------- */
  const menu = $("#menu");
  const menuOpenBtn = $("#menuOpen");
  const menuLinks = $$(".menu__nav a");
  const art = $(".menu__art");
  const scenes = $$(".scene", art);
  let scenesReady = false;

  // Scene photos load the first time the menu opens, not with the page.
  const prepareScenes = () => {
    if (scenesReady) return;
    scenesReady = true;
    scenes.forEach((sc) => {
      // Absolute URL: a relative one inside a CSS variable would resolve from the css/ folder.
      sc.style.setProperty("--img", `url("${new URL(sc.dataset.img, document.baseURI).href}")`);
      sc.style.setProperty("--scene-bg", sc.dataset.color);
    });
  };

  const showScene = (name) => {
    const active = scenes.find((sc) => sc.dataset.scene === name);
    scenes.forEach((sc) => sc.classList.toggle("is-active", sc === active));
    menuLinks.forEach((a) => a.classList.toggle("is-current", a.dataset.scene === name));
    art.classList.toggle("has-scene", Boolean(active));
    if (active) art.style.setProperty("--art-bg", active.dataset.color);
    else art.style.removeProperty("--art-bg");
  };

  function openMenu() {
    prepareScenes();
    menu.classList.add("is-open");
    menu.setAttribute("aria-hidden", "false");
    menuOpenBtn.setAttribute("aria-expanded", "true");
    document.body.classList.add("is-locked");
    lenis && lenis.stop();
  }
  function closeMenu() {
    if (!menu.classList.contains("is-open")) return;
    menu.classList.remove("is-open");
    menu.setAttribute("aria-hidden", "true");
    menuOpenBtn.setAttribute("aria-expanded", "false");
    document.body.classList.remove("is-locked");
    lenis && lenis.start();
    setTimeout(() => showScene(null), 1000);
  }
  menuOpenBtn.addEventListener("click", openMenu);
  $("#menuClose").addEventListener("click", closeMenu);

  menuLinks.forEach((a) => {
    a.addEventListener("mouseenter", () => showScene(a.dataset.scene));
    a.addEventListener("focus", () => showScene(a.dataset.scene));
  });
  $(".menu__nav").addEventListener("mouseleave", () => showScene(null));

  // Every "Book" button is a plain WhatsApp link; the two inside the menu also close it.
  $$(".menu__reserve, .menu__book").forEach((a) => a.addEventListener("click", closeMenu));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeMenu(); });

  /* ---------- Google Ads: count calls and WhatsApp chats ----------
     Listens on the whole page, so links redrawn from the admin panel are counted too. */
  const CONVERSIONS = {
    call: "AW-17019901116/DRvNCLP9770dELyp3LM_",     // "Click to call (4)"
    whatsapp: "AW-17019901116/XIfnCKfn9r0dELyp3LM_", // "Contact (1)"
  };
  const countLead = (kind) => {
    if (typeof window.gtag === "function") window.gtag("event", "conversion", { send_to: CONVERSIONS[kind], value: 1.0, currency: "INR" });
  };
  document.addEventListener("click", (e) => {
    const link = e.target.closest("a[href]");
    if (!link) return;
    const kind = link.matches('[href^="tel:"]') ? "call"
      : link.matches('[href*="wa.me/"]:not(.credit__pill)') ? "whatsapp" // the pill is svayam.ai's own chat
      : null;
    if (kind) countLead(kind);
  });

  /* ---------- Contact section: the enquiry goes out as a WhatsApp message ---------- */
  const enquiry = $("#enquiryForm");
  const now = new Date();
  enquiry.date.min = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  const formatDate = (value) => {
    const [y, m, d] = value.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });
  };

  enquiry.addEventListener("submit", (e) => {
    e.preventDefault();
    const f = enquiry.elements;
    const text = [
      "Hello EVA, I have an enquiry.",
      "",
      `Name: ${f.name.value.trim()}`,
      `Massage: ${f.massage.value}`,
      f.date.value && `Date: ${formatDate(f.date.value)}`,
      f.time.value && `Time: ${f.time.value}`,
      f.message.value.trim() && `Message: ${f.message.value.trim()}`,
    ].filter((line, i) => line || i === 1).join("\n");
    // Same number as the WhatsApp button, which follows the admin panel.
    const url = `${floatWa.href.split("?")[0]}?text=${encodeURIComponent(text)}`;
    countLead("whatsapp");
    // In-app browsers (Instagram, Facebook) often block new windows; open WhatsApp in this tab instead.
    const win = window.open(url, "_blank");
    if (win) win.opener = null;
    else window.location.href = url;
  });

  $("#year").textContent = String(new Date().getFullYear());
})();
