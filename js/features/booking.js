/** Agendamento de serviços: monta a mensagem e abre o WhatsApp. */
import { $, $$, escapeHTML, formatBRL, toISODate, fromISODate } from '../lib/dom.js';
import { openDialog, closeDialog } from '../lib/dialog.js';
import { openWhatsApp } from '../lib/whatsapp.js';
import { SERVICES } from '../data/services.js';
import { showToast } from './toast.js';
import { prefillForm, saveCustomer } from './customer.js';

const weekday = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' });
const dayMonth = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' });
const longDate = new Intl.DateTimeFormat('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

const servicePrice = (s) => (s.price == null ? 'Valor sob consulta' : `${formatBRL(s.price)} ${s.unit}`);

/** Exportada para testes. */
export function buildBookingMessage({ service, date, period, vehicle, name }) {
  const when = date
    ? `${weekday.format(date)}, ${dayMonth.format(date)}, de ${period}`
    : `qualquer dia, de ${period}`;
  const lines = [
    'Olá, IlumiCar! Quero agendar um serviço pelo site:',
    '',
    `Serviço: ${service.name} (${servicePrice(service)})`,
    `Dia de preferência: ${when}`,
  ];
  if (vehicle) lines.push(`Veículo: ${vehicle}`);
  if (name) lines.push(`Nome: ${name}`);
  lines.push('', 'Fico no aguardo da confirmação do horário.');
  return lines.join('\n');
}

export function initBooking() {
  const dialog = $('[data-booking]');
  if (!dialog) return null;
  const form = $('[data-booking-form]', dialog);
  const options = $('[data-booking-services]', dialog);
  const dateInput = $('[data-booking-date]', dialog);
  const dateHint = $('[data-booking-date-hint]', dialog);
  const errors = {
    service: $('[data-error-for="service"]', dialog),
    date: $('[data-error-for="date"]', dialog),
  };
  let returnFocus = null;

  // Desenhado a cada abertura: nomes e preços vêm do banco e podem ter mudado.
  function renderOptions() {
    options.innerHTML = SERVICES.map((s) => `
      <label class="service-option">
        <input type="radio" name="service" value="${escapeHTML(s.id)}">
        <span>${escapeHTML(s.name)}<small>${escapeHTML(servicePrice(s))}</small></span>
      </label>`).join('');
  }

  function setError(field, message) {
    const box = errors[field];
    box.hidden = !message;
    box.textContent = message || box.textContent;
    if (field === 'date') dateInput.setAttribute('aria-invalid', message ? 'true' : 'false');
  }

  function updateDateHint() {
    const date = fromISODate(dateInput.value);
    dateHint.textContent = date ? longDate.format(date) : 'Deixe em branco se não tiver preferência.';
    setError('date', '');
  }

  function open(serviceId, opener) {
    returnFocus = opener ?? document.activeElement;
    const today = toISODate(new Date());
    dateInput.min = today;
    if (dateInput.value && dateInput.value < today) dateInput.value = '';
    renderOptions();
    $$('input[name="service"]', form).forEach((input) => { input.checked = input.value === serviceId; });
    setError('service', '');
    updateDateHint();
    prefillForm(form);
    openDialog(dialog);
    (form.querySelector('input[name="service"]:checked') ?? form.querySelector('input[name="service"]')).focus();
  }

  dateInput.addEventListener('change', updateDateHint);
  dateInput.addEventListener('input', updateDateHint);
  form.addEventListener('change', (event) => {
    if (event.target.name === 'service') setError('service', '');
  });

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const service = SERVICES.find((s) => s.id === data.get('service'));
    const rawDate = String(data.get('date') ?? '');
    const date = fromISODate(rawDate);

    let firstInvalid = null;
    if (!service) {
      setError('service', 'Escolha um serviço para continuar.');
      firstInvalid = form.querySelector('input[name="service"]');
    }
    if (rawDate && (!date || rawDate < dateInput.min)) {
      setError('date', 'Escolha uma data a partir de hoje.');
      firstInvalid ??= dateInput;
    }
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const details = {
      service,
      date,
      period: String(data.get('period') || 'manhã'),
      vehicle: String(data.get('vehicle') ?? '').trim(),
      name: String(data.get('name') ?? '').trim(),
    };
    saveCustomer(details);
    openWhatsApp(buildBookingMessage(details));
    closeDialog(dialog);
    showToast(`Pedido de agendamento de ${service.name.toLowerCase()} aberto no WhatsApp.`);
  });

  dialog.addEventListener('dialog:close', () => {
    if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
  });

  document.addEventListener('click', (event) => {
    const trigger = event.target.closest('[data-book]');
    if (trigger) open(trigger.dataset.book, trigger);
  });

  return { open };
}
