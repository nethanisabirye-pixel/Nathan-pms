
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

  // LIVE RESERVATION CREATION
  const reservationFormPanel = document.createElement('div');
  reservationFormPanel.className = 'panel';

  reservationFormPanel.innerHTML = `
    <h3>Create a Live Reservation</h3>
    <p id="bookingFormConnection">Loading guests, rooms and rates...</p>

    <form id="demoReservationForm"
      style="display:grid;gap:12px;max-width:650px;">

      <label>Guest
        <select name="guest_id" id="bookingGuest" required
          style="width:100%;padding:10px;">
          <option value="">Loading guests...</option>
        </select>
      </label>

      <label>Available room
        <select name="room_id" id="bookingRoom" required
          style="width:100%;padding:10px;">
          <option value="">Loading rooms...</option>
        </select>
      </label>

      <label>Nightly rate (UGX)
        <input name="nightly_rate" id="bookingRate"
          type="number" min="1" step="1" required
          style="width:100%;padding:10px;">
      </label>

      <label>Arrival date
        <input name="arrival_date" id="bookingArrival"
          type="date" required style="width:100%;padding:10px;">
      </label>

      <label>Departure date
        <input name="departure_date" id="bookingDeparture"
          type="date" required style="width:100%;padding:10px;">
      </label>

      <label>Adults
        <input name="adults" type="number" min="1"
          value="1" required style="width:100%;padding:10px;">
      </label>

      <label>Children
        <input name="children" type="number" min="0"
          value="0" required style="width:100%;padding:10px;">
      </label>

      <label>Booking source
        <select name="booking_source" required
          style="width:100%;padding:10px;">
          <option value="direct">Direct</option>
          <option value="telephone">Telephone</option>
          <option value="email">Email</option>
          <option value="walk_in">Walk-in</option>
          <option value="website">Website</option>
          <option value="OTA">Online Travel Agency</option>
          <option value="corporate">Corporate</option>
          <option value="other">Other</option>
        </select>
      </label>

      <label>Special requests (optional)
        <textarea name="special_requests" rows="3"
          style="width:100%;padding:10px;"></textarea>
      </label>

      <button type="submit" id="saveReservationButton">
        Save Reservation
      </button>

      <p id="bookingFormStatus"></p>
    </form>
  `;

