/** Guided lessons (FR/EN). Regulation values are offsets from the factory regulation. */
import type { Lesson } from '../lessons/types';

const keystroke: Lesson = {
  id: 'keystroke',
  action: 'grand',
  title: { fr: 'Anatomie d’une frappe', en: 'Anatomy of a keystroke' },
  summary: { fr: 'De la touche à la corde, au ralenti.', en: 'From key to string, in slow motion.' },
  steps: [
    {
      title: { fr: 'Une note, cinq pièces mobiles', en: 'One note, five moving parts' },
      body: { fr: 'Voici la mécanique d’une note de piano à queue, en coupe. Touche, chevalet, bâton d’échappement, levier de répétition et marteau : leur géométrie et leurs masses sont celles d’une mécanique réelle mesurée (Hirschkorn, 2004). Tout ce que vous verrez est calculé, pas animé à la main.', en: 'This is the action of one grand piano note, in section. Key, wippen, jack, repetition lever and hammer: their geometry and masses are those of a real, measured action (Hirschkorn, 2004). Everything you will see is computed, not hand-animated.' },
      camera: 'side', part: '', timeScale: 1, regulation: 'factory',
    },
    {
      title: { fr: 'La touche est un levier', en: 'The key is a lever' },
      body: { fr: 'Le doigt enfonce l’avant de la touche d’environ 10 mm. Elle bascule sur son balancier et l’arrière monte : le pilote soulève le chevalet. Regardez au 1/10e.', en: 'The finger presses the front of the key about 10 mm. It rocks on its balance pin and the back rises: the capstan lifts the wippen. Watch at 1/10 speed.' },
      part: 'capstan', timeScale: 0.1, run: 'mf',
    },
    {
      title: { fr: 'Le chevalet multiplie le mouvement', en: 'The wippen multiplies the motion' },
      body: { fr: 'Le chevalet pousse le bâton d’échappement, qui pousse le rouleau du marteau. Au total le marteau parcourt environ cinq fois la course de la touche, et part très vite vers la corde.', en: 'The wippen pushes the jack, which pushes the hammer’s knuckle. In total the hammer travels about five times the key’s travel, and leaves very fast towards the string.' },
      part: 'jack', timeScale: 0.05, run: 'mf',
    },
    {
      title: { fr: 'L’échappement', en: 'Let-off' },
      body: { fr: 'Un millimètre avant la corde, le talon du bâton touche le bouton d’échappement : le bâton pivote et se dérobe. Le marteau finit sa course seul, frappe et rebondit sans rester contre la corde. Enfoncez lentement pour l’observer.', en: 'One millimetre before the string, the jack’s toe meets the let-off button: the jack pivots away. The hammer finishes its travel alone, strikes and rebounds without staying against the string. Press slowly to watch it.' },
      part: 'letoffButton', timeScale: 1, run: 'slow',
    },
    {
      title: { fr: 'Frappe et attrape', en: 'Strike and check' },
      body: { fr: 'Le feutre s’écrase sur les cordes pendant environ 2 ms, puis le marteau rebondit. L’attrape, fixée à l’arrière de la touche, le saisit vers 15 mm de la corde pour qu’il ne refrappe pas.', en: 'The felt is compressed against the strings for about 2 ms, then the hammer rebounds. The backcheck, at the back of the key, catches it about 15 mm from the string so it cannot strike again.' },
      part: 'backcheck', timeScale: 0.02, run: 'mf',
    },
    {
      title: { fr: 'À vous de jouer', en: 'Your turn' },
      body: { fr: 'Jouez la note sélectionnée sur le petit clavier, à différentes nuances. Activez le son : la vitesse du marteau et la durée de contact calculées pilotent la synthèse.', en: 'Play the selected note on the small keyboard, at different dynamics. Turn the sound on: the computed hammer speed and contact time drive the synthesis.' },
      timeScale: 1,
      task: { kind: 'play', text: { fr: 'Jouez une note.', en: 'Play a note.' } },
    },
  ],
};

