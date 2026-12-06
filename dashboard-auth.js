
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabase = createClient(
  'https://lunzzmmdymivusdnhusi.supabase.co',
  'sb_publishable_sQ-Tm7rVfSiilI4WKJ_fYA_QtzYTrMm'
);

const BUSINESS_ID = 'ee5e1298-0b22-4e15-b6ff-de03a468670e';
const PROPERTY_ID = '1c1e1810-bf65-43c6-a2a3-1ac23d52c941';

document.body.style.visibility = 'hidden';

const { data, error } = await supabase.auth.getSession();

if (error || !data.session) {
  window.location.replace('./index.html');
} else {
  document.body.style.visibility = 'visible';

  const escapeHTML = value =>
    String(value ?? '').replace(/[&<>"']/g, c => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[c]);

  const overviewCards = document.querySelectorAll(
    '#overview .card strong'
  );

  const roomsSection = document.getElementById('rooms');
  const reservationsSection = document.getElementById('reservations');

  // LIVE ROOM REGISTER
  const roomPanel = document.createElement('div');
  roomPanel.className = 'panel';
  roomPanel.innerHTML = `
    <h3>Live Room Register</h3>
    <p id="roomConnectionStatus">Connecting to hotel records...</p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Room</th>
            <th>Status</th>
            <th>Housekeeping</th>
            <th>Maintenance</th>
          </tr>
        </thead>
        <tbody id="liveRoomsBody">
          <tr><td colspan="4">Loading...</td></tr>
        </tbody>
      </table>
    </div>
  `;
  roomsSection.appendChild(roomPanel);

  const roomStatus = document.getElementById('roomConnectionStatus');
  const roomBody = document.getElementById('liveRoomsBody');

  const { data: rooms, error: roomError } = await supabase
    .from('rooms')
    .select('room_number, room_status, housekeeping_status, maintenance_status')
    .eq('business_id', BUSINESS_ID)
    .eq('property_id', PROPERTY_ID)
    .order('room_number');

  if (roomError) {
    roomStatus.textContent = 'Room connection error: ' + roomError.message;
    roomBody.innerHTML =
      '<tr><td colspan="4">Unable to load rooms.</td></tr>';
  } else {
    const list = rooms || [];

    roomBody.innerHTML = list.map(room => `
      <tr>
        <td>${escapeHTML(room.room_number)}</td>
        <td>${escapeHTML(room.room_status)}</td>
        <td>${escapeHTML(room.housekeeping_status)}</td>
        <td>${escapeHTML(room.maintenance_status)}</td>
      </tr>
    `).join('') || '<tr><td colspan="4">No rooms found.</td></tr>';

    roomStatus.textContent =
      `Connected successfully: ${list.length} live rooms loaded.`;

    if (overviewCards.length >= 3) {
      overviewCards[0].textContent = list.length;
      overviewCards[1].textContent = list.filter(
        r => r.room_status === 'occupied'
      ).length;
      overviewCards[2].textContent = list.filter(
        r => r.room_status === 'vacant' &&
             r.housekeeping_status === 'clean' &&
             r.maintenance_status === 'operational'
      ).length;
    }
  }

  // LIVE RESERVATION REGISTER
  const reservationPanel = document.createElement('div');
  reservationPanel.className = 'panel';
  reservationPanel.innerHTML = `
    <h3>Live Reservation Register</h3>
    <p id="reservationConnectionStatus">
      Connecting to reservation records...
    </p>
    <div class="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Booking Reference</th>
            <th>Guest</th>
            <th>Phone</th>
            <th>Arrival</th>
            <th>Departure</th>
            <th>Room(s)</th>
            <th>Status</th>
            <th>Guests</th>
            <th>Source</th>
          </tr>
        </thead>
        <tbody id="liveReservationsBody">
          <tr><td colspan="9">Loading...</td></tr>
        </tbody>
      </table>
    </div>
  `;
  reservationsSection.appendChild(reservationPanel);

  const reservationStatus = document.getElementById(
    'reservationConnectionStatus'
  );
  const reservationBody = document.getElementById(
    'liveReservationsBody'
  );

  const { data: reservations, error: reservationError } = await supabase
    .from('reservations')
    .select(`
      id,
      booking_reference,
      booking_source,
      reservation_status,
      arrival_date,
      departure_date,
      adults,
      children,
      guest_profiles!reservations_guest_fk(full_name, phone),
      reservation_rooms!reservation_rooms_reservation_fk(
        nightly_rate,
        rooms!reservation_rooms_room_fk(room_number)
      )
    `)
    .eq('business_id', BUSINESS_ID)
    .eq('property_id', PROPERTY_ID)
    .order('arrival_date');

  if (reservationError) {
    reservationStatus.textContent =
      'Reservation connection error: ' + reservationError.message;
    reservationBody.innerHTML =
      '<tr><td colspan="9">Unable to load reservations.</td></tr>';
  } else {
    const bookings = reservations || [];

    const todayParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Africa/Kampala',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(new Date());

    const today = `${todayParts.find(p => p.type === 'year').value}-${todayParts.find(p => p.type === 'month').value}-${todayParts.find(p => p.type === 'day').value}`;

    const todaysCheckIns = bookings.filter(
      r => r.arrival_date === today &&
           r.reservation_status === 'confirmed'
    ).length;

    const todaysCheckOuts = bookings.filter(
      r => r.departure_date === today &&
           r.reservation_status === 'checked_in'
    ).length;

    if (overviewCards.length >= 6) {
      overviewCards[3].textContent = bookings.length;
      overviewCards[4].textContent = todaysCheckIns;
      overviewCards[5].textContent = todaysCheckOuts;
    }

    reservationBody.innerHTML = bookings.map(booking => {
      const guest = booking.guest_profiles || {};
      const allocations = booking.reservation_rooms || [];

      const roomNumbers = allocations
        .map(item => item.rooms?.room_number)
        .filter(Boolean)
        .join(', ');

      const guestCount =
        Number(booking.adults || 0) + Number(booking.children || 0);

      return `
        <tr>
          <td>${escapeHTML(booking.booking_reference)}</td>
          <td>${escapeHTML(guest.full_name)}</td>
          <td>${escapeHTML(guest.phone)}</td>
          <td>${escapeHTML(booking.arrival_date)}</td>
          <td>${escapeHTML(booking.departure_date)}</td>
          <td>${escapeHTML(roomNumbers || 'Not assigned')}</td>
          <td>${escapeHTML(booking.reservation_status)}</td>
          <td>${guestCount}</td>
          <td>${escapeHTML(booking.booking_source)}</td>
        </tr>
      `;
    }).join('') ||
      '<tr><td colspan="9">No reservations recorded yet.</td></tr>';

    reservationStatus.textContent =
      `Connected successfully: ${bookings.length} live reservations loaded.`;
  }

  // LIVE GUEST REGISTRATION
  const guestsSection = document.getElementById('guests');

  if (guestsSection) {
    const guestPanel = document.createElement('div');
    guestPanel.className = 'panel';

    guestPanel.innerHTML = `
      <h3>Register a Guest</h3>
      <form id="demoGuestForm" style="display:grid;gap:10px;max-width:600px;">
        <label>Full name
          <input name="full_name" required maxlength="120" placeholder="Guest full name" style="width:100%;padding:10px;">
        </label>
        <label>Phone number
          <input name="phone" required maxlength="30" placeholder="Guest phone" style="width:100%;padding:10px;">
        </label>
        <label>Email (optional)
          <input name="email" type="email" maxlength="160" placeholder="guest@example.com" style="width:100%;padding:10px;">
        </label>
        <label>Nationality (optional)
          <input name="nationality" maxlength="80" placeholder="e.g. Ugandan" style="width:100%;padding:10px;">
        </label>
        <button type="submit">Save Guest</button>
        <p id="guestFormStatus"></p>
      </form>
    `;

    guestsSection.appendChild(guestPanel);

    const listPanel = document.createElement('div');
    listPanel.className = 'panel';
    listPanel.innerHTML = `
      <h3>Live Guest Register</h3>
      <p id="guestConnectionStatus">Loading...</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Name</th><th>Phone</th><th>Email</th><th>Nationality</th></tr>
          </thead>
          <tbody id="liveGuestsBody"></tbody>
        </table>
      </div>
    `;

    guestsSection.appendChild(listPanel);

    const guestStatus = document.getElementById('guestConnectionStatus');
    const guestBody = document.getElementById('liveGuestsBody');

    async function loadGuests() {
      guestStatus.textContent = 'Loading guest records...';

      const { data: guests, error } = await supabase
        .from('guest_profiles')
        .select('full_name, phone, email, nationality')
        .eq('business_id', BUSINESS_ID)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) {
        guestStatus.textContent = 'Error: ' + error.message;
        return;
      }

      guestBody.innerHTML = (guests || []).map(g => `
        <tr>
          <td>${escapeHTML(g.full_name)}</td>
          <td>${escapeHTML(g.phone)}</td>
          <td>${escapeHTML(g.email)}</td>
          <td>${escapeHTML(g.nationality)}</td>
        </tr>
      `).join('') || '<tr><td colspan="4">No guests registered yet.</td></tr>';

      guestStatus.textContent =
        `Connected successfully: ${(guests || []).length} guests loaded.`;
    }

    await loadGuests();

    document.getElementById('demoGuestForm').addEventListener('submit', async event => {
      event.preventDefault();

      const form = event.currentTarget;
      const button = form.querySelector('button');
      const status = document.getElementById('guestFormStatus');
      const values = new FormData(form);

      const guest = {
        business_id: BUSINESS_ID,
        full_name: String(values.get('full_name')).trim(),
        phone: String(values.get('phone')).trim(),
        email: String(values.get('email')).trim() || null,
        nationality: String(values.get('nationality')).trim() || null
      };

      button.disabled = true;
      status.textContent = 'Saving guest...';

      const { error } = await supabase
        .from('guest_profiles')
        .insert(guest);

      button.disabled = false;

      if (error) {
        status.textContent = 'Could not save guest: ' + error.message;
        return;
      }

      status.textContent = 'Guest saved successfully!';
      form.reset();
      await loadGuests();
    });
  }

}
