const state = {
  user: null,
  view: "dashboard",
  filters: {},
};

function syncViewportClass() {
  document.documentElement.classList.toggle("is-mobile", window.innerWidth <= 700);
}

syncViewportClass();
window.addEventListener("resize", syncViewportClass);

const views = {
  dashboard: { title: "Dashboard", kicker: "Sintesi operativa" },
  dailyProgram: { title: "Programma", kicker: "Attivita giornaliere" },
  customers: { title: "Clienti", kicker: "Anagrafica" },
  vehicles: { title: "Auto", kicker: "Parco veicoli" },
  vehicleExpenses: { title: "Spese auto", kicker: "Costi per vettura" },
  requests: { title: "Acquisti richiesti", kicker: "Ricerca su richiesta" },
  businessExpenses: { title: "Spese aziendali", kicker: "Costi generali" },
  appointments: { title: "Appuntamenti", kicker: "Agenda" },
  reports: { title: "Report", kicker: "Contabilita e margini" },
};

const APP_HASH_PREFIX = "#app/";

function appViewFromHash() {
  if (!window.location.hash.startsWith(APP_HASH_PREFIX)) return "";
  const view = window.location.hash.slice(APP_HASH_PREFIX.length);
  return Object.prototype.hasOwnProperty.call(views, view) ? view : "dashboard";
}

function setAppHash(view) {
  const safeView = Object.prototype.hasOwnProperty.call(views, view) ? view : "dashboard";
  const target = `${window.location.pathname}${window.location.search}${APP_HASH_PREFIX}${safeView}`;
  window.history.replaceState(null, "", target);
}

function clearAppHash() {
  const target = `${window.location.pathname}${window.location.search}`;
  window.history.replaceState(null, "", target);
}

const vehicleStatusOptions = [
  { value: "in_arrivo", label: "In arrivo" },
  { value: "disponibile", label: "Disponibile" },
  { value: "riservata", label: "Riservata" },
  { value: "venduta", label: "Venduta" },
];

const requestStatusOptions = [
  { value: "nuova", label: "Nuova" },
  { value: "in_ricerca", label: "In ricerca" },
  { value: "proposta", label: "Proposta" },
  { value: "chiusa", label: "Chiusa" },
  { value: "annullata", label: "Annullata" },
];

const appointmentStatusOptions = [
  { value: "programmato", label: "Programmato" },
  { value: "completato", label: "Completato" },
  { value: "annullato", label: "Annullato" },
];

const priorityOptions = [
  { value: "alta", label: "Alta" },
  { value: "media", label: "Media" },
  { value: "bassa", label: "Bassa" },
];

const fuelOptions = [
  { value: "", label: "Non indicato" },
  { value: "benzina", label: "Benzina" },
  { value: "diesel", label: "Diesel" },
  { value: "ibrida", label: "Ibrida" },
  { value: "elettrica", label: "Elettrica" },
  { value: "gpl", label: "GPL" },
  { value: "metano", label: "Metano" },
];

const transmissionOptions = [
  { value: "", label: "Non indicato" },
  { value: "manuale", label: "Manuale" },
  { value: "automatica", label: "Automatica" },
];

const vehicleExpenseCategories = [
  "Passaggio",
  "Trasporto",
  "Preparazione",
  "Lavaggio",
  "Tagliando",
  "Gomme",
  "Carrozzeria",
  "Garanzia",
  "Pubblicita",
  "Altro",
];

const businessExpenseCategories = [
  "Affitto",
  "Officina",
  "Energia",
  "Commercialista",
  "Ricambi",
  "Assicurazioni",
  "Tasse",
  "Marketing",
  "Stipendi",
  "Software",
  "Trasporti",
  "Altro",
];

const appointmentTypes = [
  { value: "showroom", label: "Visita showroom" },
  { value: "test_drive", label: "Test drive" },
  { value: "consegna", label: "Consegna" },
  { value: "ritiro", label: "Ritiro" },
  { value: "chiamata", label: "Chiamata" },
  { value: "scadenza", label: "Scadenza" },
  { value: "altro", label: "Altro" },
];

const dailyTaskCategories = [
  { value: "operativa", label: "Operativa" },
  { value: "vendita", label: "Vendita" },
  { value: "cliente", label: "Cliente" },
  { value: "auto", label: "Auto" },
  { value: "officina", label: "Officina" },
  { value: "amministrazione", label: "Amministrazione" },
  { value: "ritiro_consegna", label: "Ritiro / consegna" },
  { value: "altro", label: "Altro" },
];

function $(selector, root = document) {
  return root.querySelector(selector);
}

function $all(selector, root = document) {
  return Array.from(root.querySelectorAll(selector));
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatMoney(value) {
  const number = Number(value || 0);
  return `${new Intl.NumberFormat("it-IT", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(number)} EUR`;
}

function formatNumber(value) {
  if (value === null || value === undefined || value === "") return "-";
  return new Intl.NumberFormat("it-IT").format(Number(value));
}

function formatDate(value) {
  if (!value) return "-";
  const safe = value.length === 10 ? `${value}T00:00:00` : value;
  const date = new Date(safe);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("it-IT").format(date);
}

function formatDateTime(value) {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("it-IT", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(date);
}

function todayValue() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
}

function dateTimeValue() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 16);
}

function timeValue() {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(11, 16);
}

function labelFrom(options, value) {
  const item = options.find((option) => option.value === value);
  return item ? item.label : value || "-";
}

function moneyClass(value) {
  return Number(value || 0) < 0 ? "money-negative" : "money-positive";
}

function badge(text, type = "gray") {
  return `<span class="badge ${type}">${escapeHtml(text)}</span>`;
}

function statusBadge(status) {
  const colors = {
    disponibile: "green",
    in_arrivo: "blue",
    riservata: "amber",
    venduta: "gray",
  };
  return badge(labelFrom(vehicleStatusOptions, status), colors[status] || "gray");
}

function requestBadge(status) {
  const colors = {
    nuova: "blue",
    in_ricerca: "amber",
    proposta: "green",
    chiusa: "gray",
    annullata: "red",
  };
  return badge(labelFrom(requestStatusOptions, status), colors[status] || "gray");
}

