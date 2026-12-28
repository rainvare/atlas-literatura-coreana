"""Traducciones literarias al español de obras del corpus (R. I. V. Réquiz Molina / Atlas).

Cada traducción sigue verso a verso el texto de Wikisource, con las mismas líneas
y los mismos blancos, para que el lector pueda mostrarlas lado a lado.

    python -m atlas.traducciones_literarias
"""
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
DOCS = RAIZ / "docs" / "datos"

T = {}

T["김소월-진달래꽃"] = """Azaleas

Si te vas
porque verme te hastía,
te dejaré partir en silencio, con dulzura.

Azaleas de Yaksan,
en Yeongbyeon,
cortaré a brazadas y esparciré en tu camino.

Paso a paso, al irte,
pisa con suavidad
las flores que dejé a tus pies.

Si te vas
porque verme te hastía,
aunque muera, no derramaré una lágrima."""

T["김소월-산유화"] = """Flores de la montaña

En la montaña florecen flores,
florecen flores.
Otoño, primavera, verano,
florecen flores.

En la montaña,
en la montaña,
las flores que florecen
florecen allá, solas, a lo lejos.

Pajarito que cantas en la montaña,
porque amas las flores
en la montaña
vives.

En la montaña caen las flores,
caen las flores.
Otoño, primavera, verano,
caen las flores."""

T["김소월-엄마야_누나야"] = """Mamá, hermana, vivamos junto al río:
en el patio, el brillo de la arena dorada;
tras la puerta, el canto de las cañas.
Mamá, hermana, vivamos junto al río."""

T["김소월-초혼"] = """¡Nombre roto en pedazos!
¡Nombre disperso en el vacío!
¡Nombre que llamo y no tiene dueño!
¡Nombre que llamaré hasta morir!

La palabra que me quedó en el pecho
no alcancé a decirla nunca.
¡Tú, a quien amaba!
¡Tú, a quien amaba!

El sol rojo cuelga en la cresta del monte del oeste.
También los ciervos braman con tristeza.
Desde la cima de este monte apartado
pronuncio tu nombre.

Lo llamo hasta ahogarme en la pena.
Lo llamo hasta ahogarme en la pena.
Mi voz se desvía al llamarte:
entre el cielo y la tierra hay demasiada distancia.

Aunque me vuelva piedra aquí, de pie,
¡nombre que llamaré hasta morir!
¡Tú, a quien amaba!
¡Tú, a quien amaba!"""

T["김소월-가는_길"] = """Te extraño.
¿Te lo digo?
Y al pensarlo, más te extraño.

¿Me voy sin más?
Aun así,
una vez más, solo una vez…

En el monte, cuervos; cuervos en el campo,
gorjean
que el sol se pone en el monte del oeste.

Agua del río de enfrente, agua del río de atrás:
el agua que corre
me dice que la siga, que me apure,
y sigue corriendo, corriendo sin parar."""

T["김소월-먼_후일"] = """Algún día lejano

Si algún día lejano vienes a buscarme,
entonces te diré: «Ya te olvidé».

Si me lo reprochas en silencio,
«te extrañé tanto que te olvidé».

Si aun así me lo reprochas,
«no podía creerlo, por eso te olvidé».

Ni hoy ni ayer te olvido, pero
algún día lejano diré: «Ya te olvidé»."""

T["김소월-못_잊어"] = """No podrás olvidar, vendrá el recuerdo;
aun así, ve pasando por la vida:
viviendo, llegará el día de olvidar.

No podrás olvidar, vendrá el recuerdo;
aun así, deja que corran los años:
aunque no olvides, algo se irá borrando.

Pero también es así, ¿verdad?:
«Si te extraño tanto que no puedo olvidarte,
¿cómo podría dejar de pensarte?»."""

T["윤동주-서시"] = """Hasta el día de mi muerte, mirando al cielo,
deseé no tener una sola mancha de vergüenza,
y hasta el viento que se levanta entre las hojas
me hizo sufrir.
Con un corazón que canta a las estrellas
he de amar todo lo que muere,
y he de andar el camino
que me fue dado.

Esta noche también el viento roza las estrellas.

(20 de noviembre de 1941)"""

