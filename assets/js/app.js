/* KINETIC — form validation + submission. No fake success. */
(function () {
  'use strict';

  var FORM_ID   = 'reserve-form';
  var fields    = ['name', 'school', 'class', 'phone'];
  var errIds    = { name: 'err-name', school: 'err-school', class: 'err-class', phone: 'err-phone' };

  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function $(id, root)   { return (root || document).getElementById(id); }

  /* Phone: Bangladesh mobile pattern */
  function cleanPhone(v) { return v.replace(/[\s\-]/g, ''); }
  function validPhone(v) {
    var n = cleanPhone(v);
    return /^(\+?880|0)?1[3-9]\d{8}$/.test(n);
  }

  function showErr(id, msg) {
    var el = $(id);
    if (!el) return;
    el.textContent = msg || '';
    el.style.display = msg ? 'inline' : 'none';
  }

  function validate() {
    var ok = true, first = null;
    function fail(field, msg) { showErr(errIds[field], msg); ok = false; if (!first) first = field; }
    function pass(field) { showErr(errIds[field], ''); }

    var f = $(FORM_ID);
    f.name.value.trim()              ? pass('name')             : fail('name', 'পূর্ণ নাম লিখুন।');
    f.school.value.trim()            ? pass('school')           : fail('school', 'স্কুলের নাম লিখুন।');
    f.class.value                    ? pass('class')            : fail('class', 'ক্লাস বেছে নিন।');
    if (!f.phone.value.trim())        fail('phone', 'ফোন নম্বর দিন।');
    else if (!validPhone(f.phone))    fail('phone', 'সঠিক মোবাইল নম্বর দিন, যেমন 01XXXXXXXXX');
    else                              pass('phone');

    if (first && !ok) $(errIds[first]).focus();
    return ok;
  }

  var form = $(FORM_ID);
  if (!form) return;

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var status = $('form-status');
    if (!validate()) {
      status.textContent = 'দয়া করে সব তথ্য সঠিকভাবে পূরণ করুন।'  ;
      status.className = 'form-status show err';
      return;
    }

    if (!KINETIC.registrationEndpoint) {
      status.textContent = 'Registration এখনো সংযুক্ত নয়। কোনো তথ্য পাঠানো হবে না।';
      status.className = 'form-status show info';
      return;
    }

    var btn     = $('submit-btn');
    btn.disabled = true;
    btn.textContent = 'Sending…';
    status.textContent = '';
    status.className = 'form-status';

    var data = {
      name: form.name.value.trim(),
      school: form.school.value.trim(),
      class:  form.class.value,
      phone:  cleanPhone(form.phone.value),
      ts:     new Date().toISOString()
    };

    fetch(KINETIC.registrationEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    })
    .then(function (res) {
      if (!res.ok) throw new Error(res.status);
      form.reset();
      status.textContent = "You're on the list. Access open হলে আমরা contact করবো।";
      status.className   = 'form-status show ok';
    })
    .catch(function () {
      status.textContent = 'প্রতিষ্ঠানে তথ্য পৌঁছায়নি। আবার চেষ্টা করুন।';
      status.className   = 'form-status show err';
    })
    .finally(function () {
      btn.disabled = false;
      btn.textContent = 'Reserve Early Access';
    });
  });

  /* Mobile menu */
  var toggle = document.querySelector('.menu-toggle');
  var menu   = document.getElementById('menu');
  if (toggle && menu) {
    toggle.addEventListener('click', function () {
      var open = menu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
    });
    $$('.nav-menu a').forEach(function (a) {
      a.addEventListener('click', function () {
        menu.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }
})();