function appointmentBadge(status) {
  const colors = {
    programmato: "blue",
    completato: "green",
    annullato: "red",
  };
  return badge(labelFrom(appointmentStatusOptions, status), colors[status] || "gray");
}

function priorityBadge(priority) {
  const colors = { alta: "red", media: "amber", bassa: "gray" };
  return badge(labelFrom(priorityOptions, priority), colors[priority] || "gray");
}

function paidBadge(value) {
  return Number(value) ? badge("Pagata", "green") : badge("Da pagare", "amber");
}

async function api(path, options = {}) {
  const { body, allow401, ...fetchOptions } = options;
  const init = {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    ...fetchOptions,
  };
  if (body !== undefined) {
    init.body = JSON.stringify(body);
  }
  const response = await fetch(path, init);
  const payload = await response
    .json()
    .catch(() => (response.ok ? {} : { error: "Risposta non valida" }));
  if (!response.ok) {
    if (response.status === 401 && !allow401) {
      showLogin();
    }
    throw new Error(payload.error || "Operazione non riuscita");
  }
  return payload;
}

function showLogin() {
  state.user = null;
  state.view = "dashboard";
  clearAppHash();
  $("#app-shell").hidden = true;
  $("#login-screen").hidden = false;
}

function showApp(user) {
  state.user = user;
  $("#current-user").textContent = user.full_name || user.username;
  $("#login-screen").hidden = true;
  $("#app-shell").hidden = false;
}

async function enterApp(user, view = "dashboard") {
  showApp(user);
  await navigate(view);
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.hidden = false;
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    toast.hidden = true;
  }, 2600);
}

function setTopActions(html = "") {
  $("#top-actions").innerHTML = html;
}

function setContent(html) {
  $("#content").innerHTML = html;
}

async function navigate(view, options = {}) {
  const updateHash = options.updateHash ?? true;
  const safeView = Object.prototype.hasOwnProperty.call(views, view) ? view : "dashboard";
  state.view = safeView;
  if (updateHash) {
    setAppHash(safeView);
  }
  const meta = views[safeView];
  $("#view-title").textContent = meta.title;
  $("#view-kicker").textContent = meta.kicker;
  $all("#main-nav button").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === safeView);
  });
  setTopActions("");
  setContent(`<div class="empty-state">Caricamento...</div>`);
  await renderers[safeView]();
}

function tablePanel(title, columns, items, emptyText) {
  if (!items.length) {
    return `
      <section class="data-panel">
        <div class="panel-header"><h3>${escapeHtml(title)}</h3></div>
        <div class="empty-state">${escapeHtml(emptyText)}</div>
      </section>
    `;
  }
  const head = columns.map((column) => `<th>${escapeHtml(column.label)}</th>`).join("");
  const rows = items
    .map(
      (item) => `
        <tr>
          ${columns
            .map(
              (column) => `<td data-label="${escapeHtml(column.label)}">${column.cell(item)}</td>`
            )
            .join("")}
        </tr>
      `
    )
    .join("");
  return `
    <section class="data-panel">
      <div class="panel-header"><h3>${escapeHtml(title)}</h3></div>
      <div class="table-wrap">
        <table>
          <thead><tr>${head}</tr></thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </section>
  `;
}

function actionButtons(id) {
  return `
    <div class="actions">
      <button class="table-button" data-action="edit" data-id="${id}" type="button">Modifica</button>
      <button class="table-button danger" data-action="delete" data-id="${id}" type="button">Elimina</button>
    </div>
  `;
}

function customerName(item) {
  return item.display_name || item.customer_name || "Cliente";
}

function vehicleName(item) {
  return item.display_name || item.vehicle_name || "Auto";
}

async function customerOptions(includeEmpty = true) {
  const { items } = await api("/api/customers");
  const options = items.map((item) => ({ value: String(item.id), label: customerName(item) }));
  return includeEmpty ? [{ value: "", label: "Nessun cliente" }, ...options] : options;
}

async function vehicleOptions(includeEmpty = true) {
  const { items } = await api("/api/vehicles");
  const options = items.map((item) => ({ value: String(item.id), label: vehicleName(item) }));
  return includeEmpty ? [{ value: "", label: "Nessuna auto" }, ...options] : options;
}

async function operatorOptions(includeEmpty = true) {
  const { items } = await api("/api/operators");
  const options = items.map((item) => ({
    value: String(item.id),
    label: item.full_name || item.username,
  }));
  return includeEmpty ? [{ value: "", label: "Non assegnata" }, ...options] : options;
}

function categoryOptions(values) {
  return values.map((value) => ({ value, label: value }));
}

function renderField(field, values) {
  const hasValue = Object.prototype.hasOwnProperty.call(values, field.name);
  let value = hasValue ? values[field.name] : field.default ?? "";
  if (field.type === "datetime-local" && value) value = String(value).slice(0, 16);
  if (field.type === "checkbox") {
    const checked = hasValue ? Number(value) === 1 || value === true : Boolean(field.default);
    return `
      <label class="checkbox-label ${field.wide ? "wide" : ""}">
        <input name="${field.name}" type="checkbox" ${checked ? "checked" : ""}>
        ${escapeHtml(field.label)}
      </label>
    `;
  }
  if (field.type === "select") {
    const options = (field.options || [])
      .map(
        (option) => `
          <option value="${escapeHtml(option.value)}" ${
          String(option.value) === String(value ?? "") ? "selected" : ""
        }>${escapeHtml(option.label)}</option>
        `
      )
      .join("");
    return `
      <label class="${field.wide ? "wide" : ""}">
        ${escapeHtml(field.label)}
        <select name="${field.name}" ${field.required ? "required" : ""}>${options}</select>
      </label>
    `;
  }
  if (field.type === "textarea") {
    return `
      <label class="wide">
        ${escapeHtml(field.label)}
        <textarea name="${field.name}" rows="${field.rows || 4}">${escapeHtml(value ?? "")}</textarea>
      </label>
    `;
  }
  return `
    <label class="${field.wide ? "wide" : ""}">
      ${escapeHtml(field.label)}
      <input
        name="${field.name}"
        type="${field.type || "text"}"
        value="${escapeHtml(value ?? "")}"
        ${field.step ? `step="${field.step}"` : ""}
        ${field.min ? `min="${field.min}"` : ""}
        ${field.required ? "required" : ""}
      >
    </label>
  `;
}