T["윤동주-별_헤는_밤"] = """En el cielo por donde pasan las estaciones
el otoño lo llena todo.

Sin ninguna preocupación
podría contar todas las estrellas del otoño.

Las estrellas que se graban una a una en mi pecho
no alcanzo a contarlas todas ahora
porque pronto llega la mañana,
porque queda la noche de mañana,
porque aún no se acaba mi juventud.

Una estrella para el recuerdo,
una estrella para el amor,

una estrella para la soledad,
una estrella para el anhelo,
una estrella para la poesía,
una estrella para mi madre, madre.

Madre, a cada estrella le doy una palabra hermosa. Los nombres de los niños con quienes compartí pupitre en la escuela; los nombres de muchachas extranjeras, Pae, Kyeong, Ok; los nombres de las chicas que ya son madres; los nombres de los vecinos pobres; paloma, cachorro, conejo, mula, corzo; y los nombres de poetas como «Francis Jammes» y «Rainer Maria Rilke».

Están todos tan lejos.
Lejos como las estrellas, inalcanzables.

Madre,

y tú estás lejos, en Bukgando.

Echando de menos no sé qué,
sobre la colina donde cayó tanta luz de estrellas
escribí las letras de mi nombre
y las cubrí con tierra.

Los insectos que lloran toda la noche
lloran por mi nombre avergonzado.

Pero cuando pase el invierno y a mi estrella también llegue la primavera,
como el césped verde que brota sobre las tumbas,
sobre la colina donde enterré mi nombre
la hierba crecerá espesa, como un orgullo.
(5 de noviembre de 1941)"""

T["윤동주-자화상"] = """Doblo el recodo de la montaña, voy solo hasta el pozo aislado junto al arrozal y me asomo en silencio.

En el pozo la luna brilla, pasan las nubes, se extiende el cielo, sopla un viento azul y está el otoño.

Y hay un hombre.
No sé por qué, ese hombre me desagrada y me voy.

Al irme, pienso en él y me da lástima. Vuelvo a asomarme y el hombre sigue ahí.

Otra vez me desagrada y me voy.
Al irme, pienso en él y lo extraño.

En el pozo la luna brilla, pasan las nubes, se extiende el cielo, sopla un viento azul, está el otoño y, como un recuerdo, está el hombre.
(febrero de 1939)"""

T["윤동주-참회록"] = """En el espejo de bronce cubierto de verdín
mi rostro permanece:
¿reliquia de qué dinastía
para ser tan humillante?

Resumiré mi confesión en una línea:
—veinticuatro años y un mes,
¿con qué alegría he vivido?

Mañana o pasado, en algún día feliz,
tendré que escribir otra línea de confesión:
—¿por qué, entonces, tan joven,
hice una confesión tan vergonzosa?

Noche tras noche, a mi espejo
lo frotaré con la palma de la mano, con la planta del pie.

Y entonces la espalda de un hombre triste
que camina solo bajo un meteorito
aparecerá en el espejo.
()"""

T["윤동주-소년"] = """Aquí y allá cae, gota a gota, un otoño triste como hojas de arce. En cada sitio de donde cayó una hoja quedó preparada la primavera, y sobre las ramas se extiende el cielo. Si intento mirar el cielo en silencio, se me tiñen de azul las cejas. Si me froto con las dos manos las mejillas tibias, también las palmas se manchan de azul. Vuelvo a mirarme las palmas. Por las líneas de la mano corre un río claro, corre un río claro, y en el río se refleja un rostro triste como el amor: el hermoso rostro de Suni. El muchacho, embelesado, cierra los ojos. Aun así el río claro sigue corriendo y se refleja un rostro triste como el amor: el hermoso rostro de Suni.
(1939)"""

T["윤동주-팔복"] = """Bienaventurados los que lloran.

Bienaventurados los que lloran.

Bienaventurados los que lloran.

Bienaventurados los que lloran.

Bienaventurados los que lloran.

Bienaventurados los que lloran.

Bienaventurados los que lloran.

Bienaventurados los que lloran.

Porque ellos llorarán para siempre.

Uno, dos, tres, cuatro

……………………

La noche

es tan larga."""