reservationsSection.appendChild(reservationFormPanel);

  const bookingForm = document.getElementById('demoReservationForm');
  const bookingGuest = document.getElementById('bookingGuest');
  const bookingRoom = document.getElementById('bookingRoom');
  const bookingRate = document.getElementById('bookingRate');
  const bookingConnection = document.getElementById('bookingFormConnection');
  const bookingStatus = document.getElementById('bookingFormStatus');

  const kampalaDate = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Kampala',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(new Date());

  document.getElementById('bookingArrival').min = kampalaDate;
  document.getElementById('bookingDeparture').min = kampalaDate;

  const roomRateById = new Map();

  // Load registered guests
  const { data: bookingGuests, error: bookingGuestError } = await supabase
    .from('guest_profiles')
    .select('id, full_name, phone')
    .eq('business_id', BUSINESS_ID)
    .order('full_name');

  if (bookingGuestError) {
    bookingConnection.textContent =
      'Guest loading error: ' + bookingGuestError.message;
  } else {
    bookingGuest.innerHTML =
      '<option value="">Select a guest</option>' +
      (bookingGuests || []).map(g => `
        <option value="${escapeHTML(g.id)}">
          ${escapeHTML(g.full_name)} — ${escapeHTML(g.phone)}
        </option>
      `).join('');
  }

  // Load room category rates
  const { data: bookingCategories, error: categoryError } = await supabase
    .from('room_categories')
    .select('id, category_name, base_rate, currency')
    .eq('business_id', BUSINESS_ID)
    .eq('property_id', PROPERTY_ID)
    .eq('status', 'active');

  if (categoryError) {
    bookingConnection.textContent =
      'Rate loading error: ' + categoryError.message;
  }

  const categoryById = new Map(
    (bookingCategories || []).map(c => [c.id, c])
  );

  // Load bookable rooms and their category rates
  const { data: bookingRooms, error: bookingRoomError } = await supabase
    .from('rooms')
    .select('id, room_number, room_status, housekeeping_status, maintenance_status')
    .eq('business_id', BUSINESS_ID)
    .eq('property_id', PROPERTY_ID)
    .eq('room_status', 'vacant')
    .eq('housekeeping_status', 'clean')
    .eq('maintenance_status', 'operational')
    .order('room_number');

  if (bookingRoomError) {
    bookingConnection.textContent =
      'Room loading error: ' + bookingRoomError.message;
  } else {
    const bookableRooms = (bookingRooms || []).filter(room => {
      const category = categoryById.get(room.room_category_id);
      const rate = room.custom_rate ?? category?.base_rate;
      return category && Number(rate) > 0;
    });

    bookingRoom.innerHTML =
      '<option value="">Select a room</option>' +
      bookableRooms.map(room => {
        const category = categoryById.get(room.room_category_id);
        const rate = Number(room.custom_rate ?? category.base_rate);

        roomRateById.set(room.id, rate);

        return `
          <option value="${escapeHTML(room.id)}">
            Room ${escapeHTML(room.room_number)} —
            ${escapeHTML(category.category_name)} —
            UGX ${rate.toLocaleString('en-UG')}
          </option>
        `;
      }).join('');

    bookingConnection.textContent =
      `${(bookingGuests || []).length} guests and ` +
      `${bookableRooms.length} bookable rooms loaded.`;
  }

  // Automatically fill the selected room's nightly rate
  bookingRoom.addEventListener('change', () => {
    bookingRate.value =
      roomRateById.get(bookingRoom.value) || '';
  });

  // Save reservation through the database function
  bookingForm.addEventListener('submit', async event => {
    event.preventDefault();

    const button = document.getElementById('saveReservationButton');
    const values = new FormData(bookingForm);

    const guestId = String(values.get('guest_id'));
    const roomId = String(values.get('room_id'));
    const arrival = String(values.get('arrival_date'));
    const departure = String(values.get('departure_date'));
    const rate = Number(values.get('nightly_rate'));
    const adults = Number(values.get('adults'));
    const children = Number(values.get('children'));

    if (!guestId || !roomId) {
      bookingStatus.textContent = 'Please select a guest and room.';
      return;
    }

    if (departure <= arrival) {
      bookingStatus.textContent =
        'Departure must be later than arrival.';
      return;
    }

    if (!Number.isFinite(rate) || rate <= 0) {
      bookingStatus.textContent =
        'Please enter a valid nightly rate.';
      return;
    }

    if (!Number.isInteger(adults) || adults < 1 ||
        !Number.isInteger(children) || children < 0) {
      bookingStatus.textContent =
        'Please enter valid guest numbers.';
      return;
    }

    button.disabled = true;
    bookingStatus.textContent = 'Saving reservation...';

    const { data: newReservation, error: createError } =
      await supabase.rpc('create_hotel_reservation', {
        p_business_id: BUSINESS_ID,
        p_property_id: PROPERTY_ID,
        p_guest_id: guestId,
        p_arrival_date: arrival,
        p_departure_date: departure,
        p_room_ids: [roomId],
        p_nightly_rates: [rate],
        p_adults: adults,
        p_children: children,
        p_booking_source: String(values.get('booking_source')),
        p_special_requests:
          String(values.get('special_requests')).trim() || null
      });

    button.disabled = false;

    if (createError) {
      bookingStatus.textContent =
        'Reservation failed: ' + createError.message;
      return;
    }

    bookingStatus.textContent =
      'Reservation saved! Reference ID: ' + newReservation +
      '. Refreshing the live register...';

    bookingForm.reset();

    setTimeout(() => window.location.reload(), 1500);
  });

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
<th>Occupancy</th>
<th>Housekeeping</th>
<th>Update</th>
<th>Maintenance</th>
          </tr>
        </thead>
        <tbody id="liveRoomsBody">
          <tr><td colspan="5">Loading...</td></tr>
        </tbody>
      </table>
    </div>
  `;
  roomsSection.appendChild(roomPanel);
// MAINTENANCE MANAGEMENT
const maintenancePanel = document.createElement('div');
maintenancePanel.className = 'panel';

maintenancePanel.innerHTML = `
  <h3>Maintenance Management</h3>
  <p id="maintenanceStatus">Loading maintenance records...</p>

  <form id="maintenanceRequestForm"
    style="display:grid;gap:12px;max-width:650px;">

    <label>Room
      <select id="maintenanceRoom" required>
        <option value="">Select room</option>
      </select>
    </label>

    <label>Issue title
      <input id="maintenanceTitle"
        type="text"
        required
        placeholder="e.g. Leaking bathroom tap">
    </label>

    <label>Description
      <textarea id="maintenanceDescription"
        placeholder="Describe the fault"></textarea>
    </label>

    <label>Priority
      <select id="maintenancePriority">
        <option value="low">Low</option>
        <option value="medium" selected>Medium</option>
        <option value="high">High</option>
        <option value="urgent">Urgent</option>
      </select>
    </label>

    <button type="submit">Report Maintenance Issue</button>
  </form>

  <h4>Maintenance Requests</h4>
  <div style="overflow-x:auto;">
    <table>
      <thead>
        <tr>
          <th>Room</th>
          <th>Issue</th>
          <th>Priority</th>
          <th>Status / Update</th>
        </tr>
      </thead>
      <tbody id="maintenanceRequestsBody">
        <tr><td colspan="4">Loading...</td></tr>
      </tbody>
    </table>
  </div>
