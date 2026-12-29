import type { KeyCard, Print } from "../campaign";
import type { T } from "../copy";
import { rivetSpots } from "../rivet";
import type { Voice } from "../story/script";
import type { Source } from "../types";

type Inscription = { actor: Voice; expression: 0 | 1 | 2; heading: string; text: string };
type Note = readonly [Voice, Inscription["expression"], string, string, string, string];

// The card contains a single print, not the whole stay. Never infer mission
// credit, a recording, previous choices or a permanent lemon from its result.
const notes = {
  chime: ["mio", 2, "钟声落袋", "The bell pays", "客人，把齿花在 7 上敲钟？这声我可得用两只手接！", "Dear guest, you rang on a 7! I need both hands to catch that much change."],
  chimeSong: ["celeste", 2, "钟声入曲", "Bronze downbeat", "你把齿给了钟，三只轮子都没动。好响的第一拍。", "You spent a notch on the bell. Three still reels, one glorious downbeat."],
  sugarTart: ["suzu", 2, "废料烤点心", "Scrap tart", "保安回收，糖罐一满，点心就出炉。盘子给我，螺丝别给。", "Salvage filled the sugar jar. Tart’s ready! Pass the plate, not the screws."],
  sugar: ["rika", 1, "废料开糖罐", "Sugar salvage", "回收还开了糖罐。谁把我的扳手也裹了层糖？", "That salvage opened the sugar jar. Who glazed my wrench?"],
  watchEcho: ["rika", 2, "补铃与复调", "A bell in stereo", "回收补了铃，重验还多了线。复调针也来分工钱了。", "A bell patch and a new line. Now Second voice wants wages too."],
  watch: ["rika", 0, "空白补铃", "Bell patch", "保安收走废料，修表匠借了空位装铃。只借这一转。", "Security took the scrap. The watchmaker borrowed a blank for a bell. One spin only."],
  rivet: ["rika", 2, "一拆为二", "Two for one", "这道裂纹是铆钉松了。一处空白，拆出两份料。", "See the crack? Loose rivet. I got two scraps out of a single blank."],
  pin: ["rika", 2, "回钉补线", "Re-pin", "你拨走的顶格，我给钉回空白里了。正好补上线，就借这一转！", "I pinned the symbol you nudged off the top into a blank. Finished a line, just for this spin!"],
  splitPin: ["rika", 2, "松钉与回钉", "Split and re-pin", "旧松钉拆出两份料。另一个空位？我把你拨走的图案钉回去，补上了线！", "The loose rivet gave us two scraps. In the other blank I pinned the symbol you nudged off to finish a line!"],
  twinsOpen: ["suzu", 2, "双生枝开桶", "Twin harvest", "厨房添了一格，双生枝又添一格。听，第二勺把盖子顶开了！", "One scoop from the kitchen, one from Twin stem. The second popped the lid!"],
  vatTwins: ["suzu", 2, "开桶再添一格", "A fresh batch", "厨房刚开桶，双生枝又添了一勺。新一桶的头一勺，归你。", "The kitchen opened the vat. Twin stem put the first scoop in the new one."],
  vatTart: ["suzu", 2, "果酱烤点心", "Jam tart", "这一线水果把桶装满了。我趁热烤了个发条点心。", "That fruit line filled the vat. I baked a little clockwork tart while it was hot."],
  vat: ["suzu", 2, "果酱开桶", "Jam uncorked", "水果线添的这一勺刚好开桶。盖子弹得比我还高！", "That fruit line gave me the last scoop. The lid flew right over my head!"],
  echo: ["akane", 2, "复调针", "Second voice", "改过图案，重验才多出的线。看，我给复调针也画了一笔。", "A new line after the symbols changed! One extra pencil stroke for Second voice."],
  pastry: ["suzu", 2, "点心变百搭", "A Wild tart", "拨进来的水果被点心裹住了。这一转，它能当百搭。", "The tart caught the fruit you nudged in. It goes Wild for this spin."],
  hymn: ["rika", 1, "礼拜铃变奏", "Borrowed Wild", "礼拜铃把 7 变成了百搭。只管这一转，没动我的焊枪。", "Chapel bell made a 7 Wild for one spin. My torch never touched it."],
  full: ["rika", 2, "焊满收工费", "Paid in silver", "两处都焊满了。这条铃线不用我动手，工钱照付。", "Two welds already. That bell line paid my fee without a spark."],
  weld: ["rika", 2, "铃线留焊点", "Welded Wild", "顺着铃线找那颗百搭。我把它焊在轮子上了。", "Trace the bell line to the Wild. I welded it right onto the reel."],
  temp: ["rika", 0, "临时焊点", "Spot weld", "你拨进来一颗铃，我点焊成百搭。转完就拆，别拿胶粘。", "I made that bell you nudged in Wild for one spin. No, you can’t glue it down."],
  repair: ["rika", 0, "焊铃", "Bell work", "铃换成了百搭。工单上那行小字是我写的。", "A bell became a Wild. That tiny line on the work order is mine."],
  infection: ["suzu", 1, "柠檬串门", "Zest next door", "柠檬线旁边也冒出一颗柠檬。酸味倒是很会找邻居。", "A lemon sprouted beside the lemon line. Sour little things do like company."],
  dab: ["rika", 2, "借一声铃", "Borrowed chime", "就借水果穿一会儿铜外套。铃一响，外套还我，水果还厨房。", "I lent that fruit a brass jacket. One chime, then the jacket’s mine and the fruit goes back to the kitchen."],
  lacquer: ["rika", 0, "水果上漆", "Brass fruit", "这条线中间的水果刷了黄铜漆。下次转起来，它就是铃了。", "I painted the fruit in the middle of the line. Next spin it’s a bell on the reel."],
  twins: ["suzu", 2, "樱桃双份", "Double cherry", "樱桃线上有双生枝。一勺进桶，再偷添一勺。嘘。", "Twin stem on a cherry line. One scoop for the vat, then one on the sly. Shh."],
  sweet: ["suzu", 0, "废料攒糖", "A pinch of sugar", "回收的废料给糖罐添了一格。糖还不够，手指先拿出来。", "Salvage added a sugar mark. Not full yet. Fingers out, please."],
  cashBlank: ["rika", 2, "没连线也回收", "No line needed", "一条线也没有？没关系，两份废料照样能换钱。", "No line? Fine by me. Two scraps still fetch a price."],
  cash: ["rika", 0, "线外回收", "Scrap on the side", "连线归你算。我只认这两份废料，另付一笔。", "You count the lines. I counted two scraps. Separate pay."],
  rivetMark: ["rika", 1, "拨松铆钉", "Loose rivet", "你这一拨没中基础线，倒把这列的铆钉拨松了。", "No base line from that nudge, but you loosened a rivet on that reel."],
  rivetCash: ["rika", 2, "回收又松钉", "A loose bonus", "没中基础线，废料倒是换了钱。这列还松了颗铆钉。", "No base line, but the scrap sold. And that nudge loosened a rivet."],
  scrap: ["rika", 0, "留一份料", "One scrap", "这一份先搁工具箱里。还差一份才够保安回收。", "One scrap goes in the toolbox. Security needs a pair."],
  chargeWarm: ["suzu", 2, "空盘留两样", "Two for a miss", "基础盘没连线，钟却蓄上了力，杯子也还热。捧好了。", "No base line, but the bell charged and the cup stayed warm. Both hands now."],
  chargeLine: ["akane", 2, "留齿蓄钟", "Saved notch", "你没用齿，既收了线又给钟蓄力。这一笔我得学。", "You kept the notch, took a line and charged the bell. I’m writing that down."],
  charge: ["mio", 0, "空盘蓄钟", "A quiet charge", "客人，基础盘没连线也能给钟蓄力。嘘，还没到敲的那一拍。", "Dear guest, a miss charged the bell. Shh. That wasn’t the ringing beat."],
  warm: ["suzu", 0, "杯底余温", "A warm cup", "你收下没中基础线的原盘。我温了杯子，等下一条线。", "You kept a miss. I warmed the cup for the next base line."],
  hot: ["suzu", 2, "余温到账", "Still warm", "这条基础线赶上了最后一点余温。趁热喝。", "That base line caught the last of the warmth. Drink up."],
  cart: ["suzu", 2, "餐车加菜", "Night cart", "你点的那种线到了。餐车给这盘添了一碟，算我的。", "Just the kind of line you ordered. One extra dish from the night cart, on me."],
  chorus: ["akane", 2, "谢幕灯亮", "Encore", "一转里不止一条线，连谢幕灯也给你加分。笔借我！", "More than one line in a spin. Even Encore gave you a bonus. Pencil, please!"],
  hymnSet: ["rika", 0, "铃线起拍", "Chapel cue", "这条铃线叫醒了礼拜铃。下一转要是见到 7，头一颗就能变百搭。", "A bell line woke the Chapel bell. The first 7 next spin can go Wild."],
  fruit: ["suzu", 0, "果酱添一勺", "Jam by the spoon", "水果线添了一格。别急着掀盖，第三勺才开桶。", "A fruit line added a mark. Leave the lid on till the third scoop."],
  recheck: ["akane", 1, "重验加分", "Second look", "图案一换，重验又加了分。还好我用的是铅笔。", "The symbols changed and the recheck added points. Glad I used pencil."],
  lamp: ["suzu", 0, "斜枝灯亮", "Vine alight", "斜线接上了斜枝灯。那束光，正好够我看清配方。", "Your diagonal lit the vine. Just enough light to read my recipe."],
  many: ["akane", 2, "一票多线", "Lines together", "同一张票上有好几条线。慢点，我一笔只能描一条。", "Several lines on one ticket. Slowly, please. My pencil can only trace one."],
  empty: ["rika", 0, "原盘留白", "A rest", "没拨，也没奖金。你把齿轮歇着的声音也收进来了。", "No nudge, no prize. You caught the sound of the gears at rest."],
  blank: ["rika", 1, "拨过的空拍", "A missed beat", "拨了也没拿到奖金。别擦，齿轮走过的痕迹我认得。", "You nudged and won nothing. Don’t rub it out. I know a gear mark when I see one."],
  standard: ["mio", 2, "前台收条", "Desk receipt", "客人，连线的钱归您。那声叮当，借我当门铃吧？", "Dear guest, the line pays you. May I borrow that little ring for the desk?"],
  garden: ["suzu", 0, "花园描线", "Garden sketch", "我顺着这条线画了根枝。瞧，果园又多了条小路。", "I drew a branch over your line. A new path through the orchard."],
  panorama: ["shiori", 0, "窗上的邮路", "Window route", "顺着这条线，邮差可以从一扇窗走到另一扇。", "A courier could walk this line from one window to the next."],
  skyline: ["akane", 2, "对手的笔记", "Rival’s notes", "这条线我抄下了。别看背面，那是我打算怎么赢你。", "I copied your line. Don’t peek at my notes. That’s how I plan to beat you."],
  gramophone: ["celeste", 0, "唱针走过", "Needle track", "唱针沿着你的线走。我唱到末尾，空一拍给你。", "The needle traces your line. I leave the last beat for you."],
  twin: ["iris", 1, "星图", "A constellation", "我本来只会数星星。看着这条线，倒想亲手把它们连起来。", "I used to count stars. Your line makes me want to join the dots myself."],
  royal: ["mio", 2, "楼上的回音", "Upstairs echo", "客人，这条线隔着这么多层楼，我在前台都听得见！", "Dear guest, I heard that line all the way down at reception!"],
  post: ["shiori", 0, "原盘留白", "A rest", "没拨，也没奖金。你把这点安静寄了出来。我收到了。", "No nudge, no prize. You sent a little silence. It arrived."],
  blankSong: ["celeste", 0, "空拍", "A rest", "没奖金的原盘也值得留。歌唱得再满，总得有一处给人换气。", "No prize, no nudge. I’d keep that rest too. A singer needs a breath."],
} as const satisfies Record<string, Note>;