T["한용운-님의_침묵"] = """Mi amor se ha ido. Ay, mi amor querido se ha ido.
Rompiendo el azul de las montañas, por el sendero que lleva al bosque de arces, se fue, desprendiéndose de mí sin poder evitarlo.
El viejo juramento, firme y brillante como una flor de oro, se volvió polvo helado y voló con la brisa de un suspiro.
El recuerdo del primer beso, agudo, desvió la aguja de mi destino y retrocedió hasta desaparecer.
Me volví sordo a su voz fragante y ciego ante su rostro de flor.
El amor también es cosa humana; no es que al encontrarnos no temiera ni previera la despedida, pero la separación llegó de improviso y mi corazón sobresaltado estalla en una tristeza nueva.
Pero sé que hacer de la separación una fuente inútil de lágrimas es romper el amor con mis propias manos, y por eso tomé la fuerza de esta tristeza incontenible y la vertí en la coronilla de una nueva esperanza.
Así como al encontrarnos tememos la despedida, al despedirnos creemos en el reencuentro. Ay, mi amor se ha ido, pero yo no lo he dejado ir.
La canción de amor que no puede con su propia melodía envuelve y rodea el silencio de mi amor."""

T["한용운-알_수_없어요"] = """La hoja de paulonia que cae en silencio, abriendo ondas verticales en el aire sin viento, ¿de quién es la huella?
El cielo azul que asoma a ratos por las grietas de las nubes negras y temibles que empuja el viento del oeste al final de unas lluvias interminables, ¿de quién es el rostro?
El perfume desconocido que atraviesa el musgo verde de un árbol hondo y sin flores y roza el cielo quieto sobre una vieja pagoda, ¿de quién es el aliento?
El arroyo que nace no se sabe dónde, hace sonar las raíces de las piedras y corre fino entre recodos, ¿de quién es la canción?
El crepúsculo que pisa el mar sin orillas con talones de loto, toca el cielo sin fin con manos de jade y engalana el día que se va, ¿de quién es el poema?
Las cenizas vuelven a ser aceite. Mi pecho, que arde sin saber detenerse, ¿de quién es la débil lámpara que vela la noche?"""

T["한용운-나룻배와_행인"] = """Yo soy la barca;
tú, el caminante.

Tú me pisas con los pies embarrados;
yo te abrazo y cruzo el agua.
Abrazándote, cruzo aguas hondas o bajas y hasta los rápidos.

Si no vienes, al viento y bajo la nieve y la lluvia, de la noche al día, te espero.
Tú, en cuanto cruzas el agua, te vas sin mirarme siquiera.

Pero sé que vendrás algún día.
Esperándote, envejezco día tras día.

Yo soy la barca;
tú, el caminante."""

T["한용운-복종"] = """Los demás dicen amar la libertad; a mí me gusta la obediencia.
No es que no conozca la libertad, pero a ti solo quiero obedecerte.
Obedecer cuando quiero obedecer es más dulce que la hermosa libertad: esa es mi felicidad.

Pero si me pides que obedezca a otro, eso no podré obedecerlo,
porque para obedecer a otro tendría que dejar de obedecerte a ti."""

T["이육사-광야"] = """En un día remoto,
cuando el cielo se abrió por primera vez,
¿se habrá oído en algún lugar el canto de un gallo?

Ni siquiera cuando las cordilleras
corrían anhelando el mar
se atrevieron a invadir este lugar.

En el tiempo incesante
florecieron y cayeron las estaciones laboriosas,
y el gran río al fin abrió su cauce.

Ahora cae la nieve
y el perfume del ciruelo, solitario, se pierde a lo lejos:
siembro aquí la semilla de una canción pobre.

Y otra vez, después de mil años,
un superhombre vendrá montado en un caballo blanco
y la hará cantar a voz en cuello en esta llanura."""

T["이육사-청포도"] = """En mi tierra, julio
es el tiempo en que maduran las uvas verdes.

Las leyendas de este pueblo cuelgan en racimos,
y el cielo lejano, soñando, entra y se incrusta grano a grano.

Cuando el mar azul bajo el cielo abra su pecho
y un velero blanco llegue empujado con suavidad,

el huésped que espero, me dijeron, vendrá
con el cuerpo cansado y vestido de verde.

Si al recibirlo comiéramos juntos estas uvas,
no importaría empaparnos las dos manos.

Niño, en nuestra mesa, sobre la bandeja de plata,
deja preparado un pañuelo de lino blanco."""

