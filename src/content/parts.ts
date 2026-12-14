/**
 * Part catalogue (FR/EN). French trade names follow Levander 2019 (grand, Renner
 * double escapement) and Leroy 2019 / Williams 2003 (upright); see glossary.ts for
 * variants. `short` is the Discovery text, `long` the Technician text.
 */
import type { L10n } from '../i18n';
import type { ActionId } from '../spec/types';

export type PartGroup = 'key' | 'wippen' | 'hammer' | 'damper' | 'frame' | 'string';
export type Phase = 'rest' | 'press' | 'letoff' | 'strike' | 'check' | 'repeat' | 'release';

export interface PartInfo {
  readonly name: L10n;
  readonly short: L10n;
  readonly long: L10n;
  readonly material: L10n;
  readonly group: PartGroup;
  readonly level: 'discovery' | 'technician';
  readonly phases: readonly Phase[];
}

const p = (
  group: PartGroup,
  level: PartInfo['level'],
  phases: Phase[],
  name: L10n,
  material: L10n,
  short: L10n,
  long: L10n,
): PartInfo => ({ group, level, phases, name, material, short, long });

const WOOD_MAPLE: L10n = { fr: 'Bois (érable ou tilleul)', en: 'Wood (maple or basswood)' };
const WOOD_HORNBEAM: L10n = { fr: 'Charme', en: 'Hornbeam' };

