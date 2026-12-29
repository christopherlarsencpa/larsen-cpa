/* Enquiry form on the Google Ads landing pages.

   Same submission path, bot checks and Google Ads conversion as the form on
   contact.html, which keeps its own inline copy. If the endpoint, the bot
   checks or the conversion label change there, change them here too.
   The form posts only fields the endpoint already accepts. */
(function () {
  var form = document.getElementById('contact-form');
  if (!form) return;
  var status = form.querySelector('.form-status');
  var btn = form.querySelector('button[type="submit"]');

  /* Bot gate, two checks that need no third-party service and no paid plan:
     (1) the hidden "website" field above must stay empty, and
     (2) the form must not be submitted within MIN_FILL_MS of the page loading.
         A person cannot type a name, an address and a message that fast; a
         scripted POST fires immediately. The load timestamp is posted as
         form_ts so the endpoint can repeat the same check server-side. */
  var loadedAt = Date.now();
  var MIN_FILL_MS = 3000;
  var tsField = document.getElementById('form_ts');
  if (tsField) tsField.value = String(loadedAt);

  /* (3) Content check on the Name field. The October 2026 spam put links and
         long digit strings in the name (e.g. "...https://xtimex.buzz/..." and
         "NAERTERHTE1893966NEWETREWT"). No real name contains a URL or five
         digits in a row, so such a submission is treated like a filled
         honeypot: the bot sees the normal confirmation and nothing is sent.
     Note: the endpoint accepts only the fields this form already sends. Do
     not add a new form field without adding it to the endpoint's allow-list. */
  var SPAM_NAME = /(https?:|:\/\/|www\.|\.buzz\b|\d{5,})/i;

  /* Hidden sink: the POST happens in this frame, so the visitor stays put and
     no cross-origin response has to be read. */
  var sink = document.createElement('iframe');
  sink.name = 'contact-sink';
  sink.setAttribute('aria-hidden', 'true');
  sink.style.cssText = 'display:none;width:0;height:0;border:0';
  document.body.appendChild(sink);
  form.setAttribute('target', 'contact-sink');

  var done = false;

  /* Google Ads conversion: a submitted website enquiry is the conversion.
     Conversion label from the Ads conversion action "Submit lead form" in
     account 184-117-9990 (conversion ID AW-18481052703), read from Google Ads
     Tag setup: send_to 'AW-18481052703/x9LkCLKnq5kdEJ_4uexE'. It fires only on
     the success path (goThanks), guarded by `done` so it cannot fire twice for
     one submission, and never on the failure path (notSent). */
  var CONVERSION_LABEL = 'x9LkCLKnq5kdEJ_4uexE';
  function fireConversion(next) {
    if (!CONVERSION_LABEL || typeof window.gtag !== 'function') { next(); return; }
    var moved = false;
    var go = function () { if (moved) return; moved = true; next(); };
    window.gtag('event', 'conversion', {
      send_to: 'AW-18481052703/' + CONVERSION_LABEL,
      event_callback: go
    });
    setTimeout(go, 900);
  }

  function goThanks() {
    if (done) return;
    done = true;
    fireConversion(function () { window.location.href = 'thanks.html'; });
  }
  /* Filtered (bot) submission: show the normal confirmation so the bot learns
     nothing, but send nothing and do NOT fire the Ads conversion, so caught
     spam is never counted as a lead. */
  function fakeThanks() {
    if (done) return;
    done = true;
    window.location.href = 'thanks.html';
  }
  /* Last resort only. Shown if, and only if, the endpoint never answers at
     all (the frame never loads); the normal result is the confirmation page. */
  function notSent() {
    if (done) return;
    done = true;
    if (btn) {
      btn.disabled = false;
      btn.setAttribute('aria-busy', 'false');
      btn.textContent = 'Send Message';
    }
    if (status) {
      status.className = 'form-status bad';
      status.innerHTML = '<strong>Your message was not sent.</strong> Please email ' +
        '<a href="mailto:connect@larsen-cpa.com">connect@larsen-cpa.com</a> ' +
        'directly so your enquiry is not missed. Your details are still in the form above.';
      status.hidden = false;
    }
  }

  form.addEventListener('submit', function (ev) {
    var hp = form.querySelector('input[name="website"]');
    var nm = form.querySelector('input[name="name"]');
    if ((hp && hp.value) || (nm && SPAM_NAME.test(nm.value))) {
      /* Honeypot filled or spam name: a bot. Show the normal confirmation,
         send nothing, record no conversion. */
      ev.preventDefault();
      fakeThanks();
      return;
    }
    if (Date.now() - loadedAt < MIN_FILL_MS) {
      ev.preventDefault();
      if (btn) {
        btn.disabled = false;
        btn.setAttribute('aria-busy', 'false');
        btn.textContent = 'Send Message';
      }
      if (status) {
        status.className = 'form-status bad';
        status.textContent = 'Please take a moment to complete the form, then send again.';
        status.hidden = false;
      }
      return;
    }
    if (tsField) tsField.value = String(loadedAt);
    if (btn) {
      btn.disabled = true;
      btn.setAttribute('aria-busy', 'true');
      btn.textContent = 'Sending Message';
    }
    if (status) {
      status.className = 'form-status';
      status.innerHTML = 'Sending your message&hellip;';
      status.hidden = false;
    }
    /* The frame's load event fires once the endpoint has answered; the enquiry
       has been handed over by then, so show the confirmation page. The long
       timer is the last resort, only if that event never arrives. */
    sink.addEventListener('load', goThanks, { once: true });
    setTimeout(notSent, 12000);
  });
})();