T["이육사-절정"] = """Azotado por el látigo de una estación implacable,
arrastrado al fin hacia el norte,

me detengo en la meseta donde hasta el cielo se rindió agotado,
sobre el filo de la escarcha.

¿Dónde debería arrodillarme?
No hay ni un palmo donde apoyar el pie.

No me queda más que cerrar los ojos y pensar:
el invierno debe ser un arcoíris de acero."""

T["이육사-꽃"] = """Donde en el Oriente hasta el cielo se termina,
en esa tierra donde no cae una gota de lluvia,
¿no florecen, aun así, flores rojas?
¡Oh días incansables que adornan mi vida!

También en la «tundra» del norte, en el alba helada,
bajo la nieve se agitan los brotes de las flores
y esperan que lleguen, negras, las bandadas de golondrinas:
¡oh promesa que al fin no podrá romperse!

En medio del océano, donde todo hierve,
en el castillo de flores que arde con el viento,
¡oh multitud de recuerdos ebria como mariposas!,
hoy, aquí, te llamo."""

T["정지용-향수"] = """Al extremo oriental de la ancha llanura

el arroyo que murmura viejas historias da la vuelta y se aleja,

y el buey manchado

lanza al atardecer su perezoso mugido dorado:

—ese lugar, ¿cómo podría olvidarlo ni en sueños?

Cuando la ceniza se enfría en el brasero de barro,

en el campo vacío el viento de la noche galopa,

y mi anciano padre, vencido por un sueño leve,

acomoda en alto su almohada de paja:

—ese lugar, ¿cómo podría olvidarlo ni en sueños?

Mi corazón, criado en la tierra,

añorando el azul del cielo,

se empapaba en el rocío de la maleza

buscando la flecha disparada al azar:

—ese lugar, ¿cómo podría olvidarlo ni en sueños?

Mi hermana pequeña, de mechones negros al viento

como olas de fuego nocturno que bailan en un mar de leyenda,

y mi esposa, ni hermosa ni nada,

descalza en todas las estaciones,

espigaba con el sol ardiente a la espalda:

—ese lugar, ¿cómo podría olvidarlo ni en sueños?

En el cielo, estrellas dispersas

caminan hacia castillos de arena desconocidos;

pasan graznando los cuervos de la escarcha sobre el techo humilde

y, de espaldas a la luz tenue, todos conversan en voz baja:

—ese lugar, ¿cómo podría olvidarlo ni en sueños?"""

T["김영랑-모란이_피기까지는"] = """45

Hasta que florezcan las peonías
seguiré esperando mi primavera.
El día en que las peonías caigan, pétalo a pétalo,
recién entonces me hundiré en la pena de haber perdido la primavera.
Un día de mayo, un solo día de calor,
se marchitan hasta los pétalos caídos,
y las peonías desaparecen sin dejar rastro en el mundo:
lo que crecía en mí se derrumba, desolado.

Cuando las peonías se acaban, se acaba todo mi año,
y lloro, triste, trescientos sesenta días.
Hasta que florezcan las peonías
seguiré esperando la primavera de una tristeza deslumbrante."""

T["김영랑-돌담에_속삭이는_햇발"] = """2

Como el sol que susurra en el muro de piedra,
como el manantial que sonríe bajo la hierba,
quiero, en silencio, sobre el camino de la primavera,
mirar el cielo durante todo este día.

Como el rubor que asoma en las mejillas de una novia,
como la ola que agita suave el pecho de la poesía,
quiero contemplar el cielo de seda
que fluye tenue, esmeralda delicada."""

T["노천명-사슴"] = """Animal triste porque tienes largo el cuello,

siempre tan digno, siempre callado.

Tú, de cornamenta fragante,

debiste ser de un linaje muy alto.

Miras tu reflejo en el agua

y recuerdas una leyenda perdida;

con una nostalgia sin remedio

alzas el cuello triste y miras las montañas lejanas."""