function collectForm(form, fields) {
  const data = {};
  fields.forEach((field) => {
    const input = form.elements[field.name];
    if (!input) return;
    if (field.type === "checkbox") {
      data[field.name] = input.checked;
      return;
    }
    const raw = input.value.trim();
    if (raw === "") {
      data[field.name] = null;
      return;
    }
    if (field.type === "number") {
      data[field.name] = Number(raw);
      return;
    }
    data[field.name] = raw;
  });
  return data;
}

function closeModal() {
  $("#modal-root").innerHTML = "";
}

function openModal({ title, fields, values = {}, submitText = "Salva", onSubmit }) {
  $("#modal-root").innerHTML = `
    <div class="modal-backdrop">
      <section class="modal-panel" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        <div class="modal-header">
          <h3>${escapeHtml(title)}</h3>
          <button class="modal-close" type="button" aria-label="Chiudi">x</button>
        </div>
        <form class="entity-form">
          ${fields.map((field) => renderField(field, values)).join("")}
          <p class="form-error wide" hidden></p>
          <div class="form-actions">
            <button class="ghost-button" type="button" data-modal-cancel>Annulla</button>
            <button class="primary-button" type="submit">${escapeHtml(submitText)}</button>
          </div>
        </form>
      </section>
    </div>
  `;
  const root = $("#modal-root");
  const form = $(".entity-form", root);
  const error = $(".form-error", root);
  $(".modal-close", root).addEventListener("click", closeModal);
  $("[data-modal-cancel]", root).addEventListener("click", closeModal);
  $(".modal-backdrop", root).addEventListener("click", (event) => {
    if (event.target.classList.contains("modal-backdrop")) closeModal();
  });
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    error.hidden = true;
    try {
      await onSubmit(collectForm(form, fields));
      closeModal();
      showToast("Salvato");
      await navigate(state.view);
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
    }
  });
}

function searchToolbar({ searchValue = "", placeholder = "Cerca", extra = "", buttonText }) {
  return `
    <form class="toolbar ${extra ? "with-extra" : ""}" id="view-search-form">
      <input name="q" type="search" value="${escapeHtml(searchValue)}" placeholder="${escapeHtml(placeholder)}">
      ${extra}
      <button class="secondary-button" type="submit">Cerca</button>
      <button class="primary-button" id="new-record-button" type="button">${escapeHtml(buttonText)}</button>
    </form>
  `;
}

function bindSearch(filterKey, extraReader = () => ({})) {
  const form = $("#view-search-form");
  if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    state.filters[filterKey] = {
      q: form.elements.q ? form.elements.q.value.trim() : "",
      ...extraReader(form),
    };
    await navigate(state.view);
  });
}

async function renderDashboard() {
  const data = await api("/api/dashboard");
  const statusEntries = vehicleStatusOptions.map((option) => ({
    ...option,
    count: Number(data.vehicles_by_status[option.value] || 0),
  }));
  const maxStatus = Math.max(1, ...statusEntries.map((item) => item.count));
  const netClass = moneyClass(data.net_result_month);
  setTopActions(`<button class="secondary-button" id="refresh-button" type="button">Aggiorna</button>`);
  setContent(`
    <section class="kpi-grid">
      ${metric("Clienti", formatNumber(data.customers), "Anagrafiche salvate")}
      ${metric("Auto totali", formatNumber(data.vehicles_total), "In arrivo, disponibili e vendute")}
      ${metric("Valore magazzino", formatMoney(data.inventory_value), "Costo auto non vendute")}
      ${metric("Vendute mese", formatNumber(data.sold_month), "Dal primo giorno del mese")}
      ${metric("Margine lordo mese", formatMoney(data.gross_margin_month), "Auto vendute meno costi vettura")}
      ${metric("Spese generali mese", formatMoney(data.business_expenses_month), "Affitto, energia, servizi")}
      ${metric("Risultato stimato mese", `<span class="${netClass}">${formatMoney(data.net_result_month)}</span>`, "Margine meno spese generali")}
      ${metric("Richieste aperte", formatNumber(data.open_requests), "Acquisti su richiesta")}
      ${metric("Attivita oggi", `${formatNumber(data.daily_tasks_completed)} / ${formatNumber(data.daily_tasks_today)}`, "Completate sul programma")}
    </section>
    <section class="panel-grid">
      <div class="data-panel">
        <div class="panel-header"><h3>Stato auto</h3></div>
        <div class="status-stack">
          ${statusEntries
            .map(
              (item) => `
                <div class="status-row">
                  <span>${escapeHtml(item.label)}</span>
                  <div class="status-track">
                    <div class="status-fill" style="width: ${(item.count / maxStatus) * 100}%"></div>
                  </div>
                  <strong>${item.count}</strong>
                </div>
              `
            )
            .join("")}
        </div>
      </div>
      ${tablePanel(
        "Prossimi appuntamenti",
        [
          { label: "Quando", cell: (item) => formatDateTime(item.date_time) },
          {
            label: "Oggetto",
            cell: (item) => `
              <div class="cell-title">${escapeHtml(item.title)}</div>
              <div class="cell-sub">${escapeHtml(item.customer_name || "-")}</div>
            `,
          },
          { label: "Stato", cell: (item) => appointmentBadge(item.status) },
        ],
        data.upcoming_appointments || [],
        "Nessun appuntamento programmato"
      )}
    </section>
    ${tablePanel(
      "Programma di oggi",
      [
        { label: "Ora", cell: (item) => escapeHtml([item.start_time, item.end_time].filter(Boolean).join(" - ")) },
        {
          label: "Attivita",
          cell: (item) => `
            <div class="cell-title">${escapeHtml(item.title)}</div>
            <div class="cell-sub">${escapeHtml(labelFrom(dailyTaskCategories, item.category))}</div>
          `,
        },
        { label: "Operatore", cell: (item) => escapeHtml(item.operator_name || "Non assegnata") },
        { label: "Priorita", cell: (item) => priorityBadge(item.priority) },
      ],
      data.daily_tasks_next || [],
      "Nessuna attivita aperta per oggi"
    )}
    ${tablePanel(
      "Ultime auto vendute",
      [
        { label: "Auto", cell: (item) => `<div class="cell-title">${escapeHtml(vehicleName(item))}</div>` },
        { label: "Vendita", cell: (item) => formatDate(item.sale_date) },
        { label: "Prezzo", cell: (item) => formatMoney(item.sale_price) },
        { label: "Margine", cell: (item) => `<span class="${moneyClass(item.gross_margin)}">${formatMoney(item.gross_margin)}</span>` },
      ],
      data.recent_sold || [],
      "Nessuna vendita registrata"
    )}
  `);
  $("#refresh-button").addEventListener("click", () => navigate("dashboard"));
}

