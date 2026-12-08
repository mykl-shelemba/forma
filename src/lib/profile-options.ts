// Fixed choices for profile fields. Stored as stable codes; older free-text values are mapped on load.
type Option={value:string;uk:string;en:string;hint?:{uk:string;en:string}};
export const approaches:Option[]=[
 {value:'powerbuilding',uk:'Пауербілдинг',en:'Powerbuilding',hint:{uk:'Важкі базові вправи на силу + обсяг на гіпертрофію.',en:'Heavy compound lifts for strength plus volume for hypertrophy.'}},
 {value:'powerlifting',uk:'Пауерліфтинг',en:'Powerlifting',hint:{uk:'Максимальна сила в жимі, тязі та присіданні.',en:'Maximal strength in bench, deadlift and squat.'}},
 {value:'bodybuilding',uk:'Бодібілдинг',en:'Bodybuilding',hint:{uk:'Ріст м’язів і пропорції, помірна вага.',en:'Muscle size and proportions with moderate loads.'}},
 {value:'general',uk:'Загальна форма',en:'General fitness',hint:{uk:'Здоров’я, сила й витривалість без спеціалізації.',en:'Health, strength and conditioning without specialisation.'}}
];
export const primaryGoals:Option[]=[
 {value:'strength-hypertrophy',uk:'Сила та м’язова маса',en:'Strength and muscle'},
 {value:'strength',uk:'Сила',en:'Strength'},
 {value:'hypertrophy',uk:'М’язова маса',en:'Muscle size'},
 {value:'health',uk:'Здоров’я та форма',en:'Health and fitness'}
];
/** Secondary goal = what body weight should do. It drives the weight-trend guidance. */
export const bodyGoals:Option[]=[
 {value:'recomposition',uk:'Рекомпозиція — маса стабільна, талія меншає',en:'Recomposition — stable weight, smaller waist'},
 {value:'maintain',uk:'Утримання маси',en:'Maintain weight'},
 {value:'lean-gain',uk:'Повільний набір маси',en:'Slow lean gain'},
 {value:'fat-loss',uk:'Помірне зниження жиру',en:'Moderate fat loss'}
];
export const limitations:Option[]=[
 {value:'knee-left',uk:'Ліве коліно',en:'Left knee'},{value:'knee-right',uk:'Праве коліно',en:'Right knee'},
 {value:'lower-back',uk:'Поперек',en:'Lower back'},{value:'shoulder',uk:'Плече',en:'Shoulder'},
 {value:'elbow',uk:'Лікоть',en:'Elbow'},{value:'wrist',uk:'Кисть / зап’ястя',en:'Hand / wrist'},{value:'hip',uk:'Кульшовий суглоб',en:'Hip'}
];
export const label=(options:Option[],value:string,lang:'uk'|'en')=>options.find(o=>o.value===value)?.[lang]??value;

export function normalizeApproach(text:string){
 if(approaches.some(o=>o.value===text))return text;
 return /powerlift|пауерліфт/i.test(text)?'powerlifting':/body|бодібілд/i.test(text)?'bodybuilding':/general|загальн|fitness/i.test(text)?'general':text.trim()?'powerbuilding':'';
}
export function normalizeGoal(text:string){
 if(primaryGoals.some(o=>o.value===text))return text;
 const s=/сил|strength/i.test(text),h=/гіпертроф|hypertroph|м’яз|muscle|mass|маса/i.test(text);
 return s&&h?'strength-hypertrophy':s?'strength':h?'hypertrophy':text.trim()?'health':'';
}
export function normalizeBodyGoal(text:string){
 if(bodyGoals.some(o=>o.value===text))return text;
 return /рекомпоз|recomp/i.test(text)?'recomposition':/набір|gain|bulk/i.test(text)?'lean-gain':/жир|fat|cut|схуд|loss/i.test(text)?'fat-loss':/утрим|maintain/i.test(text)?'maintain':text.trim()?'recomposition':'';
}
/** Accepts codes ("knee-left,lower-back") or older free text ("Дискомфорт у лівому коліні…"). */
export function parseLimitations(text:string):string[]{
 const codes=(text??'').split(',').map(x=>x.trim()).filter(x=>limitations.some(o=>o.value===x));
 if(codes.length)return codes;
 const found:string[]=[];
 if(/колін|knee/i.test(text??''))found.push(/прав|right/i.test(text)?'knee-right':'knee-left');
 if(/попер|lower back|спин/i.test(text??''))found.push('lower-back');
 if(/плеч|shoulder/i.test(text??''))found.push('shoulder');
 if(/лік|elbow/i.test(text??''))found.push('elbow');
 if(/зап.ястя|кист|wrist|hand/i.test(text??''))found.push('wrist');
 if(/кульш|hip/i.test(text??''))found.push('hip');
 return found;
}
