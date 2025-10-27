// ========================
// QUIZ DETAILS JAVASCRIPT
// ========================
document.addEventListener('DOMContentLoaded', function() {

  const btnStartQuiz = document.querySelector('.btn-start-quiz');

  if (btnStartQuiz) {
    btnStartQuiz.addEventListener('click', async function(event) {
      event.preventDefault(); // evita que recargue o siga un link
      
      const quizId = btnStartQuiz.getAttribute('data-id');
      console.log('Creando sesión para el cuestionario:', quizId);

      // Cambiar el botón a modo cargando
      btnStartQuiz.classList.add('loading');
      btnStartQuiz.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Creando sesión...';

      try {
        const res = await fetch(`/api/crear_sesion/${quizId}`, { method: 'POST' });
        const data = await res.json();

        if (data.success) {
          console.log('PIN generado:', data.pin);
          btnStartQuiz.innerHTML = '<i class="fas fa-check"></i> Sesión creada';
          
          // Redirigir al lobby con el PIN generado
          setTimeout(() => {
            window.location.href = `/lobby/${data.pin}`;
          }, 700);
        } else {
          alert('Error al crear la sesión: ' + (data.error || 'Desconocido'));
          btnStartQuiz.classList.remove('loading');
          btnStartQuiz.innerHTML = '<i class="fas fa-play"></i> Iniciar ahora';
        }
      } catch (error) {
        console.error('Error al crear la sesión:', error);
        alert('Ocurrió un error al conectar con el servidor.');
        btnStartQuiz.classList.remove('loading');
        btnStartQuiz.innerHTML = '<i class="fas fa-play"></i> Iniciar ahora';
      }
    });
  }

  // ==============================
  // OTROS BOTONES (Editar/Favorito)
  // ==============================
  const btnEdit = document.querySelector('.btn-edit');
  if (btnEdit) {
    btnEdit.addEventListener('click', function() {
      console.log('Editando quiz...');
      // window.location.href = '/editor/' + quizId;
    });
  }

  const btnFavorite = document.querySelector('.btn-favorite');
  if (btnFavorite) {
    btnFavorite.addEventListener('click', function() {
      const icon = this.querySelector('i');
      if (icon.classList.contains('far')) {
        icon.classList.remove('far');
        icon.classList.add('fas');
        console.log('Añadido a favoritos');
      } else {
        icon.classList.remove('fas');
        icon.classList.add('far');
        console.log('Removido de favoritos');
      }
    });
  }

  // ==============================
  // CLIC EN PREGUNTAS
  // ==============================
  const questionCards = document.querySelectorAll('.question-card:not(.placeholder)');
  questionCards.forEach((card, index) => {
    card.addEventListener('click', function() {
      console.log(`Pregunta ${index + 1} clickeada`);
      // Aquí puedes mostrar detalles o abrir edición
    });
  });
});
