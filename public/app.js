(function () {
  function hideBrokenAvatar(event) {
    if (event.target.matches('[data-avatar-image]')) {
      event.target.hidden = true;
    }
  }

  function initializeSearch() {
    const form = document.querySelector('[data-contact-search]');
    const target = document.querySelector('#contacts-body');

    if (!form || !target) return;

    const input = form.querySelector('input[name="q"]');
    let timeout;
    let controller;

    input.addEventListener('input', () => {
      clearTimeout(timeout);

      timeout = setTimeout(async () => {
        if (controller) controller.abort();
        controller = new AbortController();

        const params = new URLSearchParams({ q: input.value });

        try {
          const response = await fetch(`/contacts/search?${params}`, {
            headers: { Accept: 'text/html' },
            signal: controller.signal,
          });

          if (response.ok) {
            target.innerHTML = await response.text();
          }
        } catch (error) {
          if (error.name !== 'AbortError') {
            console.error('No se pudo actualizar la búsqueda.', error);
          }
        }
      }, 300);
    });
  }

  document.addEventListener('error', hideBrokenAvatar, true);
  document.addEventListener('DOMContentLoaded', initializeSearch);
}());
