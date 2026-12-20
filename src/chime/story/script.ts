import { CHAPTER_ONE, CHOICE_VALUES, type ActorId, type SceneId, type StoryChoices, type StoryCopy } from "@/story/chapter-one";

export type Voice = ActorId | "shiori" | "iris" | "celeste" | "guest" | "room";
export type Tag = "scrap" | "vat" | "natural" | "other";
export type PageId = SceneId | "double" | "margin" | "mail" | "contest" | "shift" | "rest" | "chair" | "royal" | "desk" | "epilogue";
export const answers = {
  ...CHOICE_VALUES,
  letter: ["book", "receipt"],
  sleeve: ["ink", "line"],
  greeting: ["help", "ask"],
  ending: ["dawn", "night"]
} as const;
export type Question = keyof typeof answers;
export type Choices = StoryChoices & { [K in Question]?: typeof answers[K][number] };
type Dialogue = {
  actor: Voice; expression: 0 | 1 | 2;
  text: StoryCopy | ((choices: Choices) => StoryCopy);
  cue?: "press" | "clock" | "overture";
};
type Prompt = {choice: Question; options: readonly { value: string; text: StoryCopy }[]};
type Beat = Dialogue | Prompt;
export type Scene = {
  id: PageId; title: StoryCopy; location: StoryCopy; nodes: readonly Beat[];
  /** Two steps per floor. Odd steps are rest stops, even steps are paid cards. */
  step: number;
};
const line = (actor: Voice, zh: string, en: string, expression: 0 | 1 | 2 = 0): Dialogue =>
  ({ actor, text: [zh, en], expression });
const reply = (actor: Voice, text: (choices: Choices) => StoryCopy, expression: 0 | 1 | 2 = 0): Dialogue =>
  ({ actor, text, expression });
const prompt = (choice: Question, first: StoryCopy, second: StoryCopy): Prompt => ({
  choice, options: [{value: answers[choice][0], text: first}, {value: answers[choice][1], text: second}]
});

const legacy = (id: SceneId, step: number): Scene => {
  const { title, location, nodes } = CHAPTER_ONE.find(scene => scene.id === id)!;
  return { id, step, title, location, nodes };
};
// Old v1 responses assumed chapters were always read in order. In this edition
// later pages can be opened directly, without assigning skipped preferences.
const workshop = legacy("workshop", 3);
const signature = legacy("signature", 4);
const standby = (scene: Scene, position: number, choice: keyof StoryChoices, fallback: StoryCopy): Dialogue => {
  const node = scene.nodes[position] as Dialogue;
  return { ...node, text: c => c[choice] && typeof node.text === "function" ? node.text(c) : fallback };
};