const letoff: Lesson = {
  id: 'letoff',
  action: 'grand',
  title: { fr: 'L’échappement : laisser voler le marteau', en: 'Let-off: let the hammer fly' },
  summary: { fr: 'Pourquoi le marteau doit être libre, et comment le régler.', en: 'Why the hammer must fly free, and how to set it.' },
  steps: [
    {
      title: { fr: 'Le réglage idéal', en: 'The right setting' },
      body: { fr: 'Chez Steinway, l’échappement se règle entre 1/32 et 1/16 de pouce (0,8 à 1,6 mm) de la corde. Le marteau est alors libéré assez tard pour garder le contrôle, assez tôt pour ne jamais rester collé.', en: 'Steinway sets let-off between 1/32 and 1/16 inch (0.8–1.6 mm) from the string. The hammer is released late enough to keep control, early enough never to stick.' },
      part: 'letoffButton', camera: 'close', regulation: 'factory', run: 'slow', timeScale: 1,
    },
    {
      title: { fr: 'Bouton trop haut : le marteau bloque', en: 'Button too high: the hammer blocks' },
      body: { fr: 'Le bouton a été remonté. L’échappement n’a plus le temps de se dérober : le marteau est poussé contre la corde et l’étouffe. Jouez mezzo-forte au ralenti, et écoutez.', en: 'The button has been raised. The jack no longer escapes in time: the hammer is pushed into the string and mutes it. Play mezzo-forte in slow motion, and listen.' },
      regulation: { letoff: -1.4 }, run: 'mf', timeScale: 0.1,
    },
    {
      title: { fr: 'Bouton trop bas : le pianissimo disparaît', en: 'Button too low: the pianissimo vanishes' },
      body: { fr: 'Maintenant l’échappement se fait très loin de la corde. À faible vitesse, le marteau libéré n’a plus assez d’élan pour l’atteindre : la note ne sonne pas.', en: 'Now the jack escapes far from the string. At low speed, the freed hammer no longer has enough momentum to reach it: the note does not sound.' },
      regulation: { letoff: 3 }, run: 'pp', timeScale: 0.25,
    },
    {
      title: { fr: 'Réglez-le vous-même', en: 'Regulate it yourself' },
      body: { fr: 'Tournez le bouton d’échappement jusqu’à ramener la mesure dans la zone cible. La mesure se refait automatiquement dans la mécanique simulée, comme un technicien qui enfonce lentement la touche.', en: 'Turn the let-off button until the measurement is back in the target zone. It is re-measured automatically in the simulated action, like a technician pressing the key slowly.' },
      regulation: { letoff: 1.8 }, part: 'letoffButton', timeScale: 1,
      task: { kind: 'regulate', param: 'letoff', measure: 'letoff', text: { fr: 'Échappement entre 0,8 et 1,6 mm.', en: 'Let-off between 0.8 and 1.6 mm.' } },
    },
  ],
};

const repetition: Lesson = {
  id: 'repetition',
  action: 'grand',
  title: { fr: 'Le double échappement', en: 'The double escapement' },
  summary: { fr: 'Le levier de répétition d’Érard et les notes répétées.', en: 'Érard’s repetition lever and repeated notes.' },
  steps: [
    {
      title: { fr: 'Rejouer sans tout relâcher', en: 'Replay without full release' },
      body: { fr: 'Après la frappe, le levier de répétition soulève le marteau de quelques millimètres. L’échappement peut alors revenir sous le rouleau dès que la touche remonte à mi-course : on rejoue sans attendre. Regardez au 1/4.', en: 'After the strike, the repetition lever lifts the hammer a few millimetres. The jack can return under the knuckle as soon as the key is half up: you replay without waiting. Watch at 1/4 speed.' },
      part: 'repLever', camera: 'side', regulation: 'factory', run: 'halfRepeat', timeScale: 0.25,
    },
    {
      title: { fr: 'Ressort trop faible', en: 'Spring too weak' },
      body: { fr: 'Le ressort de répétition ne soulève plus assez le marteau : l’échappement revient tard, la répétition devient paresseuse et des notes se perdent.', en: 'The repetition spring no longer lifts the hammer enough: the jack returns late, repetition becomes sluggish and notes are lost.' },
      part: 'repSpring', regulation: { repSpring: -70 }, run: 'repeat', timeScale: 0.5,
    },
    {
      title: { fr: 'La chute', en: 'The drop' },
      body: { fr: 'La vis de chute arrête le levier : après l’échappement le marteau retombe sur lui à environ 3 mm de la corde (Hirschkorn). Trop de chute, et l’échappement doit parcourir plus de chemin pour revenir.', en: 'The drop screw stops the lever: after let-off the hammer drops onto it about 3 mm from the string (Hirschkorn). Too much drop and the jack has further to travel back.' },
      part: 'dropScrew', regulation: { drop: 1.2 }, run: 'slow', timeScale: 1,
    },
    {
      title: { fr: 'Réglez la chute', en: 'Regulate the drop' },
      body: { fr: 'Tournez la vis de chute pour ramener le marteau dans la zone cible.', en: 'Turn the drop screw to bring the hammer back into the target zone.' },
      part: 'dropScrew',
      task: { kind: 'regulate', param: 'drop', measure: 'drop', text: { fr: 'Chute entre 2,2 et 3,8 mm de la corde.', en: 'Drop between 2.2 and 3.8 mm from the string.' } },
    },
  ],
};