const byRoom = ["standard", "garden", "panorama", "skyline", "gramophone", "twin", "royal"] as const;

function annotation({ action, effects, lines, payout, grid }: Print, room: number): keyof typeof notes {
  const effect = (source: Source) => effects.find(e => e.source === source);
  const paid = (source: Source) => (effect(source)?.amount ?? 0) > 0;
  const changed = (source: Source) => !!effect(source)?.cells?.length;
  const tartReady = effect("pastry") && !changed("pastry");
  const {pin,split} = rivetSpots({effects,grid});

  if (action === "chime") return room >= 4 ? "chimeSong" : "chime";
  if (pin) return split ? "splitPin" : "pin";
  if (paid("sugar")) return tartReady ? "sugarTart" : "sugar";
  if (changed("watchmaker")) return effect("echo") ? "watchEcho" : "watch";
  if (split) return "rivet";
  if (paid("twins")) return "twinsOpen";
  if (paid("kitchen")) return effect("twins") ? "vatTwins" : tartReady ? "vatTart" : "vat";
  const paint=effect("lacquer")?.cells?.[0];
  if(paint&&grid[paint[0]]?.[paint[1]]==="bell")return "dab";
  if (effect("echo")) return "echo";
  if (effect("recheck") && !effect("base") && !effect("repair")) return "recheck";
  if (changed("pastry")) return "pastry";
  if (changed("hymn")) return "hymn";

  const repair = effect("repair");
  if (repair) {
    if (repair.amount > 0) return "full";
    const cell = repair.cells?.[0], base = effect("base");
    if (!cell || (base && !base.cells?.length)) return "repair";
    return base?.cells?.some(([x,y]) => x === cell[0] && y === cell[1]) ? "weld" : "temp";
  }
  if (effect("infection")) return "infection";
  if (effect("lacquer")) return "lacquer";
  if (effect("twins")) return "twins";
  if (effect("sugar")) return "sweet";
  if (effect("rivet")) return paid("security") ? "rivetCash" : "rivetMark";
  if (paid("security")) return lines.length ? "cash" : "cashBlank";
  if (effect("security")) return "scrap";
  if (effect("chapel")) {
    if (effect("base")) return "chargeLine";
    return effect("warmth") ? "chargeWarm" : "charge";
  }
  if (effect("warmth")) return paid("warmth") ? "hot" : "warm";
  if (effect("supper")) return "cart";
  if (effect("curtain")) return "chorus";
  if (effect("hymn")) return "hymnSet";
  if (effect("kitchen")) return "fruit";
  if (effect("lamp")) return "lamp";
  if (lines.length > 1) return "many";
  if (!payout) {
    if (action !== "keep") return "blank";
    return room >= 4 ? "blankSong" : room >= 2 ? "post" : "empty";
  }
  return byRoom[room] ?? "standard";
}

export function inscription({ spin, room }: KeyCard, t: T): Inscription {
  const [actor, expression, zh, en, text, translation] = notes[annotation(spin, room)];
  const a = spin.action;
  const action = a === "keep" ? t("留原盘", "Held") : a === "chime" ? t("敲钟", "Rang")
    : [t("拨左轮", "Left nudge"), t("拨中轮", "Mid nudge"), t("拨右轮", "Right nudge")][a];
  return { actor, expression, heading: action + " · " + t(zh, en), text: t(text, translation) };
}