const COMMON: Record<string, PartInfo> = {
  key: p('key', 'discovery', ['press', 'release'], { fr: 'Touche', en: 'Key' }, WOOD_MAPLE,
    { fr: 'Le levier que le doigt enfonce : il bascule sur son balancier et soulève la mécanique.', en: 'The lever the finger presses: it rocks on its balance pin and lifts the action.' },
    { fr: 'Long levier pivotant sur la pointe de balancier. L’avant descend d’environ 10 mm, l’arrière monte et pousse le pilote. Sa masse et ses plombs fixent le poids de touche ressenti par le pianiste.', en: 'A long lever pivoting on the balance pin. The front goes down about 10 mm, the back rises and pushes the capstan. Its mass and lead weights set the touch weight the pianist feels.' }),
  keytop: p('key', 'discovery', ['press'], { fr: 'Dessus de touche', en: 'Keytop' }, { fr: 'Résine (autrefois ivoire ou ébène)', en: 'Resin (formerly ivory or ebony)' },
    { fr: 'La surface que touche le doigt.', en: 'The surface the finger touches.' },
    { fr: 'Plaquage collé sur la touche (le « marbre »). Cliquez-le pour jouer la note ; glissez vers le bas pour l’enfoncer lentement.', en: 'Covering glued on the key. Click it to play the note; drag down to press it slowly.' }),
  keyLeads: p('key', 'technician', ['press'], { fr: 'Plombs de touche', en: 'Key leads' }, { fr: 'Plomb', en: 'Lead' },
    { fr: 'Des poids insérés dans la touche pour équilibrer le toucher.', en: 'Weights set into the key to balance the touch.' },
    { fr: 'Des pastilles de plomb noyées dans le bois. En ajouter à l’avant allège le poids d’enfoncement mais augmente l’inertie : la touche devient plus lente à remonter.', en: 'Lead slugs set into the wood. Adding lead at the front lowers the downweight but adds inertia: the key returns more slowly.' }),
  balanceRail: p('frame', 'technician', ['press'], { fr: 'Balancier et pointe de balancier', en: 'Balance rail and pin' }, { fr: 'Bois, acier, feutre', en: 'Wood, steel, felt' },
    { fr: 'Le pivot de la touche.', en: 'The key’s pivot.' },
    { fr: 'La touche repose sur une rondelle de feutre et tourne autour d’une pointe en acier. Le jeu latéral se règle à la mortaise de la touche.', en: 'The key rests on a felt washer and rocks around a steel pin. Side play is set at the key’s mortise.' }),
  capstan: p('key', 'discovery', ['press'], { fr: 'Pilote', en: 'Capstan' }, { fr: 'Laiton', en: 'Brass' },
    { fr: 'La vis à l’arrière de la touche qui pousse le chevalet.', en: 'The screw at the back of the key that pushes the wippen.' },
    { fr: 'Vis à tête arrondie vissée dans la touche. La monter ou la descendre change la position de repos de toute la mécanique : c’est le premier réglage du technicien.', en: 'A round-headed screw set in the key. Raising or lowering it changes the rest position of the whole action: the technician’s first adjustment.' }),
  frontRail: p('frame', 'discovery', ['press'], { fr: 'Mouche d’enfoncement', en: 'Front rail punching' }, { fr: 'Feutre et rondelles de papier', en: 'Felt and paper punchings' },
    { fr: 'Le feutre sous l’avant de la touche : il arrête sa course.', en: 'The felt under the key front: it stops the key.' },
    { fr: 'Rondelles de feutre et de papier sur la barre d’enfoncement. Ajouter ou retirer du papier règle l’enfoncement (environ 10 mm).', en: 'Felt and paper washers on the front rail. Adding or removing paper sets the key dip (about 10 mm).' }),
  backRail: p('frame', 'technician', ['rest'], { fr: 'Barre de repos des touches', en: 'Back rail' }, { fr: 'Bois et drap', en: 'Wood and cloth' },
    { fr: 'Le drap sur lequel l’arrière de la touche repose.', en: 'The cloth the back of the key rests on.' },
    { fr: 'Elle définit la position de repos de la touche et amortit son retour.', en: 'It defines the key’s rest position and cushions its return.' }),
  keyFrame: p('frame', 'technician', ['rest'], { fr: 'Châssis du clavier', en: 'Key frame' }, WOOD_MAPLE,
    { fr: 'Le cadre qui porte les touches.', en: 'The frame that carries the keys.' },
    { fr: 'Il porte les barres de balancier, d’enfoncement et de repos.', en: 'It carries the balance, front and back rails.' }),
  wippen: p('wippen', 'discovery', ['press', 'repeat'], { fr: 'Chevalet', en: 'Wippen' }, WOOD_HORNBEAM,
    { fr: 'Le levier intermédiaire soulevé par le pilote ; il porte l’échappement.', en: 'The intermediate lever lifted by the capstan; it carries the jack.' },
    { fr: 'Il pivote sur sa fourche et multiplie le mouvement de la touche. Il porte l’échappement et, dans le piano à queue, le levier de répétition.', en: 'It pivots in its flange and multiplies the key’s motion. It carries the jack and, in a grand, the repetition lever.' }),
  hammerShank: p('hammer', 'discovery', ['press', 'strike'], { fr: 'Manche de marteau', en: 'Hammer shank' }, WOOD_MAPLE,
    { fr: 'La tige qui porte la tête du marteau.', en: 'The rod that carries the hammer head.' },
    { fr: 'Fine tige pivotant dans sa fourche (axe garni de drap). La friction de cet axe, de l’ordre de quelques grammes, se règle et change la répétition.', en: 'A slender rod pivoting in its flange (cloth-bushed centre pin). Its friction, a few grams, can be adjusted and affects repetition.' }),
  hammerHead: p('hammer', 'discovery', ['strike'], { fr: 'Tête de marteau', en: 'Hammer head' }, { fr: 'Feutre de laine pressé sur bois', en: 'Pressed wool felt on wood' },
    { fr: 'Le feutre qui frappe la corde.', en: 'The felt that strikes the string.' },
    { fr: 'Feutre de laine très dense collé sur un noyau de bois. Le technicien « harmonise » en piquant le feutre à l’aiguille : plus doux, le son s’arrondit ; plus dur, il s’éclaircit.', en: 'Very dense wool felt glued on a wooden core. The technician “voices” it by needling the felt: softer gives a rounder tone, harder a brighter one.' }),
  letoffButton: p('wippen', 'discovery', ['letoff'], { fr: 'Bouton d’échappement', en: 'Let-off button' }, { fr: 'Feutre sur vis de laiton', en: 'Felt on a brass screw' },
    { fr: 'La butée qui fait basculer l’échappement juste avant la frappe.', en: 'The stop that tips the jack just before the strike.' },
    { fr: 'Le talon de l’échappement vient le toucher : l’échappement pivote et libère le marteau, qui finit sa course seul. Trop bas, le marteau ne touche pas la corde au pianissimo ; trop haut, il bloque contre la corde.', en: 'The jack’s toe meets it: the jack pivots and releases the hammer, which finishes its travel freely. Too low, the hammer misses the string at pianissimo; too high, it blocks against the string.' }),
  string: p('string', 'discovery', ['strike'], { fr: 'Cordes', en: 'Strings' }, { fr: 'Acier', en: 'Steel' },
    { fr: 'Trois cordes accordées à l’unisson pour chaque note de cette tessiture.', en: 'Three strings tuned in unison for each note in this range.' },
    { fr: 'Tendues à environ 700 N chacune. La frappe a lieu vers le huitième de la longueur vibrante. Le modèle les traite comme un guide d’ondes : l’onde renvoyée par l’extrémité proche relance le marteau.', en: 'Each tensioned to about 700 N. The strike point is near one eighth of the speaking length. The model treats them as a waveguide: the wave reflected from the near end throws the hammer back.' }),
  keyFrameRail: p('frame', 'technician', ['rest'], { fr: 'Rail', en: 'Rail' }, WOOD_MAPLE, { fr: 'Élément du bâti.', en: 'Part of the frame.' }, { fr: 'Élément du bâti.', en: 'Part of the frame.' }),
};

