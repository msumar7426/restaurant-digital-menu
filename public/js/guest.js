const guestForm = document.querySelector('#guest-form');
const guestMessage = document.querySelector('#guest-message');
const clearGuest = document.querySelector('#clear-guest');
const guestKey = 'smoke-flame-guest';
function showGuest() {
  const guest = JSON.parse(localStorage.getItem(guestKey) || 'null');
  if (!guest) return;
  guestForm.elements.name.value = guest.name;
  guestForm.elements.table.value = guest.table;
  clearGuest.hidden = false;
}
guestForm.addEventListener('submit', event => {
  event.preventDefault();
  const data = new FormData(guestForm);
  localStorage.setItem(guestKey, JSON.stringify({ name: data.get('name').trim(), table: data.get('table') }));
  guestMessage.textContent = 'Guest details saved on this device.';
  clearGuest.hidden = false;
});
clearGuest.addEventListener('click', () => {
  localStorage.removeItem(guestKey);
  guestForm.reset();
  clearGuest.hidden = true;
  guestMessage.textContent = 'Saved details cleared.';
});
showGuest();
