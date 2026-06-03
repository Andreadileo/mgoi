const express = require('express');
const cors = require('cors');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// --- In-memory DB ---
const STATUSES = [
  'Ordine creato',
  'Ritirato dal mittente',
  'In transito',
  'Arrivato al centro smistamento',
  'In consegna',
  'Consegnato',
];

function generateTrackingNumber() {
  const date = new Date();
  const d = date.toISOString().slice(0, 10).replace(/-/g, '');
  const rand = Math.floor(Math.random() * 90000) + 10000;
  return `FX-${d}-${rand}`;
}

// Gap in minuti tra uno step e il successivo (realistico per un corriere)
const STEP_GAPS_MINUTES = [0, 90, 180, 120, 240, 60];

function buildTimeline(statusIndex, createdAt) {
  const timeline = [];
  let t = new Date(createdAt);
  for (let i = 0; i <= statusIndex; i++) {
    if (i > 0) t = new Date(t.getTime() + STEP_GAPS_MINUTES[i] * 60 * 1000);
    timeline.push({
      status: STATUSES[i],
      timestamp: t.toISOString(),
      location: pickLocation(i),
    });
  }
  return timeline;
}

function pickLocation(step) {
  const locations = [
    'Roma, IT', 'Roma Sud Hub', 'Milano Smistamento', 'Milano Nord',
    'Destinazione finale', 'Consegnato',
  ];
  return locations[step] || 'In transito';
}

function hoursAgo(h) {
  return new Date(Date.now() - h * 60 * 60 * 1000).toISOString();
}

function daysFromNow(d) {
  const t = new Date();
  t.setDate(t.getDate() + d);
  return t.toISOString().slice(0, 10);
}

// Spedizione 1: partita stamattina, ora "In consegna" → arriva oggi
// Spedizione 2: partita ieri, consegnata stamattina → storico completato
// Spedizione 3: appena ritirata dal corriere → in corso
let shipments = [
  {
    id: uuidv4(),
    trackingNumber: 'FX-20260602-11234',
    sender: { name: 'Marco Rossi', address: 'Via Roma 1, Milano', phone: '+39 02 1234567', email: 'marco@example.com' },
    recipient: { name: 'Giulia Bianchi', address: 'Via Napoli 5, Roma', phone: '+39 06 7654321', email: 'giulia@example.com' },
    package: { weight: 2.5, dimensions: '30x20x15 cm', description: 'Libri', value: 50 },
    statusIndex: 4,           // "In consegna" — partita stamattina, arriva oggi
    service: 'Express',
    estimatedDelivery: daysFromNow(0),
    createdAt: hoursAgo(8),   // ordine creato 8 ore fa
    notes: '',
  },
  {
    id: uuidv4(),
    trackingNumber: 'FX-20260601-98765',
    sender: { name: 'Luca Ferrari', address: 'Corso Vittorio 10, Torino', phone: '+39 011 9876543', email: 'luca@example.com' },
    recipient: { name: 'Sofia Marino', address: 'Via Garibaldi 22, Napoli', phone: '+39 081 1234567', email: 'sofia@example.com' },
    package: { weight: 5.0, dimensions: '40x30x20 cm', description: 'Elettronica', value: 350 },
    statusIndex: 5,           // Consegnata stamattina
    service: 'Standard',
    estimatedDelivery: daysFromNow(0),
    createdAt: hoursAgo(32),  // ordine creato ieri
    notes: 'Fragile',
  },
  {
    id: uuidv4(),
    trackingNumber: 'FX-20260603-55543',
    sender: { name: 'Anna Conti', address: 'Via Verdi 3, Bologna', phone: '+39 051 4567890', email: 'anna@example.com' },
    recipient: { name: 'Roberto Esposito', address: 'Piazza Duomo 1, Firenze', phone: '+39 055 9876543', email: 'roberto@example.com' },
    package: { weight: 1.2, dimensions: '20x15x10 cm', description: 'Abbigliamento', value: 120 },
    statusIndex: 1,           // "Ritirato dal mittente" — appena presa in carico
    service: 'Economy',
    estimatedDelivery: daysFromNow(3),
    createdAt: hoursAgo(2),   // ordine creato 2 ore fa
    notes: '',
  },
];

