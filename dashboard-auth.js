import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const supabase = createClient(
  'https://lunzzmmdymivusdnhusi.supabase.co',
  'sb_publishable_sQ-Tm7rVfSiilI4WKJ_fYA_QtzYTrMm'
);

document.body.style.visibility = 'hidden';

const { data, error } = await supabase.auth.getSession();

if (error || !data.session) {
  window.location.replace('./index.html');
} else {
  document.body.style.visibility = 'visible';

  const roomsSection = document.getElementById('rooms');
  const overviewCards = document.querySelectorAll('#overview .card strong');

  const panel = document.createElement('div');
  panel.className = 'panel';
  panel.innerHTML = `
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

  roomsSection.appendChild(panel);

  const status = document.getElementById('roomConnectionStatus');
  const body = document.getElementById('liveRoomsBody');

  const { data: rooms, error: roomError } = await supabase
    .from('rooms')
    .select('room_number, room_status, housekeeping_status, maintenance_status')
    .order('room_number');

  if (roomError) {
    status.textContent = 'Room connection error: ' + roomError.message;
    body.innerHTML = '<tr><td colspan="4">Unable to load rooms.</td></tr>';
  } else {
    const list = rooms || [];

    const escapeHTML = value =>
      String(value ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      })[c]);

    body.innerHTML = list.map(room => `
      <tr>
        <td>${escapeHTML(room.room_number)}</td>
        <td>${escapeHTML(room.room_status)}</td>
        <td>${escapeHTML(room.housekeeping_status)}</td>
        <td>${escapeHTML(room.maintenance_status)}</td>
      </tr>
    `).join('') || '<tr><td colspan="4">No rooms found.</td></tr>';

    status.textContent = `Connected successfully: ${list.length} live rooms loaded.`;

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
}
