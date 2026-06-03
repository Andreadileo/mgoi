const API = '';

let lastCreatedTracking = '';
let selectedService = 'Express';

// ── NAV ──────────────────────────────────────────────────────────────────────
document.getElementById('nav-send')?.addEventListener('click', (e) => {
  e.preventDefault();
  showTab('send');
});

function showTab(tab) {
  document.querySelectorAll('.tab').forEach((t, i) => {
    t.classList.toggle('active', (i === 0 && tab === 'track') || (i === 1 && tab === 'send'));
  });
  document.getElementById('panelTrack').classList.toggle('active', tab === 'track');
  document.getElementById('panelSend').classList.toggle('active', tab === 'send');
}

// ── SERVICE SELECTOR ──────────────────────────────────────────────────────────
function selectService(name, el) {
  document.querySelectorAll('.service-card').forEach((c) => c.classList.remove('selected'));
  el.classList.add('selected');
  selectedService = name;
  document.getElementById('selectedService').value = name;
}

// ── STATUS BADGE ─────────────────────────────────────────────────────────────
function statusBadge(status) {
  const map = {
    'Ordine creato':               ['status-created',   '🕐'],
    'Ritirato dal mittente':       ['status-pickup',    '📤'],
    'In transito':                 ['status-transit',   '🚚'],
    'Arrivato al centro smistamento': ['status-hub',    '🏭'],
    'In consegna':                 ['status-delivery',  '🛵'],
    'Consegnato':                  ['status-delivered', '✅'],
  };
  const [cls, icon] = map[status] || ['status-created', '📦'];
  return `<span class="status-badge ${cls}">${icon} ${status}</span>`;
}

// ── TRACK ─────────────────────────────────────────────────────────────────────
async function trackPackage() {
  const input = document.getElementById('trackingInput').value.trim();
  if (!input) return;

  const container = document.getElementById('trackResult');
  container.innerHTML = '<div class="spinner"></div>';
  showTab('track');

  try {
    const res = await fetch(`${API}/api/track/${encodeURIComponent(input)}`);
    const data = await res.json();

    if (!res.ok) {
      container.innerHTML = `
        <div class="error-box">
          ⚠️ <span>${data.error || 'Spedizione non trovata.'}</span>
        </div>`;
      document.getElementById('panelTrack').innerHTML = '';
      return;
    }

    const maxSteps = 6;
    const progress = Math.round((data.statusIndex / (maxSteps - 1)) * 100);

    const timelineHtml = data.timeline.map((item, i) => {
      const isLast = i === data.timeline.length - 1;
      const cls = isLast ? 'current' : 'done';
      const date = new Date(item.timestamp);
      const dateStr = date.toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' });
      const timeStr = date.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
      return `
        <div class="timeline-item ${cls}">
          <div class="timeline-dot"></div>
          <div class="timeline-content">
            <div class="status-text">${item.status}</div>
            <div class="meta">${item.location} &bull; ${dateStr} ${timeStr}</div>
          </div>
        </div>`;
    }).join('');

    container.innerHTML = `
      <div class="track-result">
        <div class="track-result-header">
          <div>
            <h3>Numero di tracking</h3>
            <div class="tracking-number-display">${data.trackingNumber}</div>
          </div>
          <div style="text-align:right">
            ${statusBadge(data.currentStatus)}
            ${data.estimatedDelivery ? `<div style="font-size:0.8rem;color:var(--gray-400);margin-top:0.5rem;">
              Consegna prevista: <strong style="color:var(--white)">${new Date(data.estimatedDelivery).toLocaleDateString('it-IT',{day:'2-digit',month:'long',year:'numeric'})}</strong>
            </div>` : ''}
          </div>
        </div>
        <div class="track-result-body">
          <div class="progress-bar-wrap">
            <div class="progress-bar-fill" style="width:${progress}%"></div>
          </div>
          <div class="progress-labels">
            <span>Ordine creato</span>
            <span>In transito</span>
            <span>Consegnato</span>
          </div>
          <div class="info-grid">
            <div class="info-block">
              <label>Mittente</label>
              <p>${data.sender.name}</p>
              <p class="sub">${data.sender.address}</p>
            </div>
            <div class="info-block">
              <label>Destinatario</label>
              <p>${data.recipient.name}</p>
              <p class="sub">${data.recipient.address}</p>
            </div>
            <div class="info-block">
              <label>Servizio</label>
              <p>${data.service}</p>
            </div>
            <div class="info-block">
              <label>Pacco</label>
              <p>${data.package.weight} kg ${data.package.dimensions ? '– ' + data.package.dimensions : ''}</p>
              <p class="sub">${data.package.description}</p>
            </div>
          </div>
          <div class="timeline-title">📍 Storico spedizione</div>
          <div class="timeline">${timelineHtml}</div>
        </div>
      </div>`;

    document.getElementById('panelTrack').innerHTML = '';
  } catch (err) {
    container.innerHTML = `<div class="error-box">⚠️ Errore di connessione al server.</div>`;
  }
}

// ── SEND FORM ─────────────────────────────────────────────────────────────────
async function submitSend(e) {
  e.preventDefault();
  const btn = document.getElementById('sendBtn');
  btn.disabled = true;
  btn.textContent = '⏳ Invio in corso...';

  const body = {
    sender: {
      name:    document.getElementById('s-name').value,
      phone:   document.getElementById('s-phone').value,
      email:   document.getElementById('s-email').value,
      address: document.getElementById('s-address').value,
    },
    recipient: {
      name:    document.getElementById('r-name').value,
      phone:   document.getElementById('r-phone').value,
      email:   document.getElementById('r-email').value,
      address: document.getElementById('r-address').value,
    },
    package: {
      weight:      parseFloat(document.getElementById('p-weight').value),
      dimensions:  document.getElementById('p-dim').value,
      description: document.getElementById('p-desc').value,
      value:       parseFloat(document.getElementById('p-value').value) || 0,
    },
    service: selectedService,
    notes:   document.getElementById('p-notes').value,
  };

  try {
    const res = await fetch(`${API}/api/shipments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();

    if (!res.ok) throw new Error(data.error);

    lastCreatedTracking = data.trackingNumber;
    document.getElementById('modalTrackingNumber').textContent = data.trackingNumber;
    document.getElementById('successModal').classList.add('show');
    document.getElementById('sendForm').reset();
    document.querySelectorAll('.service-card').forEach((c, i) => c.classList.toggle('selected', i === 0));
    selectedService = 'Express';
  } catch (err) {
    alert('Errore: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '✉ Crea spedizione';
  }
}

function trackFromModal() {
  closeModal();
  document.getElementById('trackingInput').value = lastCreatedTracking;
  trackPackage();
}

function closeModal() {
  document.getElementById('successModal').classList.remove('show');
}

document.getElementById('successModal')?.addEventListener('click', (e) => {
  if (e.target === e.currentTarget) closeModal();
});