// --- Helpers ---
function enrichShipment(s) {
  return {
    ...s,
    currentStatus: STATUSES[s.statusIndex],
    isDelivered: s.statusIndex === STATUSES.length - 1,
    timeline: buildTimeline(s.statusIndex, s.createdAt),
  };
}

// ============================
//  PUBLIC API
// ============================

// Track a shipment
app.get('/api/track/:trackingNumber', (req, res) => {
  const s = shipments.find(
    (x) => x.trackingNumber.toLowerCase() === req.params.trackingNumber.toLowerCase()
  );
  if (!s) return res.status(404).json({ error: 'Spedizione non trovata.' });
  res.json(enrichShipment(s));
});

// Create new shipment (customer sends package)
app.post('/api/shipments', (req, res) => {
  const { sender, recipient, package: pkg, service, notes } = req.body;
  if (!sender || !recipient || !pkg) {
    return res.status(400).json({ error: 'Dati mancanti.' });
  }

  const today = new Date();
  const delivery = new Date(today);
  delivery.setDate(delivery.getDate() + (service === 'Express' ? 1 : service === 'Standard' ? 3 : 5));

  const newShipment = {
    id: uuidv4(),
    trackingNumber: generateTrackingNumber(),
    sender,
    recipient,
    package: pkg,
    statusIndex: 0,
    service: service || 'Standard',
    estimatedDelivery: delivery.toISOString().slice(0, 10),
    createdAt: today.toISOString(),
    notes: notes || '',
  };

  shipments.push(newShipment);
  res.status(201).json(enrichShipment(newShipment));
});

// ============================
//  ADMIN API
// ============================

// List all shipments
app.get('/api/admin/shipments', (req, res) => {
  const { status, search } = req.query;
  let result = shipments.map(enrichShipment);

  if (status && status !== 'all') {
    result = result.filter((s) => s.currentStatus === status);
  }
  if (search) {
    const q = search.toLowerCase();
    result = result.filter(
      (s) =>
        s.trackingNumber.toLowerCase().includes(q) ||
        s.sender.name.toLowerCase().includes(q) ||
        s.recipient.name.toLowerCase().includes(q)
    );
  }
  res.json(result);
});

// Update shipment status
app.put('/api/admin/shipments/:id/status', (req, res) => {
  const s = shipments.find((x) => x.id === req.params.id);
  if (!s) return res.status(404).json({ error: 'Spedizione non trovata.' });

  const { statusIndex } = req.body;
  if (statusIndex < 0 || statusIndex >= STATUSES.length) {
    return res.status(400).json({ error: 'Stato non valido.' });
  }

  s.statusIndex = statusIndex;
  res.json(enrichShipment(s));
});

// Delete shipment (admin)
app.delete('/api/admin/shipments/:id', (req, res) => {
  const idx = shipments.findIndex((x) => x.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Spedizione non trovata.' });
  shipments.splice(idx, 1);
  res.json({ success: true });
});

// Get statuses list
app.get('/api/statuses', (req, res) => res.json(STATUSES));

// Stats for admin dashboard
app.get('/api/admin/stats', (req, res) => {
  const total = shipments.length;
  const delivered = shipments.filter((s) => s.statusIndex === STATUSES.length - 1).length;
  const inTransit = shipments.filter((s) => s.statusIndex >= 2 && s.statusIndex <= 4).length;
  const pending = shipments.filter((s) => s.statusIndex <= 1).length;
  res.json({ total, delivered, inTransit, pending });
});

// ============================
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Server avviato su http://localhost:${PORT}`));
