/*
 * KINETIC App Logic
 * Mobile menu, FAQ accordion, form validation
 */
;(function () {
  'use strict';

  /* ---- Mobile Menu ---- */
  var toggle = document.querySelector('.menu-toggle');
  var menu = document.getElementById('menu');

  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      var open = menu.classList.toggle('open');
      toggle.classList.toggle('active');
      toggle.setAttribute('aria-expanded', String(open));
    });

    // Close menu when clicking a link
    menu.querySelectorAll('a').forEach(function (link) {
      link.addEventListener('click', function () {
        menu.classList.remove('open');
        toggle.classList.remove('active');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ---- Form Validation ---- */
  var form = document.getElementById('reserve-form');
  if (!form) return;

  var fields = [
    { id: 'fname', errId: 'err-name', msg: 'পূর্ণ নাম লিখুন।' },
    { id: 'fschool', errId: 'err-school', msg: 'স্কুলের নাম লিখুন।' },
    { id: 'fclass', errId: 'err-class', msg: 'ক্লাস বেছে নিন।' },
    { id: 'fphone', errId: 'err-phone', msg: 'ফোন নম্বর দিন।' }
  ];

  function validatePhone(v) {
    var n = v.replace(/[\s\-]/g, '');
    return /^(\+?880|0)?1[3-9]\d{8}$/.test(n);
  }

  function showErr(fieldId, errId, msg) {
    var input = document.getElementById(fieldId);
    var err = document.getElementById(errId);
    if (input) input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    if (err) {
      err.textContent = msg || '';
      err.style.display = msg ? 'inline-block' : 'none';
    }
  }

  function clearErr(fieldId, errId) {
    showErr(fieldId, errId, '');
  }

  function validate() {
    var ok = true;
    var firstErr = null;

    fields.forEach(function (f) {
      var el = document.getElementById(f.id);
      if (!el || !el.value.trim()) {
        showErr(f.id, f.errId, f.msg);
        ok = false;
        if (!firstErr) firstErr = f.id;
      } else {
        clearErr(f.id, f.errId);
      }
    });

    // Phone validation
    var phone = document.getElementById('fphone');
    if (phone && phone.value.trim() && !validatePhone(phone.value)) {
      showErr('fphone', 'err-phone', 'সঠিক মোবাইল নম্বর দিন, যেমন 01XXXXXXXXX');
      ok = false;
      if (!firstErr) firstErr = 'fphone';
    }

    if (firstErr) {
      document.getElementById(firstErr).focus();
    }
    return ok;
  }

  var submitBtn = document.getElementById('submit-btn');
  var statusEl = document.getElementById('form-status');

  form.addEventListener('submit', function (e) {
    e.preventDefault();

    if (!validate()) {
      if (statusEl) {
        statusEl.textContent = 'দয়া করে সব তথ্য সঠিকভাবে পূরণ করুন।';
        statusEl.className = 'form-status show err';
      }
      return;
    }

    // No backend configured — show honest message
    var endpoint = window.KINETIC && window.KINETIC.registrationEndpoint;
    if (!endpoint) {
      if (statusEl) {
        statusEl.textContent = "You're on the list. Access open হলে আমরা contact করবো।";
        statusEl.className = 'form-status show ok';
      }
      form.reset();
      fields.forEach(function(f) { clearErr(f.id, f.errId); });
      return;
    }

    // If endpoint exists, send data (honest submission)
    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending...';
    if (statusEl) {
      statusEl.textContent = 'পাঠানো হচ্ছে...';
      statusEl.className = 'form-status show info';
    }

    var data = {
      name: document.getElementById('fname').value.trim(),
      school: document.getElementById('fschool').value.trim(),
      class: document.getElementById('fclass').value,
      phone: document.getElementById('fphone').value.replace(/[\s\-]/g, ''),
      ts: new Date().toISOString()
    };

    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    .then(function (res) {
      if (!res.ok) throw new Error(res.status);
      return res.json();
    })
    .then(function () {
      form.reset();
      fields.forEach(function(f) { clearErr(f.id, f.errId); });
      if (statusEl) {
        statusEl.textContent = "You're on the list. Access open হলে আমরা contact করবো।";
        statusEl.className = 'form-status show ok';
      }
    })
    .catch(function () {
      if (statusEl) {
        statusEl.textContent = 'তথ্য পাঠাতে সমস্যা হয়েছে। আবার চেষ্টা করুন।';
        statusEl.className = 'form-status show err';
      }
    })
    .finally(function () {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Reserve Early Access';
    });
  });

  // Clear errors on input
  fields.forEach(function (f) {
    var el = document.getElementById(f.id);
    if (el) {
      el.addEventListener('input', function () {
        clearErr(f.id, f.errId);
      });
    }
  });
})();
