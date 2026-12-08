export type Lang = 'uk' | 'en'
export type Localized = Record<Lang, string>
export type WeightType = 'barbell' | 'per-dumbbell' | 'added' | 'machine' | 'bodyweight' | 'external' | 'assisted' | 'none'
export interface Exercise {
  id: string
  illustrationId?: string
  name: Localized
  description: Localized
  instructions: Localized
  mistakes: Localized
  safety: Localized
  equipment: string
  movement: string
  group: string
  primary: string[]
  secondary: string[]
  difficulty: string
  reps: [number, number]
  rest: number
  increment: number
  weightType: WeightType
  alternatives: string[]
  kneeSensitive: boolean
}
const words: Record<string, [string,string]> = {
  chest:['Груди','Chest'], back:['Спина','Back'], shoulders:['Плечі','Shoulders'], arms:['Руки','Arms'], biceps:['Біцепси','Biceps'], triceps:['Трицепси','Triceps'], quadriceps:['Квадрицепси','Quadriceps'], hamstrings:['Задня поверхня стегна','Hamstrings'], glutes:['Сідниці','Glutes'], calves:['Литки','Calves'], abs:['Прес','Abdominals'], forearms:['Передпліччя','Forearms'], lowerBack:['Поперек','Lower back'], chestUpper:['Верх грудей','Upper chest'], chestMiddle:['Середина грудей','Mid chest'], chestLower:['Низ грудей','Lower chest'], deltoidAnterior:['Передні дельти','Anterior deltoids'], deltoidLateral:['Середні дельти','Lateral deltoids'], deltoidPosterior:['Задні дельти','Rear deltoids'], trapezius:['Трапеції','Trapezius'], rhomboids:['Ромбоподібні','Rhomboids'], lats:['Найширші','Latissimus dorsi'], spinalErectors:['Розгиначі спини','Spinal erectors'], obliques:['Косі м’язи','Obliques'], adductors:['Привідні м’язи','Adductors'], supraspinatus:['Надостьові','Supraspinatus'], hipFlexors:['Згиначі стегна','Hip flexors'],
  barbell:['Штанга','Barbell'], dumbbells:['Гантелі','Dumbbells'], cable:['Блок','Cable'], machine:['Тренажер','Machine'], pullupBar:['Турнік','Pull-up bar'], wheel:['Колесо','Ab wheel'], bodyweight:['Вага тіла','Bodyweight'], bench:['Лава','Bench'], horizontalPush:['Горизонтальний жим','Horizontal push'], verticalPush:['Вертикальний жим','Vertical push'], horizontalPull:['Горизонтальна тяга','Horizontal pull'], verticalPull:['Вертикальна тяга','Vertical pull'], hinge:['Нахил у кульшовому суглобі','Hip hinge'], kneeDominant:['Колінно-домінантний рух','Knee-dominant'], isolation:['Ізоляція','Isolation'], core:['Кор','Core'], intermediate:['Середній рівень','Intermediate'], beginner:['Початковий рівень','Beginner'],
  assisted:['Допоміжна вага','Assistance'],none:['Без обтяження','No load'],'per-dumbbell':['На одну гантель','Per dumbbell'],added:['Додаткова вага','Added load'],external:['Зовнішнє обтяження','External load']
}
export function labels(key: string, lang: Lang) { return words[key]?.[lang === 'uk' ? 0 : 1] ?? key }
const loc = (uk:string,en:string):Localized => ({uk,en})
function exercise(id:string, uk:string,en:string,group:string,equipment:string,movement:string,p:string,s:string,reps:[number,number],rest:number,increment:number,weightType:WeightType,alts:string,instruction:Localized,mistake:Localized,kneeSensitive=false):Exercise {
  return {id,name:loc(uk,en),group,equipment,movement,primary:p.split(' '),secondary:s.split(' ').filter(Boolean),reps,rest,increment,weightType,alternatives:alts.split(' ').filter(Boolean),instructions:instruction,mistakes:mistake,kneeSensitive,difficulty:['isolation','core'].includes(movement)?'beginner':'intermediate',description:loc(words[movement][0]+' · '+words[group][0],words[movement][1]+' · '+words[group][1]),safety:kneeSensitive?loc('Оберіть комфортну амплітуду. При болю зупиніть підхід.','Choose a comfortable range. Stop the set if pain develops.'):loc('Працюйте у контрольованій безболісній амплітуді.','Use a controlled, pain-free range.')}
}
const swing=loc('Розгойдування тулуба.','Swinging the torso.')
const arch=loc('Надмірний прогин у попереку.','Overarching the lower back.')
const rush=loc('Різке опускання ваги.','Dropping the load on the return.')
const knees=loc('Зведення колін усередину.','Letting the knees collapse inward.')
const elbows=loc('Зміщення ліктів під час руху.','Allowing the elbows to drift.')
export const exercises:Exercise[]=[
exercise('bench','Жим штанги лежачи','Barbell bench press','chest','barbell','horizontalPush','chestMiddle chestLower','deltoidAnterior triceps',[4,6],240,2.5,'barbell','paused-bench incline-db flat-db-press push-up',loc('Притисніть стопи до підлоги й зведіть лопатки. Опустіть гриф до нижньої частини грудей і витисніть над плечима.','Plant your feet and set your shoulder blades. Lower to the lower chest and press back over the shoulders.'),loc('Відбивання грифа від грудей.','Bouncing the bar off the chest.')),
exercise('pullup','Підтягування з вагою','Weighted pull-up','back','pullupBar','verticalPull','lats','biceps trapezius forearms',[5,8],180,1.25,'added','pulldown',loc('Почніть у контрольованому висі. Тягніть лікті до ребер, підніміть підборіддя над перекладиною й опустіться.','Start from a controlled hang. Drive elbows towards the ribs, clear the bar with your chin and lower smoothly.'),swing),
exercise('incline-db','Жим гантелей під кутом 30°','Incline dumbbell press, 30°','chest','dumbbells','horizontalPush','chestUpper','deltoidAnterior triceps',[8,12],150,2,'per-dumbbell','bench shoulder-press',loc('Встановіть нахил лави близько 30°. Від верхньої частини грудей витисніть гантелі вгору.','Set the bench to about 30°. Press the dumbbells up from beside the upper chest.'),arch),
exercise('row-supported','Тяга з опорою грудьми','Chest-supported row','back','machine','horizontalPull','rhomboids lats','deltoidPosterior biceps trapezius',[6,8],150,2.5,'machine','cable-row barbell-row',loc('Притисніть груди до опори й потягніть руків’я до нижніх ребер. Плавно випряміть руки.','Keep your chest against the pad and pull the handles towards the lower ribs. Extend the arms smoothly.'),loc('Відрив грудей від опори.','Lifting the chest from the support.')),
exercise('lateral-db','Розведення гантелей в сторони','Dumbbell lateral raise','shoulders','dumbbells','isolation','deltoidLateral','supraspinatus trapezius',[12,20],90,1,'per-dumbbell','lateral-cable',loc('Злегка зігніть лікті. Підніміть руки трохи попереду тулуба до рівня плечей.','Soften the elbows. Raise the arms slightly in front of the torso to roughly shoulder height.'),swing),
exercise('ez-curl','Згинання рук з EZ-штангою','EZ-bar curl','biceps','barbell','isolation','biceps','forearms',[8,10],120,2.5,'barbell','incline-curl cable-curl',loc('Візьміться за вигини грифа й тримайте лікті біля боків. Зігніть руки, потім повільно розігніть.','Grip the bends of the bar and keep elbows near your sides. Curl up, then lower slowly.'),swing),
exercise('pushdown','Розгинання рук на блоці','Cable triceps pushdown','triceps','cable','isolation','triceps','forearms',[10,12],90,2.5,'machine','overhead-triceps',loc('Станьте перед верхнім блоком. Зафіксуйте лікті біля тулуба й розігніть руки до стегон.','Face a high pulley. Keep elbows at the sides and straighten the arms towards the thighs.'),elbows),
exercise('deadlift','Станова тяга','Deadlift','glutes','barbell','hinge','glutes hamstrings spinalErectors','quadriceps trapezius forearms',[3,5],300,2.5,'barbell','rdl hip-thrust',loc('Розмістіть гриф над серединою стопи, напружте корпус. Відштовхніться від підлоги й випростайтеся, ведучи гриф біля ніг.','Place the bar over midfoot and brace. Push the floor away and stand tall, keeping the bar close to the legs.'),loc('Віддалення грифа від гомілок.','Allowing the bar to drift away from the shins.')),
exercise('leg-press','Жим ногами','Leg press','quadriceps','machine','kneeDominant','quadriceps glutes','adductors',[8,12],180,5,'machine','belt-squat',loc('Притисніть таз до спинки. Зігніть коліна у комфортній амплітуді й відштовхніть платформу всією стопою.','Keep the pelvis against the pad. Bend the knees through a comfortable range and drive the platform away through the whole foot.'),knees,true),
exercise('hip-thrust','Сідничний міст зі штангою','Barbell hip thrust','glutes','barbell','hinge','glutes','hamstrings adductors',[8,10],180,2.5,'barbell','bridge rdl',loc('Спирайтеся лопатками на лаву. Через стопи підніміть таз до прямої лінії від плечей до колін.','Support the shoulder blades on the bench. Drive through the feet and lift the hips until shoulders, hips and knees align.'),arch),
exercise('lying-curl','Згинання ніг лежачи','Lying leg curl','hamstrings','machine','isolation','hamstrings','calves',[10,12],120,2.5,'machine','seated-curl',loc('Вирівняйте коліна з віссю тренажера. Притисніть таз до лави й наблизьте п’яти до сідниць.','Align knees with the machine pivot. Keep hips on the pad and draw the heels towards the glutes.'),arch),
exercise('standing-calf','Підйом на носки стоячи','Standing calf raise','calves','machine','isolation','calves','',[10,15],90,2.5,'machine','seated-calf db-calf-raise',loc('Поставте передню частину стоп на платформу. Опустіть п’яти й підійміться на носки з короткою паузою.','Place the balls of your feet on the platform. Lower the heels, then rise onto the toes and pause.'),loc('Пружинення у нижній точці.','Bouncing from the bottom.')),
exercise('crunch','Скручування на блоці','Cable crunch','abs','cable','core','abs','obliques',[10,15],90,2.5,'machine','rollout',loc('Станьте на коліна біля верхнього блока. Утримуйте канат біля скронь і наближайте ребра до таза.','Kneel at a high pulley. Hold the rope near the temples and bring the rib cage towards the pelvis.'),loc('Тяга каната руками.','Pulling the rope with the arms.')),
exercise('paused-bench','Жим лежачи з паузою','Paused bench press','chest','barbell','horizontalPush','chestMiddle chestLower','deltoidAnterior triceps',[6,8],180,2.5,'barbell','bench incline-db',loc('Підконтрольно опустіть гриф до грудей. Збережіть напруження під час короткої паузи, потім витисніть вгору.','Lower the bar to the chest. Hold tension through a brief pause, then press upwards.'),rush),
exercise('pulldown','Тяга верхнього блока нейтральним хватом','Neutral-grip lat pulldown','back','cable','verticalPull','lats','biceps trapezius',[8,12],150,2.5,'machine','pullup straight-arm-pulldown',loc('Сядьте під упори й візьміть паралельні руків’я. Потягніть лікті вниз, ведучи руків’я до верхньої частини грудей.','Sit under the thigh restraints and grip the parallel handles. Drive elbows down to bring the handles to the upper chest.'),swing),
exercise('cable-row','Тяга горизонтального блока','Seated cable row','back','cable','horizontalPull','lats rhomboids','biceps deltoidPosterior',[10,12],120,2.5,'machine','row-supported',loc('Сядьте з опорою стоп та нейтральною спиною. Потягніть руків’я до нижніх ребер і плавно поверніть.','Brace the feet and sit with a neutral spine. Draw the handle towards the lower ribs, then return smoothly.'),swing),
exercise('fly','Зведення рук на блоках','Cable chest fly','chest','cable','isolation','chestMiddle','deltoidAnterior',[12,15],90,2.5,'machine','incline-db',loc('Станьте між блоками. Зберігайте легкий згин ліктів і зведіть руки по дузі перед грудьми.','Stand between the pulleys. Keep a slight elbow bend and sweep the handles together in front of the chest.'),loc('Перетворення зведення на жим.','Turning the fly into a press.')),
exercise('lateral-cable','Відведення руки на блоці','Cable lateral raise','shoulders','cable','isolation','deltoidLateral','supraspinatus trapezius',[12,20],90,1.25,'machine','lateral-db',loc('Станьте боком до нижнього блока. Відведіть дальню руку вбік до рівня плеча, зберігаючи лікоть м’яким.','Stand side-on to a low pulley. Raise the far arm out to shoulder level with a soft elbow.'),swing),
exercise('reverse-fly','Зворотне розведення у тренажері','Reverse pec deck','shoulders','machine','isolation','deltoidPosterior','rhomboids trapezius',[12,20],90,2.5,'machine','row-supported',loc('Сядьте обличчям до опори. Розведіть руків’я в сторони на рівні плечей без ривка.','Sit facing the pad. Sweep the handles out at shoulder level without jerking.'),loc('Піднімання плечей до вух.','Shrugging the shoulders towards the ears.')),
exercise('incline-curl','Згинання рук на похилій лаві','Incline dumbbell curl','biceps','dumbbells','isolation','biceps','forearms',[10,12],90,1,'per-dumbbell','ez-curl',loc('Обіпріться на похилу спинку та опустіть руки. Зігніть лікті, тримаючи плечі нерухомими.','Rest against an incline bench, arms hanging down. Curl the dumbbells with the upper arms still.'),elbows),
exercise('overhead-triceps','Розгинання рук над головою на блоці','Overhead cable triceps extension','triceps','cable','isolation','triceps','',[10,15],90,2.5,'machine','pushdown lying-ez-extension',loc('Станьте спиною до блока й тримайте канат за головою. Випряміть лікті, не змінюючи положення плечей.','Face away from the pulley with the rope behind the head. Extend the elbows with the upper arms steady.'),arch),
exercise('rdl','Румунська тяга','Romanian deadlift','hamstrings','barbell','hinge','hamstrings glutes','spinalErectors forearms',[8,10],180,2.5,'barbell','deadlift hip-thrust db-rdl',loc('Трохи зігніть коліна та відведіть таз назад. Ковзайте грифом уздовж стегон до відчуття натягу, потім випростайтеся.','Soften the knees and send the hips back. Slide the bar close to the thighs until the hamstrings lengthen, then stand.'),loc('Надмірне згинання колін.','Bending the knees deeply.')),
exercise('belt-squat','Присідання з поясом','Belt squat','quadriceps','machine','kneeDominant','quadriceps glutes','adductors',[10,12],180,5,'machine','leg-press',loc('Закріпіть пояс на стегнах. Сідайте між стопами у комфортній амплітуді, потім випростайте ноги.','Fasten the belt around the hips. Sit down between the feet through a comfortable range, then stand.'),knees,true),
exercise('seated-curl','Згинання ніг сидячи','Seated leg curl','hamstrings','machine','isolation','hamstrings','calves',[10,15],120,2.5,'machine','lying-curl',loc('Зафіксуйте стегна під упором. Зігніть коліна, протягуючи валик під сидіння.','Secure the thighs under the support. Bend the knees and draw the roller under the seat.'),rush),
exercise('leg-extension','Розгинання ніг сидячи','Leg extension','quadriceps','machine','isolation','quadriceps','',[12,15],120,2.5,'machine','leg-press',loc('Сумістіть коліно з віссю обертання. Випряміть ноги у комфортному діапазоні й плавно опустіть валик.','Align the knee with the pivot. Straighten the legs through a comfortable range and lower the roller smoothly.'),rush,true),
exercise('seated-calf','Підйом на носки сидячи','Seated calf raise','calves','machine','isolation','calves','',[12,20],90,2.5,'machine','standing-calf',loc('Розташуйте упор на стегнах біля колін. Опустіть п’яти, потім підніміть їх якомога вище з контролем.','Position the pad on the thighs near the knees. Lower the heels, then lift them high with control.'),rush),
exercise('shoulder-press','Жим гантелей сидячи','Seated dumbbell shoulder press','shoulders','dumbbells','verticalPush','deltoidAnterior deltoidLateral','triceps',[8,12],150,2,'per-dumbbell','incline-db overhead-press',loc('Обіпріться на спинку лави. Від рівня плечей тисніть гантелі вгору, утримуючи ребра над тазом.','Sit against the backrest. Press the dumbbells up from shoulder height with ribs stacked above the pelvis.'),arch),
exercise('leg-raise','Підйом ніг у висі','Hanging leg raise','abs','pullupBar','core','abs hipFlexors','obliques forearms',[10,15],90,0,'bodyweight','crunch knee-raise',loc('З контрольованого вису підніміть ноги перед собою, підкрутіть таз і повільно опустіть ноги.','From a controlled hang, raise the legs in front, curl the pelvis upwards and lower slowly.'),swing),
exercise('rollout','Викочування колеса','Ab wheel rollout','abs','wheel','core','abs','obliques lats',[8,12],90,0,'bodyweight','crunch',loc('Станьте на коліна й напружте прес. Викотіть колесо вперед до межі контролю таза й поверніться.','Kneel and brace the abdomen. Roll the wheel forwards as far as pelvic control allows, then return.'),arch),
exercise('bridge','Сідничний міст на підлозі','Floor glute bridge','glutes','bodyweight','hinge','glutes','hamstrings',[10,15],90,0,'bodyweight','hip-thrust',loc('Ляжте на спину, стопи біля таза. Натисніть стопами у підлогу й підійміть таз, утримуючи ребра опущеними.','Lie on your back with feet near the hips. Press through the feet and lift the pelvis while keeping the ribs down.'),arch),
exercise('wrist-curl','Згинання кистей з гантелями','Dumbbell wrist curl','forearms','dumbbells','isolation','forearms','',[12,20],90,1,'per-dumbbell','ez-curl',loc('Обіпріть передпліччя на стегна долонями догори. Зігніть зап’ястки й повільно опустіть гантелі.','Support forearms on the thighs with palms up. Flex the wrists and lower the dumbbells gently.'),rush),
exercise('back-extension','Розгинання спини','Back extension','lowerBack','bench','hinge','spinalErectors glutes','hamstrings',[8,12],120,0,'bodyweight','rdl bridge',loc('Розташуйте упор нижче згину стегон. Нахиліться з рівною спиною й поверніться до прямої лінії тулуба та ніг.','Position the pad below the hip crease. Hinge with a neutral spine and return until the torso aligns with the legs.'),arch),
exercise('flat-db-press','Жим гантелей лежачи','Flat dumbbell bench press','chest','dumbbells','horizontalPush',
  'chestMiddle chestLower','deltoidAnterior triceps',[6,12],150,1,'per-dumbbell','bench incline-db',
  loc('Ляжте на горизонтальну лаву й поставте стопи на підлогу. Від рівня грудей витисніть гантелі над плечима та плавно опустіть.',
      'Lie on a flat bench with your feet planted on the floor. Press the dumbbells from beside your chest to above your shoulders, then lower slowly.'),rush),
exercise('push-up','Віджимання від підлоги','Push-up','chest','bodyweight','horizontalPush',
  'chestMiddle','triceps deltoidAnterior abs',[6,15],90,0,'bodyweight','flat-db-press bench',
  loc('Поставте долоні трохи ширше плечей. Тримаючи тіло прямо, опустіть груди між долонями й відтисніться вгору.',
      'Place your hands just outside shoulder width. Keep a straight line from head to heels as you lower your chest between your hands and press up.'),arch),
exercise('barbell-row','Тяга штанги в нахилі','Bent-over barbell row','back','barbell','horizontalPull',
  'lats rhomboids','deltoidPosterior biceps spinalErectors',[6,10],150,2.5,'barbell','row-supported cable-row',
  loc('Відведіть таз назад і зафіксуйте нахил тулуба. Потягніть гриф до нижніх ребер, потім випряміть руки.',
      'Hinge at the hips and hold your torso angle. Draw the bar to your lower ribs, then extend your arms under control.'),swing),
exercise('straight-arm-pulldown','Тяга верхнього блока прямими руками','Straight-arm cable pulldown','back','cable','verticalPull',
  'lats','triceps deltoidPosterior',[10,15],90,2.5,'machine','pulldown',
  loc('Станьте обличчям до верхнього блока й трохи нахиліться. Злегка зігнувши лікті, проведіть руків’я дугою до стегон.',
      'Face a high pulley and hinge slightly. Keep a soft, fixed bend in the elbows as you sweep the handle down to your thighs.'),swing),
exercise('db-calf-raise','Підйом на носки з гантелями','Standing dumbbell calf raise','calves','dumbbells','isolation',
  'calves','forearms',[12,20],90,1,'per-dumbbell','standing-calf seated-calf',
  loc('Тримайте гантелі вздовж тіла. Підніміть п’яти, затримайтеся на носках і плавно поверніть п’яти на підлогу.',
      'Stand with a dumbbell at each side. Rise onto the balls of your feet, pause, then lower your heels to the floor.'),rush),
exercise('overhead-press','Жим штанги стоячи','Standing barbell overhead press','shoulders','barbell','verticalPush',
  'deltoidAnterior deltoidLateral','triceps trapezius',[5,8],180,2.5,'barbell','shoulder-press',
  loc('Тримайте гриф біля ключиць, напружте прес. Без поштовху ногами витисніть штангу над головою та поверніть до плечей.',
      'Start with the bar at your collarbones and brace your trunk. Press overhead without leg drive, then lower to the shoulders.'),arch),
exercise('cable-curl','Згинання рук на нижньому блоці','Standing cable curl','biceps','cable','isolation',
  'biceps','forearms',[8,15],90,2.5,'machine','ez-curl incline-curl',
  loc('Станьте перед нижнім блоком і візьміть руків’я долонями догори. Зігніть лікті, не виводячи їх уперед, потім плавно опустіть руків’я.',
      'Face a low pulley with an underhand grip. Curl the handle while keeping your upper arms beside your ribs, then lower slowly.'),elbows),
exercise('lying-ez-extension','Французький жим з EZ-штангою лежачи','Lying EZ-bar triceps extension','triceps','barbell','isolation',
  'triceps','forearms',[8,12],120,2.5,'barbell','overhead-triceps pushdown',
  loc('Ляжте на лаву з EZ-грифом над плечима. Не рухаючи плечима, зігніть лікті та опустіть гриф за маківку. Розігніть руки.',
      'Lie on a bench with the EZ bar above your shoulders. Keep your upper arms steady, bend your elbows to lower the bar just behind your head, then extend.'),elbows),
exercise('db-rdl','Румунська тяга з гантелями','Dumbbell Romanian deadlift','hamstrings','dumbbells','hinge',
  'hamstrings glutes','spinalErectors forearms',[8,12],150,1,'per-dumbbell','rdl hip-thrust',
  loc('Тримайте гантелі біля стегон. Злегка зігніть коліна й відводьте таз назад, ведучи гантелі вздовж ніг. Поверніться у стійку.',
      'Hold the dumbbells close to your thighs. Soften your knees and send your hips back, keeping the weights close to your legs. Stand tall again.'),arch),
exercise('knee-raise','Підйом колін у висі','Hanging knee raise','abs','pullupBar','core',
  'abs hipFlexors','obliques forearms',[8,15],90,0,'bodyweight','leg-raise crunch',
  loc('Почніть зі спокійного вису. Підтягніть зігнуті коліна до тулуба, злегка підкрутіть таз і повільно опустіть ноги.',
      'Start from a still hang. Draw your bent knees toward your torso, curling your pelvis up slightly, then lower without swinging.'),swing)
]
export const byId:Record<string,Exercise> = Object.fromEntries(exercises.map(x=>[x.id,x]))