function metric(label, value, sub) {
  return `
    <article class="metric-card">
      <small>${escapeHtml(label)}</small>
      <strong>${value}</strong>
      <span>${escapeHtml(sub)}</span>
    </article>
  `;
}

async function renderDailyProgram() {
  const filter = state.filters.dailyProgram || {
    date: todayValue(),
    assigned_user_id: "",
  };
  const params = new URLSearchParams();
  params.set("date", filter.date || todayValue());
  if (filter.assigned_user_id) params.set("assigned_user_id", filter.assigned_user_id);
  const [{ items }, operators] = await Promise.all([
    api(`/api/daily-tasks?${params.toString()}`),
    operatorOptions(true),
  ]);
  const completed = items.filter((item) => Number(item.completed)).length;
  const open = items.length - completed;
  setContent(`
    <form class="toolbar with-extra daily-toolbar" id="daily-filter-form">
      <input name="date" type="date" value="${escapeHtml(filter.date || todayValue())}">
      <select name="assigned_user_id">
        ${operators
          .map(
            (option) => `
              <option value="${escapeHtml(option.value)}" ${
              String(option.value) === String(filter.assigned_user_id || "") ? "selected" : ""
            }>${escapeHtml(option.label)}</option>
            `
          )
          .join("")}
      </select>
      <button class="secondary-button" type="submit">Filtra</button>
      <button class="primary-button" id="new-record-button" type="button">Nuova attivita</button>
    </form>
    <section class="kpi-grid">
      ${metric("Attivita", formatNumber(items.length), "Nel giorno selezionato")}
      ${metric("Da fare", formatNumber(open), "Ancora aperte")}
      ${metric("Completate", formatNumber(completed), "Spuntate dagli operatori")}
      ${metric("Giorno", formatDate(filter.date), "Programma operativo")}
    </section>
    ${tablePanel(
      "Programma giornaliero",
      [
        {
          label: "Fatto",
          cell: (item) => `
            <label class="task-check">
              <input
                type="checkbox"
                data-task-complete="${item.id}"
                ${Number(item.completed) ? "checked" : ""}
              >
              <span>${Number(item.completed) ? "Fatto" : "Da fare"}</span>
            </label>
          `,
        },
        { label: "Ora", cell: (item) => escapeHtml([item.start_time, item.end_time].filter(Boolean).join(" - ")) },
        {
          label: "Attivita",
          cell: (item) => `
            <div class="cell-title ${Number(item.completed) ? "completed-title" : ""}">${escapeHtml(item.title)}</div>
            <div class="cell-sub">${escapeHtml(labelFrom(dailyTaskCategories, item.category))}</div>
            ${item.notes ? `<div class="cell-sub">${escapeHtml(item.notes)}</div>` : ""}
          `,
        },
        { label: "Operatore", cell: (item) => escapeHtml(item.operator_name || "Non assegnata") },
        { label: "Priorita", cell: (item) => priorityBadge(item.priority) },
        { label: "Azioni", cell: (item) => actionButtons(item.id) },
      ],
      items,
      "Nessuna attivita programmata per questo giorno"
    )}
  `);

  $("#daily-filter-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    state.filters.dailyProgram = {
      date: form.elements.date.value || todayValue(),
      assigned_user_id: form.elements.assigned_user_id.value,
    };
    await navigate("dailyProgram");
  });
  $("#new-record-button").addEventListener("click", () => openDailyTaskModal());
  $all("[data-task-complete]").forEach((input) => {
    input.addEventListener("change", async () => {
      const id = input.dataset.taskComplete;
      await api(`/api/daily-tasks/${id}`, {
        method: "PUT",
        body: { completed: input.checked },
      });
      showToast(input.checked ? "Attivita completata" : "Attivita riaperta");
      await navigate("dailyProgram");
    });
  });
  bindCrudActions(items, openDailyTaskModal, "/api/daily-tasks", "attivita");
}

async function dailyTaskFields() {
  const filter = state.filters.dailyProgram || { date: todayValue() };
  const currentUserId = state.user ? String(state.user.id) : "";
  return [
    { name: "task_date", label: "Giorno", type: "date", required: true, default: filter.date || todayValue() },
    { name: "start_time", label: "Ora inizio", type: "time", required: true, default: timeValue() },
    { name: "end_time", label: "Ora fine", type: "time" },
    { name: "title", label: "Attivita", required: true, wide: true },
    { name: "category", label: "Categoria", type: "select", default: "operativa", options: dailyTaskCategories },
    { name: "assigned_user_id", label: "Operatore", type: "select", default: currentUserId, options: await operatorOptions(true) },
    { name: "priority", label: "Priorita", type: "select", default: "media", options: priorityOptions },
    { name: "completed", label: "Gia completata", type: "checkbox", default: false },
    { name: "notes", label: "Note", type: "textarea", wide: true },
  ];
}

