// Which body areas an exercise loads, used for the physical-limitation check-in.
// Qualitative and conservative: "may stress", not a clinical claim. Knees use the catalog's
// kneeSensitive flag; other areas come from this table, or from the movement pattern for custom exercises.
import type {Exercise} from './catalog';

export type Area='knee'|'lower-back'|'shoulder'|'elbow'|'wrist'|'hip';
export const areaOf=(limitation:string):Area=>(limitation.startsWith('knee')?'knee':limitation) as Area;

const table:Record<string,Area[]>={
 'flat-db-press':['shoulder','elbow','wrist'],'push-up':['shoulder','elbow','wrist'],'barbell-row':['lower-back','hip','elbow','wrist'],
 'straight-arm-pulldown':['shoulder'],'db-calf-raise':['wrist'],'overhead-press':['shoulder','elbow','wrist','lower-back'],
 'cable-curl':['elbow','wrist'],'lying-ez-extension':['elbow','shoulder','wrist'],'db-rdl':['lower-back','hip','wrist'],'knee-raise':['shoulder','hip','lower-back','wrist'],
 bench:['shoulder','elbow','wrist'],'paused-bench':['shoulder','elbow','wrist'],'incline-db':['shoulder','wrist'],'shoulder-press':['shoulder','elbow','wrist'],
 pullup:['shoulder','elbow'],pulldown:['shoulder','elbow'],'row-supported':['elbow'],'cable-row':['lower-back','elbow'],
 'lateral-db':['shoulder'],'lateral-cable':['shoulder'],fly:['shoulder'],'reverse-fly':['shoulder'],
 'ez-curl':['elbow','wrist'],'incline-curl':['elbow','shoulder','wrist'],pushdown:['elbow','wrist'],'overhead-triceps':['elbow','shoulder'],'wrist-curl':['wrist'],
 deadlift:['lower-back','hip','wrist'],rdl:['lower-back','hip'],'hip-thrust':['hip'],bridge:['hip'],
 'leg-press':['hip','lower-back'],'belt-squat':['hip'],'leg-extension':[],'lying-curl':[],'seated-curl':[],
 'standing-calf':['lower-back'],'seated-calf':[],crunch:['lower-back'],'leg-raise':['lower-back','hip','shoulder','wrist'],rollout:['lower-back','shoulder','wrist']
};
const byMovement:Record<string,Area[]>={horizontalPush:['shoulder','wrist'],verticalPush:['shoulder','elbow'],horizontalPull:['elbow'],verticalPull:['shoulder','elbow'],hinge:['lower-back','hip'],kneeDominant:['hip'],core:['lower-back']};
const byGroup:Record<string,Area[]>={biceps:['elbow','wrist'],triceps:['elbow'],forearms:['wrist'],shoulders:['shoulder']};

export function stressedAreas(ex:Pick<Exercise,'id'|'movement'|'group'|'kneeSensitive'>):Area[]{
 const areas=new Set<Area>(table[ex.id]??byMovement[ex.movement]??byGroup[ex.group]??[]);
 if(ex.kneeSensitive)areas.add('knee');
 return [...areas];
}
/** Highest discomfort reported today for any area this exercise loads (0 if none). */
export function exerciseDiscomfort(ex:Pick<Exercise,'id'|'movement'|'group'|'kneeSensitive'>,r:{knee:number;joints?:Partial<Record<string,number>>}){
 return Math.max(0,...stressedAreas(ex).map(a=>a==='knee'?r.knee:r.joints?.[a]??0));
}
