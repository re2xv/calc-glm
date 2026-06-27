/* ==========================================================================
   Calculator — plain JavaScript (no React, no TypeScript, no framework)
   ========================================================================== */
(function () {
  'use strict';

  /* ---------- Constants ---------- */
  var MAX_DIGITS = 15;
  var HISTORY_LIMIT = 50;
  var STORAGE_KEY = 'calculator.history';
  var THEME_KEY = 'calculator.theme';

  /* ---------- Math helpers ---------- */
  function factorial(n) {
    if (n < 0 || !Number.isInteger(n)) return NaN;
    if (n > 170) return Infinity;
    var result = 1;
    for (var i = 2; i <= n; i++) result *= i;
    return result;
  }

  function calculate(a, b, op) {
    switch (op) {
      case '+': return a + b;
      case '-': return a - b;
      case '×': return a * b;
      case '÷': return b === 0 ? NaN : a / b;
      default: return b;
    }
  }

  /**
   * Format a COMPUTED number for display: trims trailing zeros,
   * adds thousands separators. Returns 'Error' on NaN/Infinity.
   *
   * IMPORTANT: the result may contain commas (e.g. "1,000").
   * It is ONLY used for the display layer and history — never fed
   * back into the calculator state. This is what fixes the NaN bug.
   */
  function formatResult(num) {
    if (!isFinite(num) || isNaN(num)) return 'Error';
    if (Number.isInteger(num) && Math.abs(num) < 1e15) {
      return num.toLocaleString('en-US', { maximumFractionDigits: 0 });
    }
    var rounded = parseFloat(num.toPrecision(12));
    var parts = String(rounded).split('.');
    var intPart = Number(parts[0]).toLocaleString('en-US');
    return parts[1] ? intPart + '.' + parts[1] : intPart;
  }

  /** Format a RAW numeric string (no commas) into a comma-display string. */
  function formatDisplay(raw) {
    if (raw === 'Error' || raw === '') return raw;
    var negative = raw.charAt(0) === '-';
    var positive = negative ? raw.slice(1) : raw;
    var parts = positive.split('.');
    var intPart = parts[0] === '' ? '0' : parts[0];
    var formattedInt = Number(intPart).toLocaleString('en-US');
    var result = parts[1] !== undefined ? formattedInt + '.' + parts[1] : formattedInt;
    return negative ? '-' + result : result;
  }

  var OP_SYMBOL = { '+': '+', '-': '−', '×': '×', '÷': '÷' };

  function uid() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
    return Date.now() + '-' + Math.random();
  }

  function formatTime(ts) {
    return new Date(ts).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  /* ---------- Theme ---------- */
  function initTheme() {
    var stored = null;
    try { stored = localStorage.getItem(THEME_KEY); } catch (e) {}
    var theme = stored || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    applyTheme(theme);
  }
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
  }
  function toggleTheme() {
    var current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  }

  /* ---------- Calculator state ----------
   * NOTE: `display` holds a RAW numeric string (e.g. "1000", "3.14", "-5").
   * It NEVER contains commas. Commas are added only at render time via
   * formatDisplay(). This is the fix for the NaN bug: previously the
   * comma-formatted string was stored and parseFloat("1,000") returned 1.
   */
  var state = {
    display: '0',
    previousValue: null,
    operator: null,
    waitingForOperand: false,
    expression: '',
    justEvaluated: false,
  };

  /* ---------- DOM refs ---------- */
  var el = {};
  var history = [];

  function cacheDom() {
    el.result = document.getElementById('calc-result');
    el.expression = document.getElementById('calc-expression');
    el.grid = document.getElementById('calc-grid');
    el.historyList = document.getElementById('history-list');
    el.historyEmpty = document.getElementById('history-empty');
    el.historyCount = document.getElementById('history-count');
    el.historyClear = document.getElementById('history-clear');
    el.themeToggle = document.getElementById('theme-toggle');
  }

  /* ---------- Rendering ---------- */
  function renderDisplay() {
    var text = formatDisplay(state.display);
    el.result.textContent = text;
    el.result.classList.toggle('is-error', state.display === 'Error');

    // responsive font sizing based on length
    var len = text.length;
    el.result.classList.remove('is-long-lg', 'is-long-xl');
    if (len > 12) el.result.classList.add('is-long-xl');
    else if (len > 8) el.result.classList.add('is-long-lg');

    // pulse animation
    el.result.classList.remove('pulse');
    void el.result.offsetWidth; // reflow to restart animation
    el.result.classList.add('pulse');
  }

  function renderExpression() {
    el.expression.textContent = state.expression || '\u00A0';
  }

  function renderOperatorActive() {
    var btns = el.grid.querySelectorAll('[data-action]');
    btns.forEach(function (btn) {
      var isActive =
        btn.dataset.action === 'op' &&
        btn.dataset.value === state.operator &&
        state.waitingForOperand;
      btn.classList.toggle('is-active', isActive);
    });
  }

  function render() {
    renderDisplay();
    renderExpression();
    renderOperatorActive();
  }

  /* ---------- History rendering ---------- */
  function renderHistory() {
    el.historyList.innerHTML = '';
    if (history.length === 0) {
      el.historyEmpty.style.display = '';
      el.historyList.style.display = 'none';
      el.historyCount.style.display = 'none';
      if (el.historyClear) el.historyClear.style.display = 'none';
      return;
    }
    el.historyEmpty.style.display = 'none';
    el.historyList.style.display = '';
    el.historyCount.style.display = '';
    el.historyCount.textContent = history.length;
    if (el.historyClear) el.historyClear.style.display = '';

    history.forEach(function (entry) {
      var li = document.createElement('li');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'history-item';
      btn.title = 'Reuse result: ' + entry.result;

      var expr = document.createElement('div');
      expr.className = 'history-item-expr';
      expr.textContent = entry.expression + ' =';

      var res = document.createElement('div');
      res.className = 'history-item-result';
      res.textContent = entry.result;

      var time = document.createElement('div');
      time.className = 'history-item-time';
      time.textContent = formatTime(entry.timestamp);

      btn.appendChild(expr);
      btn.appendChild(res);
      btn.appendChild(time);
      btn.addEventListener('click', function () { loadValue(entry.result); });

      li.appendChild(btn);
      el.historyList.appendChild(li);
    });
  }

  function persistHistory() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
    } catch (e) {}
  }

  function loadHistory() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) history = parsed.slice(0, HISTORY_LIMIT);
      }
    } catch (e) { history = []; }
  }

  function addHistory(entry) {
    history.unshift(entry);
    if (history.length > HISTORY_LIMIT) history.length = HISTORY_LIMIT;
    persistHistory();
    renderHistory();
  }

  function clearHistory() {
    history = [];
    persistHistory();
    renderHistory();
  }

  /* ---------- Calculator actions ---------- */
  function inputDigit(digit) {
    var d = state.display;
    if (d === 'Error') {
      resetState();
      state.display = digit;
      render();
      return;
    }
    if (state.waitingForOperand) {
      state.waitingForOperand = false;
      state.display = digit;
      render();
      return;
    }
    if (state.justEvaluated) {
      state.justEvaluated = false;
      state.previousValue = null;
      state.operator = null;
      state.expression = '';
      state.display = digit;
      render();
      return;
    }
    if (d === '0') {
      state.display = digit;
    } else if (d.replace(/[-.]/g, '').length >= MAX_DIGITS) {
      return;
    } else {
      state.display = d + digit;
    }
    render();
  }

  function inputDecimal() {
    var d = state.display;
    if (d === 'Error') {
      resetState();
      state.display = '0.';
      render();
      return;
    }
    if (state.waitingForOperand || state.justEvaluated) {
      state.waitingForOperand = false;
      if (state.justEvaluated) {
        state.previousValue = null;
        state.operator = null;
        state.expression = '';
        state.justEvaluated = false;
      }
      state.display = '0.';
      render();
      return;
    }
    if (d.indexOf('.') === -1) {
      state.display = d + '.';
      render();
    }
  }

  function resetState() {
    state.display = '0';
    state.previousValue = null;
    state.operator = null;
    state.waitingForOperand = false;
    state.expression = '';
    state.justEvaluated = false;
  }

  function clearAll() {
    resetState();
    render();
  }

  function backspace() {
    var d = state.display;
    if (d === 'Error' || state.waitingForOperand || state.justEvaluated) return;
    if (d.length <= 1 || (d.length === 2 && d.charAt(0) === '-')) {
      state.display = '0';
    } else {
      state.display = d.slice(0, -1);
    }
    render();
  }

  function toggleSign() {
    var d = state.display;
    if (d === 'Error' || d === '0') return;
    state.display = d.charAt(0) === '-' ? d.slice(1) : '-' + d;
    render();
  }

  function percent() {
    if (state.display === 'Error') return;
    var value = parseFloat(state.display) / 100;
    state.display = String(value);
    render();
  }

  function performOperation(nextOperator) {
    if (state.display === 'Error') return;
    var inputValue = parseFloat(state.display); // raw, no commas → correct

    if (state.previousValue == null) {
      state.previousValue = inputValue;
      state.expression = formatResult(inputValue) + ' ' + OP_SYMBOL[nextOperator];
    } else if (state.operator && !state.waitingForOperand) {
      var result = calculate(state.previousValue, inputValue, state.operator);
      var resultStr = formatResult(result);
      state.display = resultStr === 'Error' ? 'Error' : String(result);
      state.previousValue = result;
      state.expression = (state.display === 'Error' ? 'Error' : resultStr) + ' ' + OP_SYMBOL[nextOperator];
    } else {
      state.expression = formatResult(state.previousValue) + ' ' + OP_SYMBOL[nextOperator];
    }

    state.operator = nextOperator;
    state.waitingForOperand = true;
    state.justEvaluated = false;
    render();
  }

  function equals() {
    if (state.operator == null || state.previousValue == null || state.display === 'Error') return;
    var inputValue = parseFloat(state.display); // raw → correct
    var result = calculate(state.previousValue, inputValue, state.operator);
    var resultStr = formatResult(result);
    var fullExpression = formatResult(state.previousValue) + ' ' + OP_SYMBOL[state.operator] + ' ' + formatResult(inputValue);

    if (resultStr !== 'Error') {
      addHistory({
        id: uid(),
        expression: fullExpression,
        result: resultStr,
        timestamp: Date.now(),
      });
    }

    // store RAW numeric string in display (no commas) → fixes NaN bug
    state.display = resultStr === 'Error' ? 'Error' : String(result);
    state.expression = fullExpression;
    state.previousValue = null;
    state.operator = null;
    state.waitingForOperand = false;
    state.justEvaluated = true;
    render();
  }

  function applyUnary(fn, symbol) {
    if (state.display === 'Error') return;
    var value = parseFloat(state.display); // raw → correct
    var result = fn(value);
    var resultStr = formatResult(result);
    var entry = symbol + '(' + formatResult(value) + ')';
    if (resultStr !== 'Error') {
      addHistory({ id: uid(), expression: entry, result: resultStr, timestamp: Date.now() });
    }
    state.display = resultStr === 'Error' ? 'Error' : String(result);
    state.expression = entry;
    state.previousValue = null;
    state.operator = null;
    state.waitingForOperand = false;
    state.justEvaluated = true;
    render();
  }

  var unary = {
    sqrt: function () { applyUnary(Math.sqrt, '√'); },
    square: function () { applyUnary(function (n) { return n * n; }, 'sqr'); },
    reciprocal: function () { applyUnary(function (n) { return 1 / n; }, '1/'); },
    factorial: function () { applyUnary(factorial, 'fact'); },
  };

  /** Load a history result (comma-formatted) back into the calculator as a raw value. */
  function loadValue(raw) {
    var cleaned = String(raw).replace(/,/g, '').trim();
    if (cleaned === '' || isNaN(Number(cleaned))) return;
    state.display = cleaned; // raw, no commas
    state.previousValue = null;
    state.operator = null;
    state.expression = '';
    state.waitingForOperand = false;
    state.justEvaluated = true;
    render();
  }

  /* ---------- Event handling ---------- */
  function handleAction(action, value) {
    switch (action) {
      case 'digit': inputDigit(value); break;
      case 'decimal': inputDecimal(); break;
      case 'op': performOperation(value); break;
      case 'equals': equals(); break;
      case 'clear': clearAll(); break;
      case 'backspace': backspace(); break;
      case 'sign': toggleSign(); break;
      case 'percent': percent(); break;
      case 'sqrt': unary.sqrt(); break;
      case 'square': unary.square(); break;
      case 'reciprocal': unary.reciprocal(); break;
      case 'factorial': unary.factorial(); break;
    }
  }

  function onGridClick(e) {
    var btn = e.target.closest('[data-action]');
    if (!btn || !el.grid.contains(btn)) return;
    handleAction(btn.dataset.action, btn.dataset.value);
  }

  function onKeyDown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var key = e.key;
    if (/^[0-9]$/.test(key)) { e.preventDefault(); inputDigit(key); }
    else if (key === '.') { e.preventDefault(); inputDecimal(); }
    else if (key === '+' || key === '-') { e.preventDefault(); performOperation(key); }
    else if (key === '*') { e.preventDefault(); performOperation('×'); }
    else if (key === '/') { e.preventDefault(); performOperation('÷'); }
    else if (key === 'Enter' || key === '=') { e.preventDefault(); equals(); }
    else if (key === 'Backspace') { e.preventDefault(); backspace(); }
    else if (key === 'Escape') { e.preventDefault(); clearAll(); }
    else if (key === '%') { e.preventDefault(); percent(); }
  }

  /* ---------- Init ---------- */
  function init() {
    cacheDom();
    initTheme();
    loadHistory();
    renderHistory();
    render();

    el.grid.addEventListener('click', onGridClick);
    document.addEventListener('keydown', onKeyDown);
    el.themeToggle.addEventListener('click', toggleTheme);
    el.historyClear.addEventListener('click', clearHistory);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