T["심훈-그날이_오면"] = """Cuando llegue ese día, cuando llegue ese día,
el monte Samgak se levantará a bailar de alegría
y el agua del río Han se volcará, hirviendo:
si ese día llegara antes de que se corte esta vida,
yo, como un cuervo que vuela en el cielo nocturno,
golpearé con la cabeza la gran campana de Jongno para hacerla sonar,
y aunque el cráneo se me rompa en mil pedazos,
moriré de alegría: ¿qué pena podría quedarme?

Cuando llegue ese día, oh, cuando llegue ese día,
aunque ruede llorando y saltando por la ancha avenida de Yukjo
y el pecho me estalle de una alegría que desborda,
con un cuchillo afilado me arrancaré la piel
para hacer un gran tambor, y cargándolo al hombro
iré al frente de vuestra procesión.
Si alcanzo a oír, aunque sea una vez, ese sonido poderoso,
podré caer allí mismo y cerrar los ojos.
1 de marzo de 1930

"""

T["김기림-바다와_나비"] = """Como nadie le dijo nunca cuán hondo es el mar,
a la mariposa blanca el mar no le da ningún miedo.

Baja creyendo que es un campo de nabos verdes,
pero sus alas tiernas se empapan en las olas
y vuelve agotada, como una princesa.

Triste porque en el mar de marzo no florecen flores,
en la cintura de la mariposa la luna nueva, azul, se siente helada."""

T["이장희-봄은_고양이로다"] = """En el pelo del gato, suave como el polen,
se condensa el perfume delicado de la primavera.

En los ojos del gato, redondos como cascabeles de oro,
corre la llama loca de la primavera.

En los labios del gato, cerrados en silencio,
flota la modorra tibia de la primavera.

En los bigotes del gato, tensos y afilados,
salta el vigor verde de la primavera."""

T["변영로-논개"] = """La ira sagrada
es más honda que la religión;
la pasión encendida
es más fuerte que el amor.
Ah, sobre esas olas
más azules que la flor del frijol,
fluye ese corazón
más rojo que la amapola.

Sus hermosas cejas de polilla
se alzaron altas,
sus labios como el interior de una granada
besaron a la muerte.
Ah, sobre esas olas
más azules que la flor del frijol,
fluye ese corazón
más rojo que la amapola.

El río que corre
será azul por siempre;
tu alma de flor,
¿cómo no habría de ser roja?
Ah, sobre esas olas
más azules que la flor del frijol,
fluye ese corazón
más rojo que la amapola."""

T["박용철-떠나가는_배"] = """Yo también me voy.
¿Despediré con lágrimas
estos años jóvenes?
Yo también me iré.

¿Cómo dejar sin más este puerto tan apacible?
Hasta en los ojos húmedos como niebla se reflejan
las crestas de los montes, conocidas en cada valle,
y las arrugas familiares, ah, de la gente que amé.

El corazón del que se va dejándolo todo y no olvida,
¿en qué se distingue del corazón del desterrado?
En las nubes que miro al volverme, el viento se burla.
¿Habrá siquiera una orilla donde llegar?

Yo también me iré.
¿Despediré con lágrimas
estos años jóvenes?
Yo también me voy."""

T["작자_미상-가시리"] = """¿Te vas? ¿Te vas?, y yo…
¿Me dejas y te vas?, y yo…
Wi jeungjeulga

¿Y cómo quieres que viva?
¿Me dejas y te vas?, y yo…
Wi jeungjeulga

Quisiera retenerte, pero
si te disgusto, quizá no vuelvas.
Wi jeungjeulga

Te dejo ir, amor que me duele, y yo…
apenas te vayas, vuelve, vuelve, y yo…
Wi jeungjeulga

Versión en coreano moderno
¿Te vas? ¿Te vas?
¿Me abandonas y te vas?

¿Y cómo quieres que viva?
¿Me abandonas y te vas?

Quisiera retenerte,
pero temo que, si te disgusto, no vuelvas.

Te dejo ir, amor triste:
apenas te vayas, regresa."""