const dampers: Lesson = {
  id: 'dampers',
  action: 'grand',
  title: { fr: 'Étouffoirs et pédales', en: 'Dampers and pedals' },
  summary: { fr: 'Faire taire la corde, la laisser chanter, l’una corda.', en: 'Silencing the string, letting it sing, una corda.' },
  steps: [
    {
      title: { fr: 'L’étouffoir', en: 'The damper' },
      body: { fr: 'Au repos, un feutre repose sur les cordes. Vers la moitié de l’enfoncement, l’arrière de la touche le soulève ; au relâcher il retombe et coupe le son. Activez le son pour l’entendre.', en: 'At rest, a felt sits on the strings. At about half key dip the back of the key lifts it; on release it falls back and stops the sound. Turn the sound on to hear it.' },
      part: 'damper', camera: 'threeQuarter', regulation: 'factory', run: 'mf', timeScale: 0.25,
    },
    {
      title: { fr: 'Un étouffoir en retard', en: 'A late damper' },
      body: { fr: 'Ici l’étouffoir ne se lève qu’en fin de course : il frotte encore la corde au moment de la frappe et alourdit la touche au mauvais moment.', en: 'Here the damper only lifts at the end of the stroke: it still touches the string at the strike and adds weight at the wrong moment.' },
      regulation: { damperTiming: -3.2 }, run: 'slow', timeScale: 1,
    },
    {
      title: { fr: 'Réglez la levée', en: 'Regulate the lift' },
      body: { fr: 'Ajustez le patin de levée pour que l’étouffoir parte vers la moitié de l’enfoncement.', en: 'Adjust the lift pad so the damper leaves at about half key dip.' },
      part: 'damper',
      task: { kind: 'regulate', param: 'damperTiming', measure: 'damperLift', text: { fr: 'Levée entre 40 et 60 % de l’enfoncement.', en: 'Lift between 40 and 60 % of key dip.' } },
    },
    {
      title: { fr: 'La pédale forte', en: 'The sustain pedal' },
      body: { fr: 'La pédale forte soulève la barre placée sous tous les étouffoirs : les cordes vibrent librement après le relâcher.', en: 'The sustain pedal raises the tray under every damper: the strings ring freely after release.' },
      part: 'damperTray',
      task: { kind: 'pedal', pedal: 'sustain', text: { fr: 'Appuyez sur la pédale forte (barre du bas ou clavier MIDI).', en: 'Press the sustain pedal (bottom bar or MIDI keyboard).' } },
    },
    {
      title: { fr: 'L’una corda', en: 'Una corda' },
      body: { fr: 'La pédale gauche du piano à queue décale tout le clavier et la mécanique de 3 mm : chaque marteau ne frappe plus que deux de ses trois cordes, avec une partie moins tassée de son feutre. Le son devient plus doux et change de couleur.', en: 'The grand’s left pedal shifts the whole keyboard and action by 3 mm: each hammer now strikes only two of its three strings, with a less compacted part of its felt. The tone becomes softer and changes colour.' },
      camera: 'front', pedals: { sustain: false },
      task: { kind: 'pedal', pedal: 'soft', text: { fr: 'Appuyez sur l’una corda et jouez.', en: 'Press una corda and play.' } },
    },
  ],
};

