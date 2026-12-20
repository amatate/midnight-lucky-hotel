/** Authored script. Presentation only; no game commands, rewards or random draws. */
export type StoryCopy = readonly [string, string];
export type ActorId = "mio" | "rika" | "suzu" | "akane";
export type StoryChoices = Partial<{ sound: "click" | "bell"; recipe: "annotated" | "original"; signature: "together" | "separate" }>;
export type ChoiceKey = keyof StoryChoices;
export type SceneId = "arrival" | "tasting" | "rival" | "workshop" | "signature" | "clock";
export type StoryNode =
  | { readonly actor: ActorId; readonly text: StoryCopy | ((choices: StoryChoices) => StoryCopy); readonly expression: 0 | 1 | 2 }
  | { readonly choice: ChoiceKey; readonly options: readonly { readonly value: string; readonly text: StoryCopy }[] };
export interface StoryScene { readonly id: SceneId; readonly title: StoryCopy; readonly location: StoryCopy; readonly gate: StoryCopy; readonly nodes: readonly StoryNode[] }
const line = (actor: ActorId, zh: string, en: string, expression: 0 | 1 | 2 = 0): StoryNode => ({ actor, text: [zh, en], expression });
const response = (actor: ActorId, text: (choices: StoryChoices) => StoryCopy, expression: 0 | 1 | 2 = 0): StoryNode => ({ actor, text, expression });
export const STORY_ACTORS = {
  mio: { name: ["澪", "Mio"], role: ["夜班前台 · 23岁", "Night reception · 23"], image: "", frames: [] },
  rika: { name: ["莉卡", "Rika"], role: ["小恶魔维修师 · 19岁", "Imp mechanic · 19"], image: "rika-v1.webp", frames: ["550 70 330 410", "883 70 330 410", "1192 70 330 410"] },
  suzu: { name: ["铃音", "Suzu"], role: ["果园魔女 · 21岁", "Orchard witch · 21"], image: "suzu-v1.webp", frames: ["520 70 350 410", "860 70 350 410", "1190 70 330 410"] },
  akane: { name: ["赤音", "Akane"], role: ["巡回选手 · 22岁", "Touring player · 22"], image: "akane-v1.webp", frames: ["545 70 330 410", "870 70 330 410", "1190 70 330 410"] }
} as const;
export const CHAPTER_ONE: readonly StoryScene[] = [
  { id: "arrival", title: ["不收费的维修", "The repair that costs nothing"], location: ["前台 · 半声钟响", "Reception · half a chime"], gate: ["来前台聊聊即可", "Available at reception"], nodes: [
    line("mio", "客人，先介绍莉卡。她说只来借支笔，结果把我的钟拆开了。", "Dear guest, meet Rika. She came to borrow a pen and took my clock apart instead."),
    line("rika", "只是打开后盖。拆开是另一个收费项目。", "I only opened the back. Taking it apart is a different item on the invoice."),
    line("mio", "所以，请先问客人，再问我的报修单。", "Then ask our guest first. And consult my repair form.", 1),
    line("rika", "……行。客人，我想给夜间试音会留一种声音。拉杆的咔嗒，还是铃铛的叮当？", "…Fine. Guest, I want to keep one sound for our little listening night. The lever's click, or the bell's chime?", 2),
    { choice: "sound", options: [
      { value: "click", text: ["留咔嗒，像机器答应了一声。", "Keep the click. Like the machine saying yes."] },
      { value: "bell", text: ["留叮当，像一小段开场乐。", "Keep the chime. Like a tiny overture."] }
    ] },
    response("rika", c => c.sound === "click"
      ? ["这形容行。写下来——不是保证中奖，是答应认真转。", "That's good. Write it down—not promising a win, just promising to turn properly."]
      : ["听着像夸我手艺。行，这句我收下了——以后嫌吵，可别赖我。", "Sounds like a compliment to my handiwork. I'll take it—but don't blame me if you find it noisy later."], 1),
    line("mio", "我登记成试音邀约。客人有空就来，不用带礼物。莉卡，你也别把扳手包成礼物。", "I'll file the invitation. Come when you have a moment, dear guest. No gifts needed. Rika, that includes gift-wrapped wrenches.", 2)
  ] },
  { id: "tasting", title: ["不是随便拌拌", "Not just tossed together"], location: ["标准房休息点 · 夜宵上桌", "Standard Room break · supper"], gate: ["完成酒店第一回合，输赢都可以", "Finish the first hotel round; any result counts"], nodes: [
    line("suzu", "客人，先说不吃什么。我记口味，不记输赢。", "Tell me what you don't eat first. I keep track of tastes, not wins."),
    line("rika", "这盘是不是把剩下的水果随便拌——", "Is this the leftover fruit just tossed to—"),
    line("suzu", "夜露果园第三号。请把『随便』两个字放回工具箱。", "Dewfall Orchard, Number Three. Please put 'just' back in your toolbox.", 2),
    line("mio", "第三号？你昨天不还说严格照祖传配方吗？", "Number Three? Yesterday you said you followed the old recipe exactly.", 1),
    line("suzu", "我只改了七次。……七处。客人，你觉得新配方该怎么写？", "I only changed it seven times. …Seven things. How should I write this recipe down?", 1),
    { choice: "recipe", options: [
      { value: "annotated", text: ["保留主味，给改过的地方做注记。", "Keep the main flavor, and note what changed."] },
      { value: "original", text: ["新味道就写你的名字。", "Give the new flavor your name."] }
    ] },
    response("suzu", c => c.recipe === "annotated"
      ? ["好，写『旧配方·铃音注』。不是冒充没改过，也不必把从前全部擦掉。", "Then: 'The old recipe, with Suzu's notes.' Neither pretending nothing changed nor erasing the past."]
      : ["那就叫『铃音的夜露果园』。有人不爱吃酸，也不代表它做坏了。", "Then: 'Suzu's Dewfall Orchard.' Someone disliking sourness doesn't mean I made sweetness badly."]),
    line("mio", "配方批注我收好了。试音会的菜单也算定了一半。另一半，请你们先放下扳手和叉子再吵。", "Recipe note filed. That's half the listening-night menu settled. Before you argue over the other half, put down the wrench and the fork.", 2)
  ] },
  { id: "rival", title: ["成绩簿的空白页", "The blank page in the scorebook"], location: ["前台 · 第一张房卡之后", "Reception · your first keycard"], gate: ["向澪交标准房房费、领取房卡", "Pay Mio the Standard Room fee and collect its card"], nodes: [
    line("mio", "客人，房卡手续办妥了。这位是赤音——她在等一个愿意认真聊机器的人。", "Your keycard is sorted, dear guest. This is Akane—waiting for someone who'll talk cabinets with her.", 2),
    line("akane", "比一场？先别紧张，不比钱包。给我讲一个你自己的点子。", "Want a match? Relax, we're not comparing wallets. Tell me one idea of your own."),
    line("mio", "她的成绩簿，八成写着别人的优点。", "Most of her scorebook is a list of other people's good ideas."),
    line("akane", "观察对手也是技术。只是……『我自己的配方』那页还空着。", "Studying opponents is a skill. It's just… the page called 'My own recipe' is still blank.", 1),
    { choice: "signature", options: [
      { value: "together", text: ["一起写，漂亮的配合可以联名。", "Write together. A good combination can have two names."] },
      { value: "separate", text: ["各写一页，再交换挑毛病。", "Write a page each, then swap and critique."] }
    ] },
    response("akane", c => c.signature === "together"
      ? ["成交。借你的点子会写你的名字，不会假装我先想到。", "Deal. If I borrow your idea, your name stays next to it."]
      : ["好！不同意见不能只写『还行』。我今天已经听铃音说过了。", "Good! 'It's okay' is not a critique. Suzu already told me that today."], 2),
    line("mio", "邀约我夹进房卡套了。想先试点子就去工坊。至于谁更厉害——谁肯帮我搬试音会的椅子，我先夸谁。", "The invitation's in your keycard sleeve. Try your ideas in the workshop. As for who's better—whoever helps me move the chairs gets praised first.", 2)
  ] },
  { id: "workshop", title: ["没有标准答案", "No standard answer"], location: ["花园房休息点 · 三本笔记", "Garden break · three notebooks"], gate: ["完成花园房第一回合", "Finish the first Garden Room round"], nodes: [
    response("rika", c => c.sound === "click"
      ? ["那声咔嗒我留下了。其他地方可以换，不用为了怀旧把整台机器封起来。", "I kept the click. The rest can change. You don't have to seal a whole machine up to preserve a memory."]
      : ["那声叮当我留了独立响片。换零件也不用把喜欢的声音丢掉。", "I kept the chime on its own little plate. Changing parts needn't lose the sound you like."]),
    response("suzu", c => c.recipe === "annotated"
      ? ["旧配方的新注记写完了。主味不动，配角可以换。", "The notes on the old recipe are done. Same leading flavor; different supporting cast."]
      : ["新菜单终于签了我的名字。没写『大家都爱吃』，我保证不了那个。", "My name is finally on the menu. Not 'everyone's favorite'—I can't promise that."]),
    line("akane", "我以前看见柠檬就抄柠檬，看见樱桃就抄樱桃。抄完发现，笔记里还是没有我。", "I copied Lemons when I saw Lemons, Cherries when I saw Cherries. Filled the book, and still couldn't find myself in it.", 1),
    line("rika", "铃铛能留下百搭，裂纹可以回收；小教堂还能等一波恶兆。你到底想看哪一下？", "Bells can leave Wilds. Cracks can be salvaged. The chapel stores omens for a burst. Which moment do YOU want to see?", 2),
    line("akane", "我先写我想看见的变化，再选部件。不是别人赢过什么，我就必须照着来。", "I'll write down the change I want to see, then choose parts. Someone winning with something doesn't oblige me to copy it.", 2),
    line("mio", "客人也不用现在换掉喜欢的机器。试音会要收不同的想法，不是统一答案。", "You needn't change a machine you like, dear guest. Our listening night collects different ideas, not one approved answer.")
  ] },
  { id: "signature", title: ["给这一晚署名", "Put your name on this night"], location: ["前台 · 花园房纪念页", "Reception · the Garden keepsake"], gate: ["交花园房房费、领取房卡", "Pay the Garden Room fee and collect its card"], nodes: [
    line("rika", "先问一句：声音、接缝、这块空出来的地方……是你想留下的样子吗？", "Let me ask first. The sound, the joins, the space we left… is this what you wanted to keep?", 1),
    line("suzu", "我的配方名已经写了。这回不擦。", "I've written my recipe's name. This time, I'm not erasing it."),
    response("akane", c => c.signature === "together"
      ? ["这页联名。每个借来的点子旁边，都留着原作者。", "A joint page. Every borrowed idea keeps its author's name."]
      : ["这页各自署名，批注放旁边。不同意，也能一起吃夜宵。", "Separate signatures, notes alongside. We can disagree and still share supper."], 2),
    line("mio", "客人，我来盖章。今晚不是谁把谁改对了，是每个人终于肯写自己的名字。", "I'll stamp it, dear guest. Nobody corrected everybody else tonight. We each found something we could sign.", 2),
    line("rika", "还有你的。别光顾着给我们起名字。", "Your name too. Don't spend all night naming things for us."),
    line("mio", "纪念页不加赔率，也不收保管费。金边我挑的——这句必须记上。", "No better odds, no safekeeping fee. I chose the gold border—that part must go in the record.", 2)
  ] },
  { id: "clock", title: ["午夜没有坏", "Midnight isn't broken"], location: ["景观房电梯前 · 午夜钟", "Panorama lift · the midnight clock"], gate: ["进入景观房", "Enter the Panorama Room"], nodes: [
    line("rika", "齿轮没有坏。我把每一个接缝都查过了。", "The gears aren't broken. I've checked every joint.", 2),
    line("mio", "可它停了这么久。", "But it's been stopped for so long.", 1),
    line("rika", "所以别再让我把它『修好』。先问问，是谁希望这一晚别结束。", "Then stop asking me to 'fix' it. Ask who wanted this night not to end.", 2),
    line("mio", "……客人，下一张便笺我知道该送给谁了。今晚先把你的房间照顾好。", "…Dear guest, I know where the next note should go. Let's take care of your room first.", 1),
    line("suzu", "夜宵还热着。钟不走，面包也会凉。", "Supper's still warm. A stopped clock doesn't stop bread going cold."),
    line("akane", "那就先吃。明天那页，我们留白。", "Then let's eat. Leave tomorrow's page blank.", 2)
  ] }
];
export const SCENE_IDS = CHAPTER_ONE.map(scene => scene.id);
export const CHOICE_VALUES = { sound: ["click", "bell"], recipe: ["annotated", "original"], signature: ["together", "separate"] } as const;
export function keepsakeCopy(choices: StoryChoices): readonly StoryCopy[] {
  return [
    choices.sound === "click" ? ["声音注记 · 认真转动的咔嗒", "Sound · the click of a promise to turn"] : ["声音注记 · 开场的叮当", "Sound · a tiny overture"],
    choices.recipe === "annotated" ? ["配方 · 旧配方·铃音注", "Recipe · the old recipe, with Suzu's notes"] : ["配方 · 铃音的夜露果园", "Recipe · Suzu's Dewfall Orchard"],
    choices.signature === "together" ? ["署名 · 客人与赤音联名", "Signed · our guest and Akane, together"] : ["署名 · 各写一页，交换批注", "Signed · separate pages, shared notes"]
  ];
}
