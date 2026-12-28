/* Operation Jericho KISS + Intake forms. Posts JSON to window.OJ_CRM_WEBHOOK_URL. */
(function (window, document) {
  "use strict";

  var KISS_BRANCHES = [
    "Army", "Navy", "Air Force", "Marine Corps", "Coast Guard", "Space Force",
    "Not applicable", "Prefer not to answer"
  ];
  var KISS_NEEDS = [
    { letter: "A", label: "Food" },
    { letter: "B", label: "Housing or utilities" },
    { letter: "C", label: "Job or money" },
    { letter: "D", label: "Transportation" },
    { letter: "E", label: "Health care or VA benefits" },
    { letter: "F", label: "Mental health, PTSD, or crisis support" },
    { letter: "G", label: "Fellowship and faith (Warrior Church)" },
    { letter: "H", label: "Fitness and training" },
    { letter: "I", label: "Family support" },
    { letter: "J", label: "Not sure - I just need to talk to someone" }
  ];
  var INTAKE_NEEDS = [
    "Food assistance", "Fuel card", "Housing or utility assistance", "Transportation",
    "Employment or job training", "Health care or benefits referrals",
    "Mental health or suicide-prevention resources",
    "Warrior Church fellowship and community connection",
    "Artesian Lakes spiritual support or retreats",
    "Trident Training Systems physical fitness and wellness",
    "Condition 1 Brazilian Jiu-Jitsu or MMA training",
    "Training equipment or uniforms", "Nutrition education", "Court or legal help",
    "Other", "No help needed right now"
  ];
  var BARRIERS = [
    "Program costs", "Transportation", "Work or family schedule", "Physical limitations",
    "Lack of equipment", "Distance", "Not enough information", "Nothing", "Other"
  ];

  var THANK_YOU = "Thank you. Someone from Operation Jericho will reach out to you.";
  var CRISIS_LINE = "If you are in crisis right now, call 988 and press 1, or text 838255 (Veterans Crisis Line).";
  var UNCONFIGURED = "This form is being connected to the Operation Jericho tracker. Please email us now and our team will follow up.";
  var CONTACT_REQUIRED = "Please add your name and a phone number or email so our team can reach you.";
  var CRISIS_CALL_LABEL = "Crisis Call / Who, What, Where, When, and Why";
  var CRISIS_CALL_PLACEHOLDER = "Who, What, Where, When, and Why";

  function qsFrom(fallback) {
    try {
      var value = new URLSearchParams(window.location.search).get("from");
      if (value && String(value).trim()) return String(value).trim().slice(0, 80);
    } catch (err) {}
    return fallback;
  }

  function webhookUrl() {
    return String(window.OJ_CRM_WEBHOOK_URL || "").trim();
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        if (key === "className") node.className = attrs[key];
        else if (key === "text") node.textContent = attrs[key];
        else if (key === "html") node.innerHTML = attrs[key];
        else if (attrs[key] !== undefined && attrs[key] !== null) node.setAttribute(key, attrs[key]);
      });
    }
    (children || []).forEach(function (child) {
      if (child) node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
    });
    return node;
  }

  function honeypot() {
    var wrap = el("div", { className: "oj-hp", "aria-hidden": "true" });
    var label = el("label", { text: "Website" });
    var input = el("input", {
      type: "text",
      name: "website",
      tabindex: "-1",
      autocomplete: "off"
    });
    label.appendChild(input);
    wrap.appendChild(label);
    return wrap;
  }

  function honeypotValue(form) {
    var input = form.querySelector('input[name="website"]');
    return input ? String(input.value || "") : "";
  }

  function setInvalid(block, on) {
    if (!block) return;
    block.classList.toggle("is-invalid", !!on);
  }

  function selectedSingle(group) {
    var btn = group.querySelector('.oj-pill[aria-pressed="true"]');
    return btn ? btn.getAttribute("data-value") : "";
  }

  function selectedMulti(group) {
    return Array.prototype.map.call(
      group.querySelectorAll('.oj-pill[aria-pressed="true"]'),
      function (btn) { return btn.getAttribute("data-value"); }
    );
  }

  function makePills(options, multi, yesNo) {
    var group = el("div", {
      className: yesNo ? "oj-pills oj-yesno" : "oj-pills",
      role: multi ? "group" : "radiogroup"
    });
    options.forEach(function (opt) {
      var value = typeof opt === "string" ? opt : opt.label;
      var letter = typeof opt === "string" ? "" : opt.letter;
      var btn = el("button", {
        type: "button",
        className: "oj-pill",
        "data-value": value,
        "aria-pressed": "false"
      });
      if (letter) btn.appendChild(el("span", { className: "oj-letter", text: letter, "aria-hidden": "true" }));
      btn.appendChild(document.createTextNode(value));
      btn.addEventListener("click", function () {
        if (multi) {
          var on = btn.getAttribute("aria-pressed") === "true";
          btn.setAttribute("aria-pressed", on ? "false" : "true");
          btn.classList.toggle("is-on", !on);
        } else {
          Array.prototype.forEach.call(group.querySelectorAll(".oj-pill"), function (other) {
            other.setAttribute("aria-pressed", "false");
            other.classList.remove("is-on");
          });
          btn.setAttribute("aria-pressed", "true");
          btn.classList.add("is-on");
        }
        var question = group.closest(".oj-question") || group.closest(".oj-field");
        setInvalid(question, false);
        if (typeof group._onChange === "function") group._onChange(selectedSingle(group), selectedMulti(group));
      });
      group.appendChild(btn);
    });
    return group;
  }

  function questionBlock(labelText, required, hint) {
    var block = el("div", { className: "oj-question oj-field" });
    var label = el("p", { className: "oj-q-label" });
    label.appendChild(document.createTextNode(labelText));
    if (required) label.appendChild(el("span", { className: "req", text: " *", "aria-hidden": "true" }));
    block.appendChild(label);
    if (hint) block.appendChild(el("p", { className: "oj-hint", text: hint }));
    block.appendChild(el("p", { className: "oj-error", text: "Please tap an answer." }));
    return block;
  }

  function textField(id, name, labelText, type, required, autocomplete, placeholder) {
    var field = el("div", { className: "oj-field" });
    var label = el("label", { for: id });
    label.appendChild(document.createTextNode(labelText));
    if (required) label.appendChild(el("span", { className: "req", text: " *", "aria-hidden": "true" }));
    var input = el("input", {
      id: id,
      name: name,
      type: type || "text",
      autocomplete: autocomplete || "on"
    });
    if (placeholder) input.setAttribute("placeholder", placeholder);
    if (required) input.required = true;
    field.appendChild(label);
    field.appendChild(input);
    field.appendChild(el("p", {
      className: "oj-error",
      text: required ? CONTACT_REQUIRED : "Please fill in this field."
    }));
    input.addEventListener("input", function () { setInvalid(field, false); });
    return field;
  }

  function textareaField(id, name, labelText, placeholder, hint) {
    var field = el("div", { className: "oj-field" });
    var label = el("label", { for: id, text: labelText });
    var input = el("textarea", {
      id: id,
      name: name,
      rows: "4",
      placeholder: placeholder || ""
    });
    field.appendChild(label);
    if (hint) field.appendChild(el("p", { className: "oj-hint", text: hint }));
    field.appendChild(input);
    input.addEventListener("input", function () { setInvalid(field, false); });
    return field;
  }

  function fieldValue(form, name) {
    var input = form.querySelector('[name="' + name + '"]');
    return input ? String(input.value || "").trim() : "";
  }

  function markContactInvalid(nameField, contactFields, name, hasContact) {
    setInvalid(nameField, !name);
    (contactFields || []).forEach(function (field) {
      setInvalid(field, !hasContact);
    });
  }

  function focusContactProblem(nameInput, contactInput, name, hasContact) {
    var target = !name ? nameInput : (!hasContact ? contactInput : null);
    if (target && typeof target.focus === "function") target.focus();
  }

  function statusBox() {
    return el("div", { className: "oj-status", hidden: "hidden", role: "status" });
  }

  function showStatus(box, kind, html) {
    box.hidden = false;
    box.className = "oj-status " + kind;
    box.innerHTML = html;
  }

  function thankYouHtml() {
    return THANK_YOU + '<p class="oj-crisis-note">' + CRISIS_LINE + "</p>";
  }

  function unconfiguredHtml() {
    return UNCONFIGURED +
      ' <a href="mailto:joelray@opjericho.org">mailto:joelray@opjericho.org</a>';
  }

  function postPayload(payload) {
    var url = webhookUrl();
    if (!url) return Promise.resolve({ configured: false });
    return fetch(url, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    }).then(function () {
      // Apps Script replies are often opaque in the browser; a completed POST still counts as sent.
      return { configured: true, ok: true };
    });
  }

  function finishSubmit(form, status, payload) {
    if (honeypotValue(form)) {
      showStatus(status, "ok", thankYouHtml());
      form.hidden = true;
      return;
    }
    var submit = form.querySelector(".oj-submit");
    if (submit) submit.disabled = true;
    postPayload(payload).then(function (result) {
      if (!result.configured) {
        showStatus(status, "warn", unconfiguredHtml());
        if (submit) submit.disabled = false;
        return;
      }
      showStatus(status, "ok", thankYouHtml());
      form.hidden = true;
    }).catch(function () {
      showStatus(status, "err",
        'We could not send the form just now. Please email <a href="mailto:joelray@opjericho.org">joelray@opjericho.org</a> and we will follow up.');
      if (submit) submit.disabled = false;
    });
  }

  function kissMarkup(opts) {
    var uid = opts.uid;
    var shell = el("div", { className: "oj-form-shell" });
    if (!opts.hideHeading) {
      shell.appendChild(el("h2", { text: "KISS Form" }));
      shell.appendChild(el("p", {
        className: "oj-sub",
        text: "Keep It Simple. Tell us how to reach you and what you need help with, and our team will get back to you."
      }));
    }
    var form = el("form", { className: "oj-form", novalidate: "novalidate", "data-oj-form": "kiss" });
    form.appendChild(honeypot());
    form.appendChild(textField(uid + "-name", "name", "Name", "text", true, "name"));
    form.appendChild(textField(uid + "-contact", "contact", "Phone number or email", "text", true, "on"));

    var branchQ = questionBlock("Branch of service", false, "Tap one.");
    var branchGroup = makePills(KISS_BRANCHES, false, false);
    branchQ.appendChild(branchGroup);
    form.appendChild(branchQ);

    var needsQ = questionBlock(
      "What are your immediate needs for resource navigation from our team?",
      false,
      "Tap all that apply."
    );
    var needsGroup = makePills(KISS_NEEDS, true, false);
    needsQ.appendChild(needsGroup);
    form.appendChild(needsQ);

    form.appendChild(el("button", { className: "oj-submit", type: "submit", text: "SUBMIT" }));
    var status = statusBox();
    shell.appendChild(form);
    shell.appendChild(status);
    if (opts.intakeLink !== false) {
      var more = el("p", { className: "oj-more" });
      var a = el("a", { href: opts.intakeHref || "/intake", text: "Have a couple extra minutes? Complete the Full Intake Form" });
      more.appendChild(a);
      shell.appendChild(more);
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var nameInput = form.querySelector('[name="name"]');
      var contactInput = form.querySelector('[name="contact"]');
      var nameField = nameInput.closest(".oj-field");
      var contactField = contactInput.closest(".oj-field");
      var name = fieldValue(form, "name");
      var contact = fieldValue(form, "contact");
      var branch = selectedSingle(branchGroup);
      var needs = selectedMulti(needsGroup);
      var hasContact = !!contact;
      markContactInvalid(nameField, [contactField], name, hasContact);
      if (!name || !hasContact) {
        showStatus(status, "err", CONTACT_REQUIRED);
        focusContactProblem(nameInput, contactInput, name, hasContact);
        return;
      }
      var payload = {
        form: "kiss",
        from: opts.fromValue || qsFrom(opts.fromDefault || "homepage"),
        name: name,
        contact: contact,
        branch: branch || "",
        needs: needs,
        website: honeypotValue(form)
      };
      form._lastPayload = payload;
      finishSubmit(form, status, payload);
    });

    return shell;
  }

  function addSection(form, title) {
    var section = el("div", { className: "oj-section" });
    section.appendChild(el("h3", { text: title }));
    form.appendChild(section);
    return section;
  }

  function addSingle(section, label, options, yesNo) {
    var q = questionBlock(label, false, yesNo ? "" : "Tap one.");
    var group = makePills(options, false, !!yesNo);
    q.appendChild(group);
    section.appendChild(q);
    return { block: q, group: group };
  }

  function addMulti(section, label, options, required) {
    var q = questionBlock(label, !!required, "Tap all that apply.");
    var group = makePills(options, true, false);
    q.appendChild(group);
    section.appendChild(q);
    return { block: q, group: group };
  }

  function intakeMarkup() {
    var shell = el("div", { className: "oj-form-shell" });
    var hideHeading = document.querySelector("[data-oj-intake]") &&
      document.querySelector("[data-oj-intake]").getAttribute("data-hide-heading") === "true";
    if (!hideHeading) {
      shell.appendChild(el("h2", { text: "Operation Jericho Intake Form" }));
      shell.appendChild(el("p", {
        className: "oj-sub",
        text: "Welcome. Tap your answers. You only need to type your name and how to reach you."
      }));
    }
    var form = el("form", { className: "oj-form", novalidate: "novalidate", "data-oj-form": "intake" });
    form.appendChild(honeypot());

    var s1 = addSection(form, "SECTION 1 — HOW TO REACH YOU");
    s1.appendChild(textField("in-name", "name", "Name", "text", true, "name"));
    var phoneField = textField("in-phone", "phone", "Phone number", "tel", false, "tel");
    var emailField = textField("in-email", "email", "Email", "email", false, "email");
    phoneField.querySelector(".oj-error").textContent = CONTACT_REQUIRED;
    emailField.querySelector(".oj-error").textContent = CONTACT_REQUIRED;
    s1.appendChild(phoneField);
    s1.appendChild(emailField);
    s1.appendChild(el("p", {
      className: "oj-hint",
      text: "Phone number or email is required so our team can reach you."
    }));
    var bestTime = addSingle(s1, "Best time to reach you", ["Morning", "Afternoon", "Evening", "Anytime"]);
    var preferred = addSingle(s1, "Preferred way to reach you", ["Phone call", "Text message", "Email"]);

    var s2 = addSection(form, "SECTION 2 — WHO YOU ARE");
    var who = addSingle(s2, "Which best describes you?", [
      "Veteran", "Active-duty service member", "First responder",
      "Spouse or family member of a veteran", "Caregiver", "Community member", "Other"
    ]);
    var branch = addSingle(s2, "Branch of service", KISS_BRANCHES);
    var heard = addSingle(s2, "How did you hear about Operation Jericho or Warrior Church?", [
      "Warrior Church service or event", "Friend or family member", "Community organization",
      "Partner gym or training facility", "Social media", "Food pantry referral",
      "QR code at Warrior Church", "Other"
    ]);

    var s3 = addSection(form, "SECTION 3 — HOW SOON, AND ARE YOU SAFE");
    var howSoon = addSingle(s3, "How soon do you need help?", [
      "Right now - it is urgent", "Within the next 7 days", "Within the next 30 days",
      "Just looking for information or planning ahead"
    ]);
    var safe = addSingle(s3, "Are you safe right now?", ["Yes", "No"], true);
    var crisis = el("div", { className: "oj-crisis-banner", hidden: "hidden", role: "alert" });
    crisis.innerHTML = 'If you are in crisis right now, call <a href="tel:988">988</a> and press 1, or text <a href="sms:838255">838255</a> (Veterans Crisis Line). For an emergency, call <a href="tel:911">911</a>.';
    safe.block.appendChild(crisis);
    safe.group._onChange = function (value) {
      crisis.hidden = value !== "No";
    };
    var crisisCall = textareaField(
      "in-crisis-call",
      "crisisCall",
      CRISIS_CALL_LABEL,
      CRISIS_CALL_PLACEHOLDER,
      "Optional. Share who is calling, what is happening, where, when, and why."
    );
    s3.appendChild(crisisCall);

    var s4 = addSection(form, "SECTION 4 — WHAT YOU NEED HELP WITH (tap all that apply)");
    var needs = addMulti(s4, "What are your immediate needs for resource navigation from our team?", INTAKE_NEEDS, false);

    var s5 = addSection(form, "SECTION 5 — FOOD AND HOUSING");
    var food = addSingle(s5, "Are you having trouble getting enough food right now?", ["Yes", "Sometimes", "No", "Prefer not to answer"]);
    var harvest = addSingle(s5, "Would you like information about Abundant Harvest Kitchen and Food Pantry?", [
      "Yes", "No", "Already receiving help", "I would like more information first"
    ]);
    var housing = addSingle(s5, "Are you having housing or utility problems?", [
      "Yes, right now", "At risk of losing housing or utilities", "No", "Prefer not to answer"
    ]);

    var s6 = addSection(form, "SECTION 6 — PROGRAMS AND FELLOWSHIP");
    var wellness = addSingle(s6, "Would you take part in a veteran wellness program?", ["Yes", "No", "Maybe"]);
    var mentor = addSingle(s6, "Would you be interested in the mentor/mentee program?", ["Yes", "No", "Maybe"]);
    var barriers = addMulti(s6, "What might make it hard for you to take part?", BARRIERS, false);
    var howOften = addSingle(s6, "How often would you like to take part?", [
      "Weekly", "Twice a month", "Monthly", "Once in a while", "Not sure yet"
    ]);
    var future = addSingle(s6, "Would you like information about future outreach events, fellowship, or classes?", ["Yes", "No", "Maybe"]);

    var s7 = addSection(form, "SECTION 7 — REFERRALS SO FAR");
    var referred = addSingle(s7, "Have you been referred to a service or community partner before?", [
      "Yes, and I received the service", "Yes, but I have not received the service yet", "No", "Not sure"
    ]);

    var s8 = addSection(form, "SECTION 8 — PERMISSION TO CONTACT");
    var okContact = addSingle(s8, "May someone from Operation Jericho contact you?", ["Yes", "No"], true);

    form.appendChild(el("button", { className: "oj-submit", type: "submit", text: "SUBMIT" }));
    var status = statusBox();
    shell.appendChild(form);
    shell.appendChild(status);

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var nameInput = form.querySelector('[name="name"]');
      var phoneInput = form.querySelector('[name="phone"]');
      var emailInput = form.querySelector('[name="email"]');
      var nameField = nameInput.closest(".oj-field");
      var phoneField = phoneInput.closest(".oj-field");
      var emailField = emailInput.closest(".oj-field");
      var name = fieldValue(form, "name");
      var phone = fieldValue(form, "phone");
      var email = fieldValue(form, "email");
      var hasContact = !!(phone || email);
      markContactInvalid(nameField, [phoneField, emailField], name, hasContact);
      if (!name || !hasContact) {
        showStatus(status, "err", CONTACT_REQUIRED);
        focusContactProblem(nameInput, phone ? phoneInput : (email ? emailInput : phoneInput), name, hasContact);
        return;
      }
      var payload = {
        form: "intake",
        from: qsFrom("website"),
        name: name,
        phone: phone,
        email: email,
        bestTime: selectedSingle(bestTime.group) || "",
        preferredContact: selectedSingle(preferred.group) || "",
        whoTheyAre: selectedSingle(who.group) || "",
        branch: selectedSingle(branch.group) || "",
        heardAbout: selectedSingle(heard.group) || "",
        howSoon: selectedSingle(howSoon.group) || "",
        safeRightNow: selectedSingle(safe.group) || "",
        crisisCall: fieldValue(form, "crisisCall"),
        needs: selectedMulti(needs.group),
        foodTrouble: selectedSingle(food.group) || "",
        abundantHarvest: selectedSingle(harvest.group) || "",
        housing: selectedSingle(housing.group) || "",
        wellness: selectedSingle(wellness.group) || "",
        mentor: selectedSingle(mentor.group) || "",
        barriers: selectedMulti(barriers.group),
        howOften: selectedSingle(howOften.group) || "",
        futureEvents: selectedSingle(future.group) || "",
        referredBefore: selectedSingle(referred.group) || "",
        okToContact: selectedSingle(okContact.group) || "",
        website: honeypotValue(form)
      };
      form._lastPayload = payload;
      finishSubmit(form, status, payload);
    });

    return shell;
  }

  function mountKiss(target, options) {
    if (!target) return;
    var opts = options || {};
    opts.uid = opts.uid || ("kiss-" + Math.random().toString(36).slice(2, 8));
    target.innerHTML = "";
    target.appendChild(kissMarkup(opts));
  }

  function mountIntake(target) {
    if (!target) return;
    target.innerHTML = "";
    target.appendChild(intakeMarkup());
  }

  function boot() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-oj-kiss]"), function (node) {
      mountKiss(node, {
        fromDefault: node.getAttribute("data-from-default") || "homepage",
        fromValue: node.getAttribute("data-from-value") || "",
        intakeHref: node.getAttribute("data-intake-href") || "/intake",
        hideHeading: node.getAttribute("data-hide-heading") === "true"
      });
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-oj-intake]"), function (node) {
      mountIntake(node);
    });
  }

  window.OJForms = {
    mountKiss: mountKiss,
    mountIntake: mountIntake,
    qsFrom: qsFrom
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})(window, document);