const GRAND: Record<string, PartInfo> = {
  ...COMMON,
  jack: p('wippen', 'discovery', ['press', 'letoff', 'repeat'], { fr: 'Bâton d’échappement', en: 'Jack' }, WOOD_HORNBEAM,
    { fr: 'La pièce qui pousse le marteau puis s’échappe juste avant la frappe.', en: 'The part that pushes the hammer, then escapes just before the strike.' },
    { fr: 'Il pousse le rouleau du marteau. Quand son talon touche le bouton d’échappement, il pivote et se dérobe : le marteau vole librement vers la corde. Un ressort le ramène sous le rouleau.', en: 'It pushes the hammer’s knuckle. When its toe meets the let-off button it pivots away: the hammer flies freely to the string. A spring returns it under the knuckle.' }),
  repLever: p('wippen', 'discovery', ['check', 'repeat'], { fr: 'Levier de répétition', en: 'Repetition lever' }, WOOD_HORNBEAM,
    { fr: 'Le levier à ressort qui retient le marteau près de la corde pour répéter vite.', en: 'The sprung lever that holds the hammer near the string for fast repetition.' },
    { fr: 'Invention d’Érard (1821) : le « double échappement ». Après la frappe il soulève le marteau de quelques millimètres, ce qui laisse l’échappement revenir sous le rouleau sans que la touche remonte entièrement.', en: 'Érard’s invention (1821): the “double escapement”. After the strike it lifts the hammer a few millimetres, letting the jack return under the knuckle before the key has fully risen.' }),
  repSpring: p('wippen', 'technician', ['repeat'], { fr: 'Ressort de répétition', en: 'Repetition spring' }, { fr: 'Acier', en: 'Steel' },
    { fr: 'Le ressort qui soulève le levier de répétition.', en: 'The spring that lifts the repetition lever.' },
    { fr: 'Trop faible : le marteau retombe et la répétition est lente. Trop fort : le marteau remonte seul ou « flotte ».', en: 'Too weak: the hammer drops and repetition is slow. Too strong: the hammer rises by itself or flutters.' }),
  jackSpring: p('wippen', 'technician', ['repeat'], { fr: 'Ressort d’échappement', en: 'Jack spring' }, { fr: 'Acier', en: 'Steel' },
    { fr: 'Le ressort qui ramène l’échappement sous le rouleau.', en: 'The spring that returns the jack under the knuckle.' },
    { fr: 'Couple quasi constant (4,2 mN·m mesuré par Hirschkorn).', en: 'A nearly constant torque (4.2 mN·m measured by Hirschkorn).' }),
  dropScrew: p('wippen', 'technician', ['letoff', 'repeat'], { fr: 'Vis de chute', en: 'Drop screw' }, { fr: 'Laiton, cuir', en: 'Brass, leather' },
    { fr: 'La vis qui arrête le levier de répétition et règle la chute du marteau.', en: 'The screw that stops the repetition lever and sets the hammer drop.' },
    { fr: 'Après l’échappement, le marteau retombe de quelques millimètres sur le levier de répétition. Cette « chute » donne la place à l’échappement pour revenir.', en: 'After let-off the hammer drops a few millimetres onto the repetition lever. This “drop” gives the jack room to return.' }),
  knuckle: p('hammer', 'discovery', ['press', 'letoff'], { fr: 'Rouleau', en: 'Knuckle' }, { fr: 'Peau de daim sur feutre', en: 'Buckskin over felt' },
    { fr: 'Le petit coussin sous le manche, sur lequel l’échappement pousse.', en: 'The small cushion under the shank that the jack pushes.' },
    { fr: 'Sa position par rapport au centre du marteau fixe le rapport de levier (environ 1 pour 8). Le daim doit glisser sans bruit sous l’échappement.', en: 'Its distance from the hammer centre sets the leverage (about 1 to 8). The buckskin must let the jack slide silently.' }),
  backcheck: p('key', 'discovery', ['check'], { fr: 'Attrape', en: 'Backcheck' }, { fr: 'Bois et daim sur tige d’acier', en: 'Wood and buckskin on a steel wire' },
    { fr: 'Elle rattrape le marteau qui rebondit, pour qu’il ne refrappe pas.', en: 'It catches the rebounding hammer so it does not strike again.' },
    { fr: 'Fixée à l’arrière de la touche ; on la règle en pliant sa tige. Trop loin, le marteau rebondit et peut doubler la frappe ; trop près, elle gêne le marteau.', en: 'Mounted at the back of the key; adjusted by bending its wire. Too far, the hammer bounces and may strike twice; too close, it gets in the hammer’s way.' }),
  damper: p('damper', 'discovery', ['press', 'release'], { fr: 'Étouffoir', en: 'Damper' }, { fr: 'Feutre, bois, laiton', en: 'Felt, wood, brass' },
    { fr: 'Le feutre posé sur les cordes : il se lève quand on joue, retombe au relâcher.', en: 'The felt resting on the strings: it lifts when you play and drops on release.' },
    { fr: 'Soulevé par l’arrière de la touche vers la moitié de l’enfoncement. La pédale forte lève tous les étouffoirs. (Modèle simplifié : levier et tige réunis en une pièce guidée verticalement.)', en: 'Lifted by the back of the key at about half key dip. The sustain pedal lifts all dampers. (Simplified model: lever and wire merged into one vertically guided part.)' }),
  damperTray: p('damper', 'technician', ['press'], { fr: 'Barre de levée (pédale forte)', en: 'Damper tray (sustain)' }, WOOD_MAPLE,
    { fr: 'La barre que la pédale forte soulève sous tous les étouffoirs.', en: 'The rail the sustain pedal raises under all the dampers.' },
    { fr: 'Elle lève tous les étouffoirs à la fois : les cordes vibrent librement.', en: 'It lifts every damper at once: the strings ring freely.' }),
  damperGuide: p('damper', 'technician', ['press'], { fr: 'Guide des étouffoirs', en: 'Damper guide rail' }, WOOD_MAPLE,
    { fr: 'La barre percée qui guide les tiges d’étouffoirs.', en: 'The drilled rail that guides the damper wires.' },
    { fr: 'Ses trous garnis de drap gardent les étouffoirs alignés sur leurs cordes.', en: 'Its cloth-bushed holes keep the dampers aligned on their strings.' }),
  restRail: p('hammer', 'technician', ['rest'], { fr: 'Barre de repos des marteaux', en: 'Hammer rest rail' }, { fr: 'Bois et feutre', en: 'Wood and felt' },
    { fr: 'La barre feutrée sous les manches au repos.', en: 'The felted rail under the shanks at rest.' },
    { fr: 'Dans le piano à queue, le marteau repose sur l’échappement ; le manche affleure à peine cette barre.', en: 'In a grand the hammer rests on the jack; the shank barely touches this rail.' }),
  hammerFlange: p('hammer', 'technician', ['rest'], { fr: 'Fourche de marteau', en: 'Hammer flange' }, WOOD_HORNBEAM,
    { fr: 'La fourche où pivote le marteau.', en: 'The flange the hammer pivots in.' },
    { fr: 'Vissée sur le rail principal ; l’axe traverse des bagues de drap.', en: 'Screwed to the main rail; the centre pin runs in cloth bushings.' }),
  wippenFlange: p('wippen', 'technician', ['rest'], { fr: 'Fourche de chevalet', en: 'Wippen flange' }, WOOD_HORNBEAM,
    { fr: 'La fourche où pivote le chevalet.', en: 'The flange the wippen pivots in.' },
    { fr: 'Vissée sur le rail des chevalets.', en: 'Screwed to the wippen rail.' }),
  wippenRail: p('frame', 'technician', ['rest'], { fr: 'Rail des chevalets', en: 'Wippen rail' }, WOOD_MAPLE,
    { fr: 'Le rail qui porte les fourches de chevalets.', en: 'The rail carrying the wippen flanges.' },
    { fr: 'Élément du cadre de mécanique.', en: 'Part of the action frame.' }),
  mainRail: p('frame', 'technician', ['rest'], { fr: 'Rail principal', en: 'Main rail' }, WOOD_MAPLE,
    { fr: 'Le rail qui porte les marteaux et les vis de chute.', en: 'The rail carrying the hammers and drop screws.' },
    { fr: 'Élément du cadre de mécanique.', en: 'Part of the action frame.' }),
  letoffRail: p('frame', 'technician', ['letoff'], { fr: 'Rail des boutons d’échappement', en: 'Let-off rail' }, WOOD_MAPLE,
    { fr: 'Le rail qui porte les boutons d’échappement.', en: 'The rail carrying the let-off buttons.' },
    { fr: 'Les boutons y sont vissés : un tour déplace le bouton d’environ 0,5 mm.', en: 'The buttons screw into it: one turn moves a button about 0.5 mm.' }),
};

