import sys
import logging
from dotenv import load_dotenv
load_dotenv()
from services.ai_service import analyze_text
logging.basicConfig(level=logging.DEBUG)

if __name__ == "__main__":
    print("Testing analyze_text...")
    res = analyze_text("Hello this is a test speech", preferred_language="English", mode="full")
    print(res)