const firstAct: readonly Scene[] = [
  legacy("arrival", 0), legacy("tasting", 1),
  { id: "double", step: 2, title: ["多收的一声", "One click too many"], location: ["前台 · 第一张卡", "Reception · your first key"], nodes: [
    line("room", "压片机咔嗒响了两次。澪飞快地用袖口抵住抽屉。", "The press clicks twice. Mio pins the drawer shut with her cuff."),
    line("mio", "客人，先说好，响两声可不代表要收两份房费。我也就是想了想。", "Two clicks don't mean you owe me twice, dear guest. Though the thought did cross my mind.", 2),
    line("rika", "上面这张是你的。下面那张……谁一直把旧卡留在压片机里？", "The one on top is yours. But underneath… Who keeps leaving this old card in the press?", 1),
    line("mio", "那位客人还没来。", "That guest hasn't arrived yet."),
    line("rika", "你怎么知道她今天不来？", "How do you know she's not coming today?", 2),
    line("mio", "……我刚看过排班表。", "…I just checked the shift rota.", 1),
    line("room", "抽屉缝里漏出一线金光。", "A sliver of gold escapes the drawer.")
  ] },
  legacy("rival", 2),
  { ...workshop, nodes: [
    standby(workshop, 0, "sound", ["换零件归换零件，老机芯的声音倒值得留下。", "New parts, sure. But I'll keep the sound of the old clockwork."]),
    standby(workshop, 1, "recipe", ["我也想留点原味。换个配菜，味道就不一样。", "I'll keep the base recipe. A different garnish makes all the difference."]),
    workshop.nodes[2]!,
    line("rika", "铃铛能焊成百搭，空白能拆出零件。还有人故意不拨，等着敲钟。你想看哪一下？", "Weld a bell into a wild? Pry scrap out of a blank? Save the nudge to ring the chapel bell? Which would you stay to watch?", 2),
    ...workshop.nodes.slice(4)
  ] },
  { id: "margin", step: 3, title: ["赤音的第一条批注", "Akane's first margin note"], location: ["花园房 · 账本边角", "Garden · in the margins"], nodes: [
    line("room", "赤音把一张小票压在本子里。纸角卷了起来，她又拿一块没拆封的能量棒压住它。", "Akane tucks a slip into her book. One corner curls up. An unopened energy bar holds it down."),
    line("akane", "这一页我先留着。给个理由？不想解释的话，画个圈也行。", "I'll keep this page. Care to explain? A circle will do, if you'd rather not.", 1),
    line("mio", "客人，笔我借你。她那支写了一晚上，没墨啦。", "Here, dear guest, take my pen. She's been writing all night. Hers is out of ink.", 2)
  ] },
  { ...signature, nodes: [...signature.nodes.slice(0, 2),
    standby(signature, 2, "signature", ["给客人留一栏吧。等哪天想写了，笔就在旁边。", "Leave a column for our guest. The pen will be right there."]),
    ...signature.nodes.slice(3)] },
  legacy("clock", 4)
];

// Only use facts supplied by a settled spin. Neither fruit type nor a sacrificed
// payline can be inferred from a tag alone.
export function dialogueAt(scene: Scene, page: number, tag: Tag): Beat {
  if (scene.id === "margin" && page === 1) {
    if (tag === "scrap") return line("akane", "等等，你把废料也算进去了？笔借我，刚才那句『手滑』我要划掉。", "Wait, you counted the scrap too? Lend me a pen. I'm crossing out ‘lucky fumble.’", 2);
    if (tag === "vat") return line("suzu", "这一盘开桶啦。先别收盘子，桶底那一勺也算这道菜。", "That spin opened the vat. Don’t clear the plates yet. The last spoonful is part of the dish.", 1);
    if (tag === "natural") return line("akane", "我画了三根箭头。你一根也没用。……橡皮也借我。", "I drew three arrows. You didn't need any of them. …Can I borrow your eraser too?", 2);
  }
  return scene.nodes[page]!;
}