`;

roomsSection.appendChild(maintenancePanel);
  const roomStatus = document.getElementById('roomConnectionStatus');
  const roomBody = document.getElementById('liveRoomsBody');

  const { data: rooms, error: roomError } = await supabase
    .from('rooms')
    .select('id, room_number, room_status, housekeeping_status, maintenance_status')
    .eq('business_id', BUSINESS_ID)
    .eq('property_id', PROPERTY_ID)
    .order('room_number');

  if (roomError) {
    roomStatus.textContent = 'Room connection error: ' + roomError.message;
    roomBody.innerHTML =
      '<tr><td colspan="5">Unable to load rooms.</td></tr>';
  } else {
    const list = rooms || [];

    roomBody.innerHTML = list.map(room => `
  <tr>
    <td>${escapeHTML(room.room_number)}</td>
    <td>${escapeHTML(room.room_status)}</td>
    <td>
      <select class="housekeeping-status-select"
        data-room-id="${escapeHTML(room.id)}">
        <option value="clean" ${room.housekeeping_status === 'clean' ? 'selected' : ''}>Clean</option>
        <option value="dirty" ${room.housekeeping_status === 'dirty' ? 'selected' : ''}>Dirty</option>
        <option value="cleaning" ${room.housekeeping_status === 'cleaning' ? 'selected' : ''}>Cleaning</option>
        <option value="inspected" ${room.housekeeping_status === 'inspected' ? 'selected' : ''}>Inspected</option>
      </select>
    </td>
    <td>
      <button type="button"
        class="update-housekeeping-btn"
        data-room-id="${escapeHTML(room.id)}">
        Save
      </button>
    </td>
    <td>${escapeHTML(room.maintenance_status)}</td>
  </tr>
