"""
AI integration for speech analysis using Gemini 2.5 Flash API.
Includes robust retry logic using Tenacity to handle rate limits gracefully.
"""

from __future__ import annotations
import json
import logging
import os
from typing import Any

from tenacity import retry, stop_after_attempt, wait_exponential, retry_if_exception_type

import google.generativeai as genai
from google.api_core.exceptions import ResourceExhausted, TooManyRequests, InternalServerError

log = logging.getLogger(__name__)

def _get_api_key() -> str:
    key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not key:
        raise ValueError("GEMINI_API_KEY not configured. Set it in .env or environment variables.")
    return key

def _init_genai():
    genai.configure(api_key=_get_api_key())

def _base_schema() -> str:
    return """{
  "detected_language": "Detected language name",
  "detected_language_code": "BCP-47 or ISO code",
  "transcription": "full transcript in original language",
  "sentiment": "positive | negative | neutral | mixed",
  "emotion": "dominant emotion label",
  "key_topics": ["topic 1", "topic 2"],
  "keywords": ["keyword 1", "keyword 2"],
  "clarity_and_fluency": "short paragraph",
  "grammar_accuracy": "short paragraph",
  "confidence_level": "short paragraph",
  "scores_10": {
    "grammar_score": 1,
    "tone_score": 1,
    "confidence_score": 1,
    "fluency_score": 1,
    "overall_score": 1
  },
  "strengths": ["strength 1", "strength 2"],
  "weaknesses": ["weakness 1", "weakness 2"],
  "suggestions": ["actionable suggestion 1", "actionable suggestion 2"],
  "ai_feedback_text": "natural coaching response",
  "summary": "concise summary"
}"""

# We attempt an exponential backoff specifically for rate limit / internal errors.
@retry(
    retry=retry_if_exception_type((ResourceExhausted, TooManyRequests, InternalServerError)),
    wait=wait_exponential(multiplier=1.5, min=2, max=10),
    stop=stop_after_attempt(5),
    reraise=True
)
def analyze_text(text: str, preferred_language: str = "auto", mode: str = "full") -> dict[str, Any]:
    if not text or not text.strip():
        raise ValueError("Speech text is empty.")

    _init_genai()

    if mode == "live":
        system_instruction = "You are a speech evaluator. Output ONLY valid JSON containing: sentiment (str), emotions (array of max 5), keywords (array of max 8), summary (short string)."
        prompt = f"Analyze the following speech text:\n\n{text}"
    else:
        system_instruction = f"You are an expert multilingual speaking evaluator. Target Language for Feedback: {preferred_language}. Output strictly valid JSON matching the requested schema."
        prompt = f"Return ONLY valid JSON matching this schema:\n{_base_schema()}\n\nSpeech text to evaluate:\n{text}"

    model = genai.GenerativeModel(
        model_name="gemini-2.5-flash",
        system_instruction=system_instruction
    )

    try:
        response = model.generate_content(
            prompt,
            generation_config=genai.types.GenerationConfig(
                temperature=0.3,
                response_mime_type="application/json",
            )
        )
        data = json.loads(response.text)
    except json.JSONDecodeError as e:
        log.error(f"Failed to decode JSON from Gemini: {response.text}")
        data = {"error": f"Invalid JSON generated: {str(e)}"}
    except Exception as e:
        log.error(f"Gemini generation failed: {str(e)}")
        # Pass 429 status code up to Flask app
        if isinstance(e, ResourceExhausted) or "429" in str(e):
             e.status_code = 429
        raise e

    data["powered_by"] = "gemini"
    return data

@retry(
    retry=retry_if_exception_type((ResourceExhausted, TooManyRequests, InternalServerError)),
    wait=wait_exponential(multiplier=1.5, min=2, max=10),
    stop=stop_after_attempt(5),
    reraise=True
)
def analyze_audio(audio_path: str, preferred_language: str = "auto") -> dict[str, Any]:
    if not audio_path or not os.path.exists(audio_path):
        raise ValueError("Audio file not found.")

    _init_genai()

    system_instruction = f"You are an expert multilingual speaking evaluator. Target Language for Feedback: {preferred_language}. Output strictly valid JSON matching the requested schema."
    prompt = f"Listen to the audio, provide a full transcription in the appropriate language, and execute the analysis returning strictly valid JSON matching this schema:\n{_base_schema()}"

    model = genai.GenerativeModel(
        model_name="gemini-2.5-flash",
        system_instruction=system_instruction
    )

    sample_file = None
    try:
        sample_file = genai.upload_file(path=audio_path)
        response = model.generate_content(
            [prompt, sample_file],
            generation_config=genai.types.GenerationConfig(
                temperature=0.3,
                response_mime_type="application/json",
            )
        )
        data = json.loads(response.text)
        data["powered_by"] = "gemini"
        return data
    except json.JSONDecodeError as e:
        log.error(f"Failed to decode JSON from Gemini: {response.text}")
        raise ValueError(f"Invalid JSON returned from Gemini API: {str(e)}")
    except Exception as e:
        log.error(f"Gemini generation failed: {str(e)}")
        if isinstance(e, ResourceExhausted) or "429" in str(e):
             e.status_code = 429
        raise e
    finally:
        if sample_file:
            try:
                genai.delete_file(sample_file.name)
            except Exception as cleanup_err:
                log.warning(f"Failed to clean up Gemini file {sample_file.name}: {cleanup_err}")
