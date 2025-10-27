document.addEventListener("DOMContentLoaded", () => {
    // --- Variables globales seguras (inyectadas desde el HTML con <script>) ---
    const { pin, preguntas, num_pregunta, puntaje_inicial } = window.quizData || {};
    console.log('🔍 quizData recibido:', window.quizData);

    if (!preguntas || preguntas.length === 0) {
        console.error("❌ No se cargaron las preguntas correctamente.");
        return;
    }

    let currentQuestionIndex = (parseInt(num_pregunta) || 1) - 1;
    if (currentQuestionIndex < 0) currentQuestionIndex = 0;
    let puntajeActual = parseInt(puntaje_inicial) || 0;

    const questionText = document.getElementById("question-text");
    const optionsContainer = document.getElementById("options-container");
    const feedback = document.getElementById("feedback");
    const scoreValue = document.getElementById("score-value");
    const timerValue = document.getElementById("timer-value");
    const nextButton = document.getElementById("next-question-btn");

    // === Variables del juego ===
    let tiempoRestante = preguntas[currentQuestionIndex].tiempo_limite;
    let temporizador;
    let esperandoResultados = false;
    let yaRespondioLocal = false;
    let tiempoInicio = Date.now();

    async function sincronizarEstado() {
        try {
            const res = await fetch(`/api/sesion/estado/${pin}`);
            const data = await res.json();

            if (data.success) {
                // Si el servidor cambió de pregunta
                if (data.pregunta_actual !== currentQuestionIndex + 1) {
                    currentQuestionIndex = data.pregunta_actual - 1;
                    cargarPregunta();
                }

                // Actualizar tiempo visible
                timerValue.textContent = data.tiempo_restante;

                // Si todos respondieron, pasar automáticamente
                if (data.todos_respondieron) {
                    if (currentQuestionIndex + 1 < preguntas.length) {
                        currentQuestionIndex++;
                        cargarPregunta();
                    } else {
                        window.location.href = `/juego/resultados/${pin}`;
                    }
                }
            }
        } catch (err) {
            console.warn("No se pudo sincronizar estado:", err);
        }

        // Repetir cada 2 segundos
        setTimeout(sincronizarEstado, 2000);
    }

    sincronizarEstado();

    // === CARGAR PREGUNTA ===
    function cargarPregunta() {
        const pregunta = preguntas[currentQuestionIndex];
        console.log("🧠 Cargando pregunta:", pregunta);

        // ← usa los nombres correctos
        questionText.textContent = pregunta.texto_pregunta;
        optionsContainer.innerHTML = "";
        feedback.style.display = "none";
        nextButton.style.display = "none";
        yaRespondioLocal = false;
        esperandoResultados = false;
        tiempoRestante = pregunta.tiempo_limite;
        timerValue.textContent = tiempoRestante;
        tiempoInicio = Date.now();

        pregunta.opciones.forEach(op => {
            const btn = document.createElement("button");
            btn.classList.add("option-btn");
            // ← usa texto_opcion, no texto
            btn.textContent = op.texto_opcion;
            btn.onclick = () => enviarRespuestaCliente(op.id);
            optionsContainer.appendChild(btn);
        });

        iniciarTemporizador();
    }

    // === TEMPORIZADOR ===
    function iniciarTemporizador() {
        clearInterval(temporizador);
        temporizador = setInterval(() => {
            tiempoRestante--;
            timerValue.textContent = tiempoRestante;
            if (tiempoRestante <= 0) {
                clearInterval(temporizador);
                bloquearOpciones();
                feedback.style.display = "block";
                feedback.textContent = "⏰ Tiempo agotado";
                registrarNoRespuesta();
            }
        }, 1000);
    }

    function bloquearOpciones() {
        const botones = optionsContainer.querySelectorAll("button");
        botones.forEach(b => (b.disabled = true));
    }

    // === ENVIAR RESPUESTA ===
  async function enviarRespuestaCliente(opcionId) {
    if (yaRespondioLocal) return;
    yaRespondioLocal = true;

    clearInterval(temporizador);
    bloquearOpciones();

    const pregunta = preguntas[currentQuestionIndex];
    const preguntaId = pregunta.id;
    const tiempoRespuesta = Math.max(0, (Date.now() - tiempoInicio) / 1000);

    try {
        const res = await fetch("/api/sesion/responder", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                pin,
                pregunta_id: preguntaId,
                opcion_id: opcionId,
                tiempo_respuesta: tiempoRespuesta
            })
        });

        const data = await res.json();

        if (data.success) {
            feedback.style.display = "block";
            feedback.textContent = data.correcta
                ? `✅ Correcto! +${data.puntos_obtenidos} pts`
                : "❌ Incorrecto";
            puntajeActual = data.puntaje_total;
            scoreValue.textContent = puntajeActual;

            // 🕒 Pedimos al servidor el tiempo real restante y estado de todos
            const estadoRes = await fetch(`/api/sesion/estado_pregunta/${pin}/${preguntaId}`);
            const estadoData = await estadoRes.json();
            if (estadoData.success && estadoData.tiempo_restante !== undefined) {
                timerValue.textContent = estadoData.tiempo_restante;
            }
        } else {
            feedback.style.display = "block";
            feedback.textContent = "⚠️ Error al enviar respuesta";
        }
    } catch (err) {
        console.error("Error enviando respuesta:", err);
        feedback.style.display = "block";
        feedback.textContent = "⚠️ Error de conexión";
    }

    // Esperar a que todos respondan antes de pasar a la siguiente
    esperandoResultados = true;
    verificarEstadoPregunta();
}

    // === REGISTRAR NO RESPUESTA ===
    async function registrarNoRespuesta() {
        if (yaRespondioLocal) return;
        yaRespondioLocal = true;

        const preguntaId = preguntas[currentQuestionIndex].id;
        const tiempoRespuesta = preguntas[currentQuestionIndex].tiempo_limite || 30;

        feedback.style.display = "block";
        feedback.textContent = "⏰ Tiempo agotado";

        try {
            await fetch("/api/sesion/responder", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    pin,
                    pregunta_id: preguntaId,
                    opcion_id: null,
                    tiempo_respuesta: tiempoRespuesta
                })
            });
        } catch (err) {
            console.warn("No se pudo registrar no respuesta:", err);
        }

        esperandoResultados = true;
        verificarEstadoPregunta();
    }

    // === POLLING PARA SINCRONIZACIÓN ===
