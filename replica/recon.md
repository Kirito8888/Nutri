# Mapa de reconocimiento: Nutrium (web pública, web profesional y app de pacientes)

**Alcance:** la web comercial y el software para nutricionistas y pacientes: pacientes, historial clínico, cálculo nutricional, planes de alimentación, agenda y seguimiento.
**Para quién:** sin definir. Este informe supone un producto propio para nutricionistas en España.
**Fecha:** 2026-12-22

## 1. Antes de construir

1. **Los términos de Nutrium limitan el uso de una cuenta.** La cláusula 2.2 prohíbe al profesional registrado hacer ingeniería inversa de sus servicios. La 4.2 prohíbe reproducir o adaptar la aplicación y sus elementos, incluido el diseño ([fuente 5](#2-fuentes)). Por eso este informe usa **solo fuentes públicas**: no se ha creado ni usado ninguna cuenta. Si ya tienes una, no la uses para este proyecto sin consultar antes a un abogado.
2. **Se replica la función, no la expresión.** Código, textos, iconos, logo, ilustraciones, recetas, plantillas e identidad visual tienen que ser propios.
3. **Son datos de salud.** El RGPD los trata como categoría especial (art. 9). Condiciona el diseño desde el primer día (sección 11).

Cómo leer la fiabilidad de cada dato:

| marca | significado |
| --- | --- |
| **V** | visto en una captura de las guías oficiales o en la propia web |
| **D** | descrito por texto en la ayuda, el blog o la ficha de la tienda |
| **I** | inferido; hay que confirmarlo |

## 2. Fuentes

| # | fuente | URL | qué aporta |
| --- | --- | --- | --- |
| 1 | Web: inicio | https://nutrium.com/es | posicionamiento |
| 2 | Web: nutricionistas y precios | https://nutrium.com/es/professionals | funciones y precios |
| 3 | Web: empresas | https://nutrium.com/es/companies | Nutrium Care |
| 4 | Web: personas | https://nutrium.com/es/employees | propuesta al paciente |
| 5 | Términos para profesionales (01-01-2025) | https://nutrium.com/es/terms_and_conditions/professionals | límites de uso, roles, pagos |
| 6 | Centro de ayuda (90 artículos en 11 colecciones; leídos 51) | https://help.nutrium.com/en/ | la fuente principal |
| 7 | Guía paso a paso (2019) | https://wp.nutrium.com/nutrium-step-by-step-guide/ | recorrido completo; en parte anticuada |
| 8 | App Store España | https://apps.apple.com/es/app/nutrium/id1136652584 | app de pacientes y reseñas |

Artículos clave de la ayuda:
[ecuaciones](https://help.nutrium.com/en/articles/2272926-which-predictive-equations-are-integrated-into-nutrium) ·
[bases de alimentos](https://help.nutrium.com/en/articles/1585741-which-food-composition-databases-are-available) ·
[plantillas de plan](https://help.nutrium.com/en/articles/595939-does-nutrium-offer-pre-made-meal-plans) ·
[equivalentes](https://help.nutrium.com/en/articles/7068252-how-can-i-suggest-foods-with-equivalent-quantities) ·
[formulario de evaluación](https://help.nutrium.com/en/articles/5466909-how-do-i-send-a-nutrition-assessment-form-to-my-client) ·
[reservas online](https://help.nutrium.com/en/articles/3779279-how-to-enable-online-scheduling-and-bookings) ·
[solicitar cita](https://help.nutrium.com/en/articles/5316857-how-can-i-request-a-nutrition-appointment-through-nutrium) ·
[análisis del diario](https://help.nutrium.com/en/articles/5415241-when-can-my-clients-register-their-food-diary-and-how-can-i-analyze-it) ·
[diario en la app](https://help.nutrium.com/en/articles/13005165-how-does-the-food-diary-page-work) ·
[guía de la app](https://help.nutrium.com/en/articles/4325678-nutrium-mobile-app-instruction-guide-for-nutrition-clients) ·
[pagos](https://help.nutrium.com/en/articles/4538751-how-to-set-up-the-payments-feature-in-nutrium) ·
[pacientes activos](https://help.nutrium.com/en/articles/3936150-what-are-active-clients-in-nutrium-and-how-are-they-counted) ·
[videollamada](https://help.nutrium.com/en/articles/14020350-how-to-use-nutrium-s-in-house-video-calls) ·
[notas con IA](https://help.nutrium.com/en/articles/15956324-how-can-i-use-nutrium-s-ai-notes)

Capturas de referencia en `replica/screens/`. Sirven para comparar disposición; **nunca deben publicarse ni entrar en el producto**.

## 3. Ciclo central

> El nutricionista evalúa, calcula y prescribe un plan en una sola consulta. El paciente lo sigue y registra desde el móvil. El nutricionista ve el cumplimiento y ajusta el plan en la siguiente cita.

```
Cita → Información → Mediciones → Planificación → Plan → Recomendaciones → Entrega
  ↑                                                                          ↓
  └──────────── Seguimiento ← diario, peso, agua, actividad ← App del paciente
```

Lo que diferencia al producto es **el cierre del ciclo**: el objetivo calculado alimenta el editor del plan, y el plan es la referencia con la que se compara el diario.

## 4. Web pública

### Estructura

| sección | público | contenido | llamada a la acción |
| --- | --- | --- | --- |
| Inicio | todos | reparte a tres públicos, logos de clientes, cifras | conocer cada solución |
| Para nutricionistas | profesional | ventajas, 4 grupos de funciones, app, precios, testimonios, universidades, privacidad, preguntas frecuentes | probar gratis |
| Para empresas | RR. HH. | Nutrium Care, proceso de implantación, satisfacción, testimonios | reservar demo |
| Para personas | paciente | objetivos de salud, pasos de acceso, testimonios | cómo empezar |
| Soluciones | empresas | páginas por condición: peso, cardiometabólica, diabetes, digestiva, mujer, deporte | no revisadas |
| Pie | todos | ayuda, blog, empleo, términos, privacidad, HIPAA, cookies | |

- Siete idiomas o variantes: DE, EN, ES, FR, IT, PT-PT y PT-BR.
- Cifras que **declara** la empresa: 350 000 nutricionistas, 2,5 millones de vidas y 90 países. No verificadas.
- El alta y el acceso llevan a `app.nutrium.com/es/accounts/...`.

### Orden de la página para nutricionistas

Titular y prueba gratuita → logos → 4 ventajas → funciones en 4 pestañas → app de pacientes → precios → testimonios → universidades → privacidad → cierre → ayuda → preguntas frecuentes.

Las 4 pestañas son evaluación y planificación, gestión de consultas, seguimiento del plan, y herramientas y recursos.

### Precios vistos en España el 2026-12-22

| plan | anual | mensual |
| --- | --- | --- |
| Pacientes ilimitados | 25 €/mes (299 €/año; tachado 599 €) | 39 €/mes (tachado 79 €) |
| 10 pacientes activos al mes | 15 €/mes (179 €/año; tachado 359 €) | 25 €/mes (tachado 49 €) |

- Prueba gratuita de 14 días. Los precios rebajados valen para la primera suscripción anual o hasta 12 meses seguidos.
- Todas las funciones van en todos los planes. **Solo se limita el número de pacientes activos.**
- Un paciente cuenta como activo cuando se edita su información, mediciones, recomendaciones o plan ese mes. El contador vuelve a cero el día 1.

## 5. Roles

| rol | acceso | puede | no puede |
| --- | --- | --- | --- |
| Profesional | web y app | todo sobre sus pacientes | |
| Secretaría | web restringida | registrar pacientes y gestionar citas, en todos los centros o en uno | ver información personal o clínica, ni los eventos privados |
| Paciente | app y enlaces web | ver su plan, registrar, chatear, confirmar citas y pagar | cambiar sus datos personales o borrar su cuenta (lo pide al profesional) |

Según la ayuda, Nutrium actúa como **encargado del tratamiento** y el nutricionista como **responsable**.

## 6. Pantallas

### Web pública y acceso

| ID | pantalla | ruta o acceso | propósito | componentes clave | estados vistos | fiab. |
| --- | --- | --- | --- | --- | --- | --- |
| S01 | Inicio | `/es` | repartir públicos | cabecera, tarjetas, cifras | llena, aviso de cookies | V |
| S02 | Nutricionistas y precios | `/es/professionals` | captar profesionales | pestañas, precios, carrusel, acordeón | llena | V |
| S03 | Empresas | `/es/companies` | captar empresas | proceso, testimonios | llena | V |
| S04 | Personas | `/es/employees` | orientar al paciente | selector de objetivo | llena | V |
| S05 | Soluciones por condición | `/es/nutrition-solutions/*` | posicionamiento | no revisado | ninguno | I |
| S06 | Legal | `/es/terms_and_conditions` y otras | condiciones | texto | llena | V |
| S07 | Centro de ayuda | `help.nutrium.com` | autoservicio | buscador, colecciones | llena | V |
| S08 | Blog | `/blog/es` | contenido | artículos | llena | V |
| S09 | Alta | `app…/accounts/sign_up` | iniciar prueba | formulario | ninguno | I |
| S10 | Inicio de sesión | `app…/accounts/sign_in` | entrar | formulario | ninguno | I |
| S11 | Recuperar contraseña | `…/accounts/password/new` | restablecer | email | ninguno | D |

### Web profesional

Marco común (**V**): barra lateral de iconos; cabecera con título, avisos, mensajes con contador y menú de usuario; contenido en tarjetas; chat de soporte abajo a la derecha.

| ID | pantalla | acceso | propósito | componentes clave | estados vistos | fiab. |
| --- | --- | --- | --- | --- | --- | --- |
| S12 | Inicio | menú | tareas del día | próxima cita, últimas conversaciones y actividad, filtro por centro | descrita | D |
| S13 | Calendario | menú | agenda | día/semana/mes, horario sombreado, solicitudes, enlace de reserva | vacía, aviso de éxito | V |
| S14 | Nueva cita | S13, S18, S26 | crear cita | diálogo en 2 pasos | llena | V |
| S15 | Horario laboral | S13 | disponibilidad | franjas por día y centro | descrita | D |
| S16 | Pacientes | menú | lista | filtros, etiquetas, estadísticas, importar | descrita | D |
| S17 | Registrar paciente | menú, S14, S16 | alta | nombre, género, nacimiento y país obligatorios | descrita | D |
| S18 | Perfil: Información | S16 | historia clínica | acordeones, observaciones, diarios, archivos | vacía, rellenada por el paciente | V |
| S19 | Perfil: Mediciones | S18 | antropometría y analítica | lista por grupos, registro rápido, histórico con variación, alta en lote | vacía, llena | V |
| S20 | Perfil: Planificación | S18 | cálculo de necesidades | peso objetivo, actividad, TMB, macros | descrita | D |
| S21 | Perfil: Plan alimentario | S18 | editor del plan | comidas, menú por alimento, análisis lateral fijo | llena | V |
| S22 | Buscador de alimentos | S21 | añadir alimento o equivalente | búsqueda, orden por nutriente, filtro por base | llena | V |
| S23 | Importar plan | S21 | reutilizar planes | origen, días, reemplazar, ahora o programar | descrita | D |
| S24 | Perfil: Seguimiento | S18 | cumplimiento | calendario mensual, actividades, me gusta | llena, sin datos | V |
| S25 | Perfil: Recomendaciones | S18 | pautas | actividad, evitar, agua, texto libre | descrita | D |
| S26 | Perfil: Entrega | S18 | entregar y cerrar | invitación, permisos, PDF, email, nota, próxima cita | descrita | D |
| S27 | Perfil: Notas con IA (beta) | S18 | resumen de videollamada | temas, secciones, acciones rápidas, transcripción | generando, error, editada | D |
| S28 | Mensajes | menú | chat | abiertas y archivadas, categoría, asunto, adjunto | con contador | D |
| S29 | Seguimiento global | menú | todos los pacientes | filtros por centro, etiqueta y tipo | descrita | D |
| S30 | Alimentos | menú | catálogo | crear alimento o suplemento, medidas caseras | descrita | D |
| S31 | Recetas | menú | recetario | datos, foto, ingredientes, pasos, raciones | descrita | D |
| S32 | Equivalentes | menú | listas y grupos | editor, PDF | descrita | D |
| S33 | Plantillas | menú | planes, evitar, recomendaciones | filtro sistema o propias, duplicar | descrita | D |
| S34 | Pagos | menú | cobros | solicitar, historial, saldos, transferir | pendiente, cancelado, caducado, pagado | D |
| S35 | Web y blog | menú | página propia | presentación, URL, redes, entradas | descrita | D |
| S36 | Configuración y preferencias | menú de usuario | ajustes | mediciones, formulario, plan, impresión, permisos | descrita | D |
| S37 | Tu perfil | menú de usuario | centros, servicios, secretaría | formularios, logo, colores | descrita | D |
| S38 | Integraciones | menú de usuario | servicios externos | tarjetas de activar y desactivar | descrita | D |
| S39 | Privacidad y notificaciones | menú de usuario | exportar | CSV por email | descrita | D |
| S40 | Suscripción | menú de usuario | plan | cambio de límite, facturas | descrita | D |
| S41 | Videollamada | S12 | consulta online | sala previa, controles, chat, valoración | espera, reconexión, cancelada | D |
| S42 | Actividades | menú | registro de acciones | lista de profesional, paciente y secretaría | descrita en 2019 | D |

### Web del paciente

| ID | pantalla | ruta o acceso | propósito | componentes clave | estados vistos | fiab. |
| --- | --- | --- | --- | --- | --- | --- |
| S43 | Reserva pública | `nutrium.com/p/{usuario}/schedule` | pedir cita | centro, servicio, fecha, alta o acceso, pago | pendiente, aceptada, rechazada, caducada | D |
| S44 | Web del profesional | URL elegida | presentación | servicios, recetas, blog, pedir cita | descrita | D |
| S45 | Formulario de evaluación | enlace único | historia previa | secciones opcionales | enviado, no se puede reabrir | D |
| S46 | Pago | enlace por email | pagar | tarjeta, Google Pay, Apple Pay | descrita | D |

### Aplicaciones móviles

Barra inferior del paciente (**D**): Inicio · Plan · **+ registro rápido** · Recomendaciones · Más.

| ID | pantalla | propósito | componentes clave | estados vistos | fiab. |
| --- | --- | --- | --- | --- | --- |
| S47 | Inicio | qué toca hoy | últimas 5 comidas, agua, actividad, próxima cita | descrita | D |
| S48 | Diario | registro del día | rachas, calendario, energía y macros | con plan, sin plan, sin permiso nutricional | D |
| S49 | Comida | detalle | foto, hora, alimentos, equivalentes, comentario | omitida, registrada, lejos del objetivo, según plan | D |
| S50 | Plan | consultar | comidas por día | descrita | D |
| S51 | Recetas | cocinar | ingredientes y pasos | descrita | D |
| S52 | Recomendaciones y objetivos | pautas | objetivos marcables | descrita | D |
| S53 | Mediciones | progreso | valor y variación, gráfica, objetivo | llena | V |
| S54 | Agua y actividad | registrar | 200 ml, 500 ml o a medida; buscador de actividad | descrita | D |
| S55 | Lista de la compra | comprar | automática o manual | sin conexión | D |
| S56 | Mensajes | chat | texto y fotos | con contador | D |
| S57 | Valorar consulta | opinión | 1 a 10, anónima opcional | descrita | D |
| S58 | Perfil y ajustes | preferencias | avisos, unidades, foto | descrita | D |
| S59 | App del profesional | movilidad | mensajes, pacientes, citas | confirmada, sin confirmar, sin conexión | D |

## 7. Funcionamiento por módulo

### 7.1 Gestión de pacientes
- Hay cuatro datos obligatorios: nombre, género, fecha de nacimiento y país. Sin email, el sistema genera uno ficticio.
- Las etiquetas sirven para filtrar la lista y para enviar mensajes a un grupo.
- El perfil es también la pantalla de consulta. Se navega libremente entre pestañas y la consulta se cierra con el icono de bandera.

### 7.2 Historial clínico
- **Información** reúne motivo, expectativas, objetivos clínicos, hábitos, historia dietética y patológica, observaciones fechadas, recordatorio alimentario, objetivos y archivos.
- **Formulario previo:** se envía por email o app, se responde una sola vez y ninguna respuesta es obligatoria. Rellena los campos de Información y crea el peso y la altura en Mediciones.
- No se puede enviar si Información ya tiene datos. Tampoco admite preguntas propias; solo ocultar las existentes.
- Los datos que aporta el paciente se señalan visualmente.
- **Embarazo:** con la última regla se calcula el trimestre, y eso adapta energía, macros y micronutrientes.

### 7.3 Mediciones
- Grupos: básicas, composición corporal y analítica. La guía de 2019 cita más de 38 medidas antropométricas, 63 parámetros de sangre y 31 de composición corporal.
- Cada registro guarda fecha, valor, unidad y autor, y muestra la variación.
- Grasa corporal: Peterson, Evans, Durnin-Womersley, Jackson-Pollock (3 y 7 pliegues) y Guedes. Masa ósea: Von Döbeln. Masa residual: Würch.

### 7.4 Cálculo nutricional

| paso | entrada | opciones de Nutrium | salida |
| --- | --- | --- | --- |
| 1. Estado | peso, altura | categoría de IMC; curvas OMS en menores | diagnóstico |
| 2. Objetivo | peso y % de grasa | manual, Robinson o Lohman | objetivo |
| 3. Basal | peso, altura, edad, sexo, masa magra | OMS, Harris-Benedict (original y revisada), Mifflin-St Jeor, Katch-McArdle, Cunningham, Henry, Black, Ten Haaf (peso y masa magra) | TMB |
| 4. Actividad | nivel o ejercicios | PAL o MET | factor o kcal |
| 5. Total | TMB y actividad | EER (IOM 2005) o TMB × PAL | kcal/día |
| 6. Reparto | % o deslizador | macros y fibra | g, % y g/kg |
| 7. Micros | edad, sexo, embarazo | IOM, SACN, ANSES, SINU o NHMRC | valores de referencia |

Admite hasta 7 planificaciones, por ejemplo para días de entreno y de descanso, y cada una se asocia a días del plan.

**Fórmulas publicadas útiles para empezar.** Proceden de la literatura científica, no de Nutrium. Contrasta cada una con su publicación original y crea pruebas con casos conocidos antes de usarlas con pacientes.

```
Mifflin-St Jeor    TMB = 10·kg + 6,25·cm − 5·años + (5 hombre | −161 mujer)
Katch-McArdle      TMB = 370 + 21,6·masa magra (kg)
Cunningham         TMB = 500 + 22·masa magra (kg)
Gasto total        GET = TMB × PAL
Ejercicio          kcal ≈ MET × kg × horas
Gramos de macro    g = GET × % ÷ (4 hidratos | 4 proteína | 9 grasa)
Nutriente          valor = valor por 100 g × gramos ÷ 100
```

### 7.5 Creador de planes
- **Jerarquía:** plan → grupo de días → comida → sección (solo en comida y cena) → línea → alternativas.
- Seis comidas por defecto: desayuno, media mañana, comida, merienda, cena y recena. Nombre y hora son editables.
- Secciones de comida y cena: entrante, plato, postre, bebida y otros. Hay más opciones, como guarnición o sopa.
- Una línea puede ser alimento, receta, suplemento, lista de equivalentes o grupo de alimentos.
- **Menú de cada alimento (V):** editar nombre visible, cambiar cantidad, recalcular equivalentes, ver detalle y borrar.
- **Panel lateral (V):** energía, grasas, hidratos, proteína y fibra frente al objetivo; un gráfico por comida; y barras de micronutrientes con la referencia marcada.
- **Equivalentes:** se elige el criterio (energía, grasa, hidratos o proteína; por defecto energía) y se calcula la cantidad. Muestra cuánto se desvían los demás nutrientes.

```
cantidad equivalente = cantidad principal × nutriente principal por 100 g ÷ nutriente sustituto por 100 g
```

- **Reutilización:** plantillas propias o del sistema, planes de otros pacientes o comidas sueltas. Al importar se elige reemplazar o sumar, y ahora o en una fecha.
- **Planes de varias semanas:** una plantilla por semana, con importación programada. El paciente ve el cambio en la app; el PDF no se envía solo.

### 7.6 Agenda y reservas
- La cita (**V**) lleva paciente, inicio, fin, estado, centro, videollamada, solicitud de pago, notas y sincronización con Google Calendar.
- La reserva online exige tres requisitos: un centro, un horario y al menos un servicio completo.
- La solicitud queda pendiente hasta que el profesional responde. Si la rechaza o caduca, el prepago se devuelve íntegro.
- Google Calendar es unidireccional: los eventos externos **no bloquean** huecos en Nutrium. Es una oportunidad clara de mejora.
- La solicitud de cita con pago solo está disponible en 9 países, España incluida.

### 7.7 Seguimiento del progreso

| dónde | qué se clasifica | regla documentada |
| --- | --- | --- |
| Calendario del profesional | el día | verde cumple · naranja con cambios · rojo no cumple · gris sin datos suficientes |
| Comida en la app | la comida | «lejos del objetivo» si dos macros se desvían al menos un 10 % |
| Energía diaria en la app | el exceso | hasta 10 % en línea · 10 a 40 % algo por encima · más de 40 % por encima |

- El umbral exacto entre naranja y rojo **no es público**. Hay que definir uno propio.
- Sin plan, el diario funciona igual pero no compara la energía ni los macros con un objetivo.
- En Mediciones, el paciente ve valor actual, objetivo, distancia, máximo, mínimo y variación por semana, mes o año. Solo puede añadir el peso.

### 7.8 Entrega y permisos
- Invitación por email, SMS (según país) o contraseña generada en consulta. Los enlaces duran 48 horas.
- Se puede activar o no, por paciente o para todos: diario, peso, mensajes, confirmación de citas, información nutricional y valoración.

### 7.9 Cobros
- Usa Stripe. El profesional pide un pago y el paciente recibe un enlace por email.
- Transferencia manual del saldo: 2,50 € cada vez. Importe mínimo por cobro: 10 €. El saldo se conserva 90 días como máximo.
- La comisión por cobro en España aparece en una imagen y no se ha podido leer como texto. Para Australia figura un 5 %.

### 7.10 Videollamada y notas con IA
- La sala propia se abre 10 minutos antes y se cierra a los 15 minutos si el paciente no entra.
- Las notas se generan unos 10 minutos después de la llamada. Son editables y proponen mediciones y objetivos que **solo se guardan si el profesional confirma**.
- Según Nutrium no se guarda el audio, solo la transcripción, y el paciente no ve las notas.

## 8. Flujos

Los clics son **estimaciones** sobre el camino feliz, a partir de la documentación. No se han medido en el producto.

```
F01 Registrar un paciente
    S12 -> S17 -> S18
    clics: ~3 + 4 campos
    casos: sin email, paciente duplicado, importación masiva

F02 Obtener la historia clínica antes de la cita
    S17 (enviar formulario) -> S45 -> S28 (aviso) -> S18
    clics: ~2 profesional, ~1 paciente + campos
    casos: email inválido, ya respondido, Información con datos

F03 Agendar una cita
    S13 -> S14 paso 1 paciente -> S14 paso 2 datos -> S13
    clics: ~5
    casos: paciente sin registrar, solape, sin confirmar, cambio de videollamada

F04 El paciente reserva online
    S44 o enlace -> S43 centro, servicio y hora -> cuenta -> pago opcional -> pendiente -> email
    clics: ~6 + datos
    casos: sin huecos, hueco ocupado, rechazo o caducidad con reembolso, zona horaria

F05 Consulta completa (ciclo central)
    S12 -> S18 -> S19 -> S20 -> S21 -> S25 -> S26 -> fin
    clics: sin estimar; depende del plan
    casos: consulta sin cerrar, datos incompletos, consulta de revisión

F06 Registrar mediciones
    S19 -> diálogo en lote -> S19
    clics: ~2 + campos
    casos: unidad distinta, valor imposible, dato del paciente, corregir un error

F07 Calcular necesidades
    S19 (peso y altura) -> S20 objetivo -> actividad -> TMB -> total -> macros
    clics: ~6
    casos: menor de edad, embarazo, falta masa magra, macros que no suman 100 %

F08 Crear un plan desde cero
    S21 -> S22 -> elegir alimento y ración -> repetir -> revisar análisis
    clics: ~3 por alimento
    casos: alimento inexistente, nutriente sin dato, plan por encima del objetivo

F09 Crear un plan desde plantilla
    S21 -> S23 -> plantilla -> días -> reemplazar -> importar -> ajustar
    clics: ~6
    casos: sumar en vez de reemplazar, programar, conflicto con otro plan programado

F10 Añadir un equivalente
    S21 -> S22 -> criterio -> elegir alimento -> S21
    clics: ~3
    casos: sustituto con 0 g del nutriente, cambio del alimento principal

F11 Entregar y dar acceso
    S26 -> email, SMS o contraseña -> app -> S47
    clics: ~2 profesional
    casos: enlace caducado, paciente vinculado a otro profesional, sin email

F12 Registrar una comida
    S47 -> "según plan"
    clics: 1 (con cambios: S48 -> S49 -> guardar, ~4)
    casos: sin plan, comida extra, solo foto, sin conexión, día anterior

F13 Revisar el progreso
    S29 o S18 -> S24 -> día -> S28 mensaje o S21 ajuste
    clics: ~3
    casos: sin registros, diario previo a la primera cita

F14 Registrar el peso
    S47 -> + -> peso -> guardar -> S53 y S19
    clics: ~3
    casos: función desactivada, valor erróneo que el paciente no puede borrar

F15 Generar la lista de la compra
    S47 -> Más -> S55 -> + -> automática -> semanas
    clics: ~5
    casos: alternativas con rango de cantidad, productos duplicados

F16 Cobrar una consulta
    S34 o S14 -> paciente, servicio e importe -> email -> S46 -> S34
    clics: ~4 profesional
    casos: cuenta de Stripe sin verificar, caducado, disputa, por debajo del mínimo

F17 Consulta por videollamada
    S14 -> S41 sala previa -> llamada -> valoración -> S27
    clics: ~3
    casos: paciente ausente, reconexión, cita cancelada, fallo al generar notas

F18 Conversar entre consultas
    S28 -> paciente -> mensaje -> S56
    clics: ~3
    casos: chat desactivado, envío a un grupo, adjunto demasiado grande
```

## 9. Componentes

| componente | variantes | estados | usado en |
| --- | --- | --- | --- |
| Botón | primario, secundario, icono, bloque «añadir» | normal, deshabilitado, cargando | todas |
| Barra lateral | iconos con texto emergente, contador | activo, inactivo | S12-S42 |
| Cabecera de paciente | datos y acciones | normal | S18-S27 |
| Pestañas de perfil | icono y texto | activa, inactiva | S18-S27 |
| Tarjeta plegable | con icono y título | abierta, cerrada | S18, S21 |
| Diálogo | simple, por pasos | carga, error | S14, S19, S23 |
| Calendario de agenda | día, semana, mes | vacío, horario, cita, evento | S13 |
| Calendario de cumplimiento | mensual | verde, naranja, rojo, gris | S24, S48 |
| Buscador de alimentos | en línea, con filtros | vacío, resultados, sin resultados | S22, S31, S49 |
| Línea de alimento | simple, con alternativas, receta | arrastrando, menú abierto | S21, S33 |
| Panel de análisis | global, por comida, micros | por debajo, en objetivo, por encima | S21, S24, S33 |
| Deslizador de macros | uno por macro | suma distinta de 100 % | S20 |
| Fila de medición | con variación | del profesional, del paciente | S19, S53 |
| Gráfica de evolución | semana, mes, año | sin datos, con objetivo | S19, S53 |
| Estado vacío | icono y texto | | S13, S18 |
| Aviso | temporal, en línea | éxito, información, error | todas |
| Conversación | abierta, archivada | sin leer | S28, S56 |
| Tarjeta de comida (app) | con o sin foto | omitida, según plan, editada, registrada | S47-S49 |
| Registro rápido | menú del botón + | abierto, cerrado | app |

Los estados «cargando», «error» y «permiso denegado» casi no aparecen en fuentes públicas: hay que diseñarlos.

## 10. Modelo de datos inferido

```
Professional      id, nombre, email, país, idioma, unidades, acreditación
                  evidencia: términos 1.7, S37 · confianza: alta
Workplace         id, professional_id, nombre, logo, colores, público
                  evidencia: S37 · confianza: alta
Secretary         id, professional_id, nombre, email, centros permitidos
                  evidencia: S37 · confianza: alta
Service           id, professional_id, workplace_id, nombre, duración, precio
                  evidencia: S37, S43 · confianza: media
WorkingHours      id, professional_id, workplace_id, día, inicio, fin
                  evidencia: S15 · confianza: alta

Patient           id, professional_id, workplace_id, nombre, género, nacimiento, país,
                  email, email_generado, teléfono, usuario_app_id
                  evidencia: S17 · confianza: alta
PatientTag        patient_id, tag_id
                  evidencia: S16 · confianza: alta
PatientPermission patient_id, diario, peso, mensajes, citas, nutrición, valoración
                  evidencia: S26 · confianza: alta
ActiveClientMonth professional_id, patient_id, mes, primera_edición
                  evidencia: S40 · confianza: media

Appointment       id, patient_id, workplace_id, service_id, inicio, fin,
                  estado (sin confirmar | confirmada | cancelada | finalizada),
                  tipo_vídeo (ninguno | propio | meet | zoom | otro), enlace, notas
                  evidencia: S14 · confianza: alta (estados: media)
BookingRequest    id, service_id, patient_id, inicio, payment_id,
                  estado (pendiente | aceptada | rechazada | caducada)
                  evidencia: S43 · confianza: alta

ClinicalRecord    patient_id, motivo, expectativas, objetivos_clínicos, hábitos,
                  historia_dietética, historia_patológica, embarazo, origen
                  evidencia: S18 · confianza: media (faltan campos)
Observation       id, patient_id, fecha, texto
                  evidencia: S18 · confianza: alta
AssessmentForm    id (uuid), patient_id, preguntas_visibles, enviado, completado
                  evidencia: S45 · confianza: alta
PatientFile       id, patient_id, nombre, categoría, tipo, ruta
                  evidencia: S18 · confianza: alta

MeasurementType   id, nombre, grupo, unidad
Measurement       id, patient_id, type_id, valor, unidad, fecha,
                  autor (profesional | paciente), ecuación
Goal              id, patient_id, type_id opcional, texto, valor, fecha_límite, cumplido
                  evidencia: S18, S19, S53 · confianza: alta

EnergyPlan        id, patient_id, nombre, peso_objetivo, ecuación_TMB, TMB,
                  método_actividad, PAL, kcal, %hidratos, %proteína, %grasa,
                  fibra, fuente_micros
                  evidencia: S20 · confianza: media

FoodSource        id, nombre, país, versión, licencia
Food              id, source_id, professional_id opcional, nombre, grupo, tipo
FoodNutrient      food_id, nutrient_id, valor_por_100g (nulo = desconocido, no cero)
FoodMeasure       id, food_id, nombre, gramos
                  evidencia: S22, S30 · confianza: alta (nulos: criterio propio)
Recipe            id, professional_id, nombre, descripción, tiempo, raciones, foto, pública
RecipeIngredient  recipe_id, food_id, measure_id, cantidad, gramos
                  evidencia: S31 · confianza: alta
EquivalentList    id, professional_id, nombre, tipo (equivalentes | grupo)
EquivalentItem    list_id, food_id, measure_id, gramos
                  evidencia: S32 · confianza: alta

MealPlan          id, patient_id o plantilla, nombre, estado, publicado
MealPlanDay       id, plan_id, días_semana[], energy_plan_id
Meal              id, day_id, nombre, hora, orden, notas
MealItem          id, meal_id, sección, orden, nombre_visible
MealItemOption    id, item_id, food_id | recipe_id | list_id, measure_id, cantidad,
                  gramos, principal, criterio_equivalencia
                  evidencia: S21, S22 · confianza: media-alta
ScheduledImport   id, patient_id, template_id, días[], fecha, reemplazar, estado
                  evidencia: S23 · confianza: alta

Recommendation    id, patient_id, tipo (actividad | evitar | agua | libre), contenido
                  evidencia: S25 · confianza: media

DiaryMeal         id, patient_id, meal_id opcional, fecha, hora, foto, comentario,
                  estado (según plan | editada | omitida | solo foto), me_gusta
DiaryItem         id, diary_meal_id, food_id, gramos, cambio (igual | sustituido | añadido | no comido)
WaterLog          id, patient_id, fecha_hora, ml
ActivityLog       id, patient_id, actividad, fecha, minutos, kcal, distancia, origen
                  evidencia: S24, S48, S49, S54 · confianza: alta

Conversation      id, patient_id, categoría, asunto, archivada
Message           id, conversation_id, autor, texto, adjunto, leído, automático
                  evidencia: S28 · confianza: alta
ShoppingList      id, patient_id, nombre, semanas, automática
ShoppingItem      id, list_id, nombre, gramos_min, gramos_max, comprado
                  evidencia: S55 · confianza: media («comprado» es suposición)
Payment           id, patient_id, service_id, importe, moneda, stripe_id,
                  estado (pendiente | pagado | cancelado | caducado)
                  evidencia: S34 · confianza: alta
AppointmentReview id, appointment_id, nota, comentario, anónima
                  evidencia: S57 · confianza: alta
VideoNote         id, appointment_id, transcripción, secciones, temas, editada
                  evidencia: S27 · confianza: alta
Subscription      id, professional_id, periodo, límite_activos, estado, renovación
                  evidencia: S40 · confianza: alta
AuditLog          id, actor, acción, entidad, fecha
                  evidencia: S42 · confianza: media
```

**Relaciones:** Professional 1-n Patient, Workplace y Service · Patient 1-n Appointment, Measurement, EnergyPlan, MealPlan y DiaryMeal · MealPlan 1-n MealPlanDay 1-n Meal 1-n MealItem 1-n MealItemOption · Food 1-n FoodNutrient y FoodMeasure · DiaryMeal n-1 Meal (opcional).

**Tres decisiones que conviene tomar pronto:**
1. **Versionar el plan.** El diario debe compararse con el plan vigente ese día, no con el actual.
2. **Congelar los nutrientes al publicar.** Si cambia la base de alimentos, el plan entregado no debe variar.
3. **Distinguir «sin dato» de «cero»** en los micronutrientes, para no mostrar carencias falsas.

**Matriz de funciones:** `features.csv` recoge 131 funciones: 65 imprescindibles (must), 40 recomendables (should), 22 opcionales (could) y 4 excluidas (skip).

## 11. Fuera de alcance y riesgos

**No se puede o no se debe replicar** (filas `skip` en `features.csv`)
- Biblioteca de recetas, plantillas del sistema, infografías y cursos: son contenido de Nutrium o de sus usuarios.
- Nutrium Care: depende de su red de nutricionistas, sus clientes de empresa y acuerdos como Wellhub.
- Integración con básculas InBody y AKERN: requiere hardware y acuerdos. La importación por CSV sí es viable.

**Bases de alimentos.** Nutrium declara más de 20 bases y 35 000 alimentos. Cada una tiene su propia licencia, y que Nutrium la use no te da permiso a ti. Candidatas: USDA FoodData Central, CIQUAL (Francia) y Open Food Facts, que es ODbL y obliga a atribuir y compartir igual. Para España hay que consultar las condiciones de BEDCA. **Confirma todas las licencias antes de importar.**

**Datos de salud y regulación.** Para revisar con un profesional legal antes de tener pacientes reales:
- Contrato de encargado de tratamiento con cada nutricionista y evaluación de impacto.
- Alojamiento en la UE, cifrado, control de acceso por paciente y registro de accesos.
- Conservación de la historia clínica según la normativa estatal y autonómica.
- Consentimiento específico para transcribir consultas con IA.
- Si el software recomienda tratamientos, comprobar si puede considerarse producto sanitario.

## 12. Oportunidades de mejora

Vienen de reseñas públicas de la App Store española (4,0 sobre 5 con 60 valoraciones) y de límites que reconoce la propia ayuda. Es una muestra pequeña: `/replica-entrepreneur` puede ampliarla.

| problema en el original | mejora propuesta |
| --- | --- |
| La lista de la compra repite productos iguales | agrupar por alimento y sumar cantidades |
| El paciente no puede borrar un peso mal introducido | permitir deshacer y corregir sus registros |
| No se puede copiar o mover una comida entre días al registrar | «repetir comida» y copiar a otro día |
| Cuesta leer los ingredientes porque la cantidad va delante | nombre primero y cantidad después |
| El formulario previo no admite preguntas propias | constructor con preguntas adicionales |
| Google Calendar no bloquea huecos | sincronización en los dos sentidos |
| El formulario no se puede enviar por WhatsApp | enlace que se pueda compartir |

## 13. Tamaño y primera versión

**Totales:** 59 pantallas, 18 flujos y 47 entidades. Tamaño del producto completo: **XL; hay que recortarlo**.

**Lo más difícil**
1. **Motor nutricional y editor del plan:** nutrientes, raciones, recetas, equivalentes y análisis en vivo, con resultados correctos.
2. **Base de alimentos:** licencias, limpieza, nombres claros en español y buen buscador.
3. **App del paciente con diario:** uso sin conexión, notificaciones y comparación con el plan vigente.

También son costosos los permisos sobre datos de salud, los pagos con Stripe Connect, las reservas sin solapes y la videollamada.

**Primera versión recomendada (tamaño L).** Web profesional y app web instalable para el paciente:

| incluir | dejar para después |
| --- | --- |
| pacientes, historia clínica y formulario previo | videollamada propia y notas con IA |
| mediciones, objetivos y cálculo energético | web y blog del profesional |
| plan semanal, recetas propias, equivalentes, plantillas y PDF | Stripe Connect para cobrar a pacientes |
| agenda, reserva online y recordatorios | Apple Health y Google Fit (piden app nativa) |
| diario, peso y calendario de cumplimiento | básculas, varios centros y secretaría |

**Primer corte vertical:** registrar paciente → peso y altura → calcular kcal y macros → crear un día de plan → verlo en el móvil → marcar una comida → ver el día en el calendario de seguimiento.

## 14. Lo que no se ha podido comprobar

- El interior de la aplicación: ninguna pantalla se ha usado directamente. S09 y S10 tampoco se han abierto.
- Los campos completos de Información y la disposición de Planificación, sin capturas recientes disponibles.
- Cómo funciona el generador automático de planes: la ayuda solo lo menciona.
- La comisión de cobro en España y la regla exacta de los colores del calendario.
- La ficha de Google Play, los vídeos y las páginas de soluciones por condición.

**Contradicciones entre fuentes**
- **Pestañas:** la guía de 2019 describe 8 pasos con «Análisis» separado. Las capturas de 2025 muestran 7 pestañas y el análisis dentro del plan. En 2026 se añade «Notas con IA». Este informe sigue la versión reciente.
- **Reprogramar una cita:** la guía de la app dice que el paciente puede hacerlo; las preguntas frecuentes dicen que debe pedirlo al profesional.
- **Planes de pago:** la guía de 2019 reservaba mensajes y seguimiento a un paquete superior. Hoy todas las funciones van en todos los planes.
