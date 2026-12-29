/* Melvona Marketing — Absenden der Anfrageformulare */

(function () {
  function sammle(form) {
    const daten = {};
    new FormData(form).forEach((wert, schluessel) => {
      if (typeof wert === 'string') daten[schluessel] = wert;
    });
    return daten;
  }

  window.bindeAnfrageFormular = function (form, status) {
    if (!form) return;

    const knopf = form.querySelector('button[type="submit"]');
    const ziel = form.dataset.danke || '/danke';

    form.addEventListener('submit', async (ereignis) => {
      ereignis.preventDefault();

      if (knopf) knopf.disabled = true;
      if (status) status.textContent = 'Wird gesendet …';

      try {
        const antwort = await fetch('/api/anfrage', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(sammle(form))
        });
        if (!antwort.ok) throw new Error('Status ' + antwort.status);
        window.location.href = ziel;
      } catch (fehler) {
        if (status) {
          status.textContent = 'Das hat nicht geklappt. Rufen Sie uns bitte kurz an: 0171 410 4873';
        }
        if (knopf) knopf.disabled = false;
      }
    });
  };
})();
