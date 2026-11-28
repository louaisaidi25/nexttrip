(() => {
  const root = document.documentElement;
  root.classList.add("js");

  /* Header shadow on scroll */
  const header = document.querySelector(".site-header");
  const onScroll = () => header && header.classList.toggle("is-scrolled", window.scrollY > 8);
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  /* Mobile nav */
  const toggle = document.querySelector(".nav-toggle");
  const links = document.getElementById("nav-links");
  if (toggle && links) {
    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", String(open));
      links.classList.toggle("is-open", open);
    };
    toggle.addEventListener("click", () => setOpen(toggle.getAttribute("aria-expanded") !== "true"));
    links.addEventListener("click", (e) => { if (e.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") setOpen(false); });
  }

  /* Scroll reveal */
  const reveals = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window && reveals.length) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    reveals.forEach((el) => io.observe(el));
  } else {
    reveals.forEach((el) => el.classList.add("is-in"));
  }

  /* Reviews carousel buttons */
  const reviews = document.querySelector(".reviews");
  document.querySelectorAll("[data-scroll]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (!reviews) return;
      const card = reviews.querySelector(".review");
      const step = card ? card.getBoundingClientRect().width + 20 : 320;
      reviews.scrollBy({ left: btn.dataset.scroll === "next" ? step : -step, behavior: "smooth" });
    });
  });

  /* Footer year */
  document.querySelectorAll("[data-year]").forEach((el) => { el.textContent = new Date().getFullYear(); });

  /* ---------- Journeys filter ---------- */
  const passes = Array.from(document.querySelectorAll(".pass"));
  const chips = document.querySelectorAll(".chip[data-style]");
  const regionSelect = document.getElementById("region-filter");
  const countEl = document.getElementById("results-count");
  const emptyEl = document.getElementById("empty-state");

  if (passes.length && chips.length) {
    let style = "all";
    let region = "all";

    const params = new URLSearchParams(location.search);
    if (params.get("style")) style = params.get("style");
    if (params.get("region")) region = params.get("region");

    const apply = () => {
      let shown = 0;
      passes.forEach((p) => {
        const styles = (p.dataset.styles || "").split(" ");
        const match = (style === "all" || styles.includes(style)) && (region === "all" || p.dataset.region === region);
        p.hidden = !match;
        if (match) shown++;
      });
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.style === style)));
      if (regionSelect) regionSelect.value = region;
      if (countEl) countEl.textContent = `Showing ${shown} of ${passes.length} journeys`;
      if (emptyEl) emptyEl.hidden = shown !== 0;

      const q = new URLSearchParams();
      if (style !== "all") q.set("style", style);
      if (region !== "all") q.set("region", region);
      const qs = q.toString();
      history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
    };

    chips.forEach((c) => c.addEventListener("click", () => { style = c.dataset.style; apply(); }));
    if (regionSelect) regionSelect.addEventListener("change", () => { region = regionSelect.value; apply(); });
    document.querySelectorAll("[data-reset-filters]").forEach((b) =>
      b.addEventListener("click", () => { style = "all"; region = "all"; apply(); })
    );
    apply();
  }

  /* ---------- Netlify Forms (AJAX with graceful fallback) ---------- */
  const encode = (form) => new URLSearchParams(new FormData(form)).toString();

  const post = (form) =>
    fetch("/", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: encode(form),
    }).then((res) => {
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
    });

  /* Enquiry form */
  const enquiry = document.getElementById("enquiry-form");
  if (enquiry) {
    const preset = new URLSearchParams(location.search).get("journey");
    const select = enquiry.querySelector("#journey");
    if (preset && select && Array.from(select.options).some((o) => o.value === preset)) {
      select.value = preset;
    }

    const alertBox = enquiry.querySelector(".form-alert");
    const submit = enquiry.querySelector("button[type=submit]");
    const required = enquiry.querySelectorAll("[required]");

    const validateField = (input) => {
      const field = input.closest(".field");
      const err = field && field.querySelector(".error");
      let msg = "";
      if (input.validity.valueMissing) msg = "This one's needed so we can plan properly.";
      else if (input.validity.typeMismatch && input.type === "email") msg = "That email address doesn't look quite right.";
      if (field) field.classList.toggle("has-error", Boolean(msg));
      if (err) err.textContent = msg;
      input.setAttribute("aria-invalid", msg ? "true" : "false");
      return !msg;
    };

    required.forEach((input) => {
      input.addEventListener("blur", () => validateField(input));
      input.addEventListener("input", () => {
        if (input.closest(".field")?.classList.contains("has-error")) validateField(input);
      });
    });

    enquiry.addEventListener("submit", (e) => {
      e.preventDefault();
      let ok = true;
      let firstBad = null;
      required.forEach((input) => {
        if (!validateField(input)) { ok = false; firstBad = firstBad || input; }
      });
      if (!ok) { firstBad.focus(); return; }

      submit.disabled = true;
      const label = submit.querySelector("span");
      const original = label.textContent;
      label.textContent = "Sending…";
      alertBox.classList.remove("is-visible");

      post(enquiry)
        .then(() => { window.location.href = enquiry.getAttribute("action") || "/thank-you"; })
        .catch(() => {
          alertBox.textContent = "Something went wrong sending your enquiry. Please try again, or email us directly at hello@nexttrip.travel.";
          alertBox.classList.add("is-visible");
          submit.disabled = false;
          label.textContent = original;
        });
    });
  }

  /* Newsletter form */
  document.querySelectorAll("form[name=newsletter]").forEach((form) => {
    const msg = form.parentElement.querySelector(".newsletter-msg");
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const email = form.querySelector("input[type=email]");
      if (!email.checkValidity()) {
        if (msg) msg.textContent = "Please enter a valid email address.";
        email.focus();
        return;
      }
      if (msg) msg.textContent = "Signing you up…";
      post(form)
        .then(() => {
          form.reset();
          if (msg) msg.textContent = "You're on the list. First dispatch lands next month.";
        })
        .catch(() => { if (msg) msg.textContent = "Couldn't sign you up just now. Please try again."; });
    });
  });
})();
