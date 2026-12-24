const contactForm = document.querySelector('#contact-form');
const contactMessage = document.querySelector('#contact-message');
contactForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = contactForm.querySelector('button');
  const data = new FormData(contactForm);
  button.disabled = true;
  contactMessage.textContent = '';
  try {
    const response = await fetch('/api/contact', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: data.get('name'), message: data.get('message') })
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    contactMessage.textContent = result.message;
    contactForm.reset();
  } catch (error) {
    contactMessage.textContent = error.message || 'Could not send your message.';
  } finally {
    button.disabled = false;
  }
});
