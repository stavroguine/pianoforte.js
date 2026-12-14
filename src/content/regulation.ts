/** Names and help texts of measurements and regulation points (FR/EN). */
import type { L10n } from '../i18n';
import type { MeasureId } from '../spec/types';

export interface TextPair {
  readonly name: L10n;
  readonly help: L10n;
}

export const MEASURES: Readonly<Record<MeasureId, TextPair>> = {
  keyDip: {
    name: { fr: 'Enfoncement', en: 'Key dip' },
    help: { fr: 'Course de l’avant de la touche jusqu’à la mouche d’enfoncement.', en: 'Travel of the key front down to the front rail punching.' },
  },
  blow: {
    name: { fr: 'Course du marteau', en: 'Hammer blow' },
    help: { fr: 'Distance entre le marteau au repos et la corde.', en: 'Distance from the hammer at rest to the string.' },
  },
  letoff: {
    name: { fr: 'Échappement', en: 'Let-off' },
    help: { fr: 'Distance la plus courte entre marteau et corde lors d’un enfoncement lent : là où l’échappement libère le marteau.', en: 'Closest hammer–string distance during a slow key descent: where the jack releases the hammer.' },
  },
  drop: {
    name: { fr: 'Chute', en: 'Drop' },
    help: { fr: 'Distance marteau–corde quand le marteau, échappé, repose sur le levier de répétition.', en: 'Hammer–string distance once the escaped hammer rests on the repetition lever.' },
  },
  check: {
    name: { fr: 'Attrape', en: 'Backcheck' },
    help: { fr: 'Distance à la corde où l’attrape retient le marteau après une frappe moyenne, touche tenue.', en: 'Distance from the string at which the backcheck holds the hammer after a medium blow, key held.' },
  },
  lostMotion: {
    name: { fr: 'Perte de course', en: 'Lost motion' },
    help: { fr: 'Jeu entre l’échappement et le marteau au repos.', en: 'Gap between the jack and the hammer at rest.' },
  },
  downweight: {
    name: { fr: 'Poids d’enfoncement', en: 'Downweight' },
    help: { fr: 'Plus petit poids posé à l’avant de la touche qui la fait descendre.', en: 'Smallest weight on the key front that makes it go down.' },
  },
  upweight: {
    name: { fr: 'Poids de remontée', en: 'Upweight' },
    help: { fr: 'Plus grand poids que la touche peut soulever en remontant.', en: 'Largest weight the key can lift on its way up.' },
  },
  damperLift: {
    name: { fr: 'Levée des étouffoirs', en: 'Damper lift' },
    help: { fr: 'Moment où l’étouffoir quitte la corde, en % de l’enfoncement.', en: 'When the damper leaves the string, as % of key dip.' },
  },
};

const r = (fr: string, en: string, hfr: string, hen: string): TextPair => ({ name: { fr, en }, help: { fr: hfr, en: hen } });

export const REGULATION_TEXT: Readonly<Record<string, TextPair>> = {
  keyDip: r('Rondelles d’enfoncement', 'Front punchings', 'Retirer du papier (+) laisse la touche descendre plus bas.', 'Removing paper (+) lets the key go deeper.'),
  capstan: r('Hauteur du pilote', 'Capstan height', 'Monter le pilote (+) soulève toute la mécanique au repos.', 'Raising the capstan (+) lifts the whole action at rest.'),
  letoff: r('Bouton d’échappement', 'Let-off button', 'Descendre le bouton (+) fait échapper plus tôt, plus loin de la corde.', 'Lowering the button (+) makes the jack escape earlier, further from the string.'),
  drop: r('Vis de chute', 'Drop screw', 'Descendre la vis (+) arrête plus tôt le levier : le marteau retombe plus bas.', 'Lowering the screw (+) stops the lever earlier: the hammer drops lower.'),
  backcheck: r('Tige d’attrape', 'Backcheck wire', 'Plier vers le marteau (+) le retient plus tôt, plus près de la corde.', 'Bending towards the hammer (+) catches it sooner, closer to the string.'),
  jackPosition: r('Position de l’échappement', 'Jack position', 'Règle le bâton d’échappement sous le rouleau (bouton d’engagement).', 'Positions the jack under the knuckle (regulating button).'),
  repHeight: r('Hauteur du levier de répétition', 'Repetition lever height', 'Monter la butée (+) abaisse l’avant du levier sous le rouleau.', 'Raising the stop (+) lowers the lever’s front under the knuckle.'),
  restRail: r('Barre de repos des marteaux', 'Hammer rest rail', 'Hauteur de la barre sous les manches.', 'Height of the rail under the shanks.'),
  hammerRail: r('Barre de repos des marteaux', 'Hammer rail', 'Avancer la barre (+) rapproche les marteaux des cordes : la course diminue.', 'Moving the rail forward (+) brings the hammers closer: the blow shortens.'),
  repSpring: r('Ressort de répétition', 'Repetition spring', 'Force du ressort, en % de la valeur mesurée.', 'Spring strength, % of the measured value.'),
  jackSpring: r('Ressort d’échappement', 'Jack spring', 'Force du ressort, en % de la valeur mesurée.', 'Spring strength, % of the measured value.'),
  buttSpring: r('Ressort de noix', 'Butt spring', 'Force du ressort, en % de la valeur mesurée.', 'Spring strength, % of the measured value.'),
  damperSpring: r('Ressort d’étouffoir', 'Damper spring', 'Force du ressort, en % de la valeur mesurée.', 'Spring strength, % of the measured value.'),
  keyLeads: r('Plombs ajoutés', 'Added lead', 'Grammes de plomb ajoutés à l’avant de la touche.', 'Grams of lead added at the key front.'),
  hammerFriction: r('Friction de l’axe du marteau', 'Hammer centre friction', '% de la friction mesurée (axes trop serrés : > 100 %).', '% of the measured friction (tight centres: > 100 %).'),
  voicing: r('Harmonisation (dureté du feutre)', 'Voicing (felt hardness)', '< 100 % : feutre piqué, son plus doux ; > 100 % : feutre dur, son plus brillant.', '< 100 %: needled felt, softer tone; > 100 %: hard felt, brighter tone.'),
  damperTiming: r('Levée de l’étouffoir', 'Damper timing', 'Abaisser le patin (+) fait lever l’étouffoir plus tôt.', 'Lowering the pad (+) lifts the damper earlier.'),
  damperSpoon: r('Cuillère d’étouffoir', 'Damper spoon', 'Plier vers l’étouffoir (+) le fait partir plus tôt.', 'Bending towards the damper (+) lifts it earlier.'),
  bridle: r('Longueur de lanière', 'Bridle strap length', 'Allonger (+) détend la lanière.', 'Lengthening (+) slackens the strap.'),
};
