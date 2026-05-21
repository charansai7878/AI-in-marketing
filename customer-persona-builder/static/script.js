// ── State ──────────────────────────────────────────────────
let currentPersona = null;
let currentStep = 1;
const TOTAL_STEPS = 4;

// ── Utilities ─────────────────────────────────────────────
const $ = id => document.getElementById(id);

function showError(msg) {
  $('errorMessage').textContent = msg;
  $('errorBanner').classList.remove('hidden');
  $('errorBanner').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ── AI Suggestions Engine ─────────────────────────────────
const suggestDebounceMap = {};

function getFormContext() {
  return {
    product_service: ($('product_service') || {}).value || '',
    industry:        ($('industry')        || {}).value || '',
  };
}

function showLoadingChips(boxEl) {
  boxEl.innerHTML = `
    <span class="suggest-label">AI Suggestions</span>
    <span class="suggest-chip loading">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
    <span class="suggest-chip loading">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
    <span class="suggest-chip loading">&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>`;
  boxEl.classList.add('visible');
}

function renderChips(boxEl, fieldId, suggestions) {
  if (!suggestions || suggestions.length === 0) {
    boxEl.classList.remove('visible');
    boxEl.innerHTML = '';
    return;
  }

  const el = $(fieldId);
  const isTextarea = el && el.tagName === 'TEXTAREA';

  boxEl.innerHTML = `<span class="suggest-label">AI Suggestions</span>` +
    suggestions.map(s => `<button type="button" class="suggest-chip" data-value="${s.replace(/"/g, '&quot;')}">${s}</button>`).join('');

  // Click-to-apply: append to field
  boxEl.querySelectorAll('.suggest-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      const val = chip.dataset.value;
      if (isTextarea) {
        const cur = el.value.trim();
        el.value = cur ? `${cur}, ${val}` : val;
      } else {
        const cur = el.value.trim();
        el.value = cur ? `${cur}, ${val}` : val;
      }
      // Flash the chip as accepted
      chip.style.background = 'rgba(62,207,191,0.18)';
      chip.style.borderColor = 'var(--teal)';
      chip.style.color = 'var(--teal)';
      setTimeout(() => {
        chip.style.background = '';
        chip.style.borderColor = '';
        chip.style.color = '';
      }, 600);
      el.focus();
    });
  });

  boxEl.classList.add('visible');
}

async function fetchSuggestions(fieldId) {
  const el = $(fieldId);
  if (!el) return;
  const value = el.value.trim();
  const boxEl = $(`suggest-${fieldId}`);
  if (!boxEl) return;

  if (value.length < 3) {
    boxEl.classList.remove('visible');
    boxEl.innerHTML = '';
    return;
  }

  showLoadingChips(boxEl);

  try {
    const res = await fetch('/api/suggest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        field: fieldId, 
        value, 
        context: getFormContext(),
        language: $('langSelect') ? $('langSelect').value : 'en'
      })
    });
    const json = await res.json();
    renderChips(boxEl, fieldId, json.suggestions || []);
  } catch {
    boxEl.classList.remove('visible');
    boxEl.innerHTML = '';
  }
}

function initSuggestions() {
  const fields = document.querySelectorAll('[data-suggest]');
  fields.forEach(el => {
    const fieldId = el.id;

    el.addEventListener('input', () => {
      clearTimeout(suggestDebounceMap[fieldId]);
      suggestDebounceMap[fieldId] = setTimeout(() => fetchSuggestions(fieldId), 700);
    });

    el.addEventListener('focus', () => {
      if (el.value.trim().length >= 3) fetchSuggestions(fieldId);
    });
  });

  // Click outside to close suggestion boxes
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.form-field')) {
      document.querySelectorAll('.suggest-box.visible').forEach(b => {
        b.classList.remove('visible');
      });
    }
  });
}


function setLoading(loading) {
  const btn = $('generateBtn');
  btn.querySelector('.btn-text').classList.toggle('hidden', loading);
  btn.querySelector('.btn-loader').classList.toggle('hidden', !loading);
  btn.disabled = loading;
}

function setRefineLoading(loading) {
  const btn = $('refineBtn');
  btn.textContent = loading ? '⏳ Refining...' : 'Refine →';
  btn.disabled = loading;
}