async function openDailyTaskModal(item = {}) {
  openModal({
    title: item.id ? "Modifica attivita" : "Nuova attivita giornaliera",
    fields: await dailyTaskFields(),
    values: item,
    onSubmit: (data) =>
      api(item.id ? `/api/daily-tasks/${item.id}` : "/api/daily-tasks", {
        method: item.id ? "PUT" : "POST",
        body: data,
      }),
  });
}

async function renderCustomers() {
  const filter = state.filters.customers || { q: "" };
  const { items } = await api(`/api/customers?q=${encodeURIComponent(filter.q || "")}`);
  setContent(`
    ${searchToolbar({
      searchValue: filter.q,
      placeholder: "Nome, azienda, telefono, email",
      buttonText: "Nuovo cliente",
    })}
    ${tablePanel(
      "Anagrafica clienti",
      [
        {
          label: "Cliente",
          cell: (item) => `
            <div class="cell-title">${escapeHtml(customerName(item))}</div>
            <div class="cell-sub">${escapeHtml(item.customer_type || "-")}</div>
          `,
        },
        { label: "Telefono", cell: (item) => escapeHtml(item.phone || "-") },
        { label: "Email", cell: (item) => escapeHtml(item.email || "-") },
        { label: "Citta", cell: (item) => escapeHtml(item.city || "-") },
        { label: "Codici", cell: (item) => escapeHtml([item.fiscal_code, item.vat_number].filter(Boolean).join(" / ") || "-") },
        { label: "Azioni", cell: (item) => actionButtons(item.id) },
      ],
      items,
      "Nessun cliente registrato"
    )}
  `);
  bindSearch("customers");
  $("#new-record-button").addEventListener("click", () => openCustomerModal());
  bindCrudActions(items, openCustomerModal, "/api/customers", "cliente");
}

function customerFields() {
  return [
    {
      name: "customer_type",
      label: "Tipo cliente",
      type: "select",
      required: true,
      default: "privato",
      options: [
        { value: "privato", label: "Privato" },
        { value: "azienda", label: "Azienda" },
      ],
    },
    { name: "company_name", label: "Ragione sociale" },
    { name: "first_name", label: "Nome" },
    { name: "last_name", label: "Cognome" },
    { name: "fiscal_code", label: "Codice fiscale" },
    { name: "vat_number", label: "Partita IVA" },
    { name: "phone", label: "Telefono" },
    { name: "email", label: "Email", type: "email" },
    { name: "address", label: "Indirizzo", wide: true },
    { name: "city", label: "Citta" },
    { name: "postal_code", label: "CAP" },
    { name: "province", label: "Provincia" },
    {
      name: "preferred_contact",
      label: "Contatto preferito",
      type: "select",
      default: "telefono",
      options: [
        { value: "telefono", label: "Telefono" },
        { value: "email", label: "Email" },
        { value: "whatsapp", label: "WhatsApp" },
      ],
    },
    { name: "notes", label: "Note", type: "textarea", wide: true },
  ];
}

function openCustomerModal(item = {}) {
  openModal({
    title: item.id ? "Modifica cliente" : "Nuovo cliente",
    fields: customerFields(),
    values: item,
    onSubmit: (data) =>
      api(item.id ? `/api/customers/${item.id}` : "/api/customers", {
        method: item.id ? "PUT" : "POST",
        body: data,
      }),
  });
}

async function renderVehicles() {
  const filter = state.filters.vehicles || { q: "", status: "" };
  const params = new URLSearchParams();
  if (filter.q) params.set("q", filter.q);
  if (filter.status) params.set("status", filter.status);
  const { items } = await api(`/api/vehicles?${params.toString()}`);
  const statusFilter = `
    <select name="status">
      <option value="">Tutti gli stati</option>
      ${vehicleStatusOptions
        .map(
          (option) => `<option value="${option.value}" ${option.value === filter.status ? "selected" : ""}>${option.label}</option>`
        )
        .join("")}
    </select>
  `;
  setContent(`
    ${searchToolbar({
      searchValue: filter.q,
      placeholder: "Marca, modello, targa, telaio",
      extra: statusFilter,
      buttonText: "Nuova auto",
    })}
    ${tablePanel(
      "Parco auto",
      [
        {
          label: "Auto",
          cell: (item) => `
            <div class="cell-title">${escapeHtml(vehicleName(item))}</div>
            <div class="cell-sub">${escapeHtml([item.version, item.year, item.fuel].filter(Boolean).join(" - ") || "-")}</div>
          `,
        },
        { label: "Stato", cell: (item) => statusBadge(item.status) },
        { label: "Acquisto", cell: (item) => `${formatDate(item.purchase_date)}<div class="cell-sub">${formatMoney(item.purchase_price)}</div>` },
        { label: "Vendita", cell: (item) => `${formatDate(item.sale_date)}<div class="cell-sub">${formatMoney(item.sale_price)}</div>` },
        { label: "Spese", cell: (item) => formatMoney(item.vehicle_expenses) },
        { label: "Margine", cell: (item) => `<span class="${moneyClass(item.gross_margin)}">${formatMoney(item.gross_margin)}</span>` },
        { label: "Cliente", cell: (item) => escapeHtml(item.buyer_name || "-") },
        { label: "Azioni", cell: (item) => actionButtons(item.id) },
      ],
      items,
      "Nessuna auto registrata"
    )}
  `);
  bindSearch("vehicles", (form) => ({ status: form.elements.status.value }));
  $("#new-record-button").addEventListener("click", () => openVehicleModal());
  bindCrudActions(items, openVehicleModal, "/api/vehicles", "auto");
}

