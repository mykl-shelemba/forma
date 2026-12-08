// Sagittal-plane landmarks in a 144 × 144 frame. Frontal movements mirror the
// visible side about the body's centre line. The final index tracks the arrow.
export type Point=[number,number]
type Pose=[Point,Point,Point,Point,Point,Point]
// Shoulder, hip, knee, ankle, elbow, hand
type Scene={poses:[Pose,Pose]; frame?:string; anchor?:Point; front?:boolean; track:0|1|2|3|5; preview?:0|1; pairedGrip?:boolean; kit?:'ez'|'bar'|'db'|'wheel'|'pad'|'belt'|'barhip'|'sled'|'single'}
const standing:Pose=[[67,49],[65,80],[68,102],[65,126],[68,66],[71,82]]
const seated:Pose=[[57,48],[58,84],[85,87],[84,122],[58,66],[62,84]]
const supine:Pose=[[39,84],[72,85],[92,93],[91,126],[54,95],[54,75]]
const hanging:Pose=[[70,51],[69,82],[66,104],[69,124],[67,33],[64,16]]
const bench='M16 91H81V94H16Z M24 95V127H18 M75 95V127H82'
const seat='M47 45L51 89H84 M60 91V129 M49 129H79'
const incline='M21 57L65 86H82 M36 70V128 M75 88V128'
function arms(p:Pose,e:Point,w:Point):Pose {return [p[0],p[1],p[2],p[3],e,w]}
function legs(p:Pose,k:Point,a:Point):Pose {return [p[0],p[1],k,a,p[4],p[5]]}
function scene(a:Pose,b:Pose,options:Omit<Scene,'poses'>):Scene {return {poses:[a,b],...options}}
const bp=scene(supine,arms(supine,[40,65],[41,47]),{frame:bench,pairedGrip:true,kit:'bar',track:5})
const inc:Pose=[[39,64],[67,81],[89,91],[87,125],[48,77],[48,56]]
const row:Pose=[[75,50],[55,79],[64,102],[42,126],[88,62],[103,72]]
const bent:Pose=[[73,73],[46,89],[74,103],[68,124],[72,91],[72,110]]
const front:Pose=[[78,50],[71,81],[73,105],[74,128],[82,68],[84,85]]
const desk:Pose=[[62,53],[51,83],[83,89],[78,124],[66,75],[85,83]]
export const scenes:Record<string,Scene>={
  bench:bp,'paused-bench':bp,
  'incline-db':scene(inc,arms(inc,[41,45],[44,28]),{frame:incline,kit:'db',track:5}),
  'row-supported':scene(row,arms(row,[59,66],[76,68]),{frame:'M50 83L77 46 M62 66V126 M36 128H84',anchor:[122,76],track:5}),
  'lateral-db':scene(front,arms(front,[95,53],[112,50]),{front:true,kit:'db',track:5}),
  'lateral-cable':scene(front,arms(front,[95,53],[112,50]),{front:true,kit:'single',anchor:[23,114],frame:'M21 39V119H35',track:5}),
  'ez-curl':scene(standing,arms(standing,[68,67],[77,52]),{kit:'ez',track:5}),
  pushdown:scene(arms(standing,[70,67],[85,59]),arms(standing,[70,67],[75,85]),{anchor:[99,20],frame:'M105 128V18H97',track:5}),
  deadlift:scene(bent,standing,{preview:0,kit:'bar',track:5}),
  rdl:scene(standing,[[78,65],[48,80],[66,104],[65,126],[76,84],[72,102]],{kit:'bar',track:1}),
  'leg-press':scene([[37,69],[55,95],[57,66],[80,67],[43,86],[57,89]],[[37,69],[55,95],[79,76],[100,53],[43,86],[57,89]],{frame:'M26 61L51 100H65 M54 103L122 49 M28 108H111',kit:'sled',track:3}),
  'hip-thrust':scene([[39,87],[66,107],[88,93],[88,125],[50,99],[65,103]],[[39,87],[67,86],[90,90],[88,125],[51,95],[65,86]],{frame:'M17 93H44 M20 95V128 M40 95V128',kit:'barhip',track:1}),
  'lying-curl':scene([[43,84],[73,87],[98,90],[124,94],[37,99],[28,91]],[[43,84],[73,87],[98,90],[99,64],[37,99],[28,91]],{frame:'M24 91L73 94L104 96 M32 94V126 M95 98V126',kit:'pad',track:3}),
  'standing-calf':scene([[65,49],[63,81],[65,104],[65,128],[75,59],[82,49]],[[65,43],[63,75],[65,98],[65,122],[75,53],[82,43]],{frame:'M68 130H98 M88 125V41 M68 42H85',track:0}),
  crunch:scene([[72,53],[62,83],[71,110],[44,118],[79,64],[76,49]],[[82,73],[62,83],[71,110],[44,118],[89,85],[88,70]],{frame:'M108 125V17H98',anchor:[99,18],track:0}),
  pullup:scene(hanging,[[69,28],[68,59],[65,81],[68,101],[80,39],[64,16]],{frame:'M42 16H96',kit:'belt',track:0}),
  pulldown:scene(arms(seated,[57,29],[62,13]),arms(seated,[56,64],[66,48]),{frame:'M47 92H77 M58 94V128 M94 128V8H62',anchor:[62,8],track:5}),
  'cable-row':scene([[53,61],[53,92],[78,96],[106,113],[69,70],[85,78]],[[53,61],[53,92],[78,96],[106,113],[44,79],[61,83]],{frame:'M38 99H69 M48 101V128 M104 122L113 103 M121 127V55',anchor:[120,81],track:5}),
  fly:scene(arms(front,[96,53],[108,58]),arms(front,[84,55],[69,58]),{front:true,anchor:[125,44],frame:'M125 127V32 M11 127V32',track:5}),
  'reverse-fly':scene([[78,50],[71,80],[82,93],[82,123],[84,54],[71,55]],[[78,50],[71,80],[82,93],[82,123],[94,52],[108,52]],{front:true,frame:'M54 85H83 M66 88V126 M51 127H89',track:5}),
  'incline-curl':scene([[50,54],[61,84],[84,91],[83,124],[50,73],[51,91]],[[50,54],[61,84],[84,91],[83,124],[50,73],[62,59]],{frame:'M40 43L55 87H79 M54 89V128',kit:'db',track:5}),
  'overhead-triceps':scene(arms(standing,[61,31],[48,42]),arms(standing,[61,31],[58,13]),{frame:'M24 128V37',anchor:[25,102],track:5}),
  'belt-squat':scene(standing,[[65,70],[52,97],[76,101],[65,126],[79,76],[96,74]],{kit:'belt',track:1}),
  'seated-curl':scene(legs(seated,[84,87],[112,88]),legs(seated,[84,87],[77,115]),{frame:seat,kit:'pad',track:3}),
  'leg-extension':scene(legs(seated,[84,87],[79,115]),legs(seated,[84,87],[112,88]),{frame:seat,kit:'pad',track:3}),
  'seated-calf':scene(seated,[[57,48],[58,84],[85,82],[84,117],[58,66],[62,84]],{frame:seat+' M81 126H106 M79 80H92',track:3}),
  'shoulder-press':scene(arms(seated,[72,62],[71,44]),arms(seated,[63,31],[66,13]),{frame:seat,kit:'db',track:5}),
  'leg-raise':scene(hanging,legs(hanging,[89,83],[112,85]),{frame:'M41 16H96',track:3}),
  rollout:scene([[72,78],[49,85],[64,115],[36,119],[78,93],[83,109]],[[91,88],[64,99],[39,115],[16,119],[106,97],[118,109]],{kit:'wheel',track:5}),
  bridge:scene([[30,119],[60,119],[83,101],[98,122],[48,121],[62,122]],[[30,119],[58,102],[82,91],[98,122],[46,122],[62,122]],{track:1}),
  'wrist-curl':scene(desk,arms(desk,[66,75],[82,75]),{frame:seat,kit:'db',track:5}),
  'back-extension':scene([[67,88],[55,60],[42,91],[28,116],[67,99],[73,88]],[[73,33],[55,60],[42,91],[28,116],[78,50],[65,44]],{frame:'M23 119L52 64L62 67 M38 92V125 M18 127H76',track:0}),
  'flat-db-press':scene(supine,arms(supine,[40,65],[41,47]),{frame:bench,kit:'db',track:5}),
  'push-up':scene([[90,108],[62,114],[42,119],[23,126],[74,115],[90,127]],[[90,88],[62,104],[42,115],[23,126],[90,108],[90,127]],{track:0,preview:0}),
  'barbell-row':scene(bent,arms(bent,[49,76],[61,86]),{kit:'bar',track:5}),
  'straight-arm-pulldown':scene([[73,57],[57,83],[65,104],[64,126],[89,48],[103,39]],[[73,57],[57,83],[65,104],[64,126],[74,75],[66,92]],{anchor:[121,15],frame:'M108 128H125V15H120',track:5}),
  'db-calf-raise':scene(front,[[78,45],[71,76],[73,100],[74,124],[82,63],[84,80]],{front:true,kit:'db',track:0}),
  'overhead-press':scene(arms(standing,[81,61],[76,43]),arms(standing,[70,30],[68,12]),{kit:'bar',track:5,preview:0}),
  'cable-curl':scene(standing,arms(standing,[68,67],[80,53]),{anchor:[112,122],frame:'M117 36V126H106',track:5}),
  'lying-ez-extension':scene(arms(supine,[34,65],[18,74]),arms(supine,[34,65],[30,46]),{frame:bench,kit:'ez',track:5}),
  'db-rdl':scene(standing,[[78,65],[48,80],[66,104],[65,126],[76,84],[72,102]],{kit:'db',track:1}),
  'knee-raise':scene(hanging,legs(hanging,[89,76],[84,99]),{frame:'M41 16H96',track:2})
}