// ── Wizard: Step Navigation ───────────────────────────────
function goToStep(step) {
  // Validate required fields on step 1 before advancing
  if (step > 1 && currentStep === 1) {
    const required = ['business_name', 'industry', 'product_service'];
    let valid = true;
    required.forEach(id => {
      const el = $(id);
      if (!el.value.trim()) {
        el.focus();
        el.classList.add('field-error');
        el.addEventListener('input', () => el.classList.remove('field-error'), { once: true });
        valid = false;
      }
    });
    if (!valid) {
      showError('Please fill in all required fields before continuing.');
      return;
    }
  }

  // Hide current step
  $(`step${currentStep}`).classList.add('hidden');

  // If going to step 4, populate review summary
  if (step === 4) buildReview();

  // Show next step
  $(`step${step}`).classList.remove('hidden');
  $(`step${step}`).style.animation = 'none';
  $(`step${step}`).offsetHeight; // reflow
  $(`step${step}`).style.animation = '';

  currentStep = step;
  updateProgress();

  // Smooth scroll to form
  $('form-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function updateProgress() {
  // Progress bar fill: step 1 = 8%, step 2 = 36%, step 3 = 65%, step 4 = 100%
  const fills = [8, 36, 65, 100];
  $('progressFill').style.width = fills[currentStep - 1] + '%';

  // Update step indicators
  for (let i = 1; i <= TOTAL_STEPS; i++) {
    const el = $(`pStep${i}`);
    el.classList.remove('active', 'completed');
    if (i === currentStep) el.classList.add('active');
    else if (i < currentStep) el.classList.add('completed');
  }
}

// ── Wizard: Review Summary ─────────────────────────────────
function buildReview() {
  // Business Info
  const bizRows = [
    { key: 'Business', val: $('business_name').value },
    { key: 'Industry', val: $('industry').value },
    { key: 'Product / Service', val: $('product_service').value },
    { key: 'Target Market', val: $('target_market').value },
  ];
  renderReviewCard('reviewBusinessBody', bizRows);

  // Demographics
  const demoRows = [
    { key: 'Age Range', val: $('age_range').value },
    { key: 'Gender', val: $('gender').value },
    { key: 'Income', val: $('income_range').value },
    { key: 'Education', val: $('education').value },
    { key: 'Location', val: $('location').value },
    { key: 'Occupation', val: $('occupation').value },
  ];
  renderReviewCard('reviewDemoBody', demoRows);

  // Behaviour & Goals
  const behRows = [
    { key: 'Goals', val: $('goals').value },
    { key: 'Pain Points', val: $('pain_points').value },
    { key: 'Buying Triggers', val: $('buying_triggers').value },
    { key: 'Channels', val: $('preferred_channels').value },
    { key: 'Brand Pref.', val: $('brand_preferences').value },
    { key: 'Notes', val: $('additional_notes').value },
  ];
  renderReviewCard('reviewBehBody', behRows);
}

function renderReviewCard(containerId, rows) {
  const filled = rows.filter(r => r.val && r.val.trim());
  if (filled.length === 0) {
    $(containerId).innerHTML = '<span class="review-empty">No information provided.</span>';
    return;
  }
  $(containerId).innerHTML = filled.map(r => `
    <div class="review-row">
      <span class="review-key">${r.key}</span>
      <span class="review-val">${r.val}</span>
    </div>`).join('');
}

// ── Form Submission ────────────────────────────────────────
$('personaForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  $('errorBanner').classList.add('hidden');
  setLoading(true);

  const formData = new FormData(e.target);
  const data = Object.fromEntries(formData.entries());
  if ($('langSelect')) data.language = $('langSelect').value;

  try {
    const res = await fetch('/api/generate-persona', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    const json = await res.json();

    if (!res.ok || !json.success) {
      showError(json.error || 'Failed to generate persona.');
      return;
    }

    currentPersona = json.persona;
    renderPersona(currentPersona);
    $('personaOutput').classList.remove('hidden');
    $('personaOutput').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    showError('Network error. Please check your connection and try again.');
  } finally {
    setLoading(false);
  }
});

// ── Refine ─────────────────────────────────────────────────
$('refineBtn').addEventListener('click', async () => {
  const feedback = $('refineFeedback').value.trim();
  if (!feedback) return;
  if (!currentPersona) return;

  setRefineLoading(true);
  $('errorBanner').classList.add('hidden');

  try {
    const res = await fetch('/api/refine-persona', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ persona: currentPersona, feedback })
    });
    const json = await res.json();

    if (!res.ok || !json.success) {
      showError(json.error || 'Failed to refine persona.');
      return;
    }

    currentPersona = json.persona;
    renderPersona(currentPersona);
    $('refineFeedback').value = '';
    $('personaCard').scrollIntoView({ behavior: 'smooth' });
  } catch (err) {
    showError('Network error during refinement.');
  } finally {
    setRefineLoading(false);
  }
});

