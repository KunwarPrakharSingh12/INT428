"""
AI Speech Improvement Assistant — app.py
Flask backend: auth, audio upload, Gemini AI analysis, multi-language, SQLite reports.

Gemini calls are spaced and retried in `services/ai_service.py` (global min interval,
exponential backoff on 429). Live uses a compact prompt; `/analyze` uses longer backoff.

Run:
    python app.py
"""

import os
import json
import sqlite3
import logging
from datetime import datetime
from functools import wraps


from dotenv import load_dotenv
from flask import (
    Flask, render_template, request, redirect,
    url_for, flash, session, jsonify, send_from_directory
)
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename

from services.ai_service import analyze_audio, analyze_text

load_dotenv()

# ─── App setup ────────────────────────────────────────────────────────────────
app = Flask(__name__)
app.secret_key = os.environ.get("SECRET_KEY") or os.urandom(32)

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()

BASE_DIR      = os.path.dirname(os.path.abspath(__file__))
DB_PATH       = os.path.join(BASE_DIR, "database.db")
UPLOAD_FOLDER = os.path.join(BASE_DIR, "uploads")
ALLOWED_EXT   = {"mp3", "wav", "ogg", "webm", "m4a", "flac"}

app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER
app.config["MAX_CONTENT_LENGTH"] = 20 * 1024 * 1024  # 20 MB

os.makedirs(UPLOAD_FOLDER, exist_ok=True)

SUPPORTED_LANGUAGES = [
    "auto",
    "English",
    "Hindi",
    "Spanish",
    "French",
    "German",
    "Arabic",
    "Portuguese",
    "Japanese",
]

# ─── Logging ──────────────────────────────────────────────────────────────────
logging.basicConfig(level=logging.INFO)
log = logging.getLogger(__name__)

# User-facing copy when quota / rate limits still hit after retries
MSG_RATE_LIMIT_USER = "Please wait, processing..."