const secondAct: readonly Scene[] = [
  { id: "mail", step: 6, title: ["收件人在窗上", "An address in the glass"], location: ["景观房 · 夜邮", "Panorama · night mail"], nodes: [
    line("room", "电梯门一开，掉出一封标着「明早送到」的信。诗织捡起来，领你去看窗玻璃上前台的倒影。", "An envelope slips from the lift: “Deliver tomorrow morning.” Shiori picks it up and points at the front desk reflected in the glass."),
    line("shiori", "收件人写的是「明早第一位睡懒觉的客人」。", "It’s addressed to “the first guest to sleep in tomorrow.”"),
    line("mio", "这哪能投递呀。我们酒店睡懒觉的客人，旺季要排队。", "How do you deliver that? In high season there's a waiting list for a lie-in.", 2),
    line("shiori", "我也这么说。寄信的人让我认笔迹。", "I said that too. The sender told me to look at the handwriting.", 1),
    line("mio", "……我最近的字比这好看多了。", "…My handwriting's much prettier now.", 1),
    line("room", "信封上有一弯月牙，和澪的发夹朝同一边。", "A crescent on the envelope tilts the same way as Mio’s hairpin."),
    prompt("letter", ["把信夹进预约簿。", "Tuck it into the booking ledger."], ["请诗织留下回执。", "Ask Shiori for a receipt."]),
    reply("shiori", c => c.letter === "book"
      ? ["我就知道它有地址。最后一页，靠右。", "I knew it had an address. Last page, on the right."]
      : ["寄出的日子盖在左边。右边这一格，等她睡醒了，我亲自来盖。", "The postmark on the left is the day it was sent. I’ll stamp the right side myself when she wakes up."], 1)
  ] },
  { id: "contest", step: 7, title: ["比赛的另一栏", "The other column"], location: ["云端 · 练习赛", "Skyline · practice"], nodes: [
    line("room", "玻璃上贴着赤音的练习单。『一次漂亮的』和『稳稳当当三次』之间有道橡皮擦痕。", "Akane’s practice sheet hangs on the glass. A smudge runs between “One showstopper” and “Three steady wins.”"),
    line("akane", "这叫改战术。擦什么？上一条也留着。", "It’s called changing tactics. Why erase it? Keep the old plan too.", 2),
    line("guest", "你那本成绩簿，怎么每页右边都空一栏？", "Why leave a blank column on the right of every page?"),
    line("akane", "给对手签名啊。不然二十年后，我就只知道那天赚了多少。", "For my opponents to sign. In twenty years, I'd hate to remember nothing but what I won.", 1),
    line("room", "赤音把笔递给一位穿便服的客人。她没签，只把笔帽咔地扣上。", "Akane offers the pen to a woman in plain clothes. Instead of signing, she snaps the cap on."),
    line("mio", "穿便服那位？伊莉丝小姐。您别跟她提折扣啊，客人。她是老板，会当真的。", "The one in plain clothes? Miss Iris. Careful asking her for a discount, dear guest. She owns this place. She might actually say yes.", 2)
  ] },
  { id: "shift", step: 8, title: ["有人替她值过班吗", "Who covered her shift?"], location: ["云端 · 预约簿", "Skyline · reservations"], nodes: [
    line("room", "房卡背面响起旧广播：「待最后一位预约客人入住……」翻到预约簿最后一行，只有号码：1313。", "An old announcement plays from the back of the card. “Once the last guest checks in…” The last row in the ledger has only a number: 1313."),
    line("guest", "这号码和澪的钥匙牌一样。", "That's the number on Mio’s keyring."),
    line("iris", "开业那天雨很大。我给钟下了一道小咒语。等最后一位客人到齐，再奏终曲。", "It poured on opening night. I put a little spell on the clock. No finale until the very last guest had checked in.", 1),
    line("iris", "它管的是灯和曲子。谁都能走，可她总说，等前台空下来。", "The spell only touches the lights and the music. Anyone can leave. But she keeps saying, “When the desk gets quiet.”", 1),
    line("rika", "修这个钟，我只用一把螺丝刀。你们修这个前台，大概得搬来第二把椅子。", "I could fix that clock with one screwdriver. To fix this desk, I think you'll need a second chair.", 2),
    line("iris", "椅子库房里就有。", "We have chairs in storage.", 1),
    line("rika", "那就更糟了。", "That's worse.", 1)
  ] }
];