`).join('') || '<tr><td colspan="5">No rooms found.</td></tr>';
roomBody.addEventListener('click', async (event) => {
  const button = event.target.closest('.update-housekeeping-btn');
  if (!button) return;

  const row = button.closest('tr');
  const select = row.querySelector('.housekeeping-status-select');

  if (!select) return;

  button.disabled = true;
  button.textContent = 'Saving...';

  const { error } = await supabase.rpc(
    'update_room_housekeeping_status',
    {
      p_business_id: BUSINESS_ID,
      p_property_id: PROPERTY_ID,
      p_room_id: button.dataset.roomId,
      p_housekeeping_status: select.value
    }
  );

  if (error) {
    roomStatus.textContent = 'Housekeeping update failed: ' + error.message;
    button.disabled = false;
    button.textContent = 'Save';
    return;
  }

  roomStatus.textContent =
    'Room ' + button.dataset.roomId +
    ' housekeeping updated to ' + select.value + '.';

  button.textContent = 'Saved';
});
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
    // LOAD ROOMS INTO MAINTENANCE FORM
    const maintenanceRoomSelect =
      document.getElementById('maintenanceRoom');

    maintenanceRoomSelect.innerHTML =
      '<option value="">Select room</option>' +
      list.map(room => `
        <option value="${escapeHTML(room.id)}">
          Room ${escapeHTML(room.room_number)}
        </option>
      `).join('');

    // LOAD MAINTENANCE REQUESTS
    const maintenanceStatus =
      document.getElementById('maintenanceStatus');

    const maintenanceBody =
      document.getElementById('maintenanceRequestsBody');

    const { data: maintenanceRequests, error: maintenanceError } =
      await supabase
        .from('maintenance_requests')
        .select('id, room_id, issue_title, priority, status')
        .eq('business_id', BUSINESS_ID)
        .eq('property_id', PROPERTY_ID)
        .order('reported_at', { ascending: false });

    if (maintenanceError) {
      maintenanceStatus.textContent =
        'Maintenance loading error: ' + maintenanceError.message;
    } else {
      const requests = maintenanceRequests || [];

      maintenanceBody.innerHTML = requests.map(request => {
        const room = list.find(r => r.id === request.room_id);

        return `
          <tr>
            <td>${room ? escapeHTML(room.room_number) : 'Unknown'}</td>
            <td>${escapeHTML(request.issue_title)}</td>
            <td>${escapeHTML(request.priority)}</td>
            <td>
  <select class="maintenance-progress-select"
    data-request-id="${escapeHTML(request.id)}">
    <option value="pending" ${request.status === 'pending' ? 'selected' : ''}>Pending</option>
    <option value="in_progress" ${request.status === 'in_progress' ? 'selected' : ''}>In Progress</option>
    <option value="completed" ${request.status === 'completed' ? 'selected' : ''}>Completed</option>
    <option value="cancelled" ${request.status === 'cancelled' ? 'selected' : ''}>Cancelled</option>
  </select>
  <button type="button"
    class="save-maintenance-progress"
    data-request-id="${escapeHTML(request.id)}">
    Update
  </button>
