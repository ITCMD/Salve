/**
 * Spanish (español) — warm, informal "tú", matching the app's voice.
 * Keys are the English source strings. Verify coverage with:
 *   node scripts/check-i18n.mjs
 * (Keys used via t(variable) — catalogs, tab names, statuses — are listed at
 * the bottom and will show as "unused" in the checker; that's expected.)
 */
export const es: Record<string, string> = {
  // ── Shell, tabs, common ──────────────────────────────────────────────────
  'Get help now': 'Ayuda urgente',
  'Settings': 'Ajustes',
  'Salve helps you communicate. It is not a substitute for professional therapy or emergency help.':
    'Salve te ayuda a comunicarte. No sustituye la terapia profesional ni la ayuda de emergencia.',
  'Back': 'Atrás',
  'Next': 'Siguiente',
  'Cancel': 'Cancelar',
  'Continue': 'Continuar',
  'Close': 'Cerrar',
  'Remove': 'Quitar',
  'Restore': 'Restaurar',
  'Search': 'Buscar',
  'Start': 'Empezar',
  'Send': 'Enviar',
  'Accept': 'Aceptar',
  'Decline': 'Rechazar',
  'Dismiss': 'Descartar',
  'optional': 'opcional',
  'Something went wrong': 'Algo salió mal',
  'One moment…': 'Un momento…',
  'Saving…': 'Guardando…',
  'Setting up…': 'Preparando…',
  'thinking…': 'pensando…',
  'now': 'ahora',
  'hide': 'ocultar',
  'view': 'ver',
  'them': 'esa persona',

  // ── Auth ─────────────────────────────────────────────────────────────────
  'A private space for the hard conversations that matter — with the people who matter.':
    'Un espacio privado para las conversaciones difíciles que importan — con las personas que importan.',
  'Your name': 'Tu nombre',
  'What should we call you?': '¿Cómo quieres que te llamemos?',
  'Email': 'Correo electrónico',
  'Password': 'Contraseña',
  'New password': 'Nueva contraseña',
  'At least 8 characters': 'Mínimo 8 caracteres',
  'Recovery code': 'Código de recuperación',
  'the SALVE-… code you saved at signup': 'el código SALVE-… que guardaste al registrarte',
  'This is a fresh server — your account becomes its admin.':
    'Este servidor es nuevo — tu cuenta será la administradora.',
  "Your data is encrypted on this server. You'll get a one-time recovery code next — save it with your password. Salve is a communication aid, not therapy, medical advice, or crisis care.":
    'Tus datos se guardan cifrados en este servidor. A continuación recibirás un código de recuperación único — guárdalo junto con tu contraseña. Salve es una ayuda para comunicarte, no terapia, consejo médico ni atención de crisis.',
  'Sign in': 'Iniciar sesión',
  'Create my space': 'Crear mi espacio',
  'Restore access': 'Recuperar el acceso',
  'I already have an account': 'Ya tengo una cuenta',
  'New here? Create an account': '¿Primera vez aquí? Crea una cuenta',
  'Forgot password — I have my recovery code': 'Olvidé mi contraseña — tengo mi código de recuperación',
  'Self-hosted · end-to-server encrypted at rest · your data stays yours':
    'Autoalojado · cifrado en reposo · tus datos siguen siendo tuyos',
  'This invite link is invalid or expired': 'Este enlace de invitación no es válido o ya expiró',
  'Welcome back — your access is restored': 'Bienvenido/a de nuevo — tu acceso está restaurado',

  // ── Recovery code ────────────────────────────────────────────────────────
  'Save your recovery code': 'Guarda tu código de recuperación',
  'Your data is encrypted. If you ever forget your password, this code is the ONLY way back in — no admin can recover it for you. Losing both means your data is only recoverable from an exported backup.':
    'Tus datos están cifrados. Si algún día olvidas tu contraseña, este código es la ÚNICA forma de volver a entrar — ningún administrador puede recuperarlo por ti. Si pierdes ambos, tus datos solo se podrán recuperar desde una copia de seguridad exportada.',
  'Copied — now put it somewhere safe': 'Copiado — ahora guárdalo en un lugar seguro',
  "I've saved this code somewhere safe — a password manager, or written down away from my device.":
    'He guardado este código en un lugar seguro — un gestor de contraseñas, o escrito lejos de mi dispositivo.',

  // ── Onboarding ───────────────────────────────────────────────────────────
  'Getting to know you': 'Conociéndote',
  'Everything you share stays in your encrypted space. It helps the coach meet you where you are — you can change any of it later, in SysMem.':
    'Todo lo que compartes queda en tu espacio cifrado. Ayuda a que el coach te acompañe desde donde estás — puedes cambiarlo más adelante, en SysMem.',
  'Name': 'Nombre',
  'Gender': 'Género',
  'Age': 'Edad',
  "I'm a parent": 'Tengo hijos',
  'Child age(s), e.g. 4 and 7': 'Edad de tus hijos, p. ej. 4 y 7',
  'Things that can make communication harder for me.': 'Cosas que pueden hacerme más difícil comunicarme.',
  'These are patterns, not labels — the coach uses them only to support you, never to judge. Pick any that fit, then say how much each one affects your conversations.':
    'Son patrones, no etiquetas — el coach los usa solo para apoyarte, nunca para juzgar. Marca los que encajen y luego indica cuánto afecta cada uno a tus conversaciones.',
  'Barely affects it': 'Apenas afecta',
  'Affects it a lot': 'Afecta mucho',
  'Prefer not to say / not listed': 'Prefiero no decirlo / no está en la lista',
  'In your own words': 'Con tus propias palabras',
  "How easy or hard are these for you, honestly? There are no wrong answers — the coach leans in where it's hard.":
    'Con sinceridad, ¿qué tan fácil o difícil te resulta cada una? No hay respuestas incorrectas — el coach se apoya justo donde cuesta.',
  'hard': 'difícil',
  'easy': 'fácil',
  'What tends to upset you in hard conversations? The coach helps you notice these — and never weaponizes them.':
    '¿Qué suele alterarte en las conversaciones difíciles? El coach te ayuda a notarlo — y jamás lo usa en tu contra.',
  'And what helps you feel heard when things are tense?':
    '¿Y qué te ayuda a sentirte escuchado/a cuando hay tensión?',
  'When you need to cool down, what actually works for you? The coach will suggest your own strategies when things heat up.':
    'Cuando necesitas calmarte, ¿qué te funciona de verdad? El coach te sugerirá tus propias estrategias cuando las cosas se calienten.',
  'Add your own…': 'Añade el tuyo…',
  'Add custom item': 'Añadir elemento propio',
  'Skip for now': 'Omitir por ahora',
  'Enter my space': 'Entrar a mi espacio',
  'Welcome to your space': 'Bienvenido/a a tu espacio',
  'Could not save — try again': 'No se pudo guardar — inténtalo de nuevo',
  "For those who follow Christ, Salve can root its coaching in Biblical wisdom — Scripture's teaching on gentleness, listening, forgiveness, and reconciliation (Proverbs 15:1, James 1:19, Ephesians 4, 1 Corinthians 13). This shapes how the coach counsels YOU; it's never pushed on the people you talk with.":
    'Para quienes siguen a Cristo, Salve puede arraigar su acompañamiento en la sabiduría bíblica — lo que la Escritura enseña sobre la mansedumbre, la escucha, el perdón y la reconciliación (Proverbios 15:1, Santiago 1:19, Efesios 4, 1 Corintios 13). Esto da forma a cómo el coach TE aconseja a ti; nunca se impone a las personas con quienes hablas.',
  'Yes — enable Biblical Wisdom': 'Sí — activar Sabiduría Bíblica',
  'Counsel grounded in Scripture, with verses woven in where they truly fit.':
    'Consejo fundamentado en la Escritura, con versículos entretejidos donde de verdad encajan.',
  'No thanks': 'No, gracias',
  'Keep coaching neutral. You can change this any time in SysMem.':
    'Mantener el acompañamiento neutral. Puedes cambiarlo en cualquier momento en SysMem.',
  'Preferred Bible translation': 'Traducción bíblica preferida',
  'No preference': 'Sin preferencia',

  // ── Pre-Chat prayer pause (Biblical Wisdom) ─────────────────────────────
  'Take a moment': 'Un momento aparte',
  'Before you shape your opener, set this down for a minute and bring it to God.':
    'Antes de dar forma a tu apertura, suelta esto un minuto y llévalo a Dios.',
  'Thank Him for this person, and for what He may be growing in both of you through this.':
    'Dale gracias por esta persona, y por lo que Él pueda estar haciendo crecer en ambos a través de esto.',
  'Ask for wisdom and patience — He gives generously (James 1:5).':
    'Pídele sabiduría y paciencia — Él da generosamente (Santiago 1:5).',
  'Ask Him to show you whether something older is getting mixed into today (Psalm 139:23-24).':
    'Pídele que te muestre si algo más antiguo se está mezclando con lo de hoy (Salmo 139:23-24).',
  'Pray for them by name.': 'Ora por esa persona por su nombre.',
  'Take whatever time you need — this step is just for you.':
    'Tómate el tiempo que necesites — este paso es solo para ti.',

  // ── Me tab ───────────────────────────────────────────────────────────────
  'Still up': 'Aún despierto/a',
  'Good morning': 'Buenos días',
  'Good afternoon': 'Buenas tardes',
  'Good evening': 'Buenas noches',
  'You told us {phrase}.': 'Nos contaste que {phrase}.',
  'This space is yours alone — think out loud, untangle, prepare.':
    'Este espacio es solo tuyo — piensa en voz alta, desenreda, prepárate.',
  'Messages to the coach are processed by this provider':
    'Los mensajes al coach los procesa este proveedor',
  'Coaching never leaves this server': 'El acompañamiento nunca sale de este servidor',
  "What's on your mind?": '¿Qué tienes en mente?',
  'This space is just for you': 'Este espacio es solo para ti',
  "Nobody else can see it — not your partner, not your admin. Vent, untangle, or think out loud; I'll help you find the thread.":
    'Nadie más puede verlo — ni tu pareja, ni tu administrador. Desahógate, desenreda o piensa en voz alta; te ayudaré a encontrar el hilo.',
  'Setting up your private space…': 'Preparando tu espacio privado…',

  // ── Pre-Chat ─────────────────────────────────────────────────────────────
  'Prepare for a conversation': 'Prepárate para una conversación',
  "Get your thoughts in order before a hard conversation. You'll leave with a Conversation Card you can keep beside you while you talk.":
    'Ordena tus ideas antes de una conversación difícil. Saldrás con una Tarjeta de Conversación que puedes tener a tu lado mientras hablas.',
  'Start preparing': 'Empezar a preparar',
  'Your cards': 'Tus tarjetas',
  'No cards yet': 'Aún no hay tarjetas',
  "When something's weighing on you, prepare here first — naming feelings before a conversation changes how it goes.":
    'Cuando algo te pese, prepáralo aquí primero — ponerle nombre a los sentimientos antes de una conversación cambia cómo sale.',
  'Conversation card': 'Tarjeta de conversación',
  "I'm feeling": 'Me siento',
  'Because': 'Porque',
  'What I need': 'Lo que necesito',
  'Key points': 'Puntos clave',
  'Their side': 'Su lado',
  'If I get heated': 'Si me caliento',
  'My opener': 'Mi apertura',
  'A conversation I care about': 'Una conversación que me importa',
  'Preparing · step {n} of {total}': 'Preparando · paso {n} de {total}',
  'Who is this about?': '¿De quién se trata?',
  'Their name or nickname': 'Su nombre o apodo',
  'Relationship kind': 'Tipo de relación',
  "What's it about?": '¿De qué se trata?',
  'A sentence or two — what happened, or what needs to be said?':
    'Una frase o dos — ¿qué pasó, o qué hace falta decir?',
  'Is this a known topic?': '¿Es un tema conocido?',
  'if this is one of those arguments that keeps coming back':
    'si es una de esas discusiones que siempre vuelve',
  '"Mad" and "sad" are usually covers for something more specific. Which of these ring true — or add your own?':
    '«Enojado» y «triste» suelen tapar algo más específico. ¿Cuáles de estos resuenan contigo — o añade el tuyo?',
  "Describe it in your own words if that's easier…":
    'Descríbelo con tus propias palabras si te resulta más fácil…',
  "What's actually causing these feelings? Often it's not the dishes — it's what the dishes mean.":
    '¿Qué está causando realmente estos sentimientos? Muchas veces no son los platos — es lo que los platos significan.',
  'I think it comes down to…': 'Creo que en el fondo se trata de…',
  'What do you actually need from this conversation? To be heard? A change? An apology?':
    '¿Qué necesitas realmente de esta conversación? ¿Ser escuchado/a? ¿Un cambio? ¿Una disculpa?',
  'What I really need is…': 'Lo que realmente necesito es…',
  'Now the hard one: what might they say or feel? What might they be afraid of?':
    'Ahora lo difícil: ¿qué podría decir o sentir la otra persona? ¿A qué podría tenerle miedo?',
  'From their side, this might look like…': 'Desde su lado, esto podría verse como…',
  'Draft your opening message. A good opener is an "I" statement — specific, honest, no blame. Ask Salve to draft one from everything you\'ve written.':
    'Redacta tu mensaje de apertura. Una buena apertura habla en primera persona — específica, honesta, sin culpar. Pide a Salve que la redacte a partir de todo lo que has escrito.',
  "Hey — I've been wanting to talk about…": 'Oye — he querido hablar sobre…',
  'Draft it for me': 'Redáctala por mí',
  'Help me, Salve': 'Ayúdame, Salve',
  'Write a little first — even a rough version helps':
    'Escribe un poco primero — incluso un borrador ayuda',
  'The coach is unavailable': 'El coach no está disponible',
  'Save my card': 'Guardar mi tarjeta',
  'Card saved — it will be waiting beside your chat':
    'Tarjeta guardada — estará esperándote junto a tu chat',
  'Could not save': 'No se pudo guardar',

  // ── Chat ─────────────────────────────────────────────────────────────────
  'Conversations': 'Conversaciones',
  'Talk it through — with them, and with a coach quietly in your corner.':
    'Háblalo — con esa persona, y con un coach discretamente de tu lado.',
  'New conversation': 'Nueva conversación',
  'wants to talk with you on Salve.': 'quiere hablar contigo en Salve.',
  '{name} wants to talk with you on Salve': '{name} quiere hablar contigo en Salve',
  "{name} accepted — you're connected": '{name} aceptó — ya están conectados',
  'No conversations yet': 'Aún no hay conversaciones',
  "Find someone on this server by email, or use copy/paste mode for someone who isn't on Salve yet.":
    'Encuentra a alguien en este servidor por su correo, o usa el modo copiar/pegar con quien aún no está en Salve.',
  'Copy/paste conversation': 'Conversación de copiar/pegar',
  'Conversation': 'Conversación',
  'Paste what they said to get started': 'Pega lo que dijo para empezar',
  'Say hello': 'Saluda',
  'Waiting for {name} to accept your request…': 'Esperando a que {name} acepte tu solicitud…',
  'Start a conversation': 'Iniciar una conversación',
  "Find someone ON THIS SERVER by the email or phone they signed up with. Lookups are hashed — there's no browsable directory.":
    'Encuentra a alguien EN ESTE SERVIDOR por el correo o teléfono con el que se registró. Las búsquedas van cifradas con hash — no existe un directorio para curiosear.',
  'email@example.com or phone': 'correo@ejemplo.com o teléfono',
  "They're here. Send a request — you'll be connected once they accept.":
    'Está aquí. Envía una solicitud — se conectarán en cuanto la acepte.',
  'Send chat request': 'Enviar solicitud de chat',
  "Request sent. You'll get a note here when they accept.":
    'Solicitud enviada. Verás un aviso aquí cuando la acepte.',
  'Nobody on this server matches that. You can ask your admin for an invite to send them — or start a copy/paste conversation below.':
    'Nadie en este servidor coincide. Puedes pedirle a tu administrador una invitación para enviarle — o iniciar abajo una conversación de copiar/pegar.',
  'Could not send the request': 'No se pudo enviar la solicitud',
  "They're not on Salve?": '¿No está en Salve?',
  'Copy/paste mode: paste what they text you, and the coach helps you read it and draft replies you can copy back into any app.':
    'Modo copiar/pegar: pega lo que te escriba, y el coach te ayuda a leerlo y a redactar respuestas que puedes copiar a cualquier aplicación.',
  'Their name (for your eyes only)': 'Su nombre (solo tú lo ves)',
  'Could not open this conversation': 'No se pudo abrir esta conversación',
  'Could not load this conversation': 'No se pudo cargar esta conversación',
  'coach on your side, privately': 'coach de tu lado, en privado',
  '✦ using a stronger model to help here': '✦ usando un modelo más potente para ayudar aquí',
  'Paste what they said — the coach interprets and drafts replies you can copy':
    'Pega lo que dijo — el coach lo interpreta y redacta respuestas que puedes copiar',
  'Paste their message, or ask for help with a reply…':
    'Pega su mensaje, o pide ayuda con una respuesta…',
  "They don't need to be on Salve": 'No necesita estar en Salve',
  "Paste what they texted you. I'll help you read what's underneath it and draft a reply — then copy it back into any app.":
    'Pega lo que te escribió. Te ayudaré a leer lo que hay debajo y a redactar una respuesta — luego cópiala a cualquier aplicación.',
  '{name} is typing': '{name} está escribiendo',
  'Have you two talked about this subject before?': '¿Ya han hablado antes de este tema?',
  'Yes, link a topic': 'Sí, vincular un tema',
  'Only you can see this.': 'Solo tú puedes ver esto.',
  'Thanks, got it': 'Gracias, entendido',
  "Your message hasn't been sent. Only you can see this.":
    'Tu mensaje no se ha enviado. Solo tú puedes ver esto.',
  'Improve it': 'Mejorarlo',
  'Send suggestion': 'Enviar sugerencia',
  'Edit myself': 'Editarlo yo',
  'Send anyway': 'Enviar igualmente',
  'Message {name}…': 'Mensaje a {name}…',
  'Improve with the coach — quietly tuned to how this lands':
    'Mejorar con el coach — afinado discretamente a cómo va a caer',
  'Improve draft': 'Mejorar borrador',
  'Expand message box': 'Ampliar el cuadro de mensaje',
  'Shrink message box': 'Reducir el cuadro de mensaje',
  'Reconnecting — try again in a second': 'Reconectando — inténtalo de nuevo en un segundo',
  'with your coach…': 'con tu coach…',
  'Delivered': 'Entregado',
  'Read by {name}': 'Leído por {name}',
  'Topic': 'Tema',
  'topic': 'tema',
  'Topic linked': 'Tema vinculado',
  'Link a topic': 'Vincular un tema',
  "Topics help the coach remember where past conversations got stuck — so you don't circle the same roadblock twice.":
    'Los temas ayudan al coach a recordar dónde se atascaron conversaciones pasadas — para no dar vueltas dos veces al mismo obstáculo.',
  'New topic, e.g. “Money and spending”': 'Nuevo tema, p. ej. «El dinero y los gastos»',
  'This keeps coming back (keep detailed notes on it)':
    'Esto siempre vuelve (guardar notas detalladas)',
  'Create & link': 'Crear y vincular',
  'My conversation cards': 'Mis tarjetas de conversación',
  'Conversation cards': 'Tarjetas de conversación',
  'No cards yet — prepare one in the Pre-Chat tab.':
    'Aún no hay tarjetas — prepara una en la pestaña Pre-Chat.',

  // ── SysMem ───────────────────────────────────────────────────────────────
  'System & Memory': 'Sistema y Memoria',
  'Everything the coach knows about you lives here — yours to read, edit, or erase. Nothing on this page is ever shown to anyone else.':
    'Todo lo que el coach sabe de ti vive aquí — puedes leerlo, editarlo o borrarlo. Nada de esta página se muestra jamás a otra persona.',
  "The coach's memory of you": 'La memoria que el coach tiene de ti',
  'A compact running summary — deliberately small, never an ever-growing transcript. The coach reads this before every conversation.':
    'Un resumen breve y vivo — deliberadamente pequeño, nunca una transcripción interminable. El coach lo lee antes de cada conversación.',
  'Nothing here yet — it fills in as you use Salve.':
    'Aún no hay nada — se va llenando a medida que usas Salve.',
  'Save memory': 'Guardar memoria',
  'Memory updated': 'Memoria actualizada',
  "What others' coaches can see": 'Lo que pueden ver los coaches de otros',
  'Your triggers are private — always. When someone messages you, their coach gets only these generic style hints, never attributed to you, never shown on their screen:':
    'Tus detonantes son privados — siempre. Cuando alguien te escribe, su coach recibe solo estas pautas de estilo genéricas, nunca atribuidas a ti, nunca mostradas en su pantalla:',
  'No hints yet — finish onboarding to generate them.':
    'Aún no hay pautas — termina la bienvenida para generarlas.',
  'Regenerate from my profile': 'Regenerar desde mi perfil',
  'Hints regenerated from your current profile': 'Pautas regeneradas desde tu perfil actual',
  'Topics': 'Temas',
  'Subjects that have come up. Recurring topics keep detailed notes so the coach remembers the roadblocks.':
    'Temas que han surgido. Los temas recurrentes guardan notas detalladas para que el coach recuerde los obstáculos.',
  'None yet — topics appear as conversations touch on them.':
    'Aún ninguno — los temas aparecen a medida que las conversaciones los tocan.',
  'Notes the coach keeps about this topic…': 'Notas que el coach guarda sobre este tema…',
  'Save notes': 'Guardar notas',
  'Topic notes saved': 'Notas del tema guardadas',
  'Mark this recurring to keep detailed notes on it.':
    'Márcalo como recurrente para guardar notas detalladas.',
  'Your profile': 'Tu perfil',
  '{a} patterns · {b} triggers · {c} helpers · {d} calming strategies':
    '{a} patrones · {b} detonantes · {c} apoyos · {d} estrategias de calma',
  'Biblical Wisdom': 'Sabiduría Bíblica',
  "Coaching rooted in Scripture's teaching on gentleness, listening, and forgiveness":
    'Acompañamiento arraigado en lo que la Escritura enseña sobre la mansedumbre, la escucha y el perdón',
  'Biblical Wisdom enabled': 'Sabiduría Bíblica activada',
  'Biblical Wisdom disabled': 'Sabiduría Bíblica desactivada',
  'Redo my profile': 'Rehacer mi perfil',

  // ── Settings ─────────────────────────────────────────────────────────────
  'Signed in as {email}': 'Sesión iniciada como {email}',
  'Language': 'Idioma',
  'Changes the app and how the coach talks with you.':
    'Cambia la aplicación y cómo te habla el coach.',
  'Backup & restore': 'Copia de seguridad y restauración',
  "Your export is encrypted with your password — portable and private, even from this server. It's also the last-resort recovery if you ever lose both your password and recovery code.":
    'Tu exportación va cifrada con tu contraseña — portátil y privada, incluso frente a este servidor. Es también el último recurso si algún día pierdes tu contraseña y tu código de recuperación.',
  'Export my data': 'Exportar mis datos',
  'Restore a backup': 'Restaurar una copia',
  'Security': 'Seguridad',
  'New recovery code': 'Nuevo código de recuperación',
  'Change password': 'Cambiar contraseña',
  'Sign out': 'Cerrar sesión',
  "Salve helps you communicate. It is not a substitute for professional therapy or emergency help. If you're in crisis, use the resources on the Me tab.":
    'Salve te ayuda a comunicarte. No sustituye la terapia profesional ni la ayuda de emergencia. Si estás en crisis, usa los recursos de la pestaña «Yo».',
  "Confirm your password — it becomes the backup's encryption key.":
    'Confirma tu contraseña — será la clave de cifrado de la copia.',
  'Your password': 'Tu contraseña',
  'Download backup': 'Descargar copia',
  'Backup downloaded — keep it somewhere safe': 'Copia descargada — guárdala en un lugar seguro',
  'Backup file': 'Archivo de copia',
  'from when the backup was made': 'de cuando se hizo la copia',
  'Backup restored': 'Copia restaurada',
  'Regenerate recovery code': 'Regenerar código de recuperación',
  'Your old code stops working immediately. Confirm your password to continue.':
    'Tu código anterior deja de funcionar de inmediato. Confirma tu contraseña para continuar.',
  'Generate new code': 'Generar nuevo código',
  'Current password': 'Contraseña actual',
  'Password changed': 'Contraseña cambiada',

  // ── Consent & crisis ─────────────────────────────────────────────────────
  'Before you talk to the coach': 'Antes de hablar con el coach',
  "This server's AI coaching runs on": 'El coach de IA de este servidor funciona con',
  'Messages you send to the coach will be processed by that provider. For fully private processing, ask your admin to enable self-hosted Ollama.':
    'Los mensajes que envíes al coach los procesará ese proveedor. Para un procesamiento totalmente privado, pide a tu administrador que active Ollama autoalojado.',
  'Not now': 'Ahora no',
  'I understand': 'Entiendo',
  'You deserve real support': 'Mereces apoyo de verdad',
  "Salve is a communication aid — it can't help in a crisis, but these people can, right now. Reaching out is a strong move, not a weak one.":
    'Salve es una ayuda para comunicarte — no puede ayudarte en una crisis, pero estas personas sí, ahora mismo. Pedir ayuda es un acto de fuerza, no de debilidad.',
  'If you are in immediate danger, contact your local emergency number (112 / 911).':
    'Si estás en peligro inmediato, llama a tu número de emergencias local (112 / 911).',

  // ── Catalogs (used via t(variable) — the checker reports these "unused") ─
  // Tabs
  'Me': 'Yo',
  'Pre-Chat': 'Pre-Chat',
  'Chat': 'Chat',
  'SysMem': 'SysMem',
  // Onboarding steps
  'About you': 'Sobre ti',
  'Patterns': 'Patrones',
  'Skills': 'Habilidades',
  'Triggers': 'Detonantes',
  'What helps': 'Lo que ayuda',
  'Calming down': 'Calmarse',
  'Faith': 'Fe',
  // Pre-chat wizard steps
  'Who & what': 'Quién y qué',
  'Feelings': 'Sentimientos',
  'The cause': 'La causa',
  'Opener': 'Apertura',
  // Conditions
  'ADHD': 'TDAH',
  'Bipolar': 'Bipolaridad',
  'Autism spectrum': 'Espectro autista',
  'Strong narcissistic patterns': 'Patrones narcisistas marcados',
  'Low-empathy patterns': 'Patrones de baja empatía',
  'Anxiety': 'Ansiedad',
  'Depression': 'Depresión',
  'PTSD': 'TEPT',
  // Skills
  'Identifying my specific feelings (beyond sad/angry)':
    'Identificar mis sentimientos específicos (más allá de triste/enojado)',
  'Identifying what’s causing my feelings': 'Identificar qué causa mis sentimientos',
  'Sharing my thoughts effectively': 'Compartir mis ideas con claridad',
  'Staying unbiased': 'Mantenerme imparcial',
  'Keeping my temper': 'Controlar mi temperamento',
  'Humility / admitting fault': 'Humildad / admitir errores',
  'Seeing the other person’s side': 'Ver el lado de la otra persona',
  'Relating to different kinds of people': 'Conectar con personas distintas a mí',
  'Recognizing others’ emotions': 'Reconocer las emociones de los demás',
  'Being empathetic': 'Ser empático/a',
  // Triggers
  'Name-calling': 'Insultos',
  'A raised voice': 'Una voz alzada',
  'Passive-aggressiveness': 'Actitud pasivo-agresiva',
  'Silence / stonewalling': 'Silencio / muro de piedra',
  'Walking away mid-conversation': 'Que se vayan a mitad de la conversación',
  'Inconsistent emotions': 'Emociones inconsistentes',
  'Sarcasm': 'Sarcasmo',
  'Being interrupted': 'Que me interrumpan',
  'Ultimatums': 'Ultimátums',
  'Bringing up the past': 'Sacar el pasado',
  // Helpfuls
  'Affirmations': 'Afirmaciones',
  'Acknowledgement': 'Reconocimiento',
  'Validation': 'Validación',
  'Visible signs of listening': 'Señales visibles de escucha',
  'A calm tone': 'Un tono calmado',
  'Taking breaks': 'Hacer pausas',
  '“I” statements from the other person': 'Que la otra persona hable en primera persona',
  // Calm strategies
  'Go for a walk': 'Salir a caminar',
  'Listen to music': 'Escuchar música',
  'Watch something': 'Ver algo',
  'Play a game': 'Jugar a algo',
  'Be with someone': 'Estar con alguien',
  'Breathe / meditate': 'Respirar / meditar',
  'Journal': 'Escribir un diario',
  'Physical exercise': 'Ejercicio físico',
  // Relationship kinds
  'Spouse / partner': 'Cónyuge / pareja',
  'My child': 'Mi hijo/a',
  'Family': 'Familia',
  'Friend': 'Amistad',
  'spouse': 'cónyuge',
  'child': 'hijo/a',
  'family': 'familia',
  'friend': 'amistad',
  // Feeling chips
  'hurt': 'herido/a',
  'unheard': 'no escuchado/a',
  'dismissed': 'ninguneado/a',
  'worried': 'preocupado/a',
  'resentful': 'resentido/a',
  'lonely': 'solo/a',
  'overwhelmed': 'abrumado/a',
  'embarrassed': 'avergonzado/a',
  'unappreciated': 'poco valorado/a',
  'anxious': 'ansioso/a',
  'disrespected': 'faltado/a al respeto',
  'exhausted': 'agotado/a',
  'guilty': 'culpable',
  'hopeful': 'esperanzado/a',
  // Topic statuses
  'open': 'abierto',
  'recurring': 'recurrente',
  'resolved': 'resuelto',
  // Me-tab skill phrases
  'naming exactly what you feel can be hard — I’ll help you get specific':
    'ponerle nombre exacto a lo que sientes puede costar — te ayudaré a concretar',
  'finding what’s underneath a feeling can be hard — we’ll dig gently':
    'encontrar lo que hay debajo de un sentimiento puede costar — excavaremos con cuidado',
  'getting your thoughts across can be hard — we’ll shape them together':
    'hacer llegar tus ideas puede costar — les daremos forma juntos',
  'staying neutral mid-conflict is hard — I’ll be your second pair of eyes':
    'mantenerse neutral en pleno conflicto es difícil — seré tu segundo par de ojos',
  'keeping cool when it heats up is hard — I’ll watch the temperature with you':
    'mantener la calma cuando la cosa se calienta es difícil — vigilaré la temperatura contigo',
  'admitting fault is hard for everyone — we’ll practice it in small steps':
    'admitir errores nos cuesta a todos — lo practicaremos a pasos pequeños',
  'seeing their side in the moment is hard — I’ll help you step over':
    'ver su lado en el momento es difícil — te ayudaré a cruzar',
  'relating across differences is hard — we’ll find the bridges':
    'conectar a través de las diferencias es difícil — encontraremos los puentes',
  'reading others’ emotions can be hard — I’ll help you decode':
    'leer las emociones de los demás puede costar — te ayudaré a descifrarlas',
  'empathy under stress is hard — we’ll build it like a muscle':
    'la empatía bajo estrés es difícil — la entrenaremos como un músculo',
  'some things are hard right now — that’s what this space is for':
    'algunas cosas cuestan ahora mismo — para eso es este espacio',
};
