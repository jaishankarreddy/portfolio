// Lusion Scroll-Triggered Text Scrambler
const CHARS = "abcdefghijklmnopqrstuvwxyz0123456789!<>-_\\/[]{}—=+*^?#%&";

export function scrambleReveal(element, targetText, duration = 700) {
  if (!element) return;
  const original = targetText || element.getAttribute('data-scramble') || element.textContent;
  let frame = 0;
  const totalFrames = Math.max(12, Math.round(duration / 16));
  const resolved = Array(original.length).fill(false);

  // Store original text
  element.setAttribute('data-scramble', original);

  const interval = setInterval(() => {
    frame++;
    const progress = frame / totalFrames;

    let output = "";
    for (let i = 0; i < original.length; i++) {
      const char = original[i];
      if (char === " " || char === "•" || char === "/" || char === "-") {
        output += char;
        continue;
      }

      // Check if this character has resolved based on progress and position
      if (progress > (i / original.length) * 0.75 + 0.25) {
        output += char;
        resolved[i] = true;
      } else {
        const randomChar = CHARS[Math.floor(Math.random() * CHARS.length)];
        output += randomChar;
      }
    }

    element.textContent = output;

    if (frame >= totalFrames) {
      clearInterval(interval);
      element.textContent = original;
    }
  }, 16);
}

export function observeScramble(selector = '[data-scramble-on-view]') {
  const elements = document.querySelectorAll(selector);
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        const el = entry.target;
        const targetText = el.getAttribute('data-scramble-text') || el.textContent;
        scrambleReveal(el, targetText, 650);
        observer.unobserve(el);
      }
    });
  }, { threshold: 0.2 });

  elements.forEach((el) => observer.observe(el));
  return observer;
}