async function vehicleFields() {
  const customers = await customerOptions(true);
  return [
    { name: "stock_number", label: "Numero stock" },
    { name: "make", label: "Marca", required: true },
    { name: "model", label: "Modello", required: true },
    { name: "version", label: "Versione" },
    { name: "year", label: "Anno", type: "number", min: "1900" },
    { name: "vin", label: "Telaio" },
    { name: "plate", label: "Targa" },
    { name: "source", label: "Provenienza" },
    { name: "status", label: "Stato", type: "select", default: "disponibile", options: vehicleStatusOptions },
    { name: "purchase_date", label: "Data acquisto", type: "date" },
    { name: "sale_date", label: "Data vendita", type: "date" },
    { name: "purchase_price", label: "Prezzo acquisto", type: "number", step: "0.01" },
    { name: "sale_price", label: "Prezzo vendita", type: "number", step: "0.01" },
    { name: "mileage", label: "Chilometri", type: "number" },
    { name: "color", label: "Colore" },
    { name: "fuel", label: "Alimentazione", type: "select", options: fuelOptions },
    { name: "transmission", label: "Cambio", type: "select", options: transmissionOptions },
    { name: "customer_id", label: "Cliente acquirente", type: "select", options: customers, wide: true },
    { name: "notes", label: "Note", type: "textarea", wide: true },
  ];
}

async function openVehicleModal(item = {}) {
  openModal({
    title: item.id ? "Modifica auto" : "Nuova auto",
    fields: await vehicleFields(),
    values: item,
    onSubmit: (data) =>
      api(item.id ? `/api/vehicles/${item.id}` : "/api/vehicles", {
        method: item.id ? "PUT" : "POST",
        body: data,
      }),
  });
}

async function renderVehicleExpenses() {
  const { items } = await api("/api/vehicle-expenses");
  setContent(`
    <div class="toolbar compact">
      <input type="search" disabled value="" placeholder="Spese collegate alle auto">
      <button class="primary-button" id="new-record-button" type="button">Nuova spesa auto</button>
    </div>
    ${tablePanel(
      "Spese accessorie per auto",
      [
        { label: "Auto", cell: (item) => `<div class="cell-title">${escapeHtml(item.vehicle_name)}</div>` },
        { label: "Data", cell: (item) => formatDate(item.expense_date) },
        { label: "Categoria", cell: (item) => escapeHtml(item.category || "-") },
        {
          label: "Descrizione",
          cell: (item) => `
            <div class="cell-title">${escapeHtml(item.description || "-")}</div>
            <div class="cell-sub">${escapeHtml(item.supplier || "")}</div>
          `,
        },
        { label: "Pagamento", cell: (item) => paidBadge(item.paid) },
        { label: "Importo", cell: (item) => formatMoney(item.amount) },
        { label: "Azioni", cell: (item) => actionButtons(item.id) },
      ],
      items,
      "Nessuna spesa auto registrata"
    )}
  `);
  $("#new-record-button").addEventListener("click", () => openVehicleExpenseModal());
  bindCrudActions(items, openVehicleExpenseModal, "/api/vehicle-expenses", "spesa auto");
}

async function vehicleExpenseFields() {
  return [
    { name: "vehicle_id", label: "Auto", type: "select", required: true, options: await vehicleOptions(false), wide: true },
    { name: "expense_date", label: "Data", type: "date", required: true, default: todayValue() },
    { name: "category", label: "Categoria", type: "select", required: true, options: categoryOptions(vehicleExpenseCategories) },
    { name: "amount", label: "Importo", type: "number", step: "0.01", required: true },
    { name: "description", label: "Descrizione", wide: true },
    { name: "supplier", label: "Fornitore" },
    { name: "invoice_number", label: "Fattura / documento" },
    { name: "paid", label: "Pagata", type: "checkbox", default: true },
    { name: "notes", label: "Note", type: "textarea", wide: true },
  ];
}

async function openVehicleExpenseModal(item = {}) {
  openModal({
    title: item.id ? "Modifica spesa auto" : "Nuova spesa auto",
    fields: await vehicleExpenseFields(),
    values: item,
    onSubmit: (data) =>
      api(item.id ? `/api/vehicle-expenses/${item.id}` : "/api/vehicle-expenses", {
        method: item.id ? "PUT" : "POST",
        body: data,
      }),
  });
}

async function renderRequests() {
  const filter = state.filters.requests || { q: "", status: "" };
  const params = new URLSearchParams();
  if (filter.q) params.set("q", filter.q);
  if (filter.status) params.set("status", filter.status);
  const { items } = await api(`/api/requests?${params.toString()}`);
  const statusFilter = `
    <select name="status">
      <option value="">Tutti gli stati</option>
      ${requestStatusOptions
        .map(
          (option) => `<option value="${option.value}" ${option.value === filter.status ? "selected" : ""}>${option.label}</option>`
        )
        .join("")}
    </select>
  `;
  setContent(`
    ${searchToolbar({
      searchValue: filter.q,
      placeholder: "Cliente, marca, modello, note",
      extra: statusFilter,
      buttonText: "Nuova richiesta",
    })}
    ${tablePanel(
      "Acquisti su richiesta",
      [
        {
          label: "Cliente",
          cell: (item) => `
            <div class="cell-title">${escapeHtml(item.customer_name || "-")}</div>
            <div class="cell-sub">${formatDate(item.requested_date)}</div>
          `,
        },
        { label: "Auto richiesta", cell: (item) => escapeHtml([item.make, item.model].filter(Boolean).join(" ") || "-") },
        { label: "Budget", cell: (item) => `${formatMoney(item.budget_min)} - ${formatMoney(item.budget_max)}` },
        { label: "Priorita", cell: (item) => priorityBadge(item.priority) },
        { label: "Stato", cell: (item) => requestBadge(item.status) },
        { label: "Scadenza", cell: (item) => formatDate(item.deadline) },
        { label: "Azioni", cell: (item) => actionButtons(item.id) },
      ],
      items,
      "Nessuna richiesta registrata"
    )}
  `);
  bindSearch("requests", (form) => ({ status: form.elements.status.value }));
  $("#new-record-button").addEventListener("click", () => openRequestModal());
  bindCrudActions(items, openRequestModal, "/api/requests", "richiesta");
}

