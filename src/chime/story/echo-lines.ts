import type { T } from "../copy";
import type { Voice } from "./script";

type Need = "held" | "spent";
type Moment = "invite" | "matched" | "farewell";
type Line = { actor: Voice; expression: 0 | 1 | 2; text: string };
type Cue = readonly [expression: Line["expression"], zh: string, en: string];
type Scene = { actor: Voice } & Record<Need, Record<Moment, Cue>>;

// The cue describes the reply upstairs, not the action on the key from below.
// The two slips tell us nothing about prior story choices or the first payout.
const scenes: readonly Scene[] = [
  { // 标准房 → 花园房 · 试味勺
    actor: "suzu",
    spent: {
      invite: [0, "楼下那盘你留了原味。正好，我袖子里藏着一把澪不许我带进花园的小勺。",
        "You kept the first one plain. Good. I smuggled my little spoon past Mio."],
      matched: [2, "这一下好！先尝原味，再拌一勺。瞧，同一口锅也能有两道招牌菜。",
        "There! Plain first, then one stir. Two house specials out of one pot."],
      farewell: [1, "小勺我收起来了。原味那一页，你别看它字那么少，我改过七次呢。",
        "Spoon away. That plain recipe looks short. It took me seven drafts."]
    },
    held: {
      invite: [2, "楼下那盘你亲手调过味。轮到我，我想尝尝花园里刚摘下来的那一口。",
        "You seasoned the first helping yourself. I want a taste straight off the branch."],
      matched: [0, "这回没添一味，反而尝得出上回那一勺的好。两张都夹进我的配方本吧。",
        "Nothing added. Now I can taste what that first spoonful did. Both slips belong in my cookbook."],
      farewell: [1, "楼下那一味我记住了。天晚了，花园里的果子就让它们睡在枝头吧。",
        "I remember that seasoning. It’s late. Let the fruit sleep on the branches."]
    }
  },
  { // 花园房 → 景观房 · 信封的背面
    actor: "shiori",
    spent: {
      invite: [0, "你从花园捎来的那张，一笔也没添。我倒想看看，你亲笔回信是什么样子。",
        "Not a stroke added to the Garden slip. I wonder what your reply looks like in ink."],
      matched: [2, "认出来了，这一下是你的笔迹。两张纸叠在窗上，刚好透出前台那盏灯。",
        "There’s your handwriting. Hold both slips to the window. See the light at reception?"],
      farewell: [0, "回信那一面还白着。你看，隔着这层纸，前台的灯就不那么晃眼了。",
        "The reply side is blank. See how the paper softens the light from the desk?"]
    },
    held: {
      invite: [0, "花园寄来的小票上有你的手迹。我喜欢把这样的信翻过来，朝窗外看。",
        "Your hand’s on the Garden slip. I like turning letters over and holding them to the light."],
      matched: [2, "这面没添一笔。真好，贴到窗上一照，上一张的笔迹便透过来了。",
        "Not a stroke added. Perfect. Against the window, your writing shows right through."],
      farewell: [1, "没等到回音也不要紧。我送过好多信，最舍不得折的总是手写的那面。",
        "No reply? That’s all right. I always hate folding the handwritten side of a letter."]
    }
  },
  { // 景观房 → 云端套房 · 右边那栏
    actor: "akane",
    spent: {
      invite: [2, "楼下那张，你让轮子自己停稳。我在右栏画了只手，猜猜它这回会干什么？",
        "You let the first one stand. I drew a hand in the margin. What’s it going to do?"],
      matched: [2, "哈，终于逮到你出手了！两张并排一贴，二十年后我也认得出这个对手。",
        "Ha! Caught you making a move. With these side by side I’ll know my rival in twenty years."],
      farewell: [1, "那只手就让它歇着吧。右边这栏我不拿分数填，画个对手的侧脸挺好。",
        "Let the hand rest. I’d rather sketch my rival’s profile than fill this column with scores."]
    },
    held: {
      invite: [0, "你在楼下出手那一下，我画了三遍。现在倒想看看你把手揣进口袋的样子。",
        "I sketched that move three times. Now I want to see you with your hands in your pockets."],
      matched: [2, "手真揣起来了？这张我得画个大圈，不然谁看得出你这回一根手指也没动！",
        "Hands in pockets after all? I’ll circle this one so they know you didn’t lift a finger!"],
      farewell: [1, "没凑成一对。那我就把楼下那招画大点，反正这本子又不拿去交卷。",
        "No pair. More room to sketch your first move, then. Nobody’s grading this notebook."]
    }
  },
  { // 云端套房 → 留声套房 · 空出来的拍子
    actor: "celeste",
    spent: {
      invite: [0, "楼下那一拍，你让机器自己唱完了。亲爱的，我想听听你插进来的那一声。",
        "You let the machine sing that whole phrase. Darling, I’d love to hear you cut in."],
      matched: [2, "就是这里。你一出声，我正好换口气。两个人唱歌，就这点最讨我喜欢。",
        "Right there. You came in just as I needed a breath. My favorite part of singing duets."],
      farewell: [0, "今晚就唱到这里。你听，机器的尾音拖得那么长，够我慢慢喝口水了。",
        "That’s enough for tonight. Hear that long final note? Time for a nice slow sip."]
    },
    held: {
      invite: [1, "上一拍你抢在我前头开口了。别道歉，亲爱的，我喜欢有人替我起调。",
        "You came in ahead of me. Don’t apologize, darling. I like someone else setting the key."],
      matched: [2, "这拍你让给了机器。我跟着哼，才发现开头那一下把我的调子都带跑了。",
        "You gave this beat to the machine. Now I’m humming in the key you picked."],
      farewell: [0, "第二句没唱成，第一句我倒会哼了。明早在车上，我就拿它配窗外的景色。",
        "No second line. I know the first by heart. I’ll hum it to the passing scenery tomorrow."]
    }
  },
  { // 留声套房 → 双星套房 · 椅脚
    actor: "iris",
    spent: {
      invite: [1, "楼下那张，你让它停在原处。我也想过，椅子摆好了，最好谁都别动。",
        "You left that one as it was. I used to wish everyone would stay put once I’d set out the chairs."],
      matched: [0, "原来挪一下也好。两张小票摆在一起，我忽然知道第二把椅子往哪儿放了。",
        "A little shift can be good. Looking at these two slips, I know where the other chair goes."],
      farewell: [1, "今晚少一张也好。我想坐在这儿，听听大家走过走廊时各自的脚步声。",
        "One slip is enough. I’d like to sit here and learn everyone’s footsteps in the hall."]
    },
    held: {
      invite: [0, "你在楼下动手的声音，像把椅子拖近了一点。我很喜欢那种有人要坐下的动静。",
        "Your move sounded like a chair scraping closer. I love the sound of someone settling in."],
      matched: [2, "这张你没动。两拍挨着听，像有人拉开椅子，真的在我身边坐了下来。",
        "You let this one stand. Together they sound like someone pulling up a chair and staying."],
      farewell: [1, "没听见下一拍。也好，椅子就摆在这儿吧。空着的时候，我自己也能坐。",
        "No answering beat. I’ll leave the chair here. When it’s empty, I can sit in it myself."]
    }
  },
  { // 双星套房 → 长夜皇家套房 · 柜台这边
    actor: "mio",
    spent: {
      invite: [2, "客人，双星那张您留了原样。到了顶楼，容我奢侈一回，点一段您的独奏？",
        "Dear guest, you left that one untouched. Up here, may I splurge on a solo from you?"],
      matched: [2, "客人，这一下值两道金边！两张票借我并排摆摆，我想坐到您那边听。",
        "Dear guest, that deserved double gilt! Set the slips together. I want to hear them from your side."],
      farewell: [0, "客人，今晚就收在这里。那道金边您可得摸摸，我挑了好久才舍得用。",
        "Let’s end here, dear guest. Feel that gilt edge. It took ages to talk myself into buying it."]
    },
    held: {
      invite: [2, "客人，楼下那一手好大的派头。您要是肯歇歇手，正好替我试试顶楼的扶手椅。",
        "Quite the flourish, dear guest. Care to rest those hands and try the Royal armchair for me?"],
      matched: [1, "客人，您歇着手，机器倒接上了。我忽然也想听别人对我说一声『欢迎光临』。",
        "You let the machine answer, dear guest. I’d like to hear someone say “Welcome” to me too."],
      farewell: [0, "客人，就到这里吧。您那张小票我想多看一眼，站在柜台外面看的那种。",
        "That’s enough, dear guest. One last look at your slip, if I may. From your side of the desk."]
    }
  }
];

export function echoLine(toRoom: number, need: Need, moment: Moment, t: T): Line {
  const scene = scenes[toRoom - 1];
  if (!scene) throw new RangeError("A duet needs a destination room from 1 to 6.");
  const [expression, zh, en] = scene[need][moment];
  return { actor: scene.actor, expression, text: t(zh, en) };
}
