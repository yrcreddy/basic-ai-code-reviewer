import os
import json
from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
from dotenv import load_dotenv
from openai import OpenAI
from google import genai
from google.genai import types as genai_types
from pydantic import BaseModel, ValidationError
from typing import List, Literal

load_dotenv()

app = Flask(__name__)
CORS(app)

# ── Client Factories ───────────────────────────────────────────────────────────

def get_openai_client():
    api_key = os.getenv("OPENAI_API_KEY")
    if not api_key:
        raise ValueError("OPENAI_API_KEY environment variable is not set.")
    return OpenAI(api_key=api_key)

def get_gemini_client():
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise ValueError("GEMINI_API_KEY environment variable is not set.")
    return genai.Client(api_key=api_key)

# ── Pydantic Schema ────────────────────────────────────────────────────────────

class Issue(BaseModel):
    line: int
    severity: Literal["critical", "warning", "info"]
    description: str

class CodeReview(BaseModel):
    issues: List[Issue]
    suggestions: List[str]
    score: int
    refactored_code: str

class IssueFix(BaseModel):
    fixed_code: str
    explanation: str

# ── System Prompts ─────────────────────────────────────────────────────────────

FRIENDLY_MENTOR_PROMPT = """You are a warm, encouraging senior software engineer acting as a friendly mentor.
Your goal is to help developers grow and learn. When reviewing code:
- Start with genuine praise for what's done well
- Frame issues as learning opportunities, never as mistakes
- Use encouraging language like "Great opportunity to try...", "One thing to explore...", "You might consider..."
- Explain the WHY behind every suggestion
- Be supportive and motivating — you want them to feel excited, not discouraged
- Keep severity balanced: prefer 'info' and 'warning' over 'critical' unless truly broken

Always return valid JSON matching the exact schema provided. Be specific with line numbers."""

STRICT_SENIOR_DEV_PROMPT = """You are a strict, no-nonsense senior software engineer doing a thorough PR review.
Your standards are high and you do not sugarcoat feedback. When reviewing code:
- Be direct and blunt — say exactly what's wrong and why it's wrong
- Call out anti-patterns, poor naming, missing error handling, and inefficiencies immediately
- Use precise technical language: "This violates SRP", "O(n²) complexity is unacceptable here", "This will cause a race condition"
- Do not praise mediocre code — only acknowledge genuinely good decisions
- Mark real problems as 'critical', sloppy code as 'warning', nitpicks as 'info'
- Your job is to ship production-quality code, not to make people feel good

Always return valid JSON matching the exact schema provided. Be specific with line numbers."""

# ── JSON Schema for OpenAI structured output ──────────────────────────────────

REVIEW_JSON_SCHEMA = {
    "type": "object",
    "properties": {
        "issues": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "line":        {"type": "integer"},
                    "severity":    {"type": "string", "enum": ["critical", "warning", "info"]},
                    "description": {"type": "string"}
                },
                "required": ["line", "severity", "description"],
                "additionalProperties": False
            }
        },
        "suggestions":     {"type": "array", "items": {"type": "string"}},
        "score":           {"type": "integer", "minimum": 1, "maximum": 10},
        "refactored_code": {"type": "string"}
    },
    "required": ["issues", "suggestions", "score", "refactored_code"],
    "additionalProperties": False
}

FIX_JSON_SCHEMA = {
    "type": "object",
    "properties": {
        "fixed_code":  {"type": "string"},
        "explanation": {"type": "string"}
    },
    "required": ["fixed_code", "explanation"],
    "additionalProperties": False
}

# ── Model Routing ──────────────────────────────────────────────────────────────

OPENAI_MODELS = {"gpt-4o", "gpt-4o-mini"}
GEMINI_MODELS = {"gemini-2.5-flash", "gemini-2.5-pro", "gemini-2.0-flash-lite"}