</td>
          </tr>
        `;
      }).join('') ||
        '<tr><td colspan="4">No maintenance requests yet.</td></tr>';

      maintenanceStatus.textContent =
        `Connected successfully: ${requests.length} maintenance requests loaded.`;
    }
maintenanceBody.addEventListener('click', async (event) => {
  const button = event.target.closest('.save-maintenance-progress');
  if (!button) return;

  const row = button.closest('tr');
  const select = row.querySelector('.maintenance-progress-select');
  if (!select) return;

  button.disabled = true;
  button.textContent = 'Updating...';

  const { error } = await supabase.rpc(
    'update_maintenance_request',
    {
      p_business_id: BUSINESS_ID,
      p_request_id: button.dataset.requestId,
      p_status: select.value,
      p_resolution_notes: null
    }
  );

  if (error) {
    maintenanceStatus.textContent =
      'Maintenance update failed: ' + error.message;
    button.disabled = false;
    button.textContent = 'Update';
    return;
  }

  maintenanceStatus.textContent =
    'Maintenance request updated successfully!';

  window.location.reload();
});
const maintenanceForm =
  document.getElementById('maintenanceRequestForm');

maintenanceForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const submitButton =
    maintenanceForm.querySelector('button[type="submit"]');

  submitButton.disabled = true;
  submitButton.textContent = 'Submitting...';

  maintenanceStatus.textContent = 'Submitting maintenance request...';

  const { data, error } = await supabase.rpc(
    'create_maintenance_request',
    {
      p_business_id: BUSINESS_ID,
      p_property_id: PROPERTY_ID,
      p_room_id: document.getElementById('maintenanceRoom').value,
      p_issue_title: document.getElementById('maintenanceTitle').value,
      p_issue_description: document.getElementById('maintenanceDescription').value,
      p_priority: document.getElementById('maintenancePriority').value
    }
  );

  if (error) {
    maintenanceStatus.textContent =
      'Maintenance submission failed: ' + error.message;

    submitButton.disabled = false;
    submitButton.textContent = 'Report Maintenance Issue';
    return;
  }

  maintenanceStatus.textContent =
    'Maintenance request submitted successfully!';

  maintenanceForm.reset();

  setTimeout(() => window.location.reload(), 1500);
});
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
          <td>
  ${escapeHTML(booking.reservation_status)}
  ${booking.reservation_status === 'pending' ? `
    <button
      type="button"
      class="confirm-reservation-btn"
      data-reservation-id="${escapeHTML(booking.id)}">
      Confirm Booking
    </button>
  ` : ''}
  ${booking.reservation_status === 'confirmed' ? `
    <button
      type="button"
      class="check-in-btn"
      data-reservation-id="${escapeHTML(booking.id)}">
      Check In Guest
    </button>
  ` : ''}
</td>
          <td>${guestCount}</td>
          <td>${escapeHTML(booking.booking_source)}</td>
        </tr>
      `;
    }).join('') ||
      '<tr><td colspan="9">No reservations recorded yet.</td></tr>';
