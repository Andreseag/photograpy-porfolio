# Backlog

Uso: `/story @GAL-02` o `/story @Subir fotos y compartir galería` (ID o nombre, sin distinguir mayúsculas).

## Galerías de entrega

Galería privada de fotos terminadas para los clientes de Laura. Laura sube las fotos de una sesión y
envía una URL; el cliente entra con un código, ve sus fotos con la plantilla del tipo de sesión y las
descarga durante 10 días. Por ahora solo hay plantilla para sesiones de Navidad.

Decisiones caras: acceso por URL + código; una plantilla por tipo de sesión; caducidad de 10 días.

### GAL-01 · Stack de galerías
Como Laura, quiero que las galerías funcionen sobre el stack actual del sitio y que las fotos terminadas se guarden en Cloudflare R2, para que puedan crecer sin rehacer nada.
Estado: aprobada (criterios y plan refinados con /story).

### GAL-02 · Subir fotos y compartir galería
Como Laura, quiero subir las fotos terminadas de una sesión, sin importar su estado, y obtener una URL con su código, para que mi cliente vea sus fotos en una cuadrícula.
Requiere: GAL-01
Estado: aprobada (criterios y plan refinados con /story).

### GAL-03 · Tipo de sesión Navidad
Como Laura, quiero poder elegir "Navidad" como tipo de sesión, para que solo esas sesiones tengan galería con el diseño navideño.
Requiere: GAL-02
Estado: aprobada (criterios y plan refinados con /story).

### GAL-04 · Portada navideña
Como cliente, quiero ver una portada navideña con la estrella, mis fotos en polaroids formando un árbol, "¡Feliz Navidad!", el texto de agradecimiento y el botón "Mira tu galería aquí", para sentir que la entrega es especial.
Requiere: GAL-03
Estado: aprobada (criterios y plan refinados con /story). Letra manuscrita: Great Vibes.

### GAL-05 · Animación del árbol
Como cliente, quiero que las fotos del árbol entren animadas desde los lados y desde abajo mientras la estrella se queda fija, para que la portada se sienta mágica.
Requiere: GAL-04
Estado: aprobada (criterios y plan refinados con /story). Incluye: sin animación si el dispositivo pide reducir movimiento.

### GAL-06 · Animación del texto
Como cliente, quiero que, cuando el árbol esté armado, "¡Feliz Navidad!" se escriba letra por letra y después aparezcan con una transición el texto y el botón, para que la portada termine de forma especial.
Requiere: GAL-05
Estado: aprobada (criterios y plan refinados con /story). Efecto: trazo del contorno de Great Vibes y luego relleno (b1), ~1,5 s; botón y agradecimiento juntos con fundido.

### GAL-07 · Ver galería en cuadrícula
Como cliente, quiero que el botón "Mira tu galería aquí" baje hasta una cuadrícula con todas mis fotos, sin carrusel, para verlas de un vistazo.
Requiere: GAL-04
Estado: aprobada (criterios y plan refinados con /story). Fotos completas en mosaico sobre crema; tocar una foto no abre nada.

### GAL-08 · Descargar una foto
Como cliente, quiero descargar cada foto por separado, para guardar solo las que me gustan.
Requiere: GAL-02
Estado: aprobada (criterios y plan refinados con /story). Icono en la esquina de cada foto; nombre "laura-rodriguez-navidad-NN"; funciona aunque la galería lleve más de 15 min abierta.

### GAL-09 · Descargar todas las fotos
Como cliente, quiero descargar todas las fotos con un solo botón, para tener la sesión completa sin ir foto por foto.
Requiere: GAL-02
Estado: aprobada (criterios y plan refinados con /story). Fotos sueltas (sin ZIP), una tras otra con pausa corta; botón arriba de la cuadrícula; barra de progreso salvia "Descargando N de M" y "¡Listo! N fotos descargadas".

### GAL-10 · Galería caducada
Como cliente, quiero ver un mensaje de galería caducada cuando hayan pasado 10 días, para entender por qué ya no puedo ver mis fotos.
Requiere: GAL-02
Estado: aprobada (criterios y plan refinados con /story). 10 días desde la primera foto subida; mensaje al abrir la URL sin pedir código; la descarga también se niega. Borrado de fotos: GAL-15.

### GAL-11 · Recordar el código
Como cliente, quiero que mi navegador recuerde el código de mi galería, para no tener que escribirlo cada vez que entro.
Requiere: GAL-02
Estado: aprobada (criterios y plan refinados con /story). Se recuerda hasta que caduca la galería; sin botón de olvidar; no legible por el JavaScript de la página.

### GAL-12 · Editar galería compartida
Como Laura, quiero añadir o quitar fotos de una galería ya compartida, para corregir la entrega sin tener que enviar una URL nueva.
Requiere: GAL-02

### GAL-13 · Versiones ligeras
Como cliente, quiero que la cuadrícula cargue versiones ligeras de mis fotos y que las descargas sean en resolución original, para ver mi galería rápido sin perder calidad.
Requiere: GAL-02

### GAL-14 · Pantalla de código navideña
Como cliente, quiero que la pantalla donde escribo mi código tenga estilo navideño, para que la entrega se sienta especial desde el primer momento.
Requiere: GAL-04

### GAL-15 · Borrar galerías caducadas
Como Laura, quiero que las fotos de las galerías caducadas se borren solas, para no pagar por almacenamiento que ya nadie usa.
Requiere: GAL-10