const upright: Lesson = {
  id: 'upright',
  action: 'upright',
  title: { fr: 'La mécanique du piano droit', en: 'The upright action' },
  summary: { fr: 'Noix, lanière, contre-attrape — et pourquoi il répète moins vite.', en: 'Butt, bridle, catcher — and why it repeats more slowly.' },
  steps: [
    {
      title: { fr: 'Tout se redresse', en: 'Everything stands up' },
      body: { fr: 'Les cordes sont verticales : le marteau frappe à l’horizontale. La pesanteur ne le ramène plus ; un ressort de noix et la lanière s’en chargent. Données : prototype mesuré par Masoudi (2012).', en: 'The strings are vertical: the hammer strikes horizontally. Gravity no longer returns it; a butt spring and the bridle strap do. Data: prototype measured by Masoudi (2012).' },
      camera: 'side', part: 'butt', regulation: 'factory', run: 'mf', timeScale: 0.1,
    },
    {
      title: { fr: 'Perte de course', en: 'Lost motion' },
      body: { fr: 'Au repos le marteau s’appuie sur sa barre, et l’échappement attend juste sous la noix. Ce petit jeu doit rester minime : sinon une partie de l’enfoncement ne sert à rien.', en: 'At rest the hammer leans on its rail, and the jack waits just under the butt. This small gap must stay minimal: otherwise part of the key travel is wasted.' },
      part: 'jack', run: 'slow', timeScale: 1,
    },
    {
      title: { fr: 'Contre-attrape et attrape', en: 'Catcher and backcheck' },
      body: { fr: 'Au rebond, la contre-attrape de la noix tombe sur l’attrape portée par le chevalet. Le marteau est retenu vers 15 mm de la corde.', en: 'On the rebound, the butt’s catcher lands on the backcheck carried by the wippen. The hammer is held about 15 mm from the string.' },
      part: 'catcher', run: 'mf', timeScale: 0.05,
    },
    {
      title: { fr: 'Pourquoi il répète moins vite', en: 'Why it repeats more slowly' },
      body: { fr: 'Pas de levier de répétition : l’échappement ne revient sous la noix que lorsque la touche est presque remontée. La lanière aide, mais les notes répétées très vite se perdent plus tôt que sur un piano à queue.', en: 'There is no repetition lever: the jack only returns under the butt once the key has nearly risen. The bridle helps, but very fast repeated notes are lost sooner than on a grand.' },
      part: 'bridle', run: 'repeat', timeScale: 0.5,
    },
    {
      title: { fr: 'À vous', en: 'Your turn' },
      body: { fr: 'Jouez des notes répétées sur le petit clavier ou au clavier MIDI.', en: 'Play repeated notes on the small keyboard or a MIDI keyboard.' },
      timeScale: 1,
      task: { kind: 'play', text: { fr: 'Jouez une note.', en: 'Play a note.' } },
    },
  ],
};

const softPedal: Lesson = {
  id: 'softPedal',
  action: 'upright',
  title: { fr: 'La pédale douce du piano droit', en: 'The upright soft pedal' },
  summary: { fr: 'Raccourcir la course du marteau, et ce que cela coûte.', en: 'Shortening the hammer blow, and what it costs.' },
  steps: [
    {
      title: { fr: 'La barre avance', en: 'The rail moves forward' },
      body: { fr: 'La pédale douce avance la barre de repos : tous les marteaux se rapprochent des cordes. Ils frappent moins fort, le son s’adoucit.', en: 'The soft pedal moves the rest rail forward: every hammer comes closer to the strings. They strike less hard and the tone softens.' },
      part: 'restRail', camera: 'side', regulation: 'factory', timeScale: 1,
      task: { kind: 'pedal', pedal: 'soft', text: { fr: 'Appuyez sur la pédale douce.', en: 'Press the soft pedal.' } },
    },
    {
      title: { fr: 'Le jeu apparaît', en: 'A gap appears' },
      body: { fr: 'Regardez la mesure « Jeu échappement » : le marteau s’est éloigné de l’échappement. Le début de l’enfoncement ne pousse plus rien — c’est de la perte de course, et la touche paraît plus « molle ».', en: 'Watch the “Jack clearance” reading: the hammer has moved away from the jack. The start of the key travel pushes nothing — this is lost motion, and the key feels “softer”.' },
      part: 'jack', run: 'slow',
    },
    {
      title: { fr: 'Et le piano à queue ?', en: 'And the grand?' },
      body: { fr: 'Le piano à queue utilise une autre solution, l’una corda : tout le clavier se décale et chaque marteau frappe deux cordes au lieu de trois. Voyez la leçon « Étouffoirs et pédales ».', en: 'The grand uses another solution, una corda: the whole keyboard shifts and each hammer strikes two strings instead of three. See the “Dampers and pedals” lesson.' },
      pedals: { soft: false },
    },
  ],
};