const UPRIGHT: Record<string, PartInfo> = {
  ...COMMON,
  heel: p('wippen', 'technician', ['press'], { fr: 'Talon du chevalet', en: 'Wippen heel' }, { fr: 'Feutre', en: 'Felt' },
    { fr: 'Le feutre sous le chevalet, sur lequel pousse le pilote.', en: 'The felt under the wippen that the capstan pushes.' },
    { fr: 'Il amortit le contact avec le pilote.', en: 'It cushions the contact with the capstan.' }),
  jack: p('wippen', 'discovery', ['press', 'letoff'], { fr: 'Échappement', en: 'Jack' }, WOOD_HORNBEAM,
    { fr: 'La pièce qui pousse la noix du marteau puis s’échappe.', en: 'The part that pushes the hammer butt, then escapes.' },
    { fr: 'Debout sur le chevalet, il pousse la noix. Son talon touche le bouton d’échappement : il bascule vers la tringle d’échappement et libère le marteau. Il ne revient sous la noix qu’une fois la touche presque remontée : le piano droit répète moins vite.', en: 'Standing on the wippen, it pushes the butt. Its toe meets the let-off button: it tips towards the jack stop rail and frees the hammer. It only returns under the butt once the key has nearly risen: the upright repeats more slowly.' }),
  jackSpring: p('wippen', 'technician', ['repeat'], { fr: 'Ressort en spirale', en: 'Jack spring' }, { fr: 'Acier', en: 'Steel' },
    { fr: 'Le ressort qui ramène l’échappement sous la noix.', en: 'The spring that returns the jack under the butt.' },
    { fr: 'Raideur mesurée 6,9 mN·m/rad (Masoudi).', en: 'Measured stiffness 6.9 mN·m/rad (Masoudi).' }),
  jackStop: p('wippen', 'technician', ['letoff'], { fr: 'Tringle d’échappement', en: 'Jack stop rail' }, { fr: 'Bois et feutre', en: 'Wood and felt' },
    { fr: 'La barre qui retient l’échappement quand il s’échappe.', en: 'The rail that catches the jack when it escapes.' },
    { fr: 'Elle garde l’échappement près de la noix pour qu’il puisse revenir rapidement.', en: 'It keeps the jack close to the butt so it can return quickly.' }),
  butt: p('hammer', 'discovery', ['press', 'letoff'], { fr: 'Noix de marteau', en: 'Hammer butt' }, { fr: 'Charme, daim', en: 'Hornbeam, buckskin' },
    { fr: 'Le bloc à la base du marteau, poussé par l’échappement.', en: 'The block at the base of the hammer, pushed by the jack.' },
    { fr: 'Elle pivote dans sa fourche sur le rail central. Sa garniture de daim reçoit l’échappement ; l’écart au repos est la « perte de course » (environ 1 mm).', en: 'It pivots in its flange on the main rail. Its buckskin receives the jack; the gap at rest is the “lost motion” (about 1 mm).' }),
  buttSpring: p('hammer', 'technician', ['release'], { fr: 'Ressort de noix de marteau', en: 'Butt spring' }, { fr: 'Acier', en: 'Steel' },
    { fr: 'Le ressort qui ramène le marteau vers la barre de repos.', en: 'The spring that returns the hammer to the rest rail.' },
    { fr: 'Le marteau d’un piano droit se déplace à l’horizontale : la pesanteur ne suffit pas à le ramener, ce ressort l’aide.', en: 'An upright hammer moves horizontally: gravity alone cannot return it, so this spring helps.' }),
  catcher: p('hammer', 'technician', ['check'], { fr: 'Contre-attrape', en: 'Catcher' }, { fr: 'Bois, daim', en: 'Wood, buckskin' },
    { fr: 'La pièce de la noix que l’attrape vient retenir.', en: 'The part of the butt that the backcheck catches.' },
    { fr: 'Gainée de daim pour accrocher sans bruit l’attrape.', en: 'Covered in buckskin to grip the backcheck silently.' }),
  backcheck: p('wippen', 'discovery', ['check'], { fr: 'Tête d’attrape-marteau', en: 'Backcheck' }, { fr: 'Bois et feutre sur tige d’acier', en: 'Wood and felt on a steel wire' },
    { fr: 'Elle retient le marteau qui rebondit.', en: 'It holds the rebounding hammer.' },
    { fr: 'Montée sur la tige d’attrape à l’avant du chevalet ; on la règle en pliant la tige pour retenir le marteau à environ 15 mm de la corde.', en: 'Mounted on the backcheck wire at the front of the wippen; bend the wire so it holds the hammer about 15 mm from the string.' }),
  bridle: p('wippen', 'technician', ['release'], { fr: 'Lanière', en: 'Bridle strap' }, { fr: 'Tissu, laiton', en: 'Cloth tape, brass wire' },
    { fr: 'Le ruban qui tire le marteau en arrière quand le chevalet redescend.', en: 'The tape that pulls the hammer back as the wippen falls.' },
    { fr: 'Accrochée au crochet de lanière (« queue de cochon »), elle ne travaille qu’en traction et aide la répétition des notes piquées.', en: 'Hooked to the bridle wire, it only works in tension and helps repeated, detached notes.' }),
  spoon: p('damper', 'technician', ['press'], { fr: 'Cuillère d’étouffoir', en: 'Damper spoon' }, { fr: 'Laiton', en: 'Brass' },
    { fr: 'La tige du chevalet qui pousse la lame d’étouffoir.', en: 'The wippen wire that pushes the damper lever.' },
    { fr: 'On la plie pour régler le moment où l’étouffoir quitte la corde (vers la moitié de la course du marteau).', en: 'Bent to set when the damper leaves the string (around half the hammer travel).' }),
  damper: p('damper', 'discovery', ['press', 'release'], { fr: 'Lame d’étouffoir', en: 'Damper lever' }, { fr: 'Bois, feutre, acier', en: 'Wood, felt, steel' },
    { fr: 'Le levier dont le feutre appuie sur les cordes et les fait taire.', en: 'The lever whose felt presses on the strings to silence them.' },
    { fr: 'Un ressort le plaque contre les cordes ; la cuillère du chevalet l’en écarte pendant la note.', en: 'A spring presses it onto the strings; the wippen’s spoon pushes it away during the note.' }),
  damperSpring: p('damper', 'technician', ['release'], { fr: 'Ressort de lame d’étouffoir', en: 'Damper spring' }, { fr: 'Acier', en: 'Steel' },
    { fr: 'Le ressort qui plaque l’étouffoir sur les cordes.', en: 'The spring pressing the damper onto the strings.' },
    { fr: 'Mesuré à 57 mN·m/rad (Masoudi). Il ajoute du poids à la touche dans la seconde moitié de la course.', en: 'Measured at 57 mN·m/rad (Masoudi). It adds weight to the key in the second half of the stroke.' }),
  sustainRod: p('damper', 'technician', ['press'], { fr: 'Tringle d’étouffoir', en: 'Damper lift rod' }, { fr: 'Bois et feutre', en: 'Wood and felt' },
    { fr: 'La barre que la pédale forte pousse contre toutes les lames d’étouffoir.', en: 'The rod the sustain pedal pushes against every damper lever.' },
    { fr: 'Elle écarte tous les étouffoirs ensemble.', en: 'It moves all dampers away together.' }),
  restRail: p('hammer', 'discovery', ['rest'], { fr: 'Barre de repos des marteaux', en: 'Hammer rail' }, { fr: 'Bois et feutre', en: 'Wood and felt' },
    { fr: 'La barre sur laquelle les marteaux reposent ; la pédale douce l’avance.', en: 'The rail the hammers rest on; the soft pedal moves it forward.' },
    { fr: 'La pédale douce rapproche les marteaux des cordes : la course diminue et le son s’adoucit, mais un jeu apparaît entre échappement et noix (perte de course).', en: 'The soft pedal moves the hammers closer to the strings: the blow shortens and the tone softens, but a gap opens between jack and butt (lost motion).' }),
  hammerFlange: p('hammer', 'technician', ['rest'], { fr: 'Fourche de noix de marteau', en: 'Butt flange' }, WOOD_HORNBEAM,
    { fr: 'La fourche où pivote la noix.', en: 'The flange the butt pivots in.' },
    { fr: 'Vissée sur le rail central de mécanique.', en: 'Screwed to the main action rail.' }),
  damperFlange: p('damper', 'technician', ['rest'], { fr: 'Fourche de lame d’étouffoir', en: 'Damper flange' }, WOOD_HORNBEAM,
    { fr: 'La fourche où pivote l’étouffoir.', en: 'The flange the damper pivots in.' },
    { fr: 'Vissée sur le rail central de mécanique.', en: 'Screwed to the main action rail.' }),
  wippenFlange: p('wippen', 'technician', ['rest'], { fr: 'Fourche de chevalet', en: 'Wippen flange' }, WOOD_HORNBEAM,
    { fr: 'La fourche où pivote le chevalet.', en: 'The flange the wippen pivots in.' },
    { fr: 'Vissée sur le rail des chevalets.', en: 'Screwed to the wippen rail.' }),
  wippenRail: GRAND.wippenRail,
  mainRail: p('frame', 'technician', ['rest'], { fr: 'Rail central de mécanique', en: 'Main action rail' }, WOOD_MAPLE,
    { fr: 'Le rail qui porte noix et étouffoirs.', en: 'The rail carrying the butts and dampers.' },
    { fr: 'Élément du cadre de mécanique.', en: 'Part of the action frame.' }),
  letoffRail: p('frame', 'technician', ['letoff'], { fr: 'Rail de boutons d’échappement', en: 'Let-off rail' }, WOOD_MAPLE,
    { fr: 'Le rail qui porte les boutons d’échappement.', en: 'The rail carrying the let-off buttons.' },
    { fr: 'Les boutons y sont vissés.', en: 'The buttons screw into it.' }),
};

export const PARTS: Readonly<Record<ActionId, Readonly<Record<string, PartInfo>>>> = { grand: GRAND, upright: UPRIGHT };

export function partInfo(action: ActionId, id: string): PartInfo | undefined {
  return PARTS[action][id];
}