const lastAct: readonly Scene[] = [
  { id: "rest", step: 10, title: ["唱针后面的空拍", "A beat of silence"], location: ["留声套房 · 返场", "Gramophone · encore"], nodes: [
    { ...reply("room", c => c.sound === "click"
      ? ["咔嗒。那一转的声音从唱片里传来。瑟蕾丝跟着哼，最后一拍却抬起手。", "Click. Your spin comes back on vinyl. Celeste hums along, then raises her hand on the last beat."]
      : c.sound === "bell"
        ? ["叮当。铃声成了前奏。瑟蕾丝把你录下的那一转哼了一遍，唯独空出最后一拍。", "Ding. A bell opens the track. Celeste hums the spin you recorded but leaves the last beat empty."]
        : ["唱针落下，机芯细响。瑟蕾丝把那一转哼了一遍，唯独空出最后一拍。", "The needle drops to a whirl of gears. Celeste hums the recorded spin but leaves the last beat empty."]), cue: "overture" },
    line("celeste", "每晚唱到这里，台下都会有一个人举手。", "Every night, right at this point, someone in the audience puts up a hand.", 2),
    line("guest", "点歌？", "A request?"),
    line("celeste", "拿着账单，问最后一桌要不要开发票。", "With a bill. To ask the last table if they need a receipt.", 1),
    line("mio", "……那一桌很大方。", "…They tip very well.", 1),
    line("celeste", "我给你留了个空拍，没给发票留。", "I saved that beat for you, sweetheart. Not the receipt."),
    prompt("sleeve", ["交给赤音写封套。", "Let Akane letter the sleeve."], ["自己画一条线。", "Draw a line across the sleeve."]),
    reply("room", c => c.sleeve === "ink"
      ? ["赤音把字写得很小，把右边那栏留给了你。", "Akane writes in tiny letters, leaving the right side for you."]
      : ["一条金线划过空拍。最后一格还亮着。", "A line of gold crosses the rest. The last space holds the light."])
  ] },
  { id: "chair", step: 12, title: ["第二把椅子", "The second chair"], location: ["双星套房 · 交班", "Twin Star · handover"], nodes: [
    line("room", "两道星光交错。柜台后面多了一把椅子，椅脚上还贴着库房的标签。", "Two stars cross. A second chair sits behind reception, the storage tag still on its leg."),
    line("iris", "欢迎光临，我是本店的客人……", "Welcome. I'm a guest at this hotel…", 1),
    line("mio", "您是老板。", "You're the owner."),
    line("iris", "我知道。我只是不太想说「欢迎下次光临」。说完，大家就真走了。", "I know. It’s “We hope you'll come back” that I hate saying. As soon as I say it, people actually go.", 1),
    line("mio", "那你得站在这儿。明天人家回来，总得有人说「又见面啦」。", "Then you’d better stand right here. When they come back tomorrow, someone has to say “There you are again!”", 2),
    line("room", "伊莉丝签下第一张交班单。生效时间：澪亲手交出皇家房卡之后。", "Iris signs her first shift slip. Effective once Mio hands over the Royal key.")
  ] },
  { id: "royal", step: 14, title: ["客人选的两张卡", "The pair you chose"], location: ["皇家套房 · 朝东的窗", "Royal · east window"], nodes: [
    line("mio", "皇家套房，一位。窗子朝东，浴袍有两种。客人，您现在是我今晚最喜欢的那类人了。", "Royal Suite for one. East-facing windows, two kinds of bathrobe. You're my favorite sort of guest now.", 2),
    line("guest", "住得贵的？", "Expensive taste?"),
    line("mio", "会记得带房卡下楼的。……贵的也算。", "The sort who remembers to bring their key downstairs. …Expensive taste doesn't hurt.", 2),
    line("room", "长窗下，七张卡正好排满唱机旁的七个槽位。楼下的灯一盏也没熄。", "Seven keys fit neatly into seven slots beneath the window, beside a gramophone. Downstairs, every light is still on.")
  ] },
  { id: "desk", step: 14, title: ["第十三声", "The thirteenth chime"], location: ["前台里面 · 1313", "Behind the desk · 1313"], nodes: [
    line("room", "第一次，你看见柜台里面的样子。熟悉的拉杆连着压卡机。登记单上写着：1313 · 已付 · 值班人：伊莉丝。", "For the first time you're behind the counter. The lever is attached to a key press. The slip reads: 1313 · PAID · ON DUTY: IRIS."),
    reply("room", c => c.letter === "book"
      ? ["预约簿最后一页，靠右。那封信里是一张早餐单。澪从头发上摘下月牙发夹，夹住信封。", "Last page, on the right. Inside the letter is a breakfast order. Mio clips the envelope shut with her crescent hairpin."]
      : c.letter === "receipt"
        ? ["回执左边的邮戳写着「开业日」，右边还空着。澪从信封里抽出一张早餐单。", "The left postmark reads “Opening day.” The right side is still blank. Mio takes a breakfast order from the envelope."]
        : ["澪摘下工牌。从底下抽出一张折了许多次的早餐单。", "Mio takes off her name badge. Underneath it is a much-folded breakfast order."]),
    line("mio", "我用第一笔工资订的。员工价！那晚太忙，我就把自己的名字挪到最后。下个班又挪了一次。", "My first paycheck bought me a night here. Staff rate! We were so busy, I moved my name to the end. Next shift, I moved it again.", 1),
    prompt("greeting", ["这里我不太熟。", "I'm new on this side."], ["请问，几位？", "How many guests?"]),
    reply("mio", c => c.greeting === "help"
      ? ["客人，我教过您那么多次。这回照着我说过的来。", "Dear guest, how many times have I shown you? Say it just like I did."]
      : ["……我还以为听到这句话，我会立刻说出答案。", "…I thought I'd know exactly what to say when someone asked me."], 1),
    reply("guest", c => c.greeting === "help" ? ["请问，几位？", "How many guests?"] : ["没关系，我们不赶时间。", "Take your time. There's no rush."]),
    line("mio", "一位。靠窗。早餐请晚一点。", "One. By the window. And a late breakfast, please.", 2),
    line("guest", "贵的那种？", "The expensive kind?"),
    { ...line("mio", "当然。钱我都付了。", "Of course. I've already paid for it.", 2), cue: "press" },
    { ...line("room", "十二声钟响。最后一个空拍，澪伸手按了一下桌铃。", "Twelve strokes of midnight. In the beat that follows, Mio reaches out and taps the desk bell."), cue: "clock" },
    line("mio", "原来在这边听，是这个声音啊。", "So that’s how it sounds from this side.", 2)
  ] },
  { id: "epilogue", step: 14, title: ["天亮还是留灯", "Daybreak or lamplight"], location: ["尾声 · 明早", "Coda · tomorrow morning"], nodes: [
    line("iris", "澪已经去睡了。等她醒来，咱们得商量一下。明年的开幕夜，要怎么过？", "Mio’s fast asleep. When she wakes, we have a decision to make. How shall we celebrate next year's opening night?"),
    prompt("ending", ["让大厅见一次日出。", "Let the lobby see the sunrise."], ["把长夜改成轮班夜场。", "Keep a light on. Take turns at the desk."]),
    reply("room", c => c.ending === "dawn"
      ? ["长窗染成杏金色。赤音背着包赶早班车，临走不忘从本子里抽走那块能量棒。", "The windows turn apricot gold. Rushing for the first bus, Akane remembers to retrieve the energy bar from her notebook."]
      : ["一盏绿灯亮着，班表上每个名字旁边都写了下班时间。瑟蕾丝终于唱了她自己挑的安可。", "One green lamp stays on. Every name on the rota has a clock-out time. Celeste finally sings an encore of her choosing."]),
    reply("suzu", c => c.recipe === "annotated"
      ? ["早餐第一道：旧配方，铃音注。……『不许叫醒客人』这句是澪自己加的。", "Breakfast: the old recipe, with my notes. ‘Do not wake the guest’ is Mio’s addition."]
      : c.recipe === "original"
        ? ["早餐第一道：铃音的夜露果园。她点了两份，另一份写着『给客人』。", "Breakfast: Suzu’s Dewfall Orchard. She ordered two. The other one says ‘For our guest.’"]
        : ["早餐在门口。嘘，托盘放下就好。", "Breakfast is at the door. Shh, just set the tray down."]),
    reply("room", c => {
      const stamp = c.letter === "receipt";
      const zh = stamp ? "澪睡醒了。诗织在回执右边盖下「明早」。" : "";
      const en = stamp ? "Mio wakes. Shiori stamps “Tomorrow morning” on the right. " : "";
      return c.ending === "dawn"
        ? [zh + "澪留了张歪歪扭扭的字条：「客人，能替我把门上的『请勿打扰』翻正吗？谢啦。」", en + "Mio left a crooked note. “Dear guest, could you turn my DO NOT DISTURB sign the right way round? Thanks!”"]
        : [zh + "伊莉丝捧着两只杯子：「前台这边，咖啡算员工价吗？」澪带着没拆的早餐回来交接班。", en + "Iris, two cups in hand, asks, “Is coffee staff price on this side?” Mio comes back for the handover with breakfast still wrapped."];
    })
  ] }
];
export const scenes: readonly Scene[] = [...firstAct, ...secondAct, ...lastAct];
export function sceneById(id: PageId): Scene {
  return scenes.find(item => item.id === id)!;
}
