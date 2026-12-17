import type { CatalogShape } from '@17suit/i18n';
import type { shell as en } from '../en/shell';

export const shell: CatalogShape<typeof en> = {
  meta: {
    description:
      'Reserva canchas eligiendo un horario libre y recibe la confirmación del complejo, sin cadenas de WhatsApp.',
  },
  brand: {
    suite: '17Suit',
    product: 'Seven Reservations Club',
  },
  nav: {
    label: 'Cuenta',
    bookCourts: 'Reservar canchas',
    myVenues: 'Mis complejos',
  },
  footer: {
    productTagline: 'Reservas de canchas y agenda para complejos deportivos.',
    goToDashboard: 'Ir a mi panel',
    signIn: 'Iniciar sesión',
    signUp: 'Crear cuenta',
    signOut: 'Cerrar sesión',
  },
  home: {
    audiencePlayerTitle: 'Si juegas',
    audiencePlayerSteps: {
      step1: 'Busca el complejo por nombre o dirección.',
      step2: 'Elige cancha, día y uno de los horarios libres.',
      step3: 'Sigue tu reserva hasta que el complejo la confirme.',
    },
    audienceOwnerTitle: 'Si administras un complejo',
    audienceOwnerSteps: {
      step1: 'Publica tus canchas con sus horarios de apertura.',
      step2: 'Confirma o rechaza cada solicitud desde una sola lista.',
      step3: 'Revisa la agenda del día en la hora de tu complejo.',
    },
    previewTimeFormat: '{{hour}}:00 p. m.',
    previewCourt: 'Cancha 2 · Fútbol 5',
    previewDay: 'Sábado · hora del complejo',
    previewPending: 'pendiente de confirmación',
    previewCaption:
      'Ilustración: así eliges turno. Los ocupados aparecen tachados y solo puedes elegir entre los libres.',
    accountNav: 'Cuenta',
    heroTitle: 'Elige el horario libre y reserva tu cancha.',
    heroBody:
      'Seven Reservations Club muestra los turnos disponibles de cada cancha. Eliges día y hora, el complejo confirma tu reserva y ves el estado en un solo lugar, sin cadenas de mensajes por WhatsApp.',
    bookCourt: 'Reservar una cancha',
    publishVenue: 'Publica tu complejo gratis',
    haveAccount: '¿Ya tienes cuenta?',
    signInLink: 'Inicia sesión',
    howItWorks: 'Cómo funciona',
  },
};
