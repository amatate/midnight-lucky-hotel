import { HOTEL_ROOMS, HOTEL_ROOM_TIERS } from "@/content/hotel";
import { roomGoalCopy } from "@/app/room-copy";
import { SERVICE_PRESENTATIONS } from "@/app/player-copy";
import { getLanguage } from "@/i18n/language";

export function GameGuide(): React.JSX.Element {
  const en = getLanguage() === "en", t = (zh: string, english: string) => en ? english : zh;
  return <section className="game-guide" aria-label="游戏介绍与术语">
    <section className="stay-guide"><h2>{t("你的入住旅程", "Your hotel journey")}</h2>
      <p>{t("你是来酒店娱乐的住客。前台澪负责给任务、送强化、收房费和发房卡。短期目标是完成本房任务并付清房费；长期目标是住进最高层的长夜皇家套房。", "You are a guest here for entertainment. Mio at reception gives tasks, delivers upgrades, collects room fees and hands out keycards. Finish the current room's task and pay its fee; your long-term goal is the Royal Midnight Suite.")}</p>
      <p>{t("标准房：带着 ¥100 入住，玩 3 回合，每回合 3 次付费转。结束时钱包至少 ¥150，再向澪交 ¥50 房费、领第一张房卡。达标不自动扣款；任务金额也不是房费。", "Standard Room: start with ¥100, play 3 rounds of 3 paid spins, and finish with at least ¥150. Then pay Mio ¥50 and collect your first keycard. Completing a task does not automatically charge you; its target is not the fee.")}</p>
      <p>{t("以后每间房看本房奖金、单转大奖或达标转数，旧钱包不抵任务；房费则从钱包支付。每房房费只收一次。任务没过保留奖金，可整备、重试或回大堂。重试不重复发已领的中途强化。", "Later tasks track room payouts, one big spin or qualifying spins; old savings do not count. Fees come from your wallet, once per room. An unfinished task keeps its payouts: upgrade, retry, or return to the lounge. Retries do not repeat free rest-stop upgrades.")}</p>
      <p>{t("房卡在「住客手册」跨局收藏，只作纪念。每次新旅程仍从标准房开始。经典机台是独立自由玩法，不收房费；旧存档继续旧规则，不补收房费。旧界面里的「班」就是一回合，「合同」是额外小费委托，不是客房主任务。", "Keycards stay in the Guestbook across runs as keepsakes. Each new journey begins in the Standard Room. Classic cabinets are independent free play with no room fees. Old saves keep their old rules. Older labels use 'shift' for a round and 'contract' for an optional tip task, not the room objective.")}</p>
    </section>
    <p>不知道先选什么？维修间适合边玩边学；厨房靠水果攒大奖；小教堂追幸运7，也能把恶兆换钱；保安室让裂纹变得有用。新局会送对应的起步装备。</p>
    <details><summary>{t("操作说明与旧局规则", "Controls and legacy-run rules")}</summary>
      <ol>
        <li><strong>开局选服务。</strong>维修间帮你重转，厨房卖奖金加成，小教堂提供祈祷，保安室提供踹击。</li>
        <li><strong>拉动，再决定收不收。</strong>停轮后，选重转、锁轮或踹击，再点一列看预览，确认才消耗资源；也可以直接收下。普通夜班3次付费转，每转最多干预一次，免费转不占付费转名额；后续客房有不同转数。</li>
        <li><strong>班末改造机器。</strong>开场前两班结束后各选一次升级；入住前三间客房后，每房前两回合也各选一次。增加想要的图案，或装上会发额外奖金的部件。</li>
      </ol>
      <p>班末余额达到 ¥150，可以结账离开。打完第3班并达标，就能带着原机器去花园房或继续加班。钱不够下注，或第3班结束仍没达标，本局就结束。</p>
      <p>刚开始先围绕一种图案改机器，这就叫“构筑”。拿不准升级选哪张，先查看效果和代价；看说明不花钱，也不会直接选中。</p>
      <p>重转是随机的：虚线只提示可能失去的基础中奖线，不会提前告诉你下一次结果。踹击是确定的：盘面直接预览位移，取消就恢复原图案。基础线变多不等于总奖金一定更高，部件连锁和裂纹仍要另算。</p>
    </details>
    <details><summary>奖金怎么算？为什么中奖不等于净赚？</summary>
      <p>盘面有 5 条支付线：上、中、下三条横线和两条斜线，没有竖线。每条线跨过三个转轮；同符号三连或由百搭补齐才中奖。一笔下注覆盖全部 5 条线。</p>
      <p>普通连线奖金 = 本转下注 × 图案倍率。樱桃 0.6 倍、柠檬 0.9 倍、铃铛 1.5 倍、幸运7 3.5 倍、全百搭 5.5 倍。中几条就加几条；水果沙拉和裂纹三连另看对应部件。</p>
      <p>例：下注 ¥10，中两条柠檬线，奖金是 ¥9 + ¥9 = ¥18。到账18元，但已经下注10元，所以这次转动赚了8元，不是18元。</p>
      <p>如果有 +50% 食物加成，刚才的18元变成27元。这次转动赚17元，但买餐花的钱仍是另一笔支出。看整局净赚，要把餐费、献祭和整备费也扣掉。</p>
      <p>基础中奖、部件奖励会逐项入账。食物放大适用奖金，但不放大过载保护或保险丝救援。点「账本」回看算式，点「完整日志」查操作。旧日志里的“赔付”就是发给你的奖金，不是净赚。</p>
    </details>
    <details><summary>干预点、裂纹、恶兆：用在哪里？</summary>
      <dl>
        <dt>干预点（旧版叫“专注”）</dt><dd>用来重转或祈祷的点数。重转一轮、锁住一轮重转另外两轮、祈祷，都花1点。点数本身不提高中奖率。通常每班2点，维修间3点；下一班补满，没用完的不累积。客房可能限制得更少。</dd>
        <dt>干预／重转／锁轮</dt><dd>每转最多一次，祈祷也算。重转随机换一个停点，不保证更好；锁轮保留一列、重转另外两列，仅维修间每班一次。都不再扣下注，也不额外占付费转名额。</dd>
        <dt>踹击</dt><dd>保安室每班一次，不花钱或干预点。按预览让一轮前进 1 格，留下 1 个永久裂纹；弹簧 L1 / L2 前进 2 / 3 格，仍只加 1 个裂纹。更远不一定更好，先看预览。</dd>
        <dt>裂纹：会让部件停工的坏符号</dt><dd>盘面每个裂纹让一个可受损部件本转停工，优先从最右边开始；空槽不能挡伤。减震飞轮先抵消 1 / 2 个裂纹停工。飞轮、磁铁、保修欺诈免疫裂纹。其他部件下一转重新判定，但永久裂纹直到被清理才消失；磁铁结算中清掉裂纹，也不会恢复本转已停工的部件。</dd>
        <dt>小费</dt><dd>合同完成或放弃一次升级获得 1 枚。花 1 枚重抽三选一，至少换入 1 个不同选项，没新选项不扣费；维修间在班末花 1 枚从一轮移除最多 2 个裂纹；还愿烛台花 1 枚点烛；每段首转前花 3 枚把指定 L1 部件精修至 L2。</dd>
        <dt>躁动</dt><dd>本转总赔付为 0 才积累 1 层，最多 5 层；下次有奖金时，每层追加 0.5 倍下注后清空，可享受食物加成。它是空转补偿，不是踹击能量。</dd>
        <dt>恶兆：需要部件才能兑现</dt><dd>祈祷的目标图案没中线，就攒1层；中了其他图案也照样攒。什一税箱也能增加恶兆。可以装收集器，等幸运7中奖自动兑现；也可装还愿烛台，花小费把最多3层存入下一次奖金。恶兆本身不发钱，没兑现的可带到下一班。</dd>
        <dt>食物／层数／剩余转数</dt><dd>买餐立刻给未来 3 转 +50%，另放一份食物进选定转轮。抽中食物会消耗它，给之后 3 转 +25%，不追补当前转。多层百分比相加：+50% 和 +25% 合计 ×1.75，不是 ×1.5×1.25。每次结算扣一转，免费转也扣；有余次可跨班。</dd>
        <dt>空白／蓄能／免费转</dt><dd>空白没有普通赔付。空白电容只在付费转充能：累计 3 个实体空白（L2 为 2 个）赠一次免费转，每个付费转最多赠一次，只保留不足阈值的余数。免费转不再充能，但仍触发其他部件、按当前下注计奖并消耗食物次数。三重祝福产生的是本班临时空白，下一班或下一段清除，原有永久空白不受影响。</dd>
        <dt>百搭：能补连线，但不是真正的水果</dt><dd>百搭能代替普通三连缺少的图案。例如“樱桃、百搭、樱桃”也算樱桃中奖线。但水果沙拉必须真的有樱桃、柠檬、铃铛；压榨机数樱桃、磁铁数裂纹时，也不把百搭算进去。详细规则中的“实际图案”或旧文案“字面符号”，都是指格子上真正画着的图案。</dd>
      </dl>
    </details>
    <details><summary>水果线：先选一种赚钱方式</summary>
      <p>柠檬追求越变越多，樱桃追求一班内越中越贵，沙拉则要保留三种图案。它们不一定适合混搭。</p>
      <h3>柠檬感染：让转轮上的柠檬越来越多</h3><p>先用柠檬木箱增加柠檬，再装柠檬感染。柠檬连线中奖后，中奖线外的樱桃、铃铛或幸运7会变成柠檬，还可能连出新奖。每转最多发动一次。没有可换的图案、且盘面至少有6颗真正的柠檬时，改发2倍下注的奖金，L2发5倍。变图案和这笔奖金二选一，不会同时拿。</p>
      <h3>樱桃果酱：一班内越中越贵</h3><p>先用樱桃去核器增加樱桃，再搭果酱罐或压榨机。果酱罐：本班第一条樱桃线不加钱，第二条多0.5倍下注，第三条多1倍，最高多3倍；L2翻倍，换班重新攒。压榨机：每转第一次樱桃中奖时，盘面从第3颗真正的樱桃起，每颗多奖0.5倍下注，最多算6颗；L2每颗多奖1倍。</p>
      <h3>水果沙拉：保留混合图案</h3><p>装上水果沙拉后，一条线上凑齐樱桃、柠檬、铃铛就有奖金，顺序不限，百搭不算。沙拉酱还能加奖。想玩沙拉就要留下这三种图案；如果全变成柠檬，沙拉和樱桃部件就没用了。</p>
      <h3>陈酿果桶：把稳定中奖变成一次爆发</h3><p>新局选厨房直接附送；之后也能通过水果构筑获得。付费转只要中了樱桃线、柠檬线或水果沙拉就存 1 格；第三格开桶，加 12 / 18 倍下注。每转只存一次，免费转不存也不开桶。存酿跨班保留，替换部件会清空。两格时可以留餐等下一次开桶；它不能帮助完全中不了水果的机器。</p>
      <p>厨房每段限买一次，但不必第一转就买，可以在任意转动前点餐。四、五转房间可留到后面；加成仍只持续接下来 3 转，免费转也消耗次数。</p>
      <p>小费可优先留 3 枚精修核心，剩菜打包延长食物循环。食物不是必买：没多少中奖能力或买完付不起下一转时，先留下注钱。</p>
    </details>
    <details><summary>小教堂：追幸运7，没中也能攒恶兆</summary>
      <p>{t("小教堂开局带恶兆收集器、2恶兆、2小费，每轮有4个永久幸运7。付费停轮没中7就攒1层；第一条幸运7线消耗全部恶兆，每层额外付1倍下注，L2付2倍。付费转一次兑现至少3层，还送1次免费转；免费转不蓄力、不再赠转。可以攒好后再祈祷，但不保证中奖。", "Chapel starts with Omen Collector, 2 omens, 2 tips and four permanent Sevens per reel. A paid stop with no Seven win stores one omen. The first Seven line spends all omens for 1× bet each, or 2× at L2. Redeem at least three on a paid spin for a bonus spin. Free spins neither charge nor award another spin. You can save prayer for a charged payout, but it never guarantees a win.")}</p>
      <p>先用七之净化增加幸运7，再用三重祝福或殉道者硬币增加连线奖金。祈祷没中目标连线时会攒恶兆，有收集器或烛台才能换成钱。祈祷每班一次，不必第一转就用。</p>
      <p>祈祷花 1 干预点，下一转每轮临时多 2 个目标图案，并非保底中奖；用过就不能停轮后再救。殉道者必须首转前献祭，费用是向上取整的余额 10%，最多本关标准下注的 2 倍；启用后本班幸运7线复制 L1 一次 / L2 两次。</p>
      <p>三重祝福只复制每转第一条幸运7线：L1 复制一次，L2 两次；本班首次触发时，仅给最长轮加 1 个临时空白，两级代价相同，本班不再追加，下一班／下一段清除。多条幸运7线主要靠殉道者放大，不是把总奖金再乘三。空白电容可承接本班付费转中的空白；午夜钟声转百搭辅助命中。没有足够幸运7密度时，先补符号再堆复制器。</p>
      <h3>还愿烛台：花小费，把恶兆换成钱</h3><p>转动前花 1 小费，存入最多 3 恶兆。下一次烛台正常工作时，每层付 2 / 4 倍下注，不要求中7。恶兆和小费立即扣除，已存部分不能再被收集器领取；若因裂纹停工，存量跨转、跨班保留，替换部件则丢失。点烛不占干预，可与祈祷同转使用。要稳拿一笔，还是把小费留给精修，由你决定。</p>
    </details>
    <details><summary>故障线、维修线和信息工具</summary>
      <h3>故障利用：把损伤变成收入</h3><p>{t("保安室开局送废料磁铁，每轮加入1个永久裂纹。先看踹击预览，可以救普通中奖，也可以凑两处裂纹。裂纹被回收后，后面的图案补上，可能再中一条新线。磁铁和保修欺诈免疫裂纹；其他部件仍可能停工，第一次强化可以补减震飞轮。", "Security starts with Scrap Magnet and one permanent Crack per reel. Preview a kick to rescue a normal win or collect two Cracks. Salvage removes them, reveals the symbols behind them and may form a new winning line. Magnet and Warranty Fraud resist Cracks, but other parts still need protection. Your first upgrade can add Shock Absorber.")}</p>
      <p>{t("磁铁每条实际裂纹线付4/6倍下注；没连成线时，也能回收两处实体裂纹，付2/3倍下注，散落回收每转限一次。移除裂纹后重查新奖，已付过的同图案同线不重复付。回收会消耗机器里的裂纹，要靠踹击、人为裂纹或马达补材料；百搭不能代替裂纹。", "The magnet pays 4×/6× bet per actual Crack line. Without a line, it salvages two physical Cracks for 2×/3× bet, once per spin. It then checks the refilled board; the same symbol on an already paid line does not pay twice. Salvage consumes permanent Cracks, so replenish them with kicks, Artificial Crack or the motor. Wilds do not count as Cracks.")}</p>
      <h3>{t("铃铛维修：把中奖留在机器里", "Bell workshop: make wins improve your machine")}</h3><p>{t("维修间开局送午夜钟声，每轮有4个铃铛。保留好的一轮、重转另外两轮，争取铃铛线；每转第一次铃铛中奖会将线上1个铃铛永久变百搭并重查新奖，L2变2个。先用复写纸补铃铛，或升级钟声，再试干预继电器、沙拉和马达。百搭能补普通线，却不能代替沙拉里的真实食材。", "Repair starts with Midnight Bell and four Bells per reel. Hold a good reel and re-spin the other two to chase a Bell line. The first Bell win each spin permanently turns one Bell into a Wild, or two at L2, then checks for new wins. Add Bells with Carbon Copy or upgrade Midnight Bell; later try Intervention Relay, Salad or the motor. Wilds complete ordinary lines but cannot replace Salad ingredients.")}</p>
      <p>减震飞轮让少量裂纹也有用：L1 抵消 1 个裂纹停工，按最多 1 个可见实体裂纹付 2 倍下注；L2 抵消 2 个，按最多 2 个各付 4 倍。自己免疫，不消除裂纹。它能护住其他部件，但停工变少，骗保触发也可能变少；裂纹太多仍要清理。</p>
      <h3>免费工坊与旧版会计工具</h3><p>工坊免费查看每轮图案数量、概率与部件配合，还能用独立种子试转，不消耗正式局资源。旧存档里的会计工具仍保留高级估值功能，但新候选不再提供它们；试机结果不是长期回报率或下一转的保证。</p>
    </details>
    <details><summary>升级、合同、加班和客房目标</summary>
      <dl>
        <dt>部件／L1、L2／转轮改造</dt><dd>5 个工作槽、2 个备用槽；备用不触发，休息时可换装和排序，卸下蓄能部件会清空它的蓄能。重复取得同件升至 L2，包括备用件；替换时有空备用槽就保留旧件，备用也满了才移除。工坊每回合可交换一次同轮两格，不增减图案。</dd>
        <dt>强化／转向／豪赌／协同</dt><dd>三选一参考现在的图案和工作部件，不会因为过去买过某条路线就一直绑定它。转向优先找能接上现有机器的跨路线选择，豪赌来自较广的池子；提示不是强度排行，也不是额外倍率。</dd>
        <dt>这张升级适不适合我？</dt><dd>升级说明会指出：缺什么图案、能帮到哪个部件，以及会不会破坏现有搭配。这些是选卡建议，不是收益保证。先看它怎样触发，再看奖金有多高。</dd>
        <dt>合同</dt><dd>可选支线，完成奖励 1 小费；没完成不额外扣钱。组合合同要求指定符号中奖；纪律合同要求整班不用干预且余额不低于班初；救场合同要求用停轮干预把原本无普通中奖的盘面变成普通中奖。</dd>
        <dt>结账／加班／标准下注</dt><dd>自由加班保留构筑，不增加过关目标；每段标准下注 ×1.25。保守 / 正常 / 激进是标准下注的 0.5 / 1 / 2 倍。餐费 = 标准下注 ×0.75，与当前档位无关，不能切保守档买便宜餐后再切激进。</dd>
      </dl>
      <p>前三间房都是三回合、每回合 3 次付费转；后三间仍是单回合特殊挑战。升房固定下注，旧余额不抵目标。免费转不占次数但计入目标；全部回合打完才判通关，提前达标仍可继续赚。入房不收门票，只检查首回合备付金，餐费另算。</p>
      <p>前三房的前两回合后各有一次免费强化，选好直接进入下一回合。干预点和服务次数恢复；部件、永久改轮和跨回合蓄能保留，餐效按实际转数消耗。中场不因奖金未达标淘汰，但钱不够下注仍会结束。每房每个休息点同一局只送一次，重试不重复领取。</p>
      <dl>
        <dt>本段奖金／本房累计奖金</dt><dd>奖金是毛收入，不扣下注与餐费。前三房累计三个回合的奖金；单回合房只看该回合。钱包包含之前赚的钱，不等于房间进度。</dd>
        <dt>单转最高</dt><dd>只看这一房最高的一转，不能把几转小奖相加凑数。适合集中做出一次大爆发。</dd>
        <dt>达标转数</dt><dd>有几转各自达到指定奖金就记几次，不要求连续。一把大奖也只算一次；免费转可以增加达标机会。</dd>
      </dl>
      <ol className="guide-rooms">{HOTEL_ROOM_TIERS.map((tier) => { const room = HOTEL_ROOMS[tier]; return <li key={tier}>{room.name}：{room.rounds ? `${room.rounds} 回合 × ` : ""}{room.paidSpins} 次付费转，每转 ¥{room.bet}；{room.rounds ? `本房累计奖金 ¥${room.target}` : roomGoalCopy(room.objective, room.target)}，干预点上限 {room.focusCap}。{room.hint}</li>; })}</ol>
      <p>后半程不是只把金额抬高：留声机房考验单转爆发，双星阁考验稳定出奖，长夜套房考验五转总收益。转数增加不延长餐效，也不额外补干预点；仍只在本段开始补满。</p>
      <p>成功获得一次免费升级；失败保留奖金，没有免费通关奖励。每次房间结算还可金币整备一次：三选一购买部件或改造，价格为本房单注的 2 倍，确认才扣费（奉献箱另扣 ¥10）。不买不返小费，重抽仍花 1 小费；下一次房间结算后补货。赚的钱可以补强机器，再原房重试。</p>
      <p>房间挑战和重试不提高自由加班等级。回自由加班前会显示下一转下注，完成三转后仍有免费升级；也可结账留档。余额不足以继续下注仍会结束本局。</p>
    </details>
    <details><summary>RTP、报告、种子与日志怎么看</summary>
      <dl>
        <dt>RTP（回报率）／实际赚了多少</dt><dd>RTP就是“拿回的奖金 ÷ 花掉的下注”。例如下注100元、拿回90元，RTP就是90%。它没扣餐费、献祭等花销；超过100%也不代表一定不会破产，或一定能在规定转数内过关。想知道真正赚了多少，看余额变化。</dd>
        <dt>概率／风险带／95% 区间</dt><dd>图案概率只说明一轮容易抽到什么，不是一整条线的中奖率。会计用简化玩法试转，没有算入你的重转等操作，也没带入当前食物、恶兆和献祭状态；部分班内计数也不会每3转重置。“风险带”是这套简化模拟对风险的粗略判断；“95%区间”表示估算有多不确定，都不是在预测下一转能赚多少。</dd>
        <dt>主要收入／支出／轨迹点</dt><dd>报告按钱从哪里来、花到哪里去分类。感染变出柠檬后连线中奖，这笔钱仍算连线奖金，不代表感染没用。旧报告的“轨迹点”是做过几次估算，0表示还没估算，不是回报率为0。“尚未完成”只是搭配建议，不是必须完成的任务。</dd>
        <dt>连锁／过载保护</dt><dd>一个部件引发另一个效果，就是连锁。每次结算最多处理 100 个效果，超过后停止并付 25 倍下注作为保护；这是防卡死兜底，不是新增 Jackpot 玩法。</dd>
        <dt>种子／存档／完整日志</dt><dd>同规则版本、同起点、同操作才可复现。查看说明不花随机数。日志记录操作、拒绝原因、结果与状态差异；存档在当前浏览器，可导出后跨设备导入。旧规则档案只读保留；支持迁移的检查点可手动创建“按新版续玩”分支，新分支只核验迁移之后的操作，不重新判定旧成绩。</dd>
      </dl>
    </details>
    <details><summary>旧存档为什么和介绍不一样？</summary><p>旧存档按原来的班数和目标继续，可能是5班、¥200，以机台显示为准。新局起步装备不会补发到旧局，也不会重置旧机器。</p></details>
    <details><summary>四位值夜伙伴的服务一览</summary>{Object.entries(SERVICE_PRESENTATIONS).map(([id, service]) =>
      <div key={id}><h3>{service.name}</h3><p>{service.action}</p><p>{service.risk}</p></div>)}</details>
  </section>;
}
