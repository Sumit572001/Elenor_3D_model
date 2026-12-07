// Nyati Elenor tour · where the booking form sends requests and where availability is read from.
// The Elenor backend answers /config.js itself (pointing at its own /api/enquiries and /api/inventory); this file is used
// only when the built site is put on a static host. Empty = not connected: the form says nothing was sent and gives the
// phone number, and every unit shows "Availability on request".
window.ELENOR_CONFIG = { booking: '', inventory: '' };