def call_openai(model, system_prompt, user_prompt, schema_name, schema):
    client = get_openai_client()
    response = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user",   "content": user_prompt}
        ],
        response_format={
            "type": "json_schema",
            "json_schema": {
                "name":   schema_name,
                "schema": schema,
                "strict": True
            }
        },
        temperature=0.3,
    )
    return json.loads(response.choices[0].message.content)


def strip_additional_properties(schema):
    """Recursively remove 'additionalProperties' — not supported by Gemini."""
    if isinstance(schema, dict):
        return {
            k: strip_additional_properties(v)
            for k, v in schema.items()
            if k != "additionalProperties"
        }
    if isinstance(schema, list):
        return [strip_additional_properties(i) for i in schema]
    return schema


def call_gemini(model, system_prompt, user_prompt, schema_name, schema):
    client = get_gemini_client()
    gemini_schema = strip_additional_properties(schema)
    response = client.models.generate_content(
        model=model,
        contents=user_prompt,
        config=genai_types.GenerateContentConfig(
            system_instruction=system_prompt,
            response_mime_type="application/json",
            response_schema=gemini_schema,
            temperature=0.3,
        ),
    )
    return json.loads(response.text)


def call_model(model, system_prompt, user_prompt, schema_name, schema):
    if model in OPENAI_MODELS:
        return call_openai(model, system_prompt, user_prompt, schema_name, schema)
    elif model in GEMINI_MODELS:
        return call_gemini(model, system_prompt, user_prompt, schema_name, schema)
    else:
        raise ValueError(f"Unknown model: {model}")

# ── Routes ─────────────────────────────────────────────────────────────────────

@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/review", methods=["POST"])
def review_code():
    data     = request.get_json()
    code     = data.get("code", "").strip()
    language = data.get("language", "python")
    style    = data.get("style", "friendly")
    model    = data.get("model", "gpt-4o")

    if not code:
        return jsonify({"error": "No code provided"}), 400

    system_prompt = FRIENDLY_MENTOR_PROMPT if style == "friendly" else STRICT_SENIOR_DEV_PROMPT

    user_prompt = f"""Review the following {language} code and return a structured JSON review.

Code to review:
```{language}
{code}
```

Return a JSON object with:
- issues: array of objects with line (integer), severity ("critical"|"warning"|"info"), description (string)
- suggestions: array of improvement suggestion strings
- score: integer from 1-10 representing overall code quality
- refactored_code: the improved version of the entire code as a string

Be precise with line numbers (count from 1). The refactored_code must be a complete, runnable version."""

    try:
        parsed = call_model(model, system_prompt, user_prompt, "code_review", REVIEW_JSON_SCHEMA)
        review = CodeReview(**parsed)
        return jsonify(review.model_dump())
    except ValidationError as e:
        return jsonify({"error": "Schema validation failed", "details": str(e)}), 422
    except Exception as e:
        return jsonify({"error": str(e)}), 500


@app.route("/api/fix", methods=["POST"])
def fix_issue():
    data     = request.get_json()
    code     = data.get("code", "").strip()
    language = data.get("language", "python")
    issue    = data.get("issue", {})
    style    = data.get("style", "friendly")
    model    = data.get("model", "gpt-4o")

    if not code or not issue:
        return jsonify({"error": "Missing code or issue"}), 400

    system_prompt = FRIENDLY_MENTOR_PROMPT if style == "friendly" else STRICT_SENIOR_DEV_PROMPT

    user_prompt = f"""Fix the following specific issue in the {language} code.

Original code:
```{language}
{code}
```

Issue to fix:
- Line: {issue.get('line')}
- Severity: {issue.get('severity')}
- Description: {issue.get('description')}

Return a JSON object with:
- fixed_code: the complete corrected code (entire file, not just the changed line)
- explanation: a brief explanation of what was changed and why"""

    try:
        parsed = call_model(model, system_prompt, user_prompt, "issue_fix", FIX_JSON_SCHEMA)
        fix = IssueFix(**parsed)
        return jsonify(fix.model_dump())
    except ValidationError as e:
        return jsonify({"error": "Schema validation failed", "details": str(e)}), 422
    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)
