import { Button } from '../common/components/Button.tsx'
import { Heading } from '../common/components/Heading.tsx'
import { Section } from './components/Section.tsx'
import { WHATSAPP_URL } from './contact.ts'

const questions = [
  {
    question: '¿Sirve para mi rubro?',
    answer:
      'Si atendés con turno, sí: desde uñas, peluquería o tatuajes hasta otros negocios que se organizan parecido. Arrancás con servicios y datos pensados para tu rubro, y los cambiás cuando quieras.',
  },
  {
    question: '¿Mis clientes tienen que crear una cuenta?',
    answer: 'No. Entran a tu página, eligen servicio, día y horario, y listo.',
  },
  {
    question: '¿Tengo que cambiar mi número de WhatsApp?',
    answer:
      'No. Los recordatorios salen del número que ya usás en WhatsApp Business, y seguís chateando desde el celular.',
  },
  { question: '¿Puedo pedir seña?', answer: 'Sí, con Mercado Pago, desde el plan Pro.' },
  {
    question: '¿La IA puede tocar mis datos sola?',
    answer:
      'En el chat de Cala, antes de guardar te muestra lo que va a cargar y vos confirmás. Nunca borra nada.',
  },
  {
    question: '¿Puedo contratar una sola herramienta?',
    answer:
      'Los recordatorios por WhatsApp y la conexión con Claude o ChatGPT también se van a vender por separado. Consultanos.',
  },
  {
    question: '¿Otros negocios pueden ver mis datos?',
    answer: 'No. Cada negocio ve solo lo suyo, y vos decidís quién de tu equipo entra.',
  },
  {
    question: '¿Qué pasa si dejo de pagar?',
    answer: 'No perdés lo que cargaste. Podés entrar a consultarlo, pero no sumar datos nuevos.',
  },
]

export function FaqPage() {
  return (
    <>
      <title>Preguntas frecuentes | Cala Agenda</title>
      <Section surface="ink" spacing="sm">
        <Heading as="h1" size="xl">
          Preguntas frecuentes
        </Heading>
      </Section>
      <Section spacing="sm">
        <div className="grid gap-x-16 md:grid-cols-2">
          {questions.map(({ question, answer }) => (
            <div key={question} className="flex flex-col gap-2 border-t border-divider pt-6 pb-7">
              <Heading as="h2" size="sm">
                {question}
              </Heading>
              <p className="max-w-[52ch] text-[17px] leading-normal text-muted">{answer}</p>
            </div>
          ))}
        </div>
      </Section>
      <Section surface="ink" spacing="sm">
        <div className="flex flex-wrap items-center justify-between gap-x-16 gap-y-7">
          <Heading as="h2" size="lg">
            ¿Te quedó otra duda?
          </Heading>
          <Button size="lg" to={WHATSAPP_URL}>
            Escribinos por WhatsApp
          </Button>
        </div>
      </Section>
    </>
  )
}
