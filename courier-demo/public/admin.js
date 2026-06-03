const API = '';
let allShipments = [];

const STATUSES = [
  'Ordine creato',
  'Ritirato dal mittente',
  'In transito',
  'Arrivato al centro smistamento',
  'In consegna',
  'Consegnato',
];

const STATUS_BADGE_MAP = {
  'Ordine creato':                    ['status-created',  '🕐'],
  'Ritirato dal mittente':            ['status-pickup',   '📤'],
  'In transito':                      ['status-transit',  '🚚'],
  'Arrivato al centro smistamento':   ['status-hub',      '🏭'],
  'In consegna':                      ['status-delivery', '🛵'],
  'Consegnato':                       ['status-delivered','✅'],
};

function statusBadge(status) {
  const [cls, icon] = STATUS_BADGE_MAP[status] || ['status-created', '📦'];
  return `<span class="status-badge ${cls}">${icon} ${status}</span>`;
}

// ── LOAD STATS ────────────────────────────────────────────────────────────────
async function loadStats() {
  try {
    const res = await fetch(`${API}/api/admin/stats`);
    const d = await res.json();
    document.getElementById('statTotal').textContent     = d.total;
    document.getElementById('statTransit').textContent   = d.inTransit;
    document.getElementById('statPending').textContent   = d.pending;
    document.getElementById('statDelivered').textContent = d.delivered;
  } catch {}
}

// ── LOAD SHIPMENTS ────────────────────────────────────────────────────────────
async function loadShipments() {
  document.getElementById('tableBody').innerHTML = '<div class="spinner"></div>';
  try {
    const res = await fetch(`${API}/api/admin/shipments`);
    allShipments = await res.json();
    renderTable(allShipments);
    loadStats();
  } catch {
    document.getElementById('tableBody').innerHTML =
      '<div class="error-box" style="margin:1.5rem">⚠️ Errore di connessione al server.</div>';
  }
}

function applyFilters() {
  const search = document.getElementById('searchInput').value.toLowerCase();
  const status = document.getElementById('statusFilter').value;

  let filtered = allShipments;
  if (status !== 'all') filtered = filtered.filter((s) => s.currentStatus === status);
  if (search) {
    filtered = filtered.filter((s) =>
      s.trackingNumber.toLowerCase().includes(search) ||
      s.sender.name.toLowerCase().includes(search) ||
      s.recipient.name.toLowerCase().includes(search)
    );
  }
  renderTable(filtered);
}

function renderTable(data) {
  const wrap = document.getElementById('tableBody');

  if (!data.length) {
    wrap.innerHTML = `
      <div class="empty-state">
        <div class="icon">📭</div>
        <p>Nessuna spedizione trovata.</p>
      </div>`;
    return;
  }

  const rows = data.map((s) => {
    const created = new Date(s.createdAt).toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric' });
    const selectOptions = STATUSES.map((st, i) =>
      `<option value="${i}" ${s.statusIndex === i ? 'selected' : ''}>${st}</option>`
    ).join('');

    return `
      <tr>
        <td><div class="tracking-code">${s.trackingNumber}</div></td>
        <td>
          <strong>${s.sender.name}</strong><br>
          <span style="font-size:0.78rem;color:var(--gray-400)">${s.sender.address}</span>
        </td>
        <td>
          <strong>${s.recipient.name}</strong><br>
          <span style="font-size:0.78rem;color:var(--gray-400)">${s.recipient.address}</span>
        </td>
        <td>
          <div style="font-size:0.82rem;font-weight:600">${s.package.weight} kg</div>
          <div style="font-size:0.75rem;color:var(--gray-400)">${s.package.description}</div>
        </td>
        <td>${s.service}</td>
        <td>${created}</td>
        <td>
          <select class="status-select" onchange="updateStatus('${s.id}', this.value, this)">
            ${selectOptions}
          </select>
        </td>
        <td>
          <div class="actions">
            <button class="btn btn-sm btn-danger" onclick="deleteShipment('${s.id}')">🗑</button>
          </div>
        </td>
      </tr>`;
  }).join('');

  wrap.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Tracking</th>
          <th>Mittente</th>
          <th>Destinatario</th>
          <th>Pacco</th>
          <th>Servizio</th>
          <th>Data</th>
          <th>Stato</th>
          <th></th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>`;
}

// ── UPDATE STATUS ─────────────────────────────────────────────────────────────
async function updateStatus(id, statusIndex, selectEl) {
  selectEl.disabled = true;
  try {
    const res = await fetch(`${API}/api/admin/shipments/${id}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ statusIndex: parseInt(statusIndex) }),
    });
    const updated = await res.json();
    const s = allShipments.find((x) => x.id === id);
    if (s) {
      s.statusIndex = updated.statusIndex;
      s.currentStatus = updated.currentStatus;
    }
    loadStats();
    showToast(`✅ Stato aggiornato: ${updated.currentStatus}`);
  } catch {
    showToast('❌ Errore aggiornamento stato', true);
  } finally {
    selectEl.disabled = false;
  }
}

