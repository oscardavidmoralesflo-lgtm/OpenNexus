const cases = {
  tienda: ["¡Hola! ¿Tienen envíos en Manizales?", "Sí. El envío urbano cuesta $7.000 y entregamos de lunes a sábado. ¿En qué barrio estás?", "Respuesta con las condiciones de la tienda"],
  servicio: ["¿Me pueden cotizar un mantenimiento especial?", "Claro. Cuéntame qué equipo tienes y te paso con una persona del equipo para revisar tu caso.", "El equipo continúa con el historial del chat"],
  agenda: ["¿Hay espacio mañana para corte y barba?", "Tengo libre a las 10:30 a. m. ¿Quieres que reserve ese horario a tu nombre?", "Consulta de disponibilidad en la agenda"]
};
const buttons = document.querySelectorAll("[data-case]");
for (const button of buttons) {
  button.addEventListener("click", () => {
    const [question, reply, outcome] = cases[button.dataset.case];
    document.getElementById("question").textContent = question;
    document.getElementById("reply").textContent = reply;
    document.getElementById("outcome").textContent = outcome;
    for (const option of buttons) option.setAttribute("aria-pressed", String(option === button));
  });
}