reservationBody.addEventListener('click', async event => {
  const button = event.target.closest(
    '.confirm-reservation-btn, .check-in-btn'
  );

  if (!button) return;

  const reservationId = button.dataset.reservationId;
  const isCheckIn = button.classList.contains('check-in-btn');

  if (isCheckIn &&
      !window.confirm('Check this guest in and open their folio?')) {
    return;
  }

  button.disabled = true;
  button.textContent = isCheckIn ? 'Checking in...' : 'Confirming...';

  const functionName = isCheckIn
    ? 'check_in_reservation'
    : 'confirm_hotel_reservation';

  const functionArgs = isCheckIn
    ? {
        p_business_id: BUSINESS_ID,
        p_reservation_id: reservationId
      }
    : {
        p_reservation_id: reservationId
      };

  const { error } = await supabase.rpc(functionName, functionArgs);

  if (error) {
    button.disabled = false;
    button.textContent = isCheckIn ? 'Check In Guest' : 'Confirm Booking';
    reservationStatus.textContent =
      'Operation failed: ' + error.message;
    return;
  }

  reservationStatus.textContent = isCheckIn
    ? 'Guest checked in successfully! Folio opened. Refreshing...'
    : 'Booking confirmed successfully! Refreshing...';

  setTimeout(() => window.location.reload(), 1200);
});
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
    // LIVE GUEST FOLIO REGISTER
    const folioPanel = document.createElement('div');
    folioPanel.className = 'panel';

    folioPanel.innerHTML = `
      <h3>Live Guest Folio Register</h3>
      <p id="folioConnectionStatus">Loading guest accounts...</p>
      <button type="button" id="refreshFoliosBtn">Refresh Folios</button>
      <div style="overflow-x:auto;">
        <table>
          <thead>
            <tr>
              <th>Folio No.</th>
              <th>Guest</th>
              <th>Booking Ref</th>
              <th>Arrival</th>
              <th>Departure</th>
              <th>Balance (UGX)</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody id="liveFoliosBody"></tbody>
        </table>
      </div>
    `;

    guestsSection.appendChild(folioPanel);

    const folioStatus = document.getElementById('folioConnectionStatus');
    const folioBody = document.getElementById('liveFoliosBody');

    async function loadFolios() {
      folioStatus.textContent = 'Loading guest folios...';

      const { data: folios, error } = await supabase.rpc(
        'list_guest_folios',
        {
          p_business_id: BUSINESS_ID,
          p_property_id: PROPERTY_ID,
          p_limit: 50,
          p_offset: 0
        }
      );

      if (error) {
        folioStatus.textContent = 'Folio loading error: ' + error.message;
        return;
      }

      folioBody.innerHTML = (folios || []).map(f => `
        <tr>
          <td>${escapeHTML(f.folio_number)}</td>
          <td>${escapeHTML(f.guest_name)}</td>
          <td>${escapeHTML(f.booking_reference)}</td>
          <td>${escapeHTML(f.arrival_date)}</td>
          <td>${escapeHTML(f.departure_date)}</td>
          <td>${Number(f.outstanding_balance || 0).toLocaleString('en-US')}</td>
          <td>${escapeHTML(f.folio_status)}</td>
<td>
  ${f.folio_number === 'FOL-E1FA6D112389' &&
    f.folio_status === 'open' &&
    Number(f.outstanding_balance || 0) === 100000 ? `
    <button type="button"
      class="post-demo-cash-payment"
      data-folio-id="${escapeHTML(f.folio_id)}">
      Record UGX 50,000 Cash Payment
    </button>
  ` : '—'}
</td>
        </tr>
      `).join('') || '<tr><td colspan="7">No guest folios found yet. Check in a guest to open a folio.</td></tr>';

      folioStatus.textContent =
        `Connected successfully: ${(folios || []).length} guest folios loaded.`;
    }

    document.getElementById('refreshFoliosBtn')
      .addEventListener('click', loadFolios);
    folioBody.addEventListener('click', async event => {
      const button = event.target.closest(
  '.post-demo-room-charge, .post-demo-cash-payment'
);
if (!button) return;

const isCashPayment = button.classList.contains(
  'post-demo-cash-payment'
);

      if (!window.confirm(
  isCashPayment
    ? 'Record UGX 50,000 cash payment from Alex Demo Guest?'
    : 'Post one night Standard Room charge of UGX 100,000 to Alex Demo Guest?'
)) return;

      button.disabled = true;
      button.textContent = isCashPayment ? 'Recording payment...' : 'Posting...';

      const { data, error } = await supabase.rpc(
  'post_guest_folio_entry',
  {
    p_business_id: BUSINESS_ID,
    p_folio_id: button.dataset.folioId,
    p_entry_type: isCashPayment ? 'payment' : 'charge',
    p_description: isCashPayment
      ? 'Partial cash payment received from Alex Demo Guest'
      : 'One night Standard Room accommodation — Room 2001',
    p_amount: isCashPayment ? 50000 : 100000,
    p_department: 'FO',
    p_payment_method: isCashPayment ? 'cash' : null,
    p_reference_number: 'NTH-A4566864C5'
  }
);

     if (error) {
  button.disabled = false;
  button.textContent = isCashPayment
    ? 'Record UGX 50,000 Cash Payment'
    : 'Post UGX 100,000 Room Charge';

  folioStatus.textContent =
    (isCashPayment ? 'Payment failed: ' : 'Charge failed: ') +
    error.message;
  return;
}

      folioStatus.textContent = isCashPayment
  ? 'UGX 50,000 cash payment recorded. Refreshing folio...'
  : 'Room charge posted successfully. Refreshing folio...';

      await loadFolios();
    });
    await loadFolios();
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