// ── Render Persona ─────────────────────────────────────────
function renderPersona(p) {
  // Hero
  $('pAvatar').textContent = p.avatar_emoji || '🎯';
  $('pName').textContent = p.persona_name || '—';
  $('pTagline').textContent = p.tagline || '';
  $('outputTitle').textContent = `Meet ${p.persona_name || 'Your Customer'}`;

  const d = p.demographics || {};
  $('pDemoTags').innerHTML = [d.age, d.location, d.occupation, d.income]
    .filter(Boolean).map(t => `<span class="demo-tag">${t}</span>`).join('');

  $('pQuote').textContent = `"${p.quote || ''}"`;

  // Demographics detail
  $('pDemographics').innerHTML = Object.entries(d)
    .map(([k, v]) => `<div class="detail-row"><span class="detail-key">${formatKey(k)}</span><span class="detail-val">${v}</span></div>`)
    .join('');

  // Psychographics
  const psych = p.psychographics || {};
  $('pTraits').innerHTML = (psych.personality_traits || [])
    .map(t => `<span class="tag">${t}</span>`).join('');
  $('pLifestyle').textContent = psych.lifestyle || '';

  // Goals
  const goals = p.goals_motivations || {};
  $('pGoals').innerHTML = (goals.primary_goals || [])
    .map(g => `<span class="tag goal-tag">${g}</span>`).join('');
  $('pMotivation').textContent = goals.motivations || '';

  // Pains
  const pains = p.pain_points || {};
  $('pPains').innerHTML = (pains.primary_frustrations || [])
    .map(f => `<span class="tag pain-tag">${f}</span>`).join('');
  $('pChallenge').textContent = pains.challenges || '';

  // Behavior
  const beh = p.buying_behavior || {};
  $('pBehavior').innerHTML = Object.entries({
    'Decision Style': beh.decision_style,
    'Key Triggers': (beh.key_triggers || []).join(', '),
    'Barriers': (beh.barriers || []).join(', '),
    'Preferred Channels': (beh.preferred_channels || []).join(', '),
    'Consideration Time': beh.average_consideration_time,
    'Brand Loyalty': beh.brand_loyalty
  }).filter(([, v]) => v).map(([k, v]) => `
    <div class="beh-item">
      <div class="beh-key">${k}</div>
      <div class="beh-val">${v}</div>
    </div>`).join('');

  // Communication
  const comm = p.communication || {};
  $('pComms').innerHTML = [
    comm.preferred_tone ? `<div class="detail-row"><span class="detail-key">Tone</span><span class="detail-val">${comm.preferred_tone}</span></div>` : '',
    comm.key_message ? `<div class="detail-row"><span class="detail-key">Key Message</span><span class="detail-val">${comm.key_message}</span></div>` : '',
    comm.content_types ? `<div class="detail-row"><span class="detail-key">Content Types</span><span class="detail-val">${(comm.content_types||[]).join(', ')}</span></div>` : '',
    comm.social_platforms ? `<div class="detail-row"><span class="detail-key">Social Platforms</span><span class="detail-val">${(comm.social_platforms||[]).join(', ')}</span></div>` : ''
  ].join('');

  // Marketing
  const mkt = p.marketing_recommendations || {};
  $('pMarketing').innerHTML = [
    mkt.positioning ? `<div class="rec-item"><div class="rec-label">Positioning</div><div>${mkt.positioning}</div></div>` : '',
    (mkt.messaging_hooks||[]).length ? `<div class="rec-item"><div class="rec-label">Messaging Hooks</div><ul>${mkt.messaging_hooks.map(h=>`<li>${h}</li>`).join('')}</ul></div>` : '',
    (mkt.campaign_ideas||[]).length ? `<div class="rec-item"><div class="rec-label">Campaign Ideas</div><ul>${mkt.campaign_ideas.map(h=>`<li>${h}</li>`).join('')}</ul></div>` : ''
  ].join('');

  // Market Insights
  const mi = p.market_insights || {};
  if ($('pMarketInsights')) {
    $('pMarketInsights').innerHTML = [
      mi.sentiment_analysis ? `<div class="market-item"><div class="rec-label">Sentiment Analysis</div><p>${mi.sentiment_analysis}</p></div>` : '',
      mi.real_time_insights ? `<div class="market-item"><div class="rec-label">Real-Time Insights</div><p>${mi.real_time_insights}</p></div>` : '',
      (mi.social_media_trends||[]).length ? `<div class="market-item"><div class="rec-label">Social Media Trends</div><ul>${mi.social_media_trends.map(t=>`<li>${t}</li>`).join('')}</ul></div>` : '',
      (mi.competitor_analysis||[]).length ? `<div class="market-item"><div class="rec-label">Competitor Analysis</div><ul>${mi.competitor_analysis.map(c=>`<li>${c}</li>`).join('')}</ul></div>` : ''
    ].join('');
  }

  // Animate
  $('personaCard').style.animation = 'none';
  $('personaCard').offsetHeight; // force reflow
  $('personaCard').style.animation = '';
  $('personaCard').classList.add('persona-animate');
  
  if (p.analytics) {
    renderAnalytics(p.analytics);
    $('analyticsDashboard').classList.remove('hidden');
  } else {
    $('analyticsDashboard').classList.add('hidden');
  }
}

