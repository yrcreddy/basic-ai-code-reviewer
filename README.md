# ⚡ AI Code Reviewer

A web app that delivers senior engineer-quality code reviews instantly, powered by OpenAI and Google Gemini models.

Paste your code, choose a review style and model, and get structured feedback — including issues with severity levels, improvement suggestions, a quality score, and a fully refactored version of your code. Every detected issue has a one-click **Fix This** button that generates a targeted fix and lets you apply it directly to the editor.

![AI Code Reviewer screenshot](https://via.placeholder.com/900x500.png?text=AI+Code+Reviewer)

---

## ✨ Features

- **Two review personas**
  - 🤝 **Friendly Mentor** — encouraging, educational tone with context behind every suggestion
  - 🔥 **Strict Senior Dev** — blunt, production-focused feedback with no sugarcoating

- **Multi-model support** — choose the model that fits your speed/quality trade-off:
  | Provider | Models |
  |----------|--------|
  | OpenAI   | GPT-4o, GPT-4o Mini |
  | Google   | Gemini 2.5 Pro, Gemini 2.5 Flash, Gemini 2.0 Flash Lite |

- **Structured review output**
  - 🐛 Issues with severity (`critical` / `warning` / `info`) and line numbers
  - 💡 General improvement suggestions
  - 🏆 Code quality score (1–10)
  - ✨ Full refactored version of your code with syntax highlighting

- **One-click issue fixing** — click **🔧 Fix This** on any issue to get an AI-generated fix with explanation, then apply it straight to the editor

- **7 supported languages** — Python, JavaScript, TypeScript, Java, C++, Rust, Go, SQL

- **Keyboard shortcuts** — `Ctrl/Cmd + Enter` to review, `Escape` to close modals

---

## 🚀 Getting Started

### Prerequisites

- Python 3.9+
- An [OpenAI API key](https://platform.openai.com/api-keys) and/or a [Google Gemini API key](https://aistudio.google.com/app/apikey)

### Installation

1. **Clone the repository**
   ```bash
   git clone https://github.com/YOUR_USERNAME/ai-code-reviewer.git
   cd ai-code-reviewer
   ```

2. **Create and activate a virtual environment**
   ```bash
   python -m venv .venv
   source .venv/bin/activate   # Windows: .venv\Scripts\activate
   ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Set up environment variables**
   ```bash
   cp .env.example .env
   ```
   Open `.env` and add your API keys:
   ```
   OPENAI_API_KEY=sk-...
   GEMINI_API_KEY=AIza...
   ```
   > You only need the key(s) for the provider(s) you plan to use. The app will return an error only if you try to use a model whose key is missing.

5. **Run the app**
   ```bash
   python app.py
   ```
   Open [http://localhost:5000](http://localhost:5000) in your browser.

---

## 🗂 Project Structure

```
ai-code-reviewer/
├── app.py               # Flask backend — API routes, model routing, prompts
├── requirements.txt     # Python dependencies
├── .env.example         # Template for environment variables
├── templates/
│   └── index.html       # Single-page frontend
└── static/
    ├── css/style.css    # All styling
    └── js/app.js        # Frontend logic
```

---

## 🔌 API Reference

### `POST /api/review`

Analyse a code snippet and return a structured review.

**Request body**
```json
{
  "code":     "def add(a, b):\n    return a + b",
  "language": "python",
  "style":    "friendly",
  "model":    "gpt-4o"
}
```

**Response**
```json
{
  "score": 7,
  "issues": [
    { "line": 1, "severity": "warning", "description": "Missing type hints." }
  ],
  "suggestions": ["Add docstrings", "Consider edge cases for non-numeric input"],
  "refactored_code": "def add(a: int | float, b: int | float) -> int | float:\n    ..."
}
```

---

### `POST /api/fix`

Generate a targeted fix for a single issue.

**Request body**
```json
{
  "code":     "...",
  "language": "python",
  "style":    "friendly",
  "model":    "gpt-4o",
  "issue":    { "line": 1, "severity": "warning", "description": "Missing type hints." }
}
```

**Response**
```json
{
  "fixed_code":  "def add(a: int | float, b: int | float) -> int | float:\n    ...",
  "explanation": "Added type hints to improve readability and enable static analysis."
}
```

---

## 🛠 Tech Stack

- **Backend** — [Flask](https://flask.palletsprojects.com/), [Pydantic](https://docs.pydantic.dev/) for schema validation
- **AI** — [OpenAI Python SDK](https://github.com/openai/openai-python), [Google Gen AI SDK](https://github.com/googleapis/python-genai)
- **Frontend** — Vanilla HTML/CSS/JS, [Highlight.js](https://highlightjs.org/) for syntax highlighting

---

## 🔒 Security Notes

- **Never commit your `.env` file.** It is excluded via `.gitignore`.
- Use `.env.example` as a template — it contains no real credentials.
- If you accidentally expose an API key, revoke it immediately in the [OpenAI dashboard](https://platform.openai.com/api-keys) or [Google AI Studio](https://aistudio.google.com/app/apikey).

---

## 📄 License

MIT