# ═════════════════════════════════════════════════════════════════════════════
# DATABASE
# ═════════════════════════════════════════════════════════════════════════════

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    """Create tables if they don't exist yet."""
    with get_db() as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id           INTEGER PRIMARY KEY AUTOINCREMENT,
                username     TEXT    UNIQUE NOT NULL,
                email        TEXT    UNIQUE NOT NULL,
                password_hash TEXT   NOT NULL,
                created_at   TEXT    DEFAULT (datetime('now'))
            );

            CREATE TABLE IF NOT EXISTS reports (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id       INTEGER REFERENCES users(id),
                language      TEXT    DEFAULT 'English',
                input_type    TEXT    DEFAULT 'text',
                speech_text   TEXT,
                audio_filename TEXT,
                grammar_score   INTEGER,
                tone_score      INTEGER,
                confidence_score INTEGER,
                fluency_score   INTEGER,
                overall_score   INTEGER,
                strengths       TEXT,
                weaknesses      TEXT,
                suggestions     TEXT,
                summary         TEXT,
                created_at    TEXT    DEFAULT (datetime('now'))
            );
        """)


init_db()


# ═════════════════════════════════════════════════════════════════════════════
# AUTH HELPERS
# ═════════════════════════════════════════════════════════════════════════════

def login_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        if "user_id" not in session:
            flash("Please log in to access this page.", "error")
            return redirect(url_for("login"))
        return f(*args, **kwargs)
    return decorated


def current_user():
    if "user_id" not in session:
        return None
    with get_db() as db:
        return db.execute(
            "SELECT id, username, email, created_at FROM users WHERE id = ?",
            (session["user_id"],)
        ).fetchone()


app.jinja_env.globals["current_user"] = current_user
app.jinja_env.globals["supported_languages"] = SUPPORTED_LANGUAGES


# ═════════════════════════════════════════════════════════════════════════════
# SPEECH ANALYSIS
# ═════════════════════════════════════════════════════════════════════════════

def allowed_file(filename: str) -> bool:
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_EXT


def normalize_ai_result(data: dict, fallback_transcript: str = "") -> dict:
    """
    Map Gemini JSON into the shape expected by templates and the live UI.
    Supports both the large coaching schema and the compact live schema
    (sentiment, emotions[], keywords[], summary).
    """
    if not isinstance(data, dict):
        data = {}

    # Compact live schema: emotions / keywords lists
    emotions_list = data.get("emotions")
    if isinstance(emotions_list, list) and emotions_list:
        emotion_str = ", ".join(str(e).strip() for e in emotions_list[:5] if e)
    else:
        emotion_str = str(data.get("emotion", "unknown") or "unknown")

    key_topics = data.get("key_topics")
    if not isinstance(key_topics, list) or not key_topics:
        kw = data.get("keywords")
        key_topics = list(kw) if isinstance(kw, list) else []

    keywords_out = data.get("keywords")
    if not isinstance(keywords_out, list) or not keywords_out:
        keywords_out = list(key_topics)

    score_block = data.get("scores_10", {}) if isinstance(data, dict) else {}

    return {
        "transcription": data.get("transcription", fallback_transcript),
        "transcription_english": data.get("transcription_english", ""),
        "detected_language": data.get("detected_language", "Unknown"),
        "detected_language_code": data.get("detected_language_code", "und"),
        "sentiment": data.get("sentiment", "unknown"),
        "emotion": emotion_str,
        "key_topics": key_topics,
        "keywords": keywords_out,
        "clarity_and_fluency": data.get("clarity_and_fluency", ""),
        "grammar_accuracy": data.get("grammar_accuracy", ""),
        "confidence_level": data.get("confidence_level", ""),
        "ielts_like_scores": data.get("ielts_like_scores", {}),
        "grammar_score": int(score_block.get("grammar_score", data.get("grammar_score", 0)) or 0),
        "tone_score": int(score_block.get("tone_score", data.get("tone_score", 0)) or 0),
        "confidence_score": int(score_block.get("confidence_score", data.get("confidence_score", 0)) or 0),
        "fluency_score": int(score_block.get("fluency_score", data.get("fluency_score", 0)) or 0),
        "overall_score": int(score_block.get("overall_score", data.get("overall_score", 0)) or 0),
        "strengths": data.get("strengths", []),
        "weaknesses": data.get("weaknesses", []),
        "suggestions": data.get("suggestions", []),
        "ai_feedback_text": data.get("ai_feedback_text", ""),
        "summary": data.get("summary", ""),
        "powered_by": data.get("powered_by", "gemini"),
    }


def analyze_speech(text: str, language: str = "auto", audio_path: str | None = None) -> dict:
    if not GEMINI_API_KEY:
        return {
            "error": "GEMINI_API_KEY is not configured. Set it in .env or environment variables.",
            "powered_by": "gemini",
        }

    if audio_path:
        raw = analyze_audio(audio_path, preferred_language=language or "auto")
        return normalize_ai_result(raw, fallback_transcript=text)

    raw = analyze_text(text, preferred_language=language or "auto", mode="full")
    return normalize_ai_result(raw, fallback_transcript=text)


def score_color(score: int) -> str:
    if score >= 8: return "excellent"
    if score >= 6: return "good"
    if score >= 4: return "fair"
    return "poor"


app.jinja_env.globals["score_color"] = score_color


# ═════════════════════════════════════════════════════════════════════════════
# ROUTES — PUBLIC
# ═════════════════════════════════════════════════════════════════════════════

@app.route("/")
def index():
    return render_template("index.html", languages=SUPPORTED_LANGUAGES)


@app.route("/__ping")
def __ping():
    return jsonify({"ok": True, "service": "flask-app", "provider": "gemini", "ts": datetime.utcnow().isoformat()})


@app.route("/signup", methods=["GET", "POST"])
def signup():
    if "user_id" in session:
        return redirect(url_for("dashboard"))

    if request.method == "POST":
        username = request.form.get("username", "").strip()
        email    = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        confirm  = request.form.get("confirm_password", "")

        errors = []
        if not username or len(username) < 3:
            errors.append("Username must be at least 3 characters.")
        if not email or "@" not in email:
            errors.append("A valid email is required.")
        if len(password) < 6:
            errors.append("Password must be at least 6 characters.")
        if password != confirm:
            errors.append("Passwords do not match.")

        if not errors:
            try:
                with get_db() as db:
                    db.execute(
                        "INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)",
                        (username, email, generate_password_hash(password))
                    )
                flash("Account created! Please log in.", "success")
                return redirect(url_for("login"))
            except sqlite3.IntegrityError:
                errors.append("Username or email already in use.")

        for e in errors:
            flash(e, "error")

    return render_template("signup.html")


@app.route("/login", methods=["GET", "POST"])
def login():
    if "user_id" in session:
        return redirect(url_for("dashboard"))

    if request.method == "POST":
        email    = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")

        with get_db() as db:
            user = db.execute(
                "SELECT * FROM users WHERE email = ?", (email,)
            ).fetchone()

        if user and check_password_hash(user["password_hash"], password):
            session.clear()
            session["user_id"]  = user["id"]
            session["username"] = user["username"]
            flash(f"Welcome back, {user['username']}!", "success")
            return redirect(url_for("dashboard"))
        else:
            flash("Invalid email or password.", "error")

    return render_template("login.html")


@app.route("/logout")
def logout():
    session.clear()
    flash("You have been logged out.", "success")
    return redirect(url_for("index"))


# ═════════════════════════════════════════════════════════════════════════════
# ROUTES — PROTECTED
# ═════════════════════════════════════════════════════════════════════════════

@app.route("/dashboard")
@login_required
def dashboard():
    with get_db() as db:
        reports = db.execute(
            """SELECT id, language, input_type, overall_score, summary, created_at,
                      grammar_score, tone_score, confidence_score, fluency_score
               FROM reports WHERE user_id = ?
               ORDER BY created_at DESC LIMIT 20""",
            (session["user_id"],)
        ).fetchall()
    return render_template("dashboard.html", reports=reports)


@app.route("/api/dashboard/analytics")
@login_required
def dashboard_analytics():
    with get_db() as db:
        rows = db.execute(
            """SELECT created_at, overall_score, grammar_score, tone_score,
                      confidence_score, fluency_score, input_type
               FROM reports
               WHERE user_id = ?
               ORDER BY datetime(created_at) ASC""",
            (session["user_id"],),
        ).fetchall()

    timeline = [
        {
            "date": str(r["created_at"])[:10],
            "overall": int(r["overall_score"] or 0),
            "grammar": int(r["grammar_score"] or 0),
            "tone": int(r["tone_score"] or 0),
            "confidence": int(r["confidence_score"] or 0),
            "fluency": int(r["fluency_score"] or 0),
        }
        for r in rows
    ]

    input_breakdown = {
        "audio": sum(1 for r in rows if (r["input_type"] or "").lower() == "audio"),
        "text": sum(1 for r in rows if (r["input_type"] or "").lower() == "text"),
    }

    return jsonify({
        "timeline": timeline,
        "input_breakdown": input_breakdown,
    })


@app.route("/analyze", methods=["POST"])
def analyze():
    """
    Accepts multipart/form-data with:
      - speech  : text of the speech
      - audio   : audio file (optional)
      - language: selected language
    Returns JSON if request is AJAX (X-Requested-With: XMLHttpRequest),
    otherwise renders report.html.
    """
    language   = request.form.get("language", "English")
    speech_text = request.form.get("speech", "").strip()
    audio_path = None
    audio_filename = None
    input_type = "text"

    # ── Handle audio upload ────────────────────────────────────────────────
    audio_file = request.files.get("audio")
    if audio_file and audio_file.filename:
        if not allowed_file(audio_file.filename):
            if request.headers.get("X-Requested-With") == "XMLHttpRequest":
                return jsonify({"error": "Unsupported file type."}), 400
            flash("Unsupported audio format.", "error")
            return redirect(url_for("index"))

        audio_filename = secure_filename(
            f"{datetime.now().strftime('%Y%m%d_%H%M%S')}_{audio_file.filename}"
        )
        audio_path = os.path.join(app.config["UPLOAD_FOLDER"], audio_filename)
        audio_file.save(audio_path)
        input_type = "audio"
        if not speech_text:
            speech_text = "[Audio file submitted — transcribed by AI]"

    # ── Validate ───────────────────────────────────────────────────────────
    if not speech_text and not audio_path:
        if request.headers.get("X-Requested-With") == "XMLHttpRequest":
            return jsonify({"error": "No speech text or audio provided."}), 400
        flash("Please enter speech text or upload/record an audio file.", "error")
        return redirect(url_for("index"))

    if len(speech_text) < 5 and not audio_path:
        if request.headers.get("X-Requested-With") == "XMLHttpRequest":
            return jsonify({"error": "Speech too short."}), 400
        flash("Your speech is too short. Please provide more content.", "error")
        return redirect(url_for("index"))

    # ── Run analysis ───────────────────────────────────────────────────────
    try:
        result = analyze_speech(speech_text, language, audio_path)
    except Exception as exc:
        log.exception("Analysis failed")
        if request.headers.get("X-Requested-With") == "XMLHttpRequest":
            status = getattr(exc, "status_code", None)
            try:
                status = int(status) if status is not None else 500
            except Exception:
                status = 500
            if status == 500:
                # Fallback: some exceptions only expose status in their message.
                try:
                    import re
                    m = re.search(r"Error code:\s*(\d{3})", str(exc))
                    if m:
                        status = int(m.group(1))
                except Exception:
                    pass
            if status < 400 or status > 599:
                status = 500
            if status == 429:
                return jsonify({"error": MSG_RATE_LIMIT_USER, "rate_limited": True}), 200
            return jsonify({"error": f"Analysis failed: {exc}"}), status
        flash("Analysis failed. Please try again.", "error")
        return redirect(url_for("index"))

    if isinstance(result, dict) and result.get("error"):
        msg = str(result.get("error"))
        if request.headers.get("X-Requested-With") == "XMLHttpRequest":
            return jsonify({"error": msg}), 503
        flash(msg, "error")
        return redirect(url_for("index"))

    # ── Save report (if logged in) ─────────────────────────────────────────
    report_id = None
    if "user_id" in session:
        with get_db() as db:
            cur = db.execute(
                """INSERT INTO reports
                   (user_id, language, input_type, speech_text, audio_filename,
                    grammar_score, tone_score, confidence_score, fluency_score,
                    overall_score, strengths, weaknesses, suggestions, summary)
                   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)""",
                (
                    session["user_id"], language, input_type,
                    result.get("transcription", speech_text), audio_filename,
                    result["grammar_score"], result["tone_score"],
                    result["confidence_score"], result["fluency_score"],
                    result["overall_score"],
                    json.dumps(result["strengths"]),
                    json.dumps(result["weaknesses"]),
                    json.dumps(result["suggestions"]),
                    result["summary"],
                )
            )
            report_id = cur.lastrowid

    # ── Respond ────────────────────────────────────────────────────────────
    if request.headers.get("X-Requested-With") == "XMLHttpRequest":
        return jsonify({**result, "report_id": report_id})

    return render_template(
        "report.html",
        result=result,
        speech=result.get("transcription", speech_text),
        language=language,
        input_type=input_type,
        report_id=report_id,
    )


@app.route("/analyze/live", methods=["POST"])
def analyze_live():
    """
    Live speech insights (browser sends merged transcript after debounce).
    Gemini pacing and 429 retries are handled in `services.ai_service`.
    """
    payload = request.get_json(silent=True) or {}
    transcript = (payload.get("transcript") or "").strip()
    language = (payload.get("language") or "auto").strip() or "auto"

    if not GEMINI_API_KEY:
        return jsonify({"error": "GEMINI_API_KEY is not configured. Set it in .env or environment variables."}), 503

    if len(transcript.split()) < 3:
        return jsonify({
            "transcription": transcript,
            "partial": True,
            "message": "Continue speaking for richer live insights.",
            "powered_by": "gemini",
        })

    try:
        raw = analyze_text(transcript, preferred_language=language, mode="live")
        result = normalize_ai_result(raw, fallback_transcript=transcript)
        result["partial"] = True
        return jsonify(result)
    except Exception as exc:
        log.exception("Live analysis failed")
        return jsonify({"error": f"Live analysis failed: {exc}"}), 500


@app.route("/report/<int:report_id>")
@login_required
def view_report(report_id):
    """View a saved report by ID."""
    with get_db() as db:
        row = db.execute(
            "SELECT * FROM reports WHERE id = ? AND user_id = ?",
            (report_id, session["user_id"])
        ).fetchone()

    if not row:
        flash("Report not found.", "error")
        return redirect(url_for("dashboard"))

    result = {
        "transcription":    row["speech_text"],
        "grammar_score":    row["grammar_score"],
        "tone_score":       row["tone_score"],
        "confidence_score": row["confidence_score"],
        "fluency_score":    row["fluency_score"],
        "overall_score":    row["overall_score"],
        "strengths":        json.loads(row["strengths"] or "[]"),
        "weaknesses":       json.loads(row["weaknesses"] or "[]"),
        "suggestions":      json.loads(row["suggestions"] or "[]"),
        "summary":          row["summary"],
        "powered_by":       "saved",
    }
    return render_template(
        "report.html",
        result=result,
        speech=row["speech_text"],
        language=row["language"],
        input_type=row["input_type"],
        report_id=report_id,
    )


@app.route("/uploads/<path:filename>")
@login_required
def uploaded_file(filename):
    return send_from_directory(app.config["UPLOAD_FOLDER"], filename)


# ═════════════════════════════════════════════════════════════════════════════
# ENTRY POINT
# ═════════════════════════════════════════════════════════════════════════════

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=True, use_reloader=False)
