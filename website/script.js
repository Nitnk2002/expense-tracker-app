document.addEventListener('DOMContentLoaded', () => {
  // FAQ Accordion
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach((item) => {
    const btn = item.querySelector('.faq-question');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const isOpen = item.classList.toggle('open');
      btn.setAttribute('aria-expanded', String(isOpen));
    });
  });

  // Check if APK exists when served over HTTP(S)
  const downloadBtn = document.getElementById('downloadBtn');
  const downloadNotice = document.getElementById('downloadNotice');

  if (downloadBtn && downloadNotice && window.location.protocol.startsWith('http')) {
    downloadBtn.addEventListener('click', async (e) => {
      const href = downloadBtn.getAttribute('href');
      if (!href) return;
      try {
        const res = await fetch(href, { method: 'HEAD' });
        if (!res.ok) {
          e.preventDefault();
          downloadNotice.hidden = false;
          downloadNotice.innerHTML =
            'APK file not found at <code>website/downloads/ExpenseTrackerApp-release.apk</code>. ' +
            'Build it with <code>cd android &amp;&amp; ./gradlew assembleRelease</code> and copy it there.';
        }
      } catch {
        // Ignore network errors (e.g., offline / local) and let the browser attempt the download
      }
    });
  }
});