async function requestFields() {
  return [
    { name: "customer_id", label: "Cliente", type: "select", options: await customerOptions(true), wide: true },
    { name: "make", label: "Marca" },
    { name: "model", label: "Modello" },
    { name: "budget_min", label: "Budget minimo", type: "number", step: "0.01" },
    { name: "budget_max", label: "Budget massimo", type: "number", step: "0.01" },
    { name: "year_min", label: "Anno minimo", type: "number" },
    { name: "mileage_max", label: "Km massimi", type: "number" },
    { name: "fuel", label: "Alimentazione", type: "select", options: fuelOptions },
    { name: "transmission", label: "Cambio", type: "select", options: transmissionOptions },
    { name: "priority", label: "Priorita", type: "select", default: "media", options: priorityOptions },
    { name: "status", label: "Stato", type: "select", default: "nuova", options: requestStatusOptions },
    { name: "requested_date", label: "Data richiesta", type: "date", default: todayValue() },
    { name: "deadline", label: "Scadenza", type: "date" },
    { name: "notes", label: "Note", type: "textarea", wide: true },
  ];
}

async function openRequestModal(item = {}) {
  openModal({
    title: item.id ? "Modifica richiesta" : "Nuova richiesta",
    fields: await requestFields(),
    values: item,
    onSubmit: (data) =>
      api(item.id ? `/api/requests/${item.id}` : "/api/requests", {
        method: item.id ? "PUT" : "POST",
        body: data,
      }),
  });
}

async function renderBusinessExpenses() {
  const filter = state.filters.businessExpenses || { q: "" };
  const { items } = await api(`/api/business-expenses?q=${encodeURIComponent(filter.q || "")}`);
  setContent(`
    ${searchToolbar({
      searchValue: filter.q,
      placeholder: "Categoria, fornitore, fattura",
      buttonText: "Nuova spesa",
    })}
    ${tablePanel(
      "Spese aziendali",
      [
        { label: "Data", cell: (item) => formatDate(item.expense_date) },
        { label: "Categoria", cell: (item) => escapeHtml(item.category || "-") },
        {
          label: "Descrizione",
          cell: (item) => `
            <div class="cell-title">${escapeHtml(item.description || "-")}</div>
            <div class="cell-sub">${escapeHtml(item.supplier || "")}</div>
          `,
        },
        { label: "Pagamento", cell: (item) => `${paidBadge(item.paid)} ${Number(item.recurring) ? badge("Ricorrente", "blue") : ""}` },
        { label: "Documento", cell: (item) => escapeHtml(item.invoice_number || "-") },
        { label: "Importo", cell: (item) => formatMoney(item.amount) },
        { label: "Azioni", cell: (item) => actionButtons(item.id) },
      ],
      items,
      "Nessuna spesa aziendale registrata"
    )}
  `);
  bindSearch("businessExpenses");
  $("#new-record-button").addEventListener("click", () => openBusinessExpenseModal());
  bindCrudActions(items, openBusinessExpenseModal, "/api/business-expenses", "spesa");
}

function businessExpenseFields() {
  return [
    { name: "expense_date", label: "Data", type: "date", required: true, default: todayValue() },
    { name: "category", label: "Categoria", type: "select", required: true, options: categoryOptions(businessExpenseCategories) },
    { name: "amount", label: "Importo", type: "number", step: "0.01", required: true },
    { name: "supplier", label: "Fornitore" },
    { name: "description", label: "Descrizione", wide: true },
    {
      name: "payment_method",
      label: "Pagamento",
      type: "select",
      options: [
        { value: "", label: "Non indicato" },
        { value: "bonifico", label: "Bonifico" },
        { value: "carta", label: "Carta" },
        { value: "contanti", label: "Contanti" },
        { value: "rid", label: "RID / addebito" },
      ],
    },
    { name: "invoice_number", label: "Fattura / documento" },
    { name: "paid", label: "Pagata", type: "checkbox", default: true },
    { name: "recurring", label: "Ricorrente", type: "checkbox", default: false },
    { name: "notes", label: "Note", type: "textarea", wide: true },
  ];
}

function openBusinessExpenseModal(item = {}) {
  openModal({
    title: item.id ? "Modifica spesa" : "Nuova spesa aziendale",
    fields: businessExpenseFields(),
    values: item,
    onSubmit: (data) =>
      api(item.id ? `/api/business-expenses/${item.id}` : "/api/business-expenses", {
        method: item.id ? "PUT" : "POST",
        body: data,
      }),
  });
}

async function renderAppointments() {
  const { items } = await api("/api/appointments");
  setContent(`
    <div class="toolbar compact">
      <input type="search" disabled value="" placeholder="Agenda appuntamenti">
      <button class="primary-button" id="new-record-button" type="button">Nuovo appuntamento</button>
    </div>
    ${tablePanel(
      "Agenda",
      [
        { label: "Quando", cell: (item) => formatDateTime(item.date_time) },
        {
          label: "Oggetto",
          cell: (item) => `
            <div class="cell-title">${escapeHtml(item.title)}</div>
            <div class="cell-sub">${escapeHtml(labelFrom(appointmentTypes, item.appointment_type))}</div>
          `,
        },
        { label: "Cliente", cell: (item) => escapeHtml(item.customer_name || "-") },
        { label: "Auto", cell: (item) => escapeHtml(item.vehicle_name || "-") },
        { label: "Luogo", cell: (item) => escapeHtml(item.location || "-") },
        { label: "Stato", cell: (item) => appointmentBadge(item.status) },
        { label: "Azioni", cell: (item) => actionButtons(item.id) },
      ],
      items,
      "Nessun appuntamento registrato"
    )}
  `);
  $("#new-record-button").addEventListener("click", () => openAppointmentModal());
  bindCrudActions(items, openAppointmentModal, "/api/appointments", "appuntamento");
}

async function appointmentFields() {
  return [
    { name: "date_time", label: "Data e ora", type: "datetime-local", required: true, default: dateTimeValue() },
    { name: "title", label: "Titolo", required: true },
    { name: "appointment_type", label: "Tipo", type: "select", default: "altro", options: appointmentTypes },
    { name: "status", label: "Stato", type: "select", default: "programmato", options: appointmentStatusOptions },
    { name: "customer_id", label: "Cliente", type: "select", options: await customerOptions(true), wide: true },
    { name: "vehicle_id", label: "Auto", type: "select", options: await vehicleOptions(true), wide: true },
    { name: "location", label: "Luogo", wide: true },
    { name: "notes", label: "Note", type: "textarea", wide: true },
  ];
}