const regSeq = (action: 'grand' | 'upright'): Lesson => {
  const grand = action === 'grand';
  const t = (fr: string, en: string) => ({ fr, en });
  return {
    id: `regulation-${action}`,
    action,
    title: grand ? t('Régler un piano à queue', 'Regulating a grand') : t('Régler un piano droit', 'Regulating an upright'),
    summary: t('Une mécanique usée, réglée dans l’ordre du technicien.', 'A worn action, regulated in the technician’s order.'),
    steps: [
      {
        title: t('Une mécanique usée', 'A worn action'),
        body: t('Les feutres se sont tassés, les marteaux ont durci, les axes ont serré. Suivez l’ordre du technicien : chaque réglage dépend des précédents.', 'The felts have compressed, the hammers hardened, the centres tightened. Follow the technician’s order: each adjustment depends on the previous ones.'),
        regulation: 'worn', camera: 'side', part: '', timeScale: 1, run: 'mf',
      },
      {
        title: t('1. Enfoncement', '1. Key dip'),
        body: t('Ajoutez ou retirez des rondelles de papier sous la mouche d’enfoncement.', 'Add or remove paper punchings under the front rail felt.'),
        part: 'frontRail',
        task: { kind: 'regulate', param: 'keyDip', measure: 'keyDip', text: t('Enfoncement dans la zone cible.', 'Key dip in the target zone.') },
      },
      grand
        ? {
            title: t('2. Course du marteau (pilote)', '2. Hammer blow (capstan)'), body: t('Le pilote fixe la hauteur de repos des marteaux : 48 mm de la corde.', 'The capstan sets the hammers’ rest height: 48 mm from the string.'),
            part: 'capstan', task: { kind: 'regulate', param: 'capstan', measure: 'blow', text: t('Course dans la zone cible.', 'Blow in the target zone.') },
          }
        : {
            title: t('2. Course du marteau (barre)', '2. Hammer blow (rail)'), body: t('La barre de repos fixe la distance des marteaux aux cordes : 48 mm.', 'The rest rail sets the hammers’ distance to the strings: 48 mm.'),
            part: 'restRail', task: { kind: 'regulate', param: 'hammerRail', measure: 'blow', text: t('Course dans la zone cible.', 'Blow in the target zone.') },
          },
      ...(grand
        ? []
        : [{
            title: t('3. Perte de course (pilote)', '3. Lost motion (capstan)'), body: t('Montez le pilote jusqu’à ce que l’échappement touche presque la noix.', 'Raise the capstan until the jack almost touches the butt.'),
            part: 'capstan', task: { kind: 'regulate' as const, param: 'capstan', measure: 'lostMotion' as const, text: t('Perte de course dans la zone cible.', 'Lost motion in the target zone.') },
          }]),
      {
        title: t('Échappement', 'Let-off'), body: t('Réglez le bouton d’échappement.', 'Set the let-off button.'),
        part: 'letoffButton', task: { kind: 'regulate', param: 'letoff', measure: 'letoff', text: t('Échappement dans la zone cible.', 'Let-off in the target zone.') },
      },
      ...(grand
        ? [{
            title: t('Chute', 'Drop'), body: t('Réglez la vis de chute.', 'Set the drop screw.'),
            part: 'dropScrew', task: { kind: 'regulate' as const, param: 'drop', measure: 'drop' as const, text: t('Chute dans la zone cible.', 'Drop in the target zone.') },
          }]
        : []),
      {
        title: t('Attrape', 'Backcheck'), body: t('Pliez la tige d’attrape.', 'Bend the backcheck wire.'),
        part: 'backcheck', task: { kind: 'regulate', param: 'backcheck', measure: 'check', text: t('Attrape dans la zone cible.', 'Backcheck in the target zone.') },
      },
      {
        title: t('Étouffoirs', 'Dampers'), body: t('Réglez la levée des étouffoirs.', 'Set the damper lift.'),
        part: grand ? 'damper' : 'spoon',
        task: { kind: 'regulate', param: grand ? 'damperTiming' : 'damperSpoon', measure: 'damperLift', text: t('Levée dans la zone cible.', 'Lift in the target zone.') },
      },
      {
        title: t('Essai', 'Test'), body: t('Jouez : la mécanique doit répondre du pianissimo au fortissimo, sans bloquer ni doubler.', 'Play: the action must respond from pianissimo to fortissimo, without blocking or double striking.'),
        part: '', run: 'repeat', task: { kind: 'play', text: t('Jouez une note.', 'Play a note.') },
      },
    ],
  };
};

export const LESSONS: readonly Lesson[] = [keystroke, letoff, repetition, dampers, upright, softPedal, regSeq('grand'), regSeq('upright')];
