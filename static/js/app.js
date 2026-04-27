/* ── State ───────────────────────────────────────────────── */
let currentStyle = 'friendly';
let currentModel = 'gpt-4o';
let currentReview = null;
let currentCode = '';
let currentLanguage = 'python';
let fixedCodeContent = '';

/* ── Style Toggle ────────────────────────────────────────── */
function setStyle(style) {
  currentStyle = style;
  document.getElementById('btn-friendly').classList.toggle('active', style === 'friendly');
  document.getElementById('btn-strict').classList.toggle('active', style === 'strict');
}

/* ── Model Toggle ────────────────────────────────────────── */
function setModel(model, btn) {
  currentModel = model;
  document.querySelectorAll('.model-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

/* ── Submit Review ───────────────────────────────────────── */
async function submitReview() {
  const code = document.getElementById('code-input').value.trim();
  const language = document.getElementById('language-select').value;

  if (!code) {
    alert('Please paste some code to review.');
    return;
  }

  currentCode = code;
  currentLanguage = language;

  setLoading(true);

  try {
    const response = await fetch('/api/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, language, style: currentStyle, model: currentModel })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Review failed');
    }

    currentReview = data;
    renderReview(data);
  } catch (err) {
    alert('Error: ' + err.message);
  } finally {
    setLoading(false);
  }
}

/* ── Render Review ───────────────────────────────────────── */
function renderReview(review) {
  document.getElementById('empty-state').classList.add('hidden');
  document.getElementById('review-results').classList.remove('hidden');

  // Score
  const score = review.score;
  const badge = document.getElementById('score-badge');
  badge.className = 'score-badge ' + getScoreClass(score);
  document.getElementById('score-value').textContent = score;
  document.getElementById('score-text').textContent = getScoreLabel(score);
  document.getElementById('review-style-label').textContent =
    currentStyle === 'friendly' ? '🤝 Friendly Mentor Review' : '🔥 Strict Senior Dev Review';
  document.getElementById('review-model-label').textContent = '🤖 ' + getModelLabel(currentModel);

  // Issues
  const issuesList = document.getElementById('issues-list');
  issuesList.innerHTML = '';
  document.getElementById('issues-count').textContent = review.issues.length;

  if (review.issues.length === 0) {
    issuesList.innerHTML = '<p style="color:var(--text-muted);font-size:13px;">No issues found — great code! 🎉</p>';
  } else {
    review.issues.forEach((issue, idx) => {
      issuesList.appendChild(createIssueCard(issue, idx));
    });
  }

  // Suggestions
  const suggList = document.getElementById('suggestions-list');
  suggList.innerHTML = '';
  document.getElementById('suggestions-count').textContent = review.suggestions.length;

  if (review.suggestions.length === 0) {
    suggList.innerHTML = '<li style="color:var(--text-muted)">No additional suggestions.</li>';
  } else {
    review.suggestions.forEach(s => {
      const li = document.createElement('li');
      li.textContent = s;
      suggList.appendChild(li);
    });
  }

  // Refactored Code
  const codeEl = document.getElementById('refactored-code');
  codeEl.textContent = review.refactored_code;
  codeEl.className = `hljs language-${currentLanguage}`;
  hljs.highlightElement(codeEl);
}

/* ── Issue Card ──────────────────────────────────────────── */
function createIssueCard(issue, idx) {
  const card = document.createElement('div');
  card.className = `issue-card ${issue.severity}`;

  const left = document.createElement('div');

  const meta = document.createElement('div');
  meta.className = 'issue-meta';

  const sevBadge = document.createElement('span');
  sevBadge.className = `severity-badge ${issue.severity}`;
  sevBadge.textContent = issue.severity.toUpperCase();

  const lineTag = document.createElement('span');
  lineTag.className = 'line-tag';
  lineTag.textContent = `Line ${issue.line}`;

  meta.appendChild(sevBadge);
  meta.appendChild(lineTag);

  const desc = document.createElement('p');
  desc.className = 'issue-desc';
  desc.textContent = issue.description;

  left.appendChild(meta);
  left.appendChild(desc);

  const fixBtn = document.createElement('button');
  fixBtn.className = 'btn-fix';
  fixBtn.textContent = '🔧 Fix This';
  fixBtn.onclick = () => fixIssue(issue, fixBtn);

  card.appendChild(left);
  card.appendChild(fixBtn);

  return card;
}

/* ── Fix Issue ───────────────────────────────────────────── */
async function fixIssue(issue, btn) {
  btn.disabled = true;
  btn.textContent = '⏳ Fixing...';

  try {
    const response = await fetch('/api/fix', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: currentCode,
        language: currentLanguage,
        issue,
        style: currentStyle,
        model: currentModel
      })
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Fix failed');
    }

    fixedCodeContent = data.fixed_code;
    showFixModal(data, issue);
  } catch (err) {
    alert('Error generating fix: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '🔧 Fix This';
  }
}

