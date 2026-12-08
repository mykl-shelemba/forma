// Published sources behind the coaching rules. Shown in the "Why?" sections.
// The app turns these findings into conservative, deterministic rules. It is not medical advice.
export interface Evidence {id:string;citation:string;finding:{uk:string;en:string}}
export const evidence:Record<string,Evidence>={
 volume:{id:'volume',citation:'Schoenfeld BJ, Ogborn D, Krieger JW. J Sports Sci. 2017;35(11):1073–1082.',
  finding:{uk:'Більший тижневий обсяг підходів пов’язаний з більшим приростом м’язів; ≈10+ підходів на м’яз на тиждень дають кращий результат за менший обсяг.',en:'Higher weekly set volume is associated with greater muscle growth; ~10+ sets per muscle per week outperform lower volumes.'}},
 rir:{id:'rir',citation:'Zourdos MC et al. J Strength Cond Res. 2016;30(1):267–275; Helms ER et al. Strength Cond J. 2016;38(4):42–49.',
  finding:{uk:'Шкала повторень у запасі (RIR) достатньо точна для досвідчених атлетів і підходить для авторегуляції навантаження.',en:'Repetitions-in-reserve ratings are reasonably accurate in trained lifters and suitable for autoregulating load.'}},
 failure:{id:'failure',citation:'Refalo MC et al. Sports Med. 2023;53(3):649–665.',
  finding:{uk:'Для гіпертрофії не обов’язково доходити до відмови; підходи близько до відмови (0–3 RIR) дають подібний ріст.',en:'Training to failure is not required for hypertrophy; sets close to failure (~0–3 RIR) produce similar growth.'}},
 protein:{id:'protein',citation:'Morton RW et al. Br J Sports Med. 2018;52(6):376–384.',
  finding:{uk:'Користь білка для приросту м’язової маси виходить на плато близько 1,6 г/кг/день; верхня межа довірчого інтервалу ≈2,2 г/кг.',en:'The benefit of protein for lean-mass gains plateaus around 1.6 g/kg/day; the upper confidence bound is ~2.2 g/kg.'}},
 weightRate:{id:'weightRate',citation:'Garthe I et al. Int J Sport Nutr Exerc Metab. 2011;21(2):97–104.',
  finding:{uk:'Повільніше зниження маси (≈0,7 %/тиждень) краще зберігає м’язову масу та силу, ніж швидке.',en:'Slower weight loss (~0.7%/week) preserved lean mass and strength better than faster loss.'}},
 navy:{id:'navy',citation:'Hodgdon JA, Beckett MB. Naval Health Research Center Report 84-11, 1984.',
  finding:{uk:'Рівняння ВМС США оцінює відсоток жиру за обхватами; похибка становить кілька відсоткових пунктів.',en:'The US Navy equation estimates body fat from circumferences; error is several percentage points.'}},
 waist:{id:'waist',citation:'Ashwell M, Gunn P, Gibson S. Obes Rev. 2012;13(3):275–286.',
  finding:{uk:'Співвідношення талії до зросту понад 0,5 пов’язане з вищим кардіометаболічним ризиком.',en:'A waist-to-height ratio above 0.5 is associated with higher cardiometabolic risk.'}},
 ffmi:{id:'ffmi',citation:'Kouri EM et al. Clin J Sport Med. 1995;5(4):223–228.',
  finding:{uk:'Індекс знежиреної маси (FFMI) допомагає оцінити м’язовий розвиток відносно зросту.',en:'Fat-free mass index (FFMI) describes muscularity relative to height.'}},
 deload:{id:'deload',citation:'Bell L et al. Sports Med Open. 2023;9:87.',
  finding:{uk:'Розвантаження зазвичай зменшує обсяг і/або інтенсивність, коли кілька ознак вказують на накопичену втому.',en:'Deloads typically reduce volume and/or intensity when several indicators point to accumulated fatigue.'}},
 sleep:{id:'sleep',citation:'Watson NF et al. Sleep. 2015;38(6):843–844.',
  finding:{uk:'Дорослим рекомендовано спати щонайменше 7 годин на добу.',en:'Adults are advised to sleep at least 7 hours per night.'}},
 heuristic:{id:'heuristic',citation:'Евристика застосунку / App heuristic',
  finding:{uk:'Консервативне правило застосунку без прямого дослідження: з роками тренувань приріст сповільнюється.',en:'A conservative app rule without a direct study: gains slow down with years of training.'}}
};
