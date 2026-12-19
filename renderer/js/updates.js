import { $, escapeHtml } from './format.js';

const STARTUP_CHECK_DELAY_MS = 2500;
const update = { info: null, dismissed: false, installing: false };

/** Release notes are Markdown; show them as plain text with simple bullets. */
const releaseNotes = (text) =>
  escapeHtml(String(text || '').trim())
    .replace(/^#+\s*/gm, '')
    .replace(/^[-*]\s+/gm, '• ');

function renderBanner() {
  const banner = $('#updateBanner');
  const info = update.info;
  if (!info?.available || update.dismissed) {
    banner.classList.add('hidden');
    return;
  }
  banner.classList.remove('hidden');
  banner.innerHTML = `<div class="ub-icon">⬆</div>
    <div class="ub-text">
      <b>Version ${escapeHtml(info.latest)} er klar</b> <span class="muted">– du har ${escapeHtml(info.current)}</span>
      ${info.notes ? `<details><summary>Se hvad der er nyt</summary><div class="ub-notes">${releaseNotes(info.notes)}</div></details>` : ''}
      <div class="ub-progress hidden">
        <div class="bar"><i id="ubBar"></i></div>
        <span id="ubText"></span>
      </div>
    </div>
    <div class="ub-actions">
      <button class="btn primary" data-update="install">Opdater nu</button>
      <button class="btn" data-update="later">Senere</button>
    </div>`;
}

function setProgress(percent, text) {
  $('#ubBar').style.width = `${percent}%`;
  $('#ubText').textContent = text;
}

async function checkForUpdates({ manual = false } = {}) {
  const status = $('#updStatus');
  const button = $('#checkUpdBtn');
  if (manual) {
    status.textContent = 'Søger efter opdateringer …';
    button.disabled = true;
  }

  const result = await window.api.checkUpdate();
  button.disabled = false;
  if (!result.ok) {
    if (manual) status.textContent = result.error;
    return;
  }

  update.info = result;
  if (result.available) {
    update.dismissed = false;
    renderBanner();
    if (manual) {
      status.innerHTML = `Version <b>${escapeHtml(result.latest)}</b> er klar. Tryk <b>Opdater nu</b> i banneret øverst.`;
    }
  } else if (manual) {
    status.textContent = result.note || `Du har den nyeste version (${result.current}).`;
  }
}

async function installUpdate() {
  if (update.installing) return;
  update.installing = true;

  const banner = $('#updateBanner');
  const setButtonsDisabled = (disabled) => {
    for (const button of banner.querySelectorAll('button')) button.disabled = disabled;
  };
  setButtonsDisabled(true);
  banner.querySelector('.ub-progress').classList.remove('hidden');

  const stopListening = window.api.onUpdateProgress(({ phase, percent }) => {
    if (phase === 'download') setProgress(percent, `Henter opdatering … ${percent} %`);
    if (phase === 'install') {
      setProgress(
        100,
        'Installerer … appen lukker og starter igen om et øjeblik. Godkend, hvis Windows spørger.',
      );
    }
  });

  const result = await window.api.installUpdate();
  if (result.ok && !result.opened) return; // The app is about to restart.

  stopListening();
  update.installing = false;
  if (result.ok) {
    $('#ubText').textContent = 'Udgivelsessiden er åbnet i din browser.';
  } else {
    setButtonsDisabled(false);
    $('#ubText').textContent = `Fejl: ${result.error}`;
  }
}

export function initUpdates() {
  $('#updateBanner').addEventListener('click', (event) => {
    const action = event.target.closest('[data-update]')?.dataset.update;
    if (action === 'install') installUpdate();
    if (action === 'later') {
      update.dismissed = true;
      renderBanner();
    }
  });
  $('#checkUpdBtn').addEventListener('click', () => checkForUpdates({ manual: true }));
  window.api.version().then((version) => {
    $('#verLabel').textContent = version;
  });
  setTimeout(checkForUpdates, STARTUP_CHECK_DELAY_MS);
}

export const clearUpdateStatus = () => {
  $('#updStatus').textContent = '';
};
