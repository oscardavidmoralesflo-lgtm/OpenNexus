const cases = {
  tienda: ["¡Hola! ¿Tienen envíos en Manizales?", "Sí. El envío urbano cuesta $7.000 y entregamos de lunes a sábado. ¿En qué barrio estás?", "Respuesta con las condiciones de la tienda"],
  servicio: ["¿Me pueden cotizar un mantenimiento especial?", "Claro. ¿Qué tipo de equipo tienes y qué problema presenta? Así podemos orientar la revisión.", "Primera orientación para una cotización"],
  agenda: ["¿Hay espacio mañana para corte y barba?", "Tengo libre a las 10:30 a. m. ¿Quieres que reserve ese horario a tu nombre?", "Consulta de disponibilidad en la agenda"]
};
const demos = {
  tienda: {
    business: "Casa Loma", assistant: "Mara", widget: "bb1f8a309d6f4430bb78c5bfcc992b29",
    title: "Compra un regalo en Casa Loma.",
    description: "Pregúntale a Mara qué puedes regalar por menos de $40.000. Después dile que necesitas envío en Manizales y mira cómo ajusta el total."
  },
  servicio: {
    business: "Taller Nube", assistant: "Nico", widget: "7c3f5231fe1541ff86bd0dfc5e843277",
    title: "Cuéntale a Nico qué le pasa a tu portátil.",
    description: "Imagina que tu computador se calienta y se apaga. Escríbele a Nico, pregunta cuánto cuesta revisarlo y averigua cuándo podrías llevarlo al taller."
  },
  agenda: {
    business: "Estudio Brisa", assistant: "Lina", widget: "0e9270c69e08441da8ec74294158c3ab",
    title: "Reserva un corte en Estudio Brisa.",
    description: "Pregúntale a Lina cuánto cuesta el corte con barba y qué hora tiene libre mañana. Puedes completar una reserva de prueba con un nombre inventado."
  }
};

const buttons = document.querySelectorAll("[data-case]");
const chats = document.getElementById("live-chats");

function selectBusiness(key) {
  const demo = demos[key];
  const [question, reply, outcome] = cases[key];
  document.getElementById("question").textContent = question;
  document.getElementById("reply").textContent = reply;
  document.getElementById("outcome").textContent = outcome;
  document.getElementById("demo-title").textContent = demo.title;
  document.getElementById("demo-description").textContent = demo.description;
  document.getElementById("demo-business").textContent = demo.business;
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
const viewButtons = document.querySelectorAll("[data-view]");
for (const button of viewButtons) {
  button.addEventListener("click", () => {
    for (const option of viewButtons) option.setAttribute("aria-pressed", String(option === button));
    for (const panel of document.querySelectorAll("[data-panel]")) panel.hidden = panel.dataset.panel !== button.dataset.view;
  });
}