// ── Render Analytics ──────────────────────────────────────
let charts = {};

function renderAnalytics(analytics) {
  // Destroy previous charts if they exist
  ['personality', 'channels', 'behaviour', 'audience'].forEach(key => {
    if (charts[key]) charts[key].destroy();
  });

  Chart.defaults.color = '#9aa3bc';
  Chart.defaults.font.family = "'DM Sans', sans-serif";
  
  const commonOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { position: 'bottom', labels: { color: '#eef1f8', padding: 15 } }
    }
  };

  // 1. Personality Radar
  if (analytics.personality_scores) {
    const pKeys = Object.keys(analytics.personality_scores);
    const pVals = Object.values(analytics.personality_scores);
    charts.personality = new Chart($('chartPersonality'), {
      type: 'radar',
      data: {
        labels: pKeys,
        datasets: [{
          label: 'Score',
          data: pVals,
          backgroundColor: 'rgba(240, 180, 41, 0.2)',
          borderColor: '#f0b429',
          pointBackgroundColor: '#f0b429',
          borderWidth: 2
        }]
      },
      options: {
        ...commonOptions,
        scales: {
          r: {
            angleLines: { color: 'rgba(255,255,255,0.1)' },
            grid: { color: 'rgba(255,255,255,0.1)' },
            pointLabels: { color: '#9aa3bc', font: { size: 11 } },
            ticks: { display: false, min: 0, max: 100 }
          }
        },
        plugins: { legend: { display: false } }
      }
    });
  }

  // 2. Channel Usage Doughnut
  if (analytics.channel_usage) {
    const cKeys = Object.keys(analytics.channel_usage);
    const cVals = Object.values(analytics.channel_usage);
    charts.channels = new Chart($('chartChannels'), {
      type: 'doughnut',
      data: {
        labels: cKeys,
        datasets: [{
          data: cVals,
          backgroundColor: ['#3ecfbf', '#9b8afb', '#f06292', '#f0b429', '#5c6480'],
          borderWidth: 0,
          hoverOffset: 4
        }]
      },
      options: {
        ...commonOptions,
        cutout: '65%'
      }
    });
  }

  // 3. Behaviour Metrics Bar
  if (analytics.behaviour_metrics) {
    const bKeys = Object.keys(analytics.behaviour_metrics);
    const bVals = Object.values(analytics.behaviour_metrics);
    charts.behaviour = new Chart($('chartBehaviour'), {
      type: 'bar',
      data: {
        labels: bKeys,
        datasets: [{
          label: 'Metric',
          data: bVals,
          backgroundColor: '#9b8afb',
          borderRadius: 4
        }]
      },
      options: {
        ...commonOptions,
        scales: {
          x: { grid: { display: false }, ticks: { color: '#9aa3bc', font: { size: 11 } } },
          y: { grid: { color: 'rgba(255,255,255,0.05)' }, min: 0, max: 100 }
        },
        plugins: { legend: { display: false } }
      }
    });
  }

  // 4. Audience Segments Pie
  if (analytics.audience_segments) {
    const aKeys = Object.keys(analytics.audience_segments);
    const aVals = Object.values(analytics.audience_segments);
    charts.audience = new Chart($('chartAudience'), {
      type: 'pie',
      data: {
        labels: aKeys,
        datasets: [{
          data: aVals,
          backgroundColor: ['#f0b429', '#f06292', '#3ecfbf', '#9b8afb', '#5c6480'],
          borderWidth: 0,
          hoverOffset: 4
        }]
      },
      options: commonOptions
    });
  }
}