/* ── Fix Modal ───────────────────────────────────────────── */
function showFixModal(data, issue) {
  document.getElementById('fix-explanation').textContent = data.explanation;

  const codeEl = document.getElementById('fixed-code');
  codeEl.textContent = data.fixed_code;
  codeEl.className = `hljs language-${currentLanguage}`;
  hljs.highlightElement(codeEl);

  document.getElementById('fix-modal').classList.remove('hidden');
  document.getElementById('modal-overlay').classList.remove('hidden');
}

function closeFixModal() {
  document.getElementById('fix-modal').classList.add('hidden');
  document.getElementById('modal-overlay').classList.add('hidden');
}

function applyFix() {
  if (fixedCodeContent) {
    document.getElementById('code-input').value = fixedCodeContent;
    currentCode = fixedCodeContent;
  }
  closeFixModal();
}

/* ── Copy Helpers ────────────────────────────────────────── */
function copyRefactored() {
  const code = document.getElementById('refactored-code').textContent;
  navigator.clipboard.writeText(code).then(() => showToast('Copied!'));
}

function copyFixed() {
  navigator.clipboard.writeText(fixedCodeContent).then(() => showToast('Copied!'));
}

function showToast(msg) {
  const toast = document.createElement('div');
  toast.textContent = msg;
  toast.style.cssText = `
    position:fixed; bottom:24px; right:24px; background:#4ade80; color:#000;
    padding:8px 18px; border-radius:8px; font-weight:600; font-size:13px;
    z-index:200; box-shadow:0 4px 16px rgba(0,0,0,0.4);
    animation: fadeIn 0.2s ease;
  `;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 2000);
}

/* ── Loading State ───────────────────────────────────────── */
function setLoading(loading) {
  const btn = document.getElementById('review-btn');
  const text = document.getElementById('btn-text');
  const spinner = document.getElementById('btn-spinner');
  btn.disabled = loading;
  text.textContent = loading ? 'Reviewing...' : 'Review Code';
  spinner.classList.toggle('hidden', !loading);
}

/* ── Score Helpers ───────────────────────────────────────── */
function getScoreClass(score) {
  if (score >= 8) return 'score-high';
  if (score >= 5) return 'score-mid';
  return 'score-low';
}

function getModelLabel(model) {
  const labels = {
    'gpt-4o':              'OpenAI GPT-4o',
    'gpt-4o-mini':         'OpenAI GPT-4o Mini',
    'gemini-2.0-flash-lite': 'Google Gemini 2.0 Flash Lite',
    'gemini-2.5-flash':    'Google Gemini 2.5 Flash',
    'gemini-2.5-pro':      'Google Gemini 2.5 Pro',
  };
  return labels[model] || model;
}

function getScoreLabel(score) {
  if (score >= 9) return 'Excellent Code 🏆';
  if (score >= 8) return 'Great Code ✅';
  if (score >= 6) return 'Good Code 👍';
  if (score >= 4) return 'Needs Work ⚠️';
  return 'Significant Issues ❌';
}

/* ── Keyboard Shortcut ───────────────────────────────────── */
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
    submitReview();
  }
  if (e.key === 'Escape') {
    closeFixModal();
  }
});
