(() => {
  "use strict";

  // ======================
  // CONFIG
  // ======================
  const SENHA = "55";
  const MUSIC_VOLUME = 0.38; // volume ideal (0.0 a 1.0)

  // ======================
  // DOM
  // ======================
  const envelope = document.getElementById("envelope");
  const envelopeWrapper = document.getElementById("envelopeWrapper");
  const lockContent = document.getElementById("lockContent");
  const screenLock = document.getElementById("screen-lock");
  const screenLetter = document.getElementById("screen-letter");
  const passwordInput = document.getElementById("passwordInput");
  const btnOpen = document.getElementById("btnOpen");
  const errorMsg = document.getElementById("errorMsg");
  const btnReplay = document.getElementById("btnReplay");
  const btnMute = document.getElementById("btnMute");
  const bgMusic = document.getElementById("bgMusic");
  const canvas = document.getElementById("particles-canvas");
  const ctx = canvas.getContext("2d", { alpha: true });

  // ======================
  // AUDIO (SFX via Web Audio + música)
  // ======================
  let audioCtx = null;
  let isMuted = false;

  function getAudio() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === "suspended") audioCtx.resume();
    return audioCtx;
  }

  function playTone({ freq = 440, type = "sine", duration = 0.15, gain = 0.08, attack = 0.01 }) {
    try {
      const ctxA = getAudio();
      const osc = ctxA.createOscillator();
      const g = ctxA.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctxA.currentTime);
      g.gain.setValueAtTime(0, ctxA.currentTime);
      g.gain.linearRampToValueAtTime(gain, ctxA.currentTime + attack);
      g.gain.exponentialRampToValueAtTime(0.001, ctxA.currentTime + duration);
      osc.connect(g);
      g.connect(ctxA.destination);
      osc.start(ctxA.currentTime);
      osc.stop(ctxA.currentTime + duration + 0.05);
    } catch (_) {}
  }

  const soundClick = () => playTone({ freq: 620, type: "triangle", duration: 0.07, gain: 0.05 });
  const soundError = () => {
    playTone({ freq: 180, type: "sawtooth", duration: 0.18, gain: 0.055 });
    setTimeout(() => playTone({ freq: 140, type: "sawtooth", duration: 0.2, gain: 0.045 }), 90);
  };
  const soundSuccess = () => {
    playTone({ freq: 523.25, type: "sine", duration: 0.2, gain: 0.07 });
    setTimeout(() => playTone({ freq: 659.25, type: "sine", duration: 0.22, gain: 0.07 }), 100);
    setTimeout(() => playTone({ freq: 783.99, type: "sine", duration: 0.35, gain: 0.08 }), 200);
  };
  const soundOpen = () => {
    playTone({ freq: 300, type: "triangle", duration: 0.4, gain: 0.04, attack: 0.05 });
    setTimeout(() => playTone({ freq: 480, type: "sine", duration: 0.3, gain: 0.05 }), 120);
  };

  // ---- Background music ----
  function fadeMusic(to, duration = 1200) {
    if (!bgMusic) return;
    const from = bgMusic.volume;
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      bgMusic.volume = from + (to - from) * t;
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function startMusic() {
    if (!bgMusic || isMuted) return;
    try {
      bgMusic.volume = 0;
      bgMusic.currentTime = 0;
      const p = bgMusic.play();
      if (p && typeof p.then === "function") {
        p.then(() => fadeMusic(MUSIC_VOLUME, 1400)).catch(() => {});
      } else {
        fadeMusic(MUSIC_VOLUME, 1400);
      }
    } catch (_) {}
  }

  function stopMusic() {
    if (!bgMusic) return;
    fadeMusic(0, 600);
    setTimeout(() => {
      try { bgMusic.pause(); bgMusic.currentTime = 0; } catch (_) {}
    }, 650);
  }

  function toggleMute() {
    isMuted = !isMuted;
    if (isMuted) {
      bgMusic.volume = 0;
      btnMute.textContent = "🔇";
      btnMute.classList.add("muted");
    } else {
      bgMusic.volume = MUSIC_VOLUME;
      if (bgMusic.paused) {
        bgMusic.play().catch(() => {});
      }
      btnMute.textContent = "🔊";
      btnMute.classList.remove("muted");
    }
    soundClick();
  }

  // ======================
  // PARTICLES SYSTEM (Canvas)
  // ======================
  let particles = [];
  let animId = null;
  let dpr = Math.min(window.devicePixelRatio || 1, 1.75);
  let burstMode = false;
  let burstTimer = 0;

  function resizeCanvas() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  class Particle {
    constructor(x, y, isBurst = false) {
      this.x = x;
      this.y = y;
      this.isHeart = Math.random() > 0.55;
      this.size = this.isHeart ? 10 + Math.random() * 9 : 2.5 + Math.random() * 3.5;
      this.vx = (Math.random() - 0.5) * (isBurst ? 5.5 : 1.2);
      this.vy = isBurst ? -2.5 - Math.random() * 4.5 : -0.6 - Math.random() * 1.4;
      this.life = 1;
      this.decay = isBurst ? 0.012 + Math.random() * 0.012 : 0.004 + Math.random() * 0.006;
      this.rotation = Math.random() * Math.PI * 2;
      this.spin = (Math.random() - 0.5) * 0.08;
      this.hue = 340 + Math.random() * 25;
      this.alpha = 0.7 + Math.random() * 0.3;
    }

    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.vy += 0.035;
      this.vx *= 0.99;
      this.rotation += this.spin;
      this.life -= this.decay;
    }

    draw(ctx) {
      if (this.life <= 0) return;
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(this.rotation);
      ctx.globalAlpha = Math.max(0, this.life) * this.alpha;

      if (this.isHeart) {
        ctx.font = `${this.size}px serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("❤️", 0, 0);
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, this.size, 0, Math.PI * 2);
        ctx.fillStyle = `hsla(${this.hue}, 90%, 70%, 1)`;
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function spawnAmbient(count = 1) {
    for (let i = 0; i < count; i++) {
      const x = Math.random() * window.innerWidth;
      const y = window.innerHeight + 10;
      particles.push(new Particle(x, y, false));
    }
  }

  function spawnBurst(count = 28) {
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight * 0.42;
    for (let i = 0; i < count; i++) {
      particles.push(new Particle(
        cx + (Math.random() - 0.5) * 80,
        cy + (Math.random() - 0.5) * 40,
        true
      ));
    }
    burstMode = true;
    burstTimer = 40;
  }

  function loop() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // menos partículas em idle = menos CPU
    if (!burstMode && Math.random() < 0.045) {
      spawnAmbient(1);
    }

    if (burstTimer > 0) {
      burstTimer--;
      if (burstTimer <= 0) burstMode = false;
    }

    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.update();
      p.draw(ctx);
      if (p.life <= 0 || p.y < -40 || p.y > window.innerHeight + 40) {
        particles.splice(i, 1);
      }
    }

    if (particles.length > 60) {
      particles.splice(0, particles.length - 60);
    }

    animId = requestAnimationFrame(loop);
  }

  function startParticles() {
    resizeCanvas();
    window.addEventListener("resize", () => {
      dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      resizeCanvas();
    }, { passive: true });
    loop();
  }

  // ======================
  // OPEN / CLOSE LOGIC
  // ======================
  let isOpening = false;

  function showError(message) {
    soundError();
    errorMsg.textContent = message || "Hmm... ainda não é essa 💔";
    errorMsg.classList.add("show");
    passwordInput.classList.add("input-error");
    passwordInput.focus();

    // shake
    passwordInput.style.transition = "transform 0.08s";
    passwordInput.style.transform = "translateX(-5px)";
    setTimeout(() => {
      passwordInput.style.transform = "translateX(5px)";
      setTimeout(() => {
        passwordInput.style.transform = "translateX(0)";
      }, 55);
    }, 55);

    setTimeout(() => {
      errorMsg.classList.remove("show");
      passwordInput.classList.remove("input-error");
    }, 2200);
  }

  function openLetter() {
    if (isOpening) return;
    isOpening = true;

    soundSuccess();
    setTimeout(soundOpen, 260);

    // Start music right after success sound
    setTimeout(startMusic, 400);

    envelope.classList.add("open");
    lockContent.classList.add("hiding");

    setTimeout(() => {
      envelopeWrapper.classList.add("opened");
    }, 380);

    setTimeout(() => {
      screenLock.classList.add("hidden");
      screenLetter.classList.add("visible");
      btnMute.hidden = false;
      spawnBurst(32);
    }, 720);

    setTimeout(() => spawnBurst(14), 1250);
  }

  function tryOpen() {
    soundClick();
    const value = passwordInput.value.trim();

    // Validação
    if (!value) {
      showError("Digita a senha primeiro 😊");
      return;
    }

    if (!/^\d+$/.test(value)) {
      showError("Só números, tá?");
      passwordInput.value = "";
      return;
    }

    if (value.length < 2) {
      showError("A senha tem 2 números...");
      return;
    }

    if (value === SENHA) {
      passwordInput.classList.remove("input-error");
      openLetter();
    } else {
      showError("Hmm... ainda não é essa 💔");
      passwordInput.value = "";
    }
  }

  function reset() {
    isOpening = false;
    stopMusic();
    envelope.classList.remove("open");
    envelopeWrapper.classList.remove("opened");
    lockContent.classList.remove("hiding");
    screenLock.classList.remove("hidden");
    screenLetter.classList.remove("visible");
    btnMute.hidden = true;
    passwordInput.value = "";
    particles = [];
    setTimeout(() => passwordInput.focus(), 280);
  }

  // ======================
  // EVENTS
  // ======================
  btnOpen.addEventListener("click", tryOpen);

  passwordInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") tryOpen();
  });

  // Só permite números no campo
  passwordInput.addEventListener("input", () => {
    const cleaned = passwordInput.value.replace(/\D/g, "").slice(0, 2);
    if (passwordInput.value !== cleaned) {
      passwordInput.value = cleaned;
    }
    // remove estado de erro enquanto digita
    passwordInput.classList.remove("input-error");
    errorMsg.classList.remove("show");
  });

  // Unlock audio on first gesture (required on iOS/Safari)
  const unlockAudio = () => {
    getAudio();
    // Preload / unlock the music element too
    if (bgMusic) {
      bgMusic.volume = 0;
      const p = bgMusic.play();
      if (p && p.then) {
        p.then(() => bgMusic.pause()).catch(() => {});
      }
    }
    document.removeEventListener("touchstart", unlockAudio);
    document.removeEventListener("click", unlockAudio);
  };
  document.addEventListener("touchstart", unlockAudio, { once: true, passive: true });
  document.addEventListener("click", unlockAudio, { once: true });

  btnReplay.addEventListener("click", () => {
    soundClick();
    reset();
  });

  btnMute.addEventListener("click", toggleMute);

  // Prevent double-tap zoom
  let lastTouch = 0;
  document.addEventListener("touchend", (e) => {
    const now = Date.now();
    if (now - lastTouch <= 280) e.preventDefault();
    lastTouch = now;
  }, { passive: false });

  // Init
  startParticles();
  if (bgMusic) {
    bgMusic.volume = 0;
    bgMusic.load();
  }
  setTimeout(() => passwordInput.focus(), 350);
})();