async function openAppointmentModal(item = {}) {
  openModal({
    title: item.id ? "Modifica appuntamento" : "Nuovo appuntamento",
    fields: await appointmentFields(),
    values: item,
    onSubmit: (data) =>
      api(item.id ? `/api/appointments/${item.id}` : "/api/appointments", {
        method: item.id ? "PUT" : "POST",
        body: data,
      }),
  });
}

async function renderReports() {
  const data = await api("/api/reporting");
  const monthly = data.monthly || [];
  const maxSales = Math.max(1, ...monthly.map((item) => Number(item.sales || 0)));
  setContent(`
    <section class="panel-grid">
      <div class="data-panel">
        <div class="panel-header"><h3>Andamento 12 mesi</h3></div>
        <div class="chart-list">
          ${monthly
            .map(
              (item) => `
                <div class="chart-row">
                  <span>${escapeHtml(item.month)}</span>
                  <div class="chart-track">
                    <div class="chart-fill" style="width: ${(Number(item.sales || 0) / maxSales) * 100}%"></div>
                  </div>
                  <strong class="${moneyClass(item.net_result)}">${formatMoney(item.net_result)}</strong>
                </div>
              `
            )
            .join("")}
        </div>
      </div>
      ${categoryPanel("Spese aziendali anno", data.business_by_category || [])}
    </section>
    ${tablePanel(
      "Report mensile",
      [
        { label: "Mese", cell: (item) => escapeHtml(item.month) },
        { label: "Vendite", cell: (item) => formatMoney(item.sales) },
        { label: "Margine lordo", cell: (item) => `<span class="${moneyClass(item.gross_margin)}">${formatMoney(item.gross_margin)}</span>` },
        { label: "Spese generali", cell: (item) => formatMoney(item.business_expenses) },
        { label: "Spese auto pagate", cell: (item) => formatMoney(item.vehicle_expenses) },
        { label: "Risultato stimato", cell: (item) => `<span class="${moneyClass(item.net_result)}">${formatMoney(item.net_result)}</span>` },
      ],
      monthly,
      "Nessun dato contabile"
    )}
    ${tablePanel(
      "Margini auto vendute",
      [
        { label: "Auto", cell: (item) => `<div class="cell-title">${escapeHtml(vehicleName(item))}</div>` },
        { label: "Venduta il", cell: (item) => formatDate(item.sale_date) },
        { label: "Acquisto", cell: (item) => formatMoney(item.purchase_price) },
        { label: "Spese auto", cell: (item) => formatMoney(item.vehicle_expenses) },
        { label: "Vendita", cell: (item) => formatMoney(item.sale_price) },
        { label: "Margine", cell: (item) => `<span class="${moneyClass(item.gross_margin)}">${formatMoney(item.gross_margin)}</span>` },
      ],
      data.sold_vehicles || [],
      "Nessuna auto venduta"
    )}
  `);
}

function categoryPanel(title, items) {
  const max = Math.max(1, ...items.map((item) => Number(item.amount || 0)));
  return `
    <div class="data-panel">
      <div class="panel-header"><h3>${escapeHtml(title)}</h3></div>
      ${
        items.length
          ? `<div class="chart-list">
              ${items
                .map(
                  (item) => `
                    <div class="chart-row">
                      <span>${escapeHtml(item.category)}</span>
                      <div class="chart-track">
                        <div class="chart-fill" style="width: ${(Number(item.amount || 0) / max) * 100}%"></div>
                      </div>
                      <strong>${formatMoney(item.amount)}</strong>
                    </div>
                  `
                )
                .join("")}
            </div>`
          : `<div class="empty-state">Nessun dato</div>`
      }
    </div>
  `;
}

function bindCrudActions(items, openEditor, endpoint, label) {
  $all("[data-action='edit']").forEach((button) => {
    button.addEventListener("click", () => {
      const id = Number(button.dataset.id);
      const item = items.find((entry) => Number(entry.id) === id);
      openEditor(item);
    });
  });
  $all("[data-action='delete']").forEach((button) => {
    button.addEventListener("click", async () => {
      const id = Number(button.dataset.id);
      if (!window.confirm(`Eliminare questa ${label}?`)) return;
      await api(`${endpoint}/${id}`, { method: "DELETE" });
      showToast("Eliminato");
      await navigate(state.view);
    });
  });
}

const renderers = {
  dashboard: renderDashboard,
  dailyProgram: renderDailyProgram,
  customers: renderCustomers,
  vehicles: renderVehicles,
  vehicleExpenses: renderVehicleExpenses,
  requests: renderRequests,
  businessExpenses: renderBusinessExpenses,
  appointments: renderAppointments,
  reports: renderReports,
};

async function boot() {
  $("#login-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const error = $("#login-error");
    error.hidden = true;
    try {
      const payload = await api("/api/login", {
        method: "POST",
        body: {
          username: form.elements.username.value.trim(),
          password: form.elements.password.value,
        },
      });
      await enterApp(payload.user, "dashboard");
    } catch (err) {
      error.textContent = err.message;
      error.hidden = false;
    }
  });

  $("#logout-button").addEventListener("click", async () => {
    await api("/api/logout", { method: "POST" }).catch(() => null);
    showLogin();
  });

  $("#main-nav").addEventListener("click", async (event) => {
    const button = event.target.closest("button[data-view]");
    if (!button) return;
    await navigate(button.dataset.view);
  });

  window.addEventListener("hashchange", async () => {
    const view = appViewFromHash();
    if (!view) {
      showLogin();
      return;
    }
    if (!state.user) {
      try {
        const payload = await api("/api/me", { allow401: true });
        await enterApp(payload.user, view);
      } catch {
        showLogin();
      }
      return;
    }
    await navigate(view, { updateHash: false });
  });

  const initialView = appViewFromHash();
  if (!initialView) {
    showLogin();
    return;
  }

  try {
    const payload = await api("/api/me", { allow401: true });
    await enterApp(payload.user, initialView);
  } catch {
    showLogin();
  }
}

boot();
