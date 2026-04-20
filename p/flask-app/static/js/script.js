/**
 * AI Speech Improvement Assistant — script.js
 * Features: navbar, starfield, reveal animations, tab switching,
 *           audio recording (MediaRecorder), file upload drag-and-drop,
 *           AJAX speech analysis, password toggle, flash auto-dismiss.
 */

"use strict";

/* ═══════════════════════════════════════════════════════════
   NAVBAR — shrink on scroll
═══════════════════════════════════════════════════════════ */
const navbar = document.getElementById("navbar");
if (navbar) {
  window.addEventListener("scroll", () => {
    navbar.classList.toggle("scrolled", window.scrollY > 40);
  }, { passive: true });
}

/* ═══════════════════════════════════════════════════════════
   MOBILE HAMBURGER MENU
═══════════════════════════════════════════════════════════ */
const hamburger    = document.getElementById("hamburger");
const mobileDrawer = document.getElementById("mobile-drawer");

if (hamburger && mobileDrawer) {
  hamburger.addEventListener("click", () => {
    const open = mobileDrawer.classList.toggle("open");
    hamburger.classList.toggle("open", open);
    hamburger.setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("drawer-open", open);
  });

  mobileDrawer.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => {
      mobileDrawer.classList.remove("open");
      hamburger.classList.remove("open");
      hamburger.setAttribute("aria-expanded", "false");
      document.body.classList.remove("drawer-open");
    });
  });
}

/* ═══════════════════════════════════════════════════════════
   SMOOTH SCROLL
═══════════════════════════════════════════════════════════ */
document.querySelectorAll('a[href*="#"]').forEach(anchor => {
  anchor.addEventListener("click", function (e) {
    const hash   = this.getAttribute("href").split("#")[1];
    const target = hash ? document.getElementById(hash) : null;
    if (target) {
      e.preventDefault();
      const top = target.getBoundingClientRect().top + window.scrollY - 90;
      window.scrollTo({ top, behavior: "smooth" });
    }
  });
});

/* ═══════════════════════════════════════════════════════════
   SCROLL REVEAL
═══════════════════════════════════════════════════════════ */
const revealObserver = new IntersectionObserver(
  entries => entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("visible");
      revealObserver.unobserve(entry.target);
    }
  }),
  { threshold: 0.1, rootMargin: "0px 0px -40px 0px" }
);
document.querySelectorAll(".reveal").forEach(el => revealObserver.observe(el));

document.querySelectorAll(".stagger-child").forEach((el, i) => {
  el.style.transitionDelay = `${i * 90}ms`;
});