async function verificarEstadoPregunta() {
    if (!esperandoResultados) return;

    const preguntaId = preguntas[currentQuestionIndex].id;

    try {
        const res = await fetch(`/api/sesion/estado_pregunta/${pin}/${preguntaId}`);
        const data = await res.json();

        if (data.success) {
            // 🔁 Sincroniza el tiempo restante si el servidor lo devuelve
            if (data.tiempo_restante !== undefined && !isNaN(data.tiempo_restante)) {
                timerValue.textContent = Math.max(0, Math.ceil(data.tiempo_restante));
            }

            if (data.todos_respondieron) {
                feedback.style.display = "block";
                feedback.textContent = "✅ Todos respondieron. Avanzando...";
                clearInterval(temporizador);

                setTimeout(() => {
                    if (currentQuestionIndex + 1 < preguntas.length) {
                        currentQuestionIndex++;
                        cargarPregunta();
                    } else {
                        window.location.href = `/juego/resultados/${pin}`;
                    }
                }, 1500);
            } else {
                feedback.style.display = "block";
                feedback.textContent = "⌛ Esperando a los demás jugadores...";
                setTimeout(verificarEstadoPregunta, 2000);
            }
        } else {
            console.warn("⚠️ Estado de pregunta fallido:", data.message);
            setTimeout(verificarEstadoPregunta, 2000);
        }
    } catch (err) {
        console.error("❌ Error verificando estado:", err);
        setTimeout(verificarEstadoPregunta, 3000);
    }
}


    // === INICIO ===
    cargarPregunta();
});