T["작자_미상-청산별곡"] = """Viviré, viviré en la montaña verde.
Comiendo uvas silvestres y kiwis, viviré en la montaña verde.
Yalli yalli yallangseong yallari yalla

Llora, llora, pájaro; despierta y llora, pájaro.
Yo, con más penas que tú, despierto y lloro también.
Yalli yalli yallaseong yallari yalla

Veo el pájaro que se iba, el pájaro que se iba bajo el agua.
Con mi arado oxidado veo el pájaro que se iba bajo el agua.
Yalli yalli yallaseong yallari yalla

Así y asá, el día se me pasa;
pero la noche, que nadie visita, ¿cómo la pasaré?
Yalli yalli yallaseong yallari yalla

¿Adónde iba esa piedra que lanzaron? ¿A quién iba a golpear?
Sin que nadie me odie ni me quiera, me golpeó y lloro.
Yalli yalli yallaseong yallari yalla

Viviré, viviré junto al mar.
Comiendo algas y ostras y almejas, viviré junto al mar.
Yalli yalli yallaseong yallari yalla

Al pasar, al pasar, oigo; al pasar junto a la cocina, oigo
al ciervo que, subido a un poste, toca el haegeum.
Yalli yalli yallaseong yallari yalla

Al pasar encontré un cántaro panzudo de licor fuerte.
La levadura en forma de calabaza me atrapa: ¿qué voy a hacer?
Yalli yalli yallaseong yallari yalla

Notas"""


def todas():
    """Traducciones de este archivo y de atlas/traducciones_lit/*.json (un archivo por lote)."""
    tr = dict(T)
    for f in sorted((RAIZ / "atlas" / "traducciones_lit").glob("*.json")):
        tr.update(json.loads(f.read_text()))
    return tr


def construir():
    obras = {o["id"]: o for o in json.loads((DOCS / "obras.json").read_text())}
    salida = {}
    for oid, es in todas().items():
        o = obras[oid]
        lin = json.loads((DOCS / "texto" / f"{o['i']}-0.json").read_text())["lineas"]
        tr = es.split("\n")
        if len(tr) != len(lin):
            raise SystemExit(f"{oid}: {len(tr)} líneas en la traducción, {len(lin)} en el original")
        salida[oid] = tr
    # Novelas largas: una traducción por parte en atlas/traducciones_lit/novelas/<obra>/<parte>.json
    # ({"es": [...]} con una entrada por línea no vacía). Solo se publican las partes completas.
    destino = DOCS / "trad"
    destino.mkdir(exist_ok=True)
    partes = 0
    for d in sorted((RAIZ / "atlas" / "traducciones_lit" / "novelas").glob("*")):
        o = obras[d.name]
        for f in sorted(d.glob("*.json"), key=lambda x: int(x.stem)):
            p = int(f.stem)
            lin = json.loads((DOCS / "texto" / f"{o['i']}-{p}.json").read_text())["lineas"]
            es = json.loads(f.read_text())["es"]
            if len(es) != sum(1 for l in lin if l.strip()):
                continue
            it = iter(es)
            tr = [next(it) if l.strip() else "" for l in lin]
            (destino / f"{o['i']}-{p}.json").write_text(json.dumps(tr, ensure_ascii=False, separators=(",", ":")))
            if p == 0:
                salida[d.name] = tr
            partes += 1
    (DOCS / "traducciones_literarias.json").write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")))
    publicar_ligero(salida, obras)
    # glosario de las decisiones de traducción (se muestra en Concordancias)
    (DOCS / "glosario_traduccion.json").write_text((RAIZ / "atlas" / "glosario_traduccion.json").read_text())
    print(f"{len(salida)} obras traducidas; {partes} partes de novelas")
    from atlas import conc_es
    conc_es.construir()


def publicar_ligero(salida, obras):
    """La web no descarga el archivo completo (varios MB): cada obra tiene su trad/{i}-0.json,
    y el inicio usa una muestra pequeña de poemas breves (lit_inicio.json)."""
    import random
    destino = DOCS / "trad"
    for oid, tr in salida.items():
        (destino / f"{obras[oid]['i']}-0.json").write_text(json.dumps(tr, ensure_ascii=False, separators=(",", ":")))
    citas = ["윤동주-서시", "김소월-진달래꽃", "이육사-광야", "한용운-님의_침묵", "김기림-바다와_나비"]
    breves = sorted(oid for oid, tr in salida.items() if len(tr) <= 40 and obras[oid].get("g") == "poesía")
    muestra = set(random.Random(7).sample(breves, min(120, len(breves)))) | {c for c in citas if c in salida}
    ligero = {"n": len(salida), "poemas": {oid: salida[oid][:24] for oid in sorted(muestra)}}
    (DOCS / "lit_inicio.json").write_text(json.dumps(ligero, ensure_ascii=False, separators=(",", ":")))


if __name__ == "__main__":
    construir()