/* ═══════════════════════════════════════════════════════════
   ANIMATED STAT COUNTERS
═══════════════════════════════════════════════════════════ */
function animateCounter(el) {
  const raw    = el.dataset.target || el.textContent;
  const suffix = raw.replace(/[\d.]/g, "");
  const num    = parseFloat(raw.replace(/[^\d.]/g, ""));
  if (isNaN(num)) return;
  const duration = 1500;
  const start    = performance.now();
  function step(ts) {
    const p    = Math.min((ts - start) / duration, 1);
    const ease = 1 - Math.pow(1 - p, 3);
    el.textContent = (Number.isInteger(num) ? Math.round(num * ease) : (num * ease).toFixed(1)) + suffix;
    if (p < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

const counterObserver = new IntersectionObserver(
  entries => entries.forEach(e => {
    if (e.isIntersecting) {
      const el = e.target;
      el.dataset.target = el.textContent;
      animateCounter(el);
      counterObserver.unobserve(el);
    }
  }),
  { threshold: 0.6 }
);
document.querySelectorAll(".stat-number").forEach(el => counterObserver.observe(el));

/* ═══════════════════════════════════════════════════════════
   STARFIELD CANVAS
═══════════════════════════════════════════════════════════ */
const canvas = document.getElementById("starfield");
if (canvas) {
  const ctx  = canvas.getContext("2d");
  let stars  = [];
  let raf;

  function resize() {
    canvas.width  = canvas.offsetWidth;
    canvas.height = canvas.offsetHeight;
  }

  function initStars(n = 130) {
    stars = Array.from({ length: n }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: Math.random() * 1.5 + 0.2,
      a: Math.random() * 0.7 + 0.15,
      speed: Math.random() * 0.25 + 0.04,
      drift: (Math.random() - 0.5) * 0.12,
    }));
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    stars.forEach(s => {
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(147,197,253,${s.a})`;
      ctx.fill();
      s.y += s.speed;
      s.x += s.drift;
      s.a += (Math.random() - 0.5) * 0.015;
      s.a  = Math.max(0.05, Math.min(0.9, s.a));
      if (s.y > canvas.height)  { s.y = 0; s.x = Math.random() * canvas.width; }
      if (s.x < 0)  s.x = canvas.width;
      if (s.x > canvas.width) s.x = 0;
    });
    raf = requestAnimationFrame(draw);
  }

  resize();
  initStars();
  draw();
  window.addEventListener("resize", () => {
    cancelAnimationFrame(raf);
    resize();
    initStars();
    draw();
  }, { passive: true });
}

/* ═══════════════════════════════════════════════════════════
   FLASH AUTO-DISMISS (6 s)
═══════════════════════════════════════════════════════════ */
document.querySelectorAll(".flash").forEach(flash => {
  setTimeout(() => flash.remove(), 6000);
});

/* ═══════════════════════════════════════════════════════════
   PASSWORD TOGGLE
═══════════════════════════════════════════════════════════ */
function togglePw(fieldId, btn) {
  const input = document.getElementById(fieldId);
  if (!input) return;
  const show = input.type === "password";
  input.type = show ? "text" : "password";
  btn.textContent = show ? "🙈" : "👁";
}

/* ═══════════════════════════════════════════════════════════
   SCORE BARS (result / report page)
═══════════════════════════════════════════════════════════ */
window.addEventListener("load", () => {
  document.querySelectorAll(".score-bar[data-width]").forEach(bar => {
    setTimeout(() => {
      bar.style.transition = "width 1.2s cubic-bezier(0.22,1,0.36,1)";
      bar.style.width = bar.dataset.width;
    }, 300);
  });
});

/* ═══════════════════════════════════════════════════════════
   TAB SWITCHER (index page)
═══════════════════════════════════════════════════════════ */
function switchTab(tabId, btn) {
  document.querySelectorAll(".tab-content").forEach(t => t.classList.remove("active"));
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
  const panel = document.getElementById("tab-" + tabId);
  if (panel) panel.classList.add("active");
  if (btn)   btn.classList.add("active");

  // Reset audio state when leaving record tab
  if (tabId !== "record" && isRecording) stopRecording(false);

  // Stop live mic stream when leaving live tab
  if (tabId !== "live" && liveState.isActive) stopLiveAnalysis();
}

/* ─── Word counter ─────────────────────────────────────────────────────── */
const speechTextarea = document.getElementById("speech");
const charCounter    = document.getElementById("char-counter");

if (speechTextarea && charCounter) {
  const updateCounter = () => {
    const words = speechTextarea.value.trim().split(/\s+/).filter(Boolean).length;
    charCounter.textContent = `${words} word${words !== 1 ? "s" : ""}`;
  };
  speechTextarea.addEventListener("input", updateCounter);
  updateCounter();
}

/* ═══════════════════════════════════════════════════════════
   FILE UPLOAD — drag-and-drop + browse
═══════════════════════════════════════════════════════════ */
let uploadedFile = null;

const uploadZone    = document.getElementById("upload-zone");
const audioInput    = document.getElementById("audio-file-input");
const previewBox    = document.getElementById("upload-preview-box");
const previewName   = document.getElementById("upload-filename");

function setUploadedFile(file) {
  if (!file) return;
  uploadedFile = file;
  if (previewBox) previewBox.style.display = "flex";
  if (previewName) previewName.textContent = `${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`;
}

function clearUpload() {
  uploadedFile = null;
  if (audioInput)  audioInput.value = "";
  if (previewBox)  previewBox.style.display = "none";
  if (previewName) previewName.textContent = "";
}

if (audioInput) {
  audioInput.addEventListener("change", () => setUploadedFile(audioInput.files[0]));
}

if (uploadZone) {
  uploadZone.addEventListener("dragover", e => {
    e.preventDefault();
    uploadZone.classList.add("drag-over");
  });
  uploadZone.addEventListener("dragleave", () => uploadZone.classList.remove("drag-over"));
  uploadZone.addEventListener("drop", e => {
    e.preventDefault();
    uploadZone.classList.remove("drag-over");
    setUploadedFile(e.dataTransfer.files[0]);
  });
  uploadZone.addEventListener("click", e => {
    if (e.target.tagName !== "BUTTON") audioInput && audioInput.click();
  });
}

/* ═══════════════════════════════════════════════════════════
   AUDIO RECORDER — MediaRecorder API
═══════════════════════════════════════════════════════════ */
let mediaRecorder  = null;
let audioChunks    = [];
let recordedBlob   = null;
let isRecording    = false;
let timerInterval  = null;
let elapsedSeconds = 0;

const btnRecord  = document.getElementById("btn-record");
const btnDiscard = document.getElementById("btn-discard");
const recIcon    = document.getElementById("rec-icon");
const recLabel   = document.getElementById("rec-label");
const recStatus  = document.getElementById("rec-status");
const recTimer   = document.getElementById("recorder-timer");
const recDot     = document.getElementById("rec-dot");
const recRing    = document.getElementById("rec-ring");
const recAudio   = document.getElementById("rec-audio");

function formatTime(secs) {
  const m = String(Math.floor(secs / 60)).padStart(2, "0");
  const s = String(secs % 60).padStart(2, "0");
  return `${m}:${s}`;
}

function startTimer() {
  elapsedSeconds = 0;
  if (recTimer) recTimer.textContent = "00:00";
  timerInterval = setInterval(() => {
    elapsedSeconds++;
    if (recTimer) recTimer.textContent = formatTime(elapsedSeconds);
  }, 1000);
}

function stopTimer() {
  clearInterval(timerInterval);
  timerInterval = null;
}

async function toggleRecording() {
  if (isRecording) {
    stopRecording(true);
  } else {
    await startRecording();
  }
}

async function startRecording() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioChunks  = [];
    recordedBlob = null;
    mediaRecorder = new MediaRecorder(stream);

    mediaRecorder.ondataavailable = e => {
      if (e.data.size > 0) audioChunks.push(e.data);
    };

    mediaRecorder.onstop = () => {
      stream.getTracks().forEach(t => t.stop());
      const mimeType = mediaRecorder.mimeType || "audio/webm";
      recordedBlob = new Blob(audioChunks, { type: mimeType });

      if (recAudio) {
        recAudio.src = URL.createObjectURL(recordedBlob);
        recAudio.style.display = "block";
      }
      if (recStatus) recStatus.textContent = "Recording saved. You can play it back or click Analyse.";
      if (btnDiscard) btnDiscard.style.display = "inline-flex";
    };

    mediaRecorder.start(250);
    isRecording = true;

    if (btnRecord)  btnRecord.classList.add("recording");
    if (recIcon)    recIcon.textContent = "■";
    if (recLabel)   recLabel.textContent = "Stop Recording";
    if (recDot)     recDot.classList.add("active");
    if (recRing)    recRing.classList.add("active");
    if (recTimer)   recTimer.classList.add("active");
    if (recStatus)  recStatus.textContent = "Recording… Speak clearly into your microphone.";

    startTimer();
  } catch (err) {
    if (recStatus) recStatus.textContent = `Microphone access denied: ${err.message}`;
  }
}

function stopRecording(keepBlob = true) {
  if (!mediaRecorder || mediaRecorder.state === "inactive") return;
  mediaRecorder.stop();
  isRecording = false;
  stopTimer();

  if (btnRecord) btnRecord.classList.remove("recording");
  if (recIcon)   recIcon.textContent = "●";
  if (recLabel)  recLabel.textContent = "Start Recording";
  if (recDot)    recDot.classList.remove("active");
  if (recRing)   recRing.classList.remove("active");
  if (recTimer)  recTimer.classList.remove("active");

  if (!keepBlob) {
    recordedBlob = null;
    audioChunks  = [];
    if (recAudio) { recAudio.src = ""; recAudio.style.display = "none"; }
    if (recTimer) recTimer.textContent = "00:00";
    if (recStatus) recStatus.textContent = "Press Start to record.";
    if (btnDiscard) btnDiscard.style.display = "none";
  }
}

function clearRecording() {
  stopRecording(false);
}

/* ═══════════════════════════════════════════════════════════
   AJAX ANALYSIS — build FormData, fetch /analyze, render result
═══════════════════════════════════════════════════════════ */

/** Blocks double-clicks / parallel submits while a run is in flight. */
let speechAnalyzeInFlight = false;

/** Ms to wait before one automatic retry after HTTP 429 from `/analyze`. */
const ANALYZE_429_RETRY_DELAY_MS = 10000;

async function submitAnalysis() {
  if (speechAnalyzeInFlight) return;
  speechAnalyzeInFlight = true;

  const btnAnalyze     = document.getElementById("analyze-btn");
  const analyzeLabel   = document.getElementById("analyze-label");
  const analyzeSpinner = document.getElementById("analyze-spinner");
  const resultInline   = document.getElementById("result-inline");

  // Determine active tab
  const activeTab = (document.querySelector(".tab-btn.active") || {}).dataset?.tab || "text";

  const language = (document.getElementById("lang-select") || {}).value || "English";
  const formData = new FormData();
  formData.append("language", language);

  // Validate by tab
  if (activeTab === "text") {
    const text = (speechTextarea || {}).value?.trim() || "";
    if (text.split(/\s+/).filter(Boolean).length < 3) {
      showError("Please enter at least a few words to analyse.");
      speechAnalyzeInFlight = false;
      return;
    }
    formData.append("speech", text);

  } else if (activeTab === "upload") {
    if (!uploadedFile) {
      showError("Please select or drag an audio file first.");
      speechAnalyzeInFlight = false;
      return;
    }
    formData.append("audio", uploadedFile, uploadedFile.name);

  } else if (activeTab === "record") {
    if (!recordedBlob) {
      showError("Please record audio first.");
      speechAnalyzeInFlight = false;
      return;
    }
    formData.append("audio", recordedBlob, "recording.webm");
  }

  // Loading state
  if (btnAnalyze)   btnAnalyze.disabled = true;
  if (analyzeLabel) analyzeLabel.style.display = "none";
  if (analyzeSpinner) analyzeSpinner.style.display = "inline-block";
  if (resultInline) resultInline.style.display = "none";

  const postAnalyze = () =>
    fetch("/analyze", {
      method:  "POST",
      headers: { "X-Requested-With": "XMLHttpRequest" },
      body:    formData,
    });

  try {
    let resp = await postAnalyze();
    let data = await resp.json().catch(() => ({}));

    // One silent retry after cooldown (server + Gemini already retry; quota may need time)
    if (resp.status === 429 || data.rate_limited) {
      await new Promise(r => setTimeout(r, ANALYZE_429_RETRY_DELAY_MS));
      resp = await postAnalyze();
      data = await resp.json().catch(() => ({}));
    }

    if (resp.status === 429 || data.rate_limited) {
      showError(data.error || "Please wait, processing...");
      return;
    }

    if (!resp.ok || data.error) {
      showError(data.error || "Analysis failed. Please try again.");
      return;
    }

    renderInlineResult(data, language);

    // Scroll to result
    if (resultInline) {
      resultInline.style.display = "block";
      setTimeout(() => {
        const top = resultInline.getBoundingClientRect().top + window.scrollY - 100;
        window.scrollTo({ top, behavior: "smooth" });
      }, 80);
    }

  } catch (err) {
    showError("Network error — please try again.");
  } finally {
    speechAnalyzeInFlight = false;
    if (btnAnalyze)   btnAnalyze.disabled = false;
    if (analyzeLabel) analyzeLabel.style.display = "inline";
    if (analyzeSpinner) analyzeSpinner.style.display = "none";
  }
}

function showError(msg) {
  const container = document.querySelector(".flash-container") || (() => {
    const c = document.createElement("div");
    c.className = "flash-container";
    document.body.prepend(c);
    return c;
  })();

  const flash = document.createElement("div");
  flash.className = "flash flash-error";
  flash.innerHTML = `<span>${msg}</span><button class="flash-close" onclick="this.parentElement.remove()">✕</button>`;
  container.appendChild(flash);
  setTimeout(() => flash.remove(), 6000);
}

function colorClass(score) {
  if (score >= 8) return "excellent";
  if (score >= 6) return "good";
  if (score >= 4) return "fair";
  return "poor";
}

function colorHex(score) {
  if (score >= 8) return "#10b981";
  if (score >= 6) return "#60a5fa";
  if (score >= 4) return "#f59e0b";
  return "#ef4444";
}

function renderInlineResult(d, language) {
  const container = document.getElementById("result-inline");
  if (!container) return;

  const overall = d.overall_score || 0;
  const scores  = [
    ["Grammar",    d.grammar_score    || 0],
    ["Tone",       d.tone_score       || 0],
    ["Confidence", d.confidence_score || 0],
    ["Fluency",    d.fluency_score    || 0],
  ];

  const barsHtml = scores.map(([label, val]) => `
    <div class="inline-bar-row">
      <span class="inline-bar-label">${label}</span>
      <div class="inline-bar-track">
        <div class="inline-bar-fill" data-w="${val * 10}%" style="background:${colorHex(val)}"></div>
      </div>
      <span class="inline-bar-val">${val}</span>
    </div>
  `).join("");

  const listItems = arr => (arr || []).map(s => `<li>${s}</li>`).join("");

  const strengthsHtml = d.strengths?.length
    ? `<p class="inline-section-label">✅ Strengths</p><ul class="inline-list">${listItems(d.strengths)}</ul>` : "";

  const tipsHtml = d.suggestions?.length
    ? `<p class="inline-section-label">💡 Suggestions</p><ul class="inline-list">${listItems(d.suggestions)}</ul>` : "";

  const insightHtml = `
    <div style="margin:1rem 0;padding:.8rem;border:1px solid rgba(148,163,184,.2);border-radius:12px;background:rgba(15,23,42,.35)">
      <p style="font-size:.82rem;color:var(--text-secondary)">
        Language: <strong>${d.detected_language || language || "Auto"}</strong>
        ${d.detected_language_code ? `(${d.detected_language_code})` : ""} ·
        Sentiment: <strong>${d.sentiment || "n/a"}</strong> ·
        Emotion: <strong>${d.emotion || "n/a"}</strong>
      </p>
    </div>
  `;

  const reportLink = d.report_id
    ? `<a href="/report/${d.report_id}" class="btn btn-ghost btn-sm" style="margin-top:1.5rem">View Full Report →</a>` : "";

  container.innerHTML = `
    <div class="report-inline-card">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:1.5rem;flex-wrap:wrap;gap:.75rem">
        <div>
          <p style="font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:var(--text-muted);margin-bottom:.4rem">Overall Score · ${language}</p>
          <span style="font-family:var(--font-heading);font-size:3.5rem;font-weight:900;line-height:1;color:${colorHex(overall)}">${overall}<span style="font-size:1.2rem;opacity:.5">/10</span></span>
        </div>
        <span style="font-size:.72rem;background:rgba(59,130,246,.12);color:var(--blue-300);border:1px solid rgba(59,130,246,.25);border-radius:9999px;padding:.3rem .9rem;font-weight:600">
          ${d.powered_by === "gemini" ? "⚡ Gemini AI" : "AI Analysis"}
        </span>
      </div>

      ${d.summary ? `<p style="color:var(--text-secondary);font-size:.92rem;line-height:1.7;margin-bottom:1.5rem">${d.summary}</p>` : ""}
      ${insightHtml}

      ${barsHtml}
      ${strengthsHtml}
      ${tipsHtml}

      <div style="display:flex;gap:.75rem;flex-wrap:wrap;margin-top:1.5rem">
        ${d.ai_feedback_text ? `<button class="btn btn-primary btn-sm" onclick='speakText(${JSON.stringify(d.ai_feedback_text)}, ${JSON.stringify(d.detected_language_code || "en-US")})' type="button">🔊 Play Voice Feedback</button>` : ""}
        ${reportLink}
        <button onclick="document.getElementById('result-inline').style.display='none'" class="btn btn-ghost btn-sm">✕ Dismiss</button>
      </div>
    </div>
  `;

  // Animate bars
  requestAnimationFrame(() => {
    container.querySelectorAll(".inline-bar-fill[data-w]").forEach(b => {
      setTimeout(() => { b.style.width = b.dataset.w; }, 100);
    });
    // Trigger reveal
    container.querySelectorAll(".reveal").forEach(el => revealObserver.observe(el));
  });
}

function speakText(text, langCode) {
  if (!window.speechSynthesis || !text) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = langCode || "en-US";
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

/* ═══════════════════════════════════════════════════════════
   LIVE TRANSCRIPTION + LIVE GEMINI ANALYSIS
   - Debounce: wait after last speech event before calling the API (avoids chunk spam)
   - Merge: accumulate final segments + current interim into one string per send
   - Client throttle: minimum gap between outbound requests (pairs with server throttle)
═══════════════════════════════════════════════════════════ */

/** Milliseconds of silence after the last `onresult` before calling `/analyze/live` (1.5–2s band). */
const LIVE_DEBOUNCE_MS = 1750;

/** Minimum milliseconds between two live API calls from this tab. */
const LIVE_MIN_API_GAP_MS = 2000;

const liveState = {
  recognition: null,
  isActive: false,
  /** Full transcript: locked-in finals + current interim (rebuilt each `onresult`). */
  transcript: "",
  /** SpeechRecognition `isFinal` text accumulated across the session (no duplicate chunks). */
  finalTranscript: "",
  debounceTimer: null,
  /** Timestamp (Date.now()) of the last completed live API request. */
  lastApiCallTime: 0,
  /** Prevents overlapping fetches if debounce/throttle race. */
  analysisInFlight: false,
};

const btnLiveToggle = document.getElementById("btn-live-toggle");
const liveLabel = document.getElementById("live-label");
const liveIcon = document.getElementById("live-icon");
const liveStatus = document.getElementById("live-status");
const liveTranscript = document.getElementById("live-transcript");
const liveInsights = document.getElementById("live-insights");

if (btnLiveToggle) {
  btnLiveToggle.addEventListener("click", async () => {
    if (liveState.isActive) {
      stopLiveAnalysis();
      return;
    }
    await startLiveAnalysis();
  });
}

async function startLiveAnalysis() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    showError("Live transcription is not supported in this browser.");
    return;
  }

  const recognition = new SR();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = "";

  liveState.recognition = recognition;
  liveState.isActive = true;
  liveState.transcript = "";
  liveState.finalTranscript = "";
  liveState.lastApiCallTime = 0;

  if (liveLabel) liveLabel.textContent = "Stop Live Analysis";
  if (liveIcon) liveIcon.textContent = "■";
  if (liveStatus) liveStatus.textContent = "Listening... live transcript and AI insights are updating.";

  recognition.onresult = (event) => {
    /*
      Web Speech API delivers incremental results: finals should be appended once,
      interim replaces until finalized. Using resultIndex avoids duplicating old finals.
    */
    let interim = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const res = event.results[i];
      const piece = (res[0] && res[0].transcript) ? res[0].transcript : "";
      if (res.isFinal) {
        liveState.finalTranscript += piece + " ";
      } else {
        interim += piece;
      }
    }
    const merged = (liveState.finalTranscript + interim).trim().replace(/\s+/g, " ");
    liveState.transcript = merged;
    if (liveTranscript) liveTranscript.textContent = merged;

    // Reset debounce: only analyze after the user pauses (~1.75s without new audio)
    scheduleLiveGemini();
  };

  recognition.onerror = (event) => {
    if (liveStatus) liveStatus.textContent = `Live mode error: ${event.error}`;
  };

  recognition.onend = () => {
    if (liveState.isActive) {
      recognition.start();
    }
  };

  recognition.start();
}

function stopLiveAnalysis() {
  liveState.isActive = false;
  clearTimeout(liveState.debounceTimer);
  liveState.debounceTimer = null;
  if (liveState.recognition) {
    liveState.recognition.onend = null;
    liveState.recognition.stop();
    liveState.recognition = null;
  }
  if (liveLabel) liveLabel.textContent = "Start Live Analysis";
  if (liveIcon) liveIcon.textContent = "●";
  if (liveStatus) liveStatus.textContent = "Live mode stopped.";
}

/** Debounced scheduler: one API run after the user stops receiving results for LIVE_DEBOUNCE_MS. */
function scheduleLiveGemini() {
  clearTimeout(liveState.debounceTimer);
  liveState.debounceTimer = setTimeout(() => {
    liveState.debounceTimer = null;
    void runLiveGeminiAnalysis();
  }, LIVE_DEBOUNCE_MS);
}

async function runLiveGeminiAnalysis() {
  if (!liveState.isActive || liveState.analysisInFlight) return;

  const transcript = liveState.transcript.trim();
  if (!transcript || transcript.split(/\s+/).filter(Boolean).length < 3) return;

  const language = (document.getElementById("lang-select") || {}).value || "auto";

  // Client throttle: never fire faster than LIVE_MIN_API_GAP_MS (works with server 2s gap)
  const now = Date.now();
  const waitMs = Math.max(0, LIVE_MIN_API_GAP_MS - (now - liveState.lastApiCallTime));
  if (waitMs > 0) {
    await new Promise(r => setTimeout(r, waitMs));
  }
  if (!liveState.isActive) return;

  // Re-validate transcript after waiting (user may have cleared or stopped)
  const transcriptAfterWait = liveState.transcript.trim();
  if (!transcriptAfterWait || transcriptAfterWait.split(/\s+/).filter(Boolean).length < 3) return;

  liveState.lastApiCallTime = Date.now();
  liveState.analysisInFlight = true;

  try {
    const resp = await fetch("/analyze/live", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ transcript: transcriptAfterWait, language }),
    });
    const data = await resp.json().catch(() => ({}));

    if (resp.status === 429 || data.rate_limited) {
      if (liveStatus) liveStatus.textContent = "Please wait, processing...";
      if (liveInsights) {
        liveInsights.innerHTML = `<p><em>${data.error || "Please wait, processing..."}</em></p>`;
      }
      return;
    }

    if (!resp.ok || data.error) {
      if (liveStatus) liveStatus.textContent = data.error || "Live analysis error.";
      return;
    }

    if (liveStatus) liveStatus.textContent = "Listening... live transcript and AI insights are updating.";

    if (liveInsights) {
      const topics = (data.key_topics || data.keywords || []).slice(0, 6).join(", ") || "-";
      const kw = (data.keywords || []).slice(0, 6).join(", ");
      const summary = data.summary ? `<p><strong>Summary:</strong> ${data.summary}</p>` : "";
      liveInsights.innerHTML = `
        <p><strong>Sentiment:</strong> ${data.sentiment || "n/a"} · <strong>Emotions:</strong> ${data.emotion || "n/a"}</p>
        ${summary}
        <p><strong>Keywords:</strong> ${kw || topics}</p>
      `;
    }
  } catch (e) {
    // Ignore transient live-network failures to avoid interrupting recording.
  } finally {
    liveState.analysisInFlight = false;
  }
}
