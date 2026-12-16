/* SmartTools Hub - finance tools: Budget Planner, Debt Payoff, Savings Goal, Loan, Credit Card Interest,
   Mortgage, Investment, Profit Margin, Discount, Tax Estimator.
   All math lives in ST.lib so it can be tested in Node (see tests/finance.test.mjs). */
(function () {
  'use strict';
  var ST = window.ST, h = ST.h, lib = ST.lib = ST.lib || {};
  var money = function (n, d) { return ST.money(n, d); };

  /* ====================== pure math ====================== */
  // Monthly payment for a fully amortizing loan.
  lib.pmt = function (principal, annualRatePct, months) {
    var r = annualRatePct / 1200;
    if (months <= 0) return NaN;
    if (r === 0) return principal / months;
    return principal * r / (1 - Math.pow(1 + r, -months));
  };
  // Full schedule. extra = additional principal each month.
  lib.amortize = function (principal, annualRatePct, months, extra) {
    extra = extra || 0;
    var r = annualRatePct / 1200, pay = lib.pmt(principal, annualRatePct, months), bal = principal, rows = [], totalInt = 0, n = 0;
    while (bal > 0.005 && n < 1200) {
      n++;
      var interest = bal * r, prin = Math.min(bal, pay + extra - interest);
      if (prin <= 0) return { payment: pay, rows: rows, totalInterest: Infinity, months: Infinity, neverPaid: true };
      bal -= prin; totalInt += interest;
      rows.push({ n: n, payment: interest + prin, interest: interest, principal: prin, balance: Math.max(0, bal) });
    }
    return { payment: pay, rows: rows, totalInterest: totalInt, months: n, total: principal + totalInt };
  };
  // Pay a card/loan balance with a fixed monthly payment. Returns months and interest, or never:true.
  lib.payoff = function (balance, aprPct, payment) {
    var r = aprPct / 1200, bal = balance, n = 0, ti = 0;
    if (balance <= 0) return { months: 0, interest: 0, paid: 0 };
    if (payment <= 0 || (r > 0 && payment <= balance * r + 1e-9)) return { never: true, firstInterest: balance * r };
    while (bal > 0.005 && n < 1200) { var i = bal * r; ti += i; bal += i; var p = Math.min(payment, bal); bal -= p; n++; }
    if (bal > 0.005) return { never: true, firstInterest: balance * r };
    return { months: n, interest: ti, paid: balance + ti };
  };
  // Minimum-payment plan: interest + pct of balance, with a floor.
  lib.minPaymentPlan = function (balance, aprPct, pctOfBalance, floor) {
    var r = aprPct / 1200, bal = balance, n = 0, ti = 0, first = null;
    while (bal > 0.005 && n < 1200) {
      var i = bal * r, pay = Math.max(floor, i + bal * pctOfBalance / 100); pay = Math.min(pay, bal + i);
      if (first == null) first = pay;
      ti += i; bal = bal + i - pay; n++;
    }
    return { months: n, interest: ti, paid: balance + ti, firstPayment: first, capped: bal > 0.005 };
  };
  // Debt payoff simulation. debts: [{name,balance,apr,min}], method 'snowball' | 'avalanche'.
  lib.debtPlan = function (debts, extra, method) {
    var d = debts.map(function (x, i) { return { i: i, name: x.name, bal: x.balance, apr: x.apr, min: x.min, paidOn: null, int: 0 }; });
    var month = 0, totalInt = 0, order = [];
    var budget = d.reduce(function (s, x) { return s + x.min; }, 0) + extra;
    while (d.some(function (x) { return x.bal > 0.005; }) && month < 1200) {
      month++;
      d.forEach(function (x) { if (x.bal > 0.005) { var i = x.bal * x.apr / 1200; x.bal += i; x.int += i; totalInt += i; } });
      var avail = budget;
      d.forEach(function (x) { if (x.bal > 0.005) { var p = Math.min(x.min, x.bal); x.bal -= p; avail -= p; } });
      var live = d.filter(function (x) { return x.bal > 0.005; });
      live.sort(method === 'snowball' ? function (a, b) { return a.bal - b.bal; } : function (a, b) { return b.apr - a.apr || a.bal - b.bal; });
      for (var k = 0; k < live.length && avail > 0.005; k++) { var q = Math.min(avail, live[k].bal); live[k].bal -= q; avail -= q; }
      d.forEach(function (x) { if (x.bal <= 0.005 && x.paidOn == null) { x.paidOn = month; order.push({ name: x.name, month: month }); } });
    }
    var stuck = d.some(function (x) { return x.bal > 0.005; });
    return { months: month, totalInterest: totalInt, order: order, stuck: stuck, debts: d };
  };
  // Months to reach a goal with monthly deposits (deposit at month end) and annual rate.
  lib.monthsToGoal = function (goal, current, monthly, ratePct) {
    var r = ratePct / 1200, bal = current, n = 0;
    if (current >= goal) return 0;
    if (monthly <= 0 && r <= 0) return Infinity;
    while (bal < goal - 0.005 && n < 1200) { bal = bal * (1 + r) + monthly; n++; }
    return bal >= goal - 0.005 ? n : Infinity;
  };
  lib.monthlyForGoal = function (goal, current, months, ratePct) {
    var r = ratePct / 1200, grown = current * Math.pow(1 + r, months), need = goal - grown;
    if (need <= 0) return 0;
    return r === 0 ? need / months : need * r / (Math.pow(1 + r, months) - 1);
  };
  lib.mortgage = function (o) {
    var loan = Math.max(0, o.price - o.down), n = o.years * 12, pi = lib.pmt(loan, o.rate, n);
    var tax = o.tax / 12, ins = o.ins / 12, hoa = o.hoa || 0, pmi = o.pmiMonthly || 0;
    var sched = lib.amortize(loan, o.rate, n, 0);
    return { loan: loan, pi: pi, tax: tax, ins: ins, hoa: hoa, pmi: pmi, total: pi + tax + ins + hoa + pmi, totalInterest: sched.totalInterest, schedule: sched.rows };
  };
  // Growth with monthly deposits. compounding = periods per year (12, 4, 1, 365).
  lib.invest = function (o) {
    var m = o.compounding || 12, rm = Math.pow(1 + o.rate / 100 / m, m / 12) - 1, bal = o.initial, contrib = o.initial, rows = [], y;
    for (y = 1; y <= o.years; y++) {
      for (var k = 0; k < 12; k++) { bal = bal * (1 + rm) + o.monthly; contrib += o.monthly; }
      if (o.annualIncrease) o.monthly *= 1 + o.annualIncrease / 100;
      rows.push({ year: y, balance: bal, contributions: contrib, growth: bal - contrib });
    }
    return { final: bal, contributions: contrib, growth: bal - contrib, rows: rows };
  };
  lib.margin = function (cost, price) {
    var profit = price - cost;
    return { profit: profit, margin: price ? profit / price * 100 : NaN, markup: cost ? profit / cost * 100 : NaN };
  };
  lib.priceForMargin = function (cost, marginPct) { return marginPct >= 100 ? NaN : cost / (1 - marginPct / 100); };
  lib.priceForMarkup = function (cost, markupPct) { return cost * (1 + markupPct / 100); };
  lib.discount = function (price, d1, d2, taxPct) {
    var a = price * (1 - d1 / 100), b = a * (1 - (d2 || 0) / 100), tax = b * (taxPct || 0) / 100;
    return { afterFirst: a, sale: b, tax: tax, total: b + tax, saved: price - b, effective: price ? (price - b) / price * 100 : NaN };
  };

  /* ---- US federal income tax. Source: IRS Rev. Proc. 2024-40 (2025) and Rev. Proc. 2025-32 (2026). ---- */
  lib.TAX = {
    2025: {
      std: { single: 15750, mfj: 31500, hoh: 23625 },
      br: {
        single: [[11925, .10], [48475, .12], [103350, .22], [197300, .24], [250525, .32], [626350, .35], [Infinity, .37]],
        mfj: [[23850, .10], [96950, .12], [206700, .22], [394600, .24], [501050, .32], [751600, .35], [Infinity, .37]],
        hoh: [[17000, .10], [64850, .12], [103350, .22], [197300, .24], [250500, .32], [626350, .35], [Infinity, .37]]
      }
    },
    2026: {
      std: { single: 16100, mfj: 32200, hoh: 24150 },
      br: {
        single: [[12400, .10], [50400, .12], [105700, .22], [201775, .24], [256225, .32], [640600, .35], [Infinity, .37]],
        mfj: [[24800, .10], [100800, .12], [211400, .22], [403550, .24], [512450, .32], [768700, .35], [Infinity, .37]],
        hoh: [[17700, .10], [67450, .12], [105700, .22], [201750, .24], [256200, .32], [640600, .35], [Infinity, .37]]
      }
    }
  };
  lib.usTax = function (o) {
    var Y = lib.TAX[o.year], br = Y.br[o.status];
    var deduction = o.useStandard ? Y.std[o.status] : o.itemized;
    var taxable = Math.max(0, o.income - o.adjustments - deduction), prev = 0, tax = 0, rows = [], marginal = 0;
    for (var i = 0; i < br.length; i++) {
      var top = br[i][0], rate = br[i][1];
      var inBand = Math.max(0, Math.min(taxable, top) - prev);
      if (inBand > 0) { rows.push({ rate: rate, from: prev, to: top, amount: inBand, tax: inBand * rate }); tax += inBand * rate; marginal = rate; }
      prev = top; if (taxable <= top) break;
    }
    var after = Math.max(0, tax - (o.credits || 0));
    return { deduction: deduction, taxable: taxable, taxBefore: tax, tax: after, rows: rows, marginal: marginal, effective: o.income > 0 ? after / o.income * 100 : 0, effectiveTaxable: taxable > 0 ? after / taxable * 100 : 0 };
  };

  /* ====================== UI helpers ====================== */
  function two(left, right, cls) { return h('div', { class: 'cols ' + (cls || '') }, left, right); }
  function panel(title) { var p = h('div', { class: 'panel' }); if (title) p.appendChild(h('h3', { text: title })); for (var i = 1; i < arguments.length; i++) if (arguments[i]) p.appendChild(arguments[i]); return p; }
  function num(label, value, o) { o = o || {}; o.label = label; o.value = value; return ST.f.num(o); }
  function tiles() { var t = h('div', { class: 'tiles' }); for (var i = 0; i < arguments.length; i++) t.appendChild(arguments[i]); return t; }
  function tbl(head, rows) {
    var t = h('table', { class: 'tbl' }, h('thead', null, h('tr', null, head.map(function (x) { return h('th', { text: x }); }))), h('tbody', null, rows.map(function (r) { return h('tr', null, r.map(function (c) { return h('td', { text: c }); })); })));
    return h('div', { class: 'scroll' }, t);
  }
  function bad(el, msg) { ST.clear(el); el.appendChild(ST.msg('err', msg)); }
  function allOk() { for (var i = 0; i < arguments.length; i++) { if (!isFinite(arguments[i])) return false; } return true; }
  function dateIn(months) { var d = new Date(); d.setMonth(d.getMonth() + Math.round(months)); return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }); }
  function csv(rows) { return rows.map(function (r) { return r.map(function (c) { c = String(c); return /[",\n]/.test(c) ? '"' + c.replace(/"/g, '""') + '"' : c; }).join(','); }).join('\r\n'); }
  var DISC = h('p', { class: 'note', text: 'This is an estimate based on the numbers you enter. It is for planning only and is not financial advice.' });
  function cur(upd) { return ST.currencyPicker(upd); }
  function cloneDisc() { return DISC.cloneNode(true); }

  /* ====================== LOAN ====================== */
  ST.register('loan-calculator', function (root) {
    var amt = num('Loan amount', 25000, { prefix: '$', min: 0, oninput: upd }), rate = num('Interest rate (APR)', 7.5, { suffix: '%', min: 0, step: 0.01, oninput: upd });
    var yrs = num('Term (years)', 5, { min: 0, step: 'any', oninput: upd }), mo = num('Extra months', 0, { min: 0, step: 1, oninput: upd });
    var extra = num('Extra payment each month (optional)', 0, { prefix: '$', min: 0, oninput: upd, hint: 'Paying extra reduces interest and shortens the loan.' });
    var out = h('div'), cp = cur(upd);
    root.appendChild(two(panel('Loan details', cp, amt.el, rate.el, h('div', { class: 'grid2 keep' }, yrs.el, mo.el), extra.el, cloneDisc()), panel('Results', out), 'b'));
    function upd() {
      ST.clear(out); var A = amt.val(), R = rate.val(), n = Math.round(yrs.val() * 12 + (mo.val() || 0)), E = extra.val() || 0;
      if (!allOk(A, R) || A <= 0 || R < 0 || n <= 0) return bad(out, 'Enter a loan amount above 0, a rate of 0 or more, and a term of at least 1 month.');
      var base = lib.amortize(A, R, n, 0), ex = E > 0 ? lib.amortize(A, R, n, E) : null, s = ex || base;
      out.appendChild(tiles(ST.stat('Monthly payment', money(base.payment), true), ST.stat('Total interest', money(s.totalInterest)), ST.stat('Total paid', money(A + s.totalInterest)), ST.stat('Payoff time', ST.months(s.months))));
      if (ex) out.appendChild(ST.msg('ok', 'With ' + money(E) + ' extra each month you save ' + money(base.totalInterest - ex.totalInterest) + ' in interest and finish ' + ST.months(base.months - ex.months) + ' sooner.'));
      var yr = {}; s.rows.forEach(function (r) { var y = Math.ceil(r.n / 12); yr[y] = yr[y] || { i: 0, p: 0, b: 0 }; yr[y].i += r.interest; yr[y].p += r.principal; yr[y].b = r.balance; });
      out.appendChild(h('div', { class: 'lbl', text: 'Yearly summary', style: { margin: '12px 0 8px' } }));
      out.appendChild(tbl(['Year', 'Principal', 'Interest', 'Balance'], Object.keys(yr).map(function (y) { return [y, money(yr[y].p, 0), money(yr[y].i, 0), money(yr[y].b, 0)]; })));
      out.appendChild(h('div', { class: 'actions', style: { marginTop: '12px' } }, h('button', { class: 'btn', type: 'button', onclick: function () { ST.download(csv([['Month', 'Payment', 'Principal', 'Interest', 'Balance']].concat(s.rows.map(function (r) { return [r.n, r.payment.toFixed(2), r.principal.toFixed(2), r.interest.toFixed(2), r.balance.toFixed(2)]; }))), 'loan-schedule.csv', 'text/csv'); } }, ST.icon('download'), 'Download full schedule (CSV)')));
    }
    upd();
  });

  /* ====================== MORTGAGE ====================== */
  ST.register('mortgage-calculator', function (root) {
    var price = num('Home price', 350000, { prefix: '$', min: 0, oninput: upd }), down = num('Down payment', 70000, { prefix: '$', min: 0, oninput: upd });
    var rate = num('Interest rate (APR)', 6.5, { suffix: '%', min: 0, step: 0.01, oninput: upd }), yrs = ST.f.select({ label: 'Loan term', options: [[30, '30 years'], [25, '25 years'], [20, '20 years'], [15, '15 years'], [10, '10 years']], value: 30, oninput: upd });
    var tax = num('Property tax (per year)', 4200, { prefix: '$', min: 0, oninput: upd }), ins = num('Home insurance (per year)', 1500, { prefix: '$', min: 0, oninput: upd });
    var hoa = num('HOA fees (per month)', 0, { prefix: '$', min: 0, oninput: upd }), pmi = num('Mortgage insurance (per month)', 0, { prefix: '$', min: 0, oninput: upd, hint: 'Often required with a down payment under 20%. Ask your lender.' });
    var out = h('div'), cp = cur(upd);
    root.appendChild(two(panel('Home and loan', cp, price.el, down.el, rate.el, yrs.el, tax.el, ins.el, hoa.el, pmi.el, cloneDisc()), panel('Monthly payment', out), 'b'));
    function upd() {
      ST.clear(out); var P = price.val(), D = down.val() || 0, R = rate.val();
      if (!allOk(P, R) || P <= 0 || R < 0) return bad(out, 'Enter a home price above 0 and an interest rate of 0 or more.');
      if (D >= P) return bad(out, 'The down payment must be less than the home price.');
      var m = lib.mortgage({ price: P, down: D, rate: R, years: +yrs.val(), tax: tax.val() || 0, ins: ins.val() || 0, hoa: hoa.val() || 0, pmiMonthly: pmi.val() || 0 });
      out.appendChild(tiles(ST.stat('Total monthly payment', money(m.total), true), ST.stat('Loan amount', money(m.loan, 0)), ST.stat('Down payment', ST.pct(D / P * 100, 1)), ST.stat('Total interest', money(m.totalInterest, 0))));
      var parts = [['Principal & interest', m.pi], ['Property tax', m.tax], ['Home insurance', m.ins], ['HOA fees', m.hoa], ['Mortgage insurance', m.pmi]].filter(function (x) { return x[1] > 0; });
      parts.forEach(function (x) { out.appendChild(h('div', { style: { display: 'grid', gridTemplateColumns: '150px 1fr 90px', gap: '10px', alignItems: 'center', marginBottom: '8px', fontSize: '.9rem' } }, h('span', { text: x[0] }), h('div', { class: 'bar-h' }, h('i', { style: { width: (x[1] / m.total * 100) + '%' } })), h('b', { text: money(x[1]), style: { textAlign: 'right' } }))); });
      var yr = {}; m.schedule.forEach(function (r) { var y = Math.ceil(r.n / 12); yr[y] = yr[y] || { i: 0, p: 0, b: 0 }; yr[y].i += r.interest; yr[y].p += r.principal; yr[y].b = r.balance; });
      out.appendChild(h('div', { class: 'lbl', text: 'Balance by year', style: { margin: '14px 0 8px' } }));
      out.appendChild(tbl(['Year', 'Principal', 'Interest', 'Balance'], Object.keys(yr).map(function (y) { return [y, money(yr[y].p, 0), money(yr[y].i, 0), money(yr[y].b, 0)]; })));
    }
    upd();
  });

  /* ====================== CREDIT CARD ====================== */
  ST.register('credit-card-interest', function (root) {
    var bal = num('Card balance', 5000, { prefix: '$', min: 0, oninput: upd }), apr = num('Interest rate (APR)', 22.9, { suffix: '%', min: 0, step: 0.01, oninput: upd });
    var mode = ST.seg({ options: [['fixed', 'Fixed monthly payment'], ['min', 'Minimum payments only']], value: 'fixed', onchange: function () { paint(); upd(); } });
    var pay = num('Monthly payment', 200, { prefix: '$', min: 0, oninput: upd }), pct = num('Minimum is interest plus', 1, { suffix: '% of balance', min: 0, step: 0.1, oninput: upd }), floor = num('Minimum payment floor', 25, { prefix: '$', min: 0, oninput: upd });
    var fixedBox = h('div', null, pay.el), minBox = h('div', null, pct.el, floor.el);
    var out = h('div'), cp = cur(upd);
    function paint() { fixedBox.hidden = mode.val() !== 'fixed'; minBox.hidden = mode.val() !== 'min'; }
    root.appendChild(two(panel('Your card', cp, bal.el, apr.el, h('div', { class: 'field' }, h('span', { class: 'lbl', text: 'Payment plan' }), mode.el), fixedBox, minBox, cloneDisc()), panel('Results', out), 'b'));
    function upd() {
      ST.clear(out); var B = bal.val(), A = apr.val();
      if (!allOk(B, A) || B <= 0 || A < 0) return bad(out, 'Enter a balance above 0 and an interest rate of 0 or more.');
      var oneMonth = B * A / 1200;
      if (mode.val() === 'fixed') {
        var P = pay.val(); if (!allOk(P) || P <= 0) return bad(out, 'Enter a monthly payment above 0.');
        var r = lib.payoff(B, A, P);
        if (r.never) return bad(out, 'A payment of ' + money(P) + ' does not cover the ' + money(r.firstInterest) + ' of interest added each month, so the balance never goes down. Raise the payment.');
        out.appendChild(tiles(ST.stat('Time to pay off', ST.months(r.months), true), ST.stat('Total interest', money(r.interest)), ST.stat('Total paid', money(r.paid)), ST.stat('Interest in month 1', money(oneMonth))));
        var r2 = lib.payoff(B, A, P + 50);
        if (!r2.never) out.appendChild(ST.msg('ok', 'Adding just ' + money(50) + ' a month saves ' + money(r.interest - r2.interest) + ' in interest and ' + ST.months(r.months - r2.months) + ' of payments.'));
      } else {
        var m = lib.minPaymentPlan(B, A, pct.val() || 0, floor.val() || 0);
        out.appendChild(tiles(ST.stat('Time to pay off', ST.months(m.months), true), ST.stat('Total interest', money(m.interest)), ST.stat('Total paid', money(m.paid)), ST.stat('First payment', money(m.firstPayment))));
        if (m.capped) out.appendChild(ST.msg('err', 'At these settings the balance is not paid off within 100 years.'));
      }
      out.appendChild(ST.msg('ok', 'Your balance adds about ' + money(oneMonth) + ' of interest in the first month.'));
    }
    paint(); upd();
  });

  /* ====================== SAVINGS GOAL ====================== */
  ST.register('savings-goal', function (root) {
    var goal = num('Savings goal', 10000, { prefix: '$', min: 0, oninput: upd }), cur0 = num('Already saved', 1000, { prefix: '$', min: 0, oninput: upd });
    var rate = num('Interest rate (APY)', 4, { suffix: '%', min: 0, step: 0.01, oninput: upd, hint: 'Use 0 if you are not earning interest.' });
    var mode = ST.seg({ options: [['dep', 'How much to save each month'], ['time', 'How long it will take']], value: 'dep', onchange: function () { paint(); upd(); } });
    var yrs = num('Years to reach it', 2, { min: 0, oninput: upd }), mos = num('Extra months', 0, { min: 0, step: 1, oninput: upd }), dep = num('Monthly deposit', 300, { prefix: '$', min: 0, oninput: upd });
    var depBox = h('div', { class: 'grid2 keep' }, yrs.el, mos.el), timeBox = h('div', null, dep.el);
    var out = h('div'), cp = cur(upd);
    function paint() { depBox.hidden = mode.val() !== 'dep'; timeBox.hidden = mode.val() !== 'time'; }
    root.appendChild(two(panel('Your goal', cp, goal.el, cur0.el, rate.el, h('div', { class: 'field' }, h('span', { class: 'lbl', text: 'What do you want to find?' }), mode.el), depBox, timeBox, cloneDisc()), panel('Results', out), 'b'));
    function upd() {
      ST.clear(out); var G = goal.val(), C = cur0.val() || 0, R = rate.val() || 0;
      if (!allOk(G) || G <= 0) return bad(out, 'Enter a savings goal above 0.');
      if (C >= G) { out.appendChild(ST.msg('ok', 'You have already reached this goal.')); return; }
      if (mode.val() === 'dep') {
        var n = Math.round((yrs.val() || 0) * 12 + (mos.val() || 0)); if (n <= 0) return bad(out, 'Enter a time of at least 1 month.');
        var m = lib.monthlyForGoal(G, C, n, R), total = m * n;
        out.appendChild(tiles(ST.stat('Save each month', money(m), true), ST.stat('Total you deposit', money(total + C)), ST.stat('Interest earned', money(G - C - total)), ST.stat('Target date', dateIn(n))));
      } else {
        var D = dep.val(); if (!allOk(D) || D < 0) return bad(out, 'Enter a monthly deposit of 0 or more.');
        var mm = lib.monthsToGoal(G, C, D, R);
        if (!isFinite(mm)) return bad(out, 'With these numbers the goal is not reached within 100 years. Raise the deposit.');
        out.appendChild(tiles(ST.stat('Time to reach goal', ST.months(mm), true), ST.stat('Target date', dateIn(mm)), ST.stat('Total deposits', money(D * mm + C)), ST.stat('Interest earned', money(G - C - D * mm))));
        out.appendChild(ST.msg('ok', 'The last deposit may overshoot your goal slightly. Interest earned is approximate.'));
      }
    }
    paint(); upd();
  });

  /* ====================== INVESTMENT ====================== */
  ST.register('investment-calculator', function (root) {
    var ini = num('Starting amount', 5000, { prefix: '$', min: 0, oninput: upd }), mon = num('Monthly deposit', 250, { prefix: '$', min: 0, oninput: upd });
    var rate = num('Assumed annual return', 7, { suffix: '%', step: 0.1, oninput: upd, hint: 'Real returns vary and can be negative. Try several rates.' });
    var yrs = num('Years', 20, { min: 1, max: 80, step: 1, oninput: upd }), inc = num('Yearly increase in deposits (optional)', 0, { suffix: '%', min: 0, step: 0.5, oninput: upd });
    var comp = ST.f.select({ label: 'Compounding', options: [[12, 'Monthly'], [365, 'Daily'], [4, 'Quarterly'], [1, 'Yearly']], value: 12, oninput: upd });
    var out = h('div'), cp = cur(upd);
    root.appendChild(two(panel('Your plan', cp, ini.el, mon.el, h('div', { class: 'grid2 keep' }, rate.el, yrs.el), inc.el, comp.el, h('p', { class: 'note warn', text: 'This is an illustration using a steady rate you choose. Investments can lose value, and past returns do not predict future results. It ignores fees, taxes and inflation.' })), panel('Projected growth', out), 'b'));
    function upd() {
      ST.clear(out); var I = ini.val() || 0, M = mon.val() || 0, R = rate.val(), Y = Math.round(yrs.val());
      if (!allOk(R, Y) || Y < 1 || Y > 80 || I < 0 || M < 0) return bad(out, 'Enter a rate, and a number of years from 1 to 80. Amounts cannot be negative.');
      var r = lib.invest({ initial: I, monthly: M, rate: R, years: Y, compounding: +comp.val(), annualIncrease: inc.val() || 0 });
      out.appendChild(tiles(ST.stat('Value after ' + Y + ' years', money(r.final, 0), true), ST.stat('You put in', money(r.contributions, 0)), ST.stat('Growth', money(r.growth, 0)), ST.stat('Growth share', ST.pct(r.final ? r.growth / r.final * 100 : 0, 0))));
      var max = r.final || 1, w = 560, ht = 140, bw = w / r.rows.length, svg = '<svg viewBox="0 0 ' + w + ' ' + ht + '" style="width:100%;height:auto" role="img" aria-label="Chart of balance by year">';
      r.rows.forEach(function (x, i) { var hc = x.contributions / max * (ht - 10), hg = x.growth / max * (ht - 10); svg += '<rect x="' + (i * bw + 1) + '" y="' + (ht - hc) + '" width="' + (bw - 2) + '" height="' + hc + '" fill="var(--c-career)" opacity=".85"/><rect x="' + (i * bw + 1) + '" y="' + (ht - hc - hg) + '" width="' + (bw - 2) + '" height="' + Math.max(0, hg) + '" fill="var(--good)"/>'; });
      svg += '</svg>';
      out.appendChild(h('div', { html: svg, style: { margin: '6px 0 4px' } }));
      out.appendChild(h('div', { class: 'hint', text: 'Blue is money you put in. Green is growth.' }));
      out.appendChild(h('div', { style: { marginTop: '12px' } }, tbl(['Year', 'Contributed', 'Growth', 'Balance'], r.rows.map(function (x) { return [x.year, money(x.contributions, 0), money(x.growth, 0), money(x.balance, 0)]; }))));
    }
    upd();
  });

  /* ====================== PROFIT MARGIN ====================== */
  ST.register('profit-margin', function (root) {
    var mode = ST.seg({ options: [['calc', 'Find margin'], ['pm', 'Price for a target margin'], ['pk', 'Price for a target markup']], value: 'calc', onchange: function () { paint(); upd(); } });
    var cost = num('Cost (what it costs you)', 40, { prefix: '$', min: 0, oninput: upd }), price = num('Selling price', 100, { prefix: '$', min: 0, oninput: upd });
    var tm = num('Target margin', 40, { suffix: '%', min: 0, step: 0.1, oninput: upd }), tk = num('Target markup', 60, { suffix: '%', min: 0, step: 0.1, oninput: upd });
    var priceBox = h('div', null, price.el), tmBox = h('div', null, tm.el), tkBox = h('div', null, tk.el);
    var out = h('div'), cp = cur(upd);
    function paint() { priceBox.hidden = mode.val() !== 'calc'; tmBox.hidden = mode.val() !== 'pm'; tkBox.hidden = mode.val() !== 'pk'; }
    root.appendChild(two(panel('Numbers', cp, h('div', { class: 'field' }, h('span', { class: 'lbl', text: 'What do you want to find?' }), mode.el), cost.el, priceBox, tmBox, tkBox,
      h('p', { class: 'note', text: 'Margin is profit as a share of the selling price. Markup is profit as a share of cost. A 50% markup is a 33.3% margin.' })), panel('Results', out), 'b'));
    function upd() {
      ST.clear(out); var C = cost.val(), P;
      if (!allOk(C) || C < 0) return bad(out, 'Enter a cost of 0 or more.');
      if (mode.val() === 'calc') { P = price.val(); if (!allOk(P) || P < 0) return bad(out, 'Enter a selling price of 0 or more.'); }
      else if (mode.val() === 'pm') { var m = tm.val(); if (!allOk(m) || m < 0 || m >= 100) return bad(out, 'Enter a target margin from 0 to less than 100%.'); P = lib.priceForMargin(C, m); }
      else { var k = tk.val(); if (!allOk(k) || k < 0) return bad(out, 'Enter a target markup of 0 or more.'); P = lib.priceForMarkup(C, k); }
      var r = lib.margin(C, P);
      out.appendChild(tiles(ST.stat(mode.val() === 'calc' ? 'Profit margin' : 'Selling price', mode.val() === 'calc' ? ST.pct(r.margin) : money(P), true), ST.stat('Profit per item', money(r.profit)), ST.stat('Margin', ST.pct(r.margin)), ST.stat('Markup', ST.pct(r.markup))));
      if (r.profit < 0) out.appendChild(ST.msg('err', 'The selling price is below cost, so this sells at a loss.'));
    }
    paint(); upd();
  });

  /* ====================== DISCOUNT ====================== */
  ST.register('discount-calculator', function (root) {
    var mode = ST.seg({ options: [['off', 'Find the sale price'], ['pct', 'Find the discount %']], value: 'off', onchange: function () { paint(); upd(); } });
    var price = num('Original price', 80, { prefix: '$', min: 0, oninput: upd }), d1 = num('Discount', 25, { suffix: '%', min: 0, max: 100, step: 0.1, oninput: upd }), d2 = num('Extra discount (optional)', 0, { suffix: '%', min: 0, max: 100, step: 0.1, oninput: upd, hint: 'Applied after the first discount, such as "extra 10% off".' });
    var tax = num('Sales tax (optional)', 0, { suffix: '%', min: 0, step: 0.01, oninput: upd });
    var sale = num('Sale price', 60, { prefix: '$', min: 0, oninput: upd });
    var offBox = h('div', null, d1.el, d2.el, tax.el), pctBox = h('div', null, sale.el);
    var out = h('div'), cp = cur(upd);
    function paint() { offBox.hidden = mode.val() !== 'off'; pctBox.hidden = mode.val() !== 'pct'; }
    root.appendChild(two(panel('Numbers', cp, h('div', { class: 'field' }, h('span', { class: 'lbl', text: 'What do you want to find?' }), mode.el), price.el, offBox, pctBox), panel('Results', out), 'b'));
    function upd() {
      ST.clear(out); var P = price.val();
      if (!allOk(P) || P < 0) return bad(out, 'Enter an original price of 0 or more.');
      if (mode.val() === 'off') {
        var a = d1.val(), b = d2.val() || 0, t = tax.val() || 0;
        if (!allOk(a) || a < 0 || a > 100 || b < 0 || b > 100) return bad(out, 'Discounts must be between 0% and 100%.');
        var r = lib.discount(P, a, b, t);
        out.appendChild(tiles(ST.stat(t ? 'Total with tax' : 'You pay', money(t ? r.total : r.sale), true), ST.stat('You save', money(r.saved)), ST.stat('Total discount', ST.pct(r.effective)), ST.stat('Sale price', money(r.sale))));
        if (b) out.appendChild(ST.msg('ok', 'Two discounts of ' + a + '% and ' + b + '% combine to ' + ST.pct(r.effective) + ', not ' + ST.pct(a + b) + '.'));
      } else {
        var S = sale.val(); if (!allOk(S) || S < 0) return bad(out, 'Enter a sale price of 0 or more.');
        if (S > P) return bad(out, 'The sale price is higher than the original price, so there is no discount.');
        out.appendChild(tiles(ST.stat('Discount', ST.pct(P ? (P - S) / P * 100 : 0), true), ST.stat('You save', money(P - S))));
      }
    }
    paint(); upd();
  });

  /* ====================== TAX ESTIMATOR ====================== */
  ST.register('tax-estimator', function (root) {
    var year = ST.f.select({ label: 'Tax year', options: [[2026, '2026 (income earned in 2026, filed in 2027)'], [2025, '2025 (income earned in 2025, filed in 2026)']], value: 2025, oninput: upd });
    var status = ST.f.select({ label: 'Filing status', options: [['single', 'Single'], ['mfj', 'Married filing jointly'], ['hoh', 'Head of household']], oninput: upd });
    var inc = num('Total income for the year', 65000, { prefix: '$', min: 0, oninput: upd, hint: 'Wages and other taxable income before deductions.' });
    var adj = num('Adjustments to income (optional)', 0, { prefix: '$', min: 0, oninput: upd, hint: 'Examples: traditional 401(k), IRA, student loan interest.' });
    var std = ST.f.check({ label: 'Use the standard deduction', checked: true, oninput: upd }), itm = num('Itemized deductions', 0, { prefix: '$', min: 0, oninput: upd });
    var cr = num('Tax credits (optional)', 0, { prefix: '$', min: 0, oninput: upd, hint: 'Non-refundable credits that reduce your tax directly.' });
    var out = h('div');
    root.appendChild(two(panel('Your details',
      h('div', { class: 'field' }, h('span', { class: 'lbl', text: 'Jurisdiction' }), h('div', { class: 'chip on', text: 'United States: federal income tax', style: { alignSelf: 'flex-start' } })),
      year.el, status.el, inc.el, adj.el, std.el, itm.el, cr.el), panel('Estimate', out), 'b'));
    function upd() {
      ST.clear(out); itm.el.hidden = std.val();
      var I = inc.val(), A = adj.val() || 0, C = cr.val() || 0, Z = itm.val() || 0;
      if (!allOk(I) || I < 0 || A < 0 || C < 0 || Z < 0) return bad(out, 'Enter income of 0 or more. Other amounts cannot be negative.');
      var r = lib.usTax({ year: +year.val(), status: status.val(), income: I, adjustments: A, useStandard: std.val(), itemized: Z, credits: C });
      out.appendChild(h('div', { class: 'note', html: '<b>Basis:</b> United States federal income tax, tax year ' + year.val() + ', ' + ST.esc(status.input.options[status.input.selectedIndex].text) + '. Rates and standard deductions from IRS Rev. Proc. ' + (year.val() == 2026 ? '2025-32' : '2024-40') + '.' }));
      out.appendChild(tiles(ST.stat('Estimated federal tax', money(r.tax, 0), true), ST.stat('Effective rate', ST.pct(r.effective, 1)), ST.stat('Marginal rate', ST.pct(r.marginal * 100, 0)), ST.stat('Taxable income', money(r.taxable, 0))));
      out.appendChild(h('div', { class: 'lbl', text: 'How it is calculated', style: { margin: '6px 0 8px' } }));
      out.appendChild(tbl(['Rate', 'Income in this band', 'Tax'], r.rows.map(function (x) { return [ST.pct(x.rate * 100, 0), money(x.amount, 0), money(x.tax, 0)]; })));
      out.appendChild(h('p', { class: 'hint', style: { marginTop: '8px' }, text: 'Income ' + money(I, 0) + ' minus adjustments ' + money(A, 0) + ' minus ' + (std.val() ? 'standard deduction ' : 'itemized deductions ') + money(r.deduction, 0) + ' = taxable income ' + money(r.taxable, 0) + '.' }));
      out.appendChild(h('p', { class: 'note warn', text: 'Rough estimate only. It does not include state or local tax, Social Security and Medicare tax, self-employment tax, capital gains rates, the alternative minimum tax, additional standard deductions for age or blindness, or most credits and deductions. Married filing separately is not covered. Check IRS.gov or ask a tax professional before relying on any figure.' }));
    }
    upd();
  });

  /* ====================== DEBT PAYOFF ====================== */
  ST.register('debt-calculator', function (root) {
    var debts = ST.load('st:debts', [{ name: 'Credit card', balance: 4500, apr: 22.9, min: 120 }, { name: 'Car loan', balance: 9000, apr: 6.5, min: 250 }, { name: 'Store card', balance: 1200, apr: 26, min: 40 }]);
    var extra = num('Extra monthly payment', 150, { prefix: '$', min: 0, oninput: upd, hint: 'On top of all minimum payments.' });
    var list = h('div'), out = h('div'), cp = cur(upd);
    function rowsUI() {
      ST.clear(list);
      debts.forEach(function (d, i) {
        var nm = ST.f.text({ label: i ? '' : 'Name', value: d.name, oninput: function () { d.name = nm.val(); upd(); } }), b = num(i ? '' : 'Balance', d.balance, { min: 0, oninput: function () { d.balance = b.val(); upd(); } });
        var a = num(i ? '' : 'APR %', d.apr, { min: 0, step: 0.01, oninput: function () { d.apr = a.val(); upd(); } }), m = num(i ? '' : 'Minimum', d.min, { min: 0, oninput: function () { d.min = m.val(); upd(); } });
        list.appendChild(h('div', { style: { display: 'grid', gridTemplateColumns: 'minmax(0,1.4fr) repeat(3,minmax(0,1fr)) 40px', gap: '8px', alignItems: 'end' } }, nm.el, b.el, a.el, m.el,
          h('button', { class: 'mini', type: 'button', 'aria-label': 'Remove ' + d.name, style: { marginBottom: '14px', width: '40px', height: '44px' }, onclick: function () { debts.splice(i, 1); rowsUI(); upd(); } }, ST.icon('trash-2'))));
      });
    }
    root.appendChild(two(panel('Your debts', cp, list, h('div', { class: 'actions', style: { marginBottom: '14px' } }, h('button', { class: 'btn sm', type: 'button', onclick: function () { debts.push({ name: 'Debt ' + (debts.length + 1), balance: 1000, apr: 15, min: 40 }); rowsUI(); upd(); } }, ST.icon('plus'), 'Add a debt')), extra.el, h('p', { class: 'hint', text: 'Your list is saved in this browser only.' }), cloneDisc()), panel('Payoff plan', out), 'a'));
    function upd() {
      ST.clear(out); ST.save('st:debts', debts);
      var clean = debts.map(function (d) { return { name: d.name || 'Debt', balance: +d.balance, apr: +d.apr, min: +d.min }; });
      var E = extra.val() || 0;
      if (!clean.length) return bad(out, 'Add at least one debt.');
      if (clean.some(function (d) { return !isFinite(d.balance) || !isFinite(d.apr) || !isFinite(d.min) || d.balance <= 0 || d.apr < 0 || d.min < 0; }) || E < 0) return bad(out, 'Every debt needs a balance above 0, an APR of 0 or more, and a minimum payment of 0 or more.');
      var av = lib.debtPlan(clean, E, 'avalanche'), sn = lib.debtPlan(clean, E, 'snowball');
      if (av.stuck && sn.stuck) return bad(out, 'With these payments the debts are not paid off within 100 years. Raise the minimums or the extra payment.');
      var best = (av.totalInterest <= sn.totalInterest) ? 'avalanche' : 'snowball';
      function card(label, r, note, on) {
        return h('div', { class: 'stat' + (on ? ' hero' : ''), style: { marginBottom: '10px' } }, h('small', { text: label }), h('b', { text: r.stuck ? 'Not paid off' : ST.months(r.months) }),
          h('small', { text: r.stuck ? '' : 'Debt free by ' + dateIn(r.months) + '. Interest ' + money(r.totalInterest) }), h('small', { text: note }));
      }
      out.appendChild(h('div', { class: 'grid2' }, card('Avalanche (highest rate first)', av, 'Usually the cheapest.', best === 'avalanche'), card('Snowball (smallest balance first)', sn, 'Quick wins keep you motivated.', best === 'snowball')));
      if (!av.stuck && !sn.stuck) out.appendChild(ST.msg('ok', best === 'avalanche' ? (sn.totalInterest - av.totalInterest > 0.5 ? 'Avalanche saves ' + money(sn.totalInterest - av.totalInterest) + ' in interest compared with snowball.' : 'Both methods cost about the same here.') : 'Snowball is cheaper here by ' + money(av.totalInterest - sn.totalInterest) + '.'));
      var plan = best === 'avalanche' ? av : sn;
      out.appendChild(h('div', { class: 'lbl', text: 'Payoff order (' + best + ')', style: { margin: '12px 0 8px' } }));
      out.appendChild(tbl(['Debt', 'Paid off in', 'Month'], plan.order.map(function (o, i) { return [(i + 1) + '. ' + o.name, ST.months(o.month), dateIn(o.month)]; })));
      var noExtra = lib.debtPlan(clean, 0, 'avalanche');
      if (E > 0 && !noExtra.stuck) out.appendChild(ST.msg('ok', 'Your extra ' + money(E) + ' a month saves about ' + money(noExtra.totalInterest - plan.totalInterest) + ' in interest and ' + ST.months(noExtra.months - plan.months) + ' compared with paying only the minimums.'));
    }
    rowsUI(); upd();
  });

  /* ====================== BUDGET PLANNER ====================== */
  ST.register('budget-planner', function (root) {
    var DEFAULT = { income: [{ name: 'Salary', v: 3200 }, { name: 'Other income', v: 0 }], exp: [
      { name: 'Rent or mortgage', v: 1000, t: 'n' }, { name: 'Utilities', v: 150, t: 'n' }, { name: 'Groceries', v: 400, t: 'n' }, { name: 'Transport', v: 200, t: 'n' }, { name: 'Insurance', v: 100, t: 'n' },
      { name: 'Debt payments', v: 150, t: 'n' }, { name: 'Dining out', v: 120, t: 'w' }, { name: 'Entertainment', v: 80, t: 'w' }, { name: 'Shopping', v: 100, t: 'w' }, { name: 'Savings', v: 300, t: 's' }] };
    var data = ST.load('st:budget', DEFAULT);
    var incBox = h('div'), expBox = h('div'), out = h('div'), cp = cur(upd);
    function rows(box, arr, typed) {
      ST.clear(box);
      arr.forEach(function (r, i) {
        var nm = ST.f.text({ value: r.name, oninput: function () { r.name = nm.val(); upd(); } }), v = num('', r.v, { prefix: '$', min: 0, oninput: function () { r.v = v.val() || 0; upd(); } });
        var cells = [nm.el, v.el];
        if (typed) { var t = ST.f.select({ options: [['n', 'Need'], ['w', 'Want'], ['s', 'Saving']], value: r.t, oninput: function () { r.t = t.val(); upd(); } }); cells.push(t.el); }
        cells.push(h('button', { class: 'mini', type: 'button', 'aria-label': 'Remove ' + r.name, style: { marginBottom: '14px', width: '40px', height: '44px' }, onclick: function () { arr.splice(i, 1); rows(box, arr, typed); upd(); } }, ST.icon('trash-2')));
        box.appendChild(h('div', { style: { display: 'grid', gridTemplateColumns: typed ? 'minmax(0,1.5fr) minmax(0,1fr) minmax(0,.9fr) 40px' : 'minmax(0,1.5fr) minmax(0,1fr) 40px', gap: '8px' } }, cells));
      });
    }
    function addBtn(label, fn) { return h('button', { class: 'btn sm', type: 'button', onclick: fn }, ST.icon('plus'), label); }
    root.appendChild(two(h('div', null, panel('Monthly income', cp, incBox, addBtn('Add income', function () { data.income.push({ name: 'Income', v: 0 }); rows(incBox, data.income, false); upd(); })),
      panel('Monthly spending', expBox, addBtn('Add expense', function () { data.exp.push({ name: 'Expense', v: 0, t: 'w' }); rows(expBox, data.exp, true); upd(); }),
        h('div', { class: 'actions', style: { marginTop: '14px' } }, h('button', { class: 'btn sm danger', type: 'button', onclick: function () { data = JSON.parse(JSON.stringify(DEFAULT)); rows(incBox, data.income, false); rows(expBox, data.exp, true); upd(); } }, 'Reset to example'))),
      h('p', { class: 'hint', text: 'Saved in this browser only.' })), panel('Summary', out), 'a'));
    function sum(a) { return a.reduce(function (s, x) { return s + (isFinite(x.v) ? +x.v : 0); }, 0); }
    function upd() {
      ST.clear(out); ST.save('st:budget', data);
      var inc = sum(data.income), exp = sum(data.exp), left = inc - exp;
      out.appendChild(tiles(ST.stat(left >= 0 ? 'Left over each month' : 'Over budget by', money(Math.abs(left)), true), ST.stat('Income', money(inc)), ST.stat('Spending', money(exp)), ST.stat('Savings rate', ST.pct(inc ? (sum(data.exp.filter(function (x) { return x.t === 's'; })) + Math.max(0, left)) / inc * 100 : 0, 0))));
      if (left < 0) out.appendChild(ST.msg('err', 'You are planning to spend more than you earn. Look at the biggest wants first.'));
      var sorted = data.exp.slice().sort(function (a, b) { return b.v - a.v; });
      out.appendChild(h('div', { class: 'lbl', text: 'Where the money goes', style: { margin: '8px 0' } }));
      sorted.filter(function (x) { return x.v > 0; }).forEach(function (x) { out.appendChild(h('div', { style: { display: 'grid', gridTemplateColumns: '120px 1fr 80px', gap: '10px', alignItems: 'center', marginBottom: '7px', fontSize: '.88rem' } }, h('span', { text: x.name, style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }), h('div', { class: 'bar-h' }, h('i', { style: { width: (exp ? x.v / sorted[0].v * 100 : 0) + '%' } })), h('b', { text: money(x.v, 0), style: { textAlign: 'right' } }))); });
      var n = sum(data.exp.filter(function (x) { return x.t === 'n'; })), w = sum(data.exp.filter(function (x) { return x.t === 'w'; })), s = sum(data.exp.filter(function (x) { return x.t === 's'; })) + Math.max(0, left);
      out.appendChild(h('div', { class: 'lbl', text: 'Compared with the 50/30/20 guideline', style: { margin: '16px 0 8px' } }));
      out.appendChild(tbl(['', 'Yours', 'Guideline'], [['Needs', ST.pct(inc ? n / inc * 100 : 0, 0), '50%'], ['Wants', ST.pct(inc ? w / inc * 100 : 0, 0), '30%'], ['Savings & debt paydown', ST.pct(inc ? s / inc * 100 : 0, 0), '20%']]));
      out.appendChild(h('p', { class: 'hint', style: { marginTop: '8px' }, text: 'The 50/30/20 rule is a common rule of thumb, not a requirement. Your own situation may differ.' }));
      out.appendChild(h('div', { class: 'actions', style: { marginTop: '10px' } }, h('button', { class: 'btn', type: 'button', onclick: function () { ST.download(csv([['Type', 'Item', 'Monthly amount']].concat(data.income.map(function (x) { return ['Income', x.name, x.v]; }), data.exp.map(function (x) { return ['Expense', x.name, x.v]; }))), 'budget.csv', 'text/csv'); } }, ST.icon('download'), 'Download CSV')));
    }
    rows(incBox, data.income, false); rows(expBox, data.exp, true); upd();
  });
})();