function formatKey(k) {
  return k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

// ── i18next init ───────────────────────────────────────
  i18next
    .use(i18nextBrowserLanguageDetector)
    .use(i18nextHttpBackend)
    .init({
      fallbackLng: 'en',
      debug: false,
      backend: {
        loadPath: '/static/locales/{{lng}}/translation.json'
      }
    }, function (err, t) {
      if (err) console.error('i18next init error', err);
      translateUI();
    });

  // Translate all elements with data-i18n attribute
  function translateUI() {
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      const translation = i18next.t(key);
      if (el.placeholder !== undefined) {
        el.placeholder = translation;
      } else {
        el.textContent = translation;
      }
    });
  }

  // Language selector UI (assume a <select id="langSelect"> exists)
  const langSelect = $('langSelect');
  if (langSelect) {
    langSelect.addEventListener('change', () => {
      const lng = langSelect.value;
      i18next.changeLanguage(lng, (err, t) => {
        if (err) console.error(err);
        translateUI();
      });
    });
  }

// ── Init ──────────────────────────────────────────────────
updateProgress();
initSuggestions();

// ── AI Chatbot ─────────────────────────────────────────────────
const chatMessages = [];

$('chatSendBtn').addEventListener('click', sendChatMessage);
$('chatInput').addEventListener('keypress', (e) => {
  if (e.key === 'Enter') sendChatMessage();
});

async function sendChatMessage() {
  const input = $('chatInput');
  const text = input.value.trim();
  if (!text) return;

  // Add user message to UI
  appendMessage('user', text);
  input.value = '';
  
  // Build context if persona exists
  let contextMsg = "";
  if (currentPersona && chatMessages.length === 0) {
     contextMsg = "Context: The user is building a persona named " + currentPersona.persona_name + " in the " + ($('industry').value || 'general') + " industry. ";
  }

  chatMessages.push({ role: 'user', content: contextMsg + text });

  // Add loading
  const loaderId = appendMessage('bot', '...', true);

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: chatMessages })
    });
    const json = await res.json();
    
    // Remove loading
    const loaderEl = document.getElementById(loaderId);
    if (loaderEl) loaderEl.remove();

    if (json.success) {
      appendMessage('bot', json.reply);
      chatMessages.push({ role: 'assistant', content: json.reply });
    } else {
      appendMessage('bot', 'Sorry, I encountered an error.');
    }
  } catch (err) {
    const loaderEl = document.getElementById(loaderId);
    if (loaderEl) loaderEl.remove();
    appendMessage('bot', 'Network error. Please try again.');
  }
}

function appendMessage(role, text, isLoading = false) {
  const body = $('chatBody');
  const div = document.createElement('div');
  div.className = `chat-message ${role}`;
  div.textContent = text;
  
  const id = 'msg_' + Date.now();
  div.id = id;
  
  body.appendChild(div);
  body.scrollTop = body.scrollHeight;
  return id;
}

