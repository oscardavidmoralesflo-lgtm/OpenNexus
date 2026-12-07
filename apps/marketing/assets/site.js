const demos = {
  tienda: {
    business: "Casa Loma", assistant: "Mara", widget: "bb1f8a309d6f4430bb78c5bfcc992b29",
    title: "Tienda Casa Loma",
    description: "Elige una pregunta del chat o pídele a Mara un regalo por menos de $40.000.",
    contactTitle: "¿Cómo respondería en tu tienda?",
    contactHint: "Cuéntanos qué vendes y cuál es la pregunta que más recibes.",
    contactMessage: "Hola, vi la demo de tienda de NexusChat. Quiero saber cómo respondería las preguntas sobre productos y envíos de mi negocio. ¿Qué necesitan para cotizarme?"
  },
  servicio: {
    business: "Taller Nube", assistant: "Nico", widget: "7c3f5231fe1541ff86bd0dfc5e843277",
    title: "Servicio técnico Taller Nube",
    description: "Elige una pregunta o dile a Nico que tu portátil se apaga y pregúntale cuánto cuesta revisarlo.",
    contactTitle: "¿Cómo atendería las consultas de tu empresa?",
    contactHint: "Cuéntanos qué servicio prestas y qué necesitas saber antes de cotizar.",
    contactMessage: "Hola, vi la demo de servicios de NexusChat. Quiero orientar las consultas de mis clientes antes de cotizar. ¿Cómo lo configuraríamos y cuánto costaría?"
  },
  agenda: {
    business: "Estudio Brisa", assistant: "Lina", widget: "0e9270c69e08441da8ec74294158c3ab",
    title: "Salón Estudio Brisa",
    description: "Pregúntale a Lina por un corte mañana. Puedes reservar con un nombre inventado.",
    contactTitle: "¿Cómo funcionaría con tu agenda?",
    contactHint: "Dinos qué servicios agendas y cómo suelen pedirte una cita.",
    contactMessage: "Hola, vi la demo de citas de NexusChat. Mi negocio trabaja con reservas. ¿Qué opciones tienen para mi agenda?"
  }
};

const buttons = document.querySelectorAll("[data-case]");
const chats = document.getElementById("live-chats");

function selectBusiness(key) {
  const demo = demos[key];
  document.getElementById("demo-title").textContent = demo.title;
  document.getElementById("demo-description").textContent = demo.description;
  document.getElementById("followup-title").textContent = demo.contactTitle;
  document.getElementById("followup-description").textContent = demo.contactHint;
  document.getElementById("followup-web").href = "https://web.whatsapp.com/send?phone=573133247071&text=" + encodeURIComponent(demo.contactMessage);
  document.getElementById("followup-link").href =
    "https://wa.me/573133247071?text=" + encodeURIComponent(demo.contactMessage);
  document.getElementById("booking-info").hidden = key !== "agenda";
  for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.case === key));

  let active = chats.querySelector('[data-widget="' + key + '"]');
  if (!active) {
    active = document.createElement("iframe");
    active.dataset.widget = key;
    active.loading = "lazy";
    active.title = "Conversar con " + demo.assistant + " de " + demo.business;
    active.src = "/widget/" + demo.widget + "?mode=inline&lang=es";
    chats.append(active);
  }
  for (const frame of chats.children) frame.hidden = frame !== active;
}

for (const button of buttons) {
  button.addEventListener("click", () => selectBusiness(button.dataset.case));
}
const requestedDemo = new URLSearchParams(window.location.search).get("demo");
if (Object.hasOwn(demos, requestedDemo)) selectBusiness(requestedDemo);
const viewButtons = document.querySelectorAll("[data-view]");
for (const button of viewButtons) {
  button.addEventListener("click", () => {
    for (const option of viewButtons) option.setAttribute("aria-pressed", String(option === button));
    for (const panel of document.querySelectorAll("[data-panel]")) panel.hidden = panel.dataset.panel !== button.dataset.view;
  });
}

const chatArea = document.querySelector(".demo-window");
const helpButton = document.querySelector(".wa-help");
if ("IntersectionObserver" in window && chatArea && helpButton) {
  const observer = new IntersectionObserver(([entry]) => {
    helpButton.classList.toggle("reading-chat", entry.isIntersecting);
  });
  observer.observe(chatArea);
}