// ── DELETE ────────────────────────────────────────────────────────────────────
async function deleteShipment(id) {
  if (!confirm('Eliminare questa spedizione?')) return;
  try {
    await fetch(`${API}/api/admin/shipments/${id}`, { method: 'DELETE' });
    allShipments = allShipments.filter((s) => s.id !== id);
    applyFilters();
    loadStats();
    showToast('🗑 Spedizione eliminata');
  } catch {
    showToast('❌ Errore eliminazione', true);
  }
}

// ── ADMIN CREATE ──────────────────────────────────────────────────────────────
async function adminCreateShipment(e) {
  e.preventDefault();
  const body = {
    sender:    { name: document.getElementById('as-name').value, phone: document.getElementById('as-phone').value, email: document.getElementById('as-email').value, address: document.getElementById('as-address').value },
    recipient: { name: document.getElementById('ar-name').value, phone: document.getElementById('ar-phone').value, email: document.getElementById('ar-email').value, address: document.getElementById('ar-address').value },
    package:   { weight: parseFloat(document.getElementById('ap-weight').value), dimensions: document.getElementById('ap-dim').value, description: document.getElementById('ap-desc').value, value: parseFloat(document.getElementById('ap-value').value) || 0 },
    service:   document.getElementById('ap-service').value,
    notes:     document.getElementById('ap-notes').value,
  };
  try {
    const res = await fetch(`${API}/api/shipments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    document.getElementById('adminSendForm').reset();
    toggleNewPanel();
    await loadShipments();
    showToast(`✅ Spedizione creata: ${data.trackingNumber}`);
  } catch (err) {
    showToast('❌ ' + err.message, true);
  }
}

// ── TOGGLE NEW PANEL ──────────────────────────────────────────────────────────
function toggleNewPanel() {
  document.getElementById('newPanel').classList.toggle('open');
}

// ── TOAST ─────────────────────────────────────────────────────────────────────
function showToast(msg, isError = false) {
  const existing = document.getElementById('toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.id = 'toast';
  toast.textContent = msg;
  Object.assign(toast.style, {
    position: 'fixed', bottom: '1.5rem', right: '1.5rem',
    background: isError ? '#fef2f2' : '#f0fdf4',
    color: isError ? '#dc2626' : '#16a34a',
    border: `1px solid ${isError ? '#fca5a5' : '#86efac'}`,
    padding: '0.8rem 1.4rem', borderRadius: '10px',
    fontWeight: '600', fontSize: '0.9rem',
    boxShadow: '0 4px 20px rgba(0,0,0,0.12)',
    zIndex: '9999', transition: 'opacity 0.3s',
  });
  document.body.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; setTimeout(() => toast.remove(), 300); }, 3000);
}

// ── INIT ──────────────────────────────────────────────────────────────────────
loadShipments();
