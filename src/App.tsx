/// <reference types="vite/client" />
import { useState, useRef, useEffect, useLayoutEffect, type ReactNode } from "react";
import {
  MessageCircleMore,
  ContactRound,
  ListChecks,
  FolderClosed,
  Bot,
  Settings,
  Search,
  Plus,
  ChevronDown,
  ChevronRight,
  Users,
  Layers,
  Palette,
  ChartNoAxesCombined,
  Code2,
  PanelRight,
  Ellipsis,
  UserRoundPlus,
  UserRoundMinus,
  RotateCcw,
  ArrowUp,
  ArrowDown,
  Paperclip,
  AtSign,
  Smile,
  SendHorizontal,
  Pause,
  Play,
  X,
  Check,
  SlidersHorizontal,
  Menu,
  Crown,
  ArrowDownUp,
  Info,
  SquarePen,
  Trash2,
  CircleCheck,
  Circle,
  FileText,
  AudioLines,
} from "lucide-react";
import gpt from "@lobehub/icons-static-svg/icons/openai.svg";
import claude from "@lobehub/icons-static-svg/icons/claude.svg";
import gemini from "@lobehub/icons-static-svg/icons/gemini-color.svg";
import deep from "@lobehub/icons-static-svg/icons/deepseek-color.svg";
import grok from "@lobehub/icons-static-svg/icons/grok.svg";
import {Portrait,presets} from "./Personas"
import {ProfileEditor, profileText, sampleWithProfile, type Profile} from './Profile'
import {ChannelPanel, Dispatch, RunStatus, listeningLabel, duration, engines, useAgents, type Outcome, type Plan} from './Agents'
import {TeamEditor,type TeamChange} from './TeamEditor'
import {createContext,useContext} from 'react'
import {CirclePause, CircleHelp,Copy, CornerDownLeft, ShieldCheck, Monitor, Flag} from 'lucide-react'
const me='data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="32" fill="#325acb"/><circle cx="32" cy="24" r="12" fill="#d8e7ff"/><path d="M9 59a23 19 0 0 1 46 0" fill="#d8e7ff"/></svg>')
const localIcon="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" rx="12" fill="#087f78"/><g fill="none" stroke="white" stroke-width="2.3"><rect x="8" y="13" width="24" height="18" rx="6"/><path d="M20 8v5M15 19v5m10-5v5"/></g><circle cx="20" cy="8" r="2" fill="white"/></svg>')
const baseNames = ["我", "GPT", "Claude", "Gemini", "DeepSeek", "Grok"],
  images = [me, gpt, claude, gemini, deep, grok, localIcon];
const profilesContext=createContext<Profile[]>([])
const icons = [Layers, Palette, ChartNoAxesCombined, Code2],
  modes = ["顺序发言", "管理员主持", "点名发言", "并行回答"];
type Msg = { plain?:boolean; id: number; text: string; time: string; url?: string; source?:string; usage?:string; runId?:string; elapsed?:number; first?:number; failed?:boolean };
const msg = (id: number, text: string, time = "14:32"): Msg => ({
  ...(id===0?{plain:true}:{}),
  id,
  text,
  time,
});
const start = [
  msg(0, "我们来讨论一下新版官网的首页设计，大家有什么建议？", "14:30"),
  msg(
    1,
    "好的，我们先从三个方向展开讨论：\n**1. 视觉风格**  @Claude  负责整体视觉与设计语言\n**2. 交互体验**  @Gemini  负责交互与动效设计\n**3. 技术实现**  @DeepSeek  评估技术可行性",
    "14:30",
  ),
  msg(
    2,
    "视觉上我建议采用**极简科技风**，以大面积留白搭配蓝色作为品牌主色。首屏突出核心价值，用产品界面作为视觉焦点，减少不必要的装饰。",
    "14:31",
  ),
  msg(
    3,
    "赞同 @Claude 的方向。交互上可以加入轻量的滚动动效，首屏放一个**可交互的产品演示**，让用户直接体验多 AI 协作的过程。",
  ),
];
type Job={name:string;done:boolean;owner:number;result?:string}
type Block={question:string;choices:string[];at:string}
function room(
  name: string,
  icon: number,
  messages: Msg[],
  order = [1, 2, 3, 4],
  direct = 0,
) {
  return {
    name,
    icon,
    messages,
    order,
    direct,
    admin: direct || (order.includes(1)?1:order[0]),
    round: 1,
    mode: direct?0:1,
    casual:false,
    removed:false,
    removedBy:0,
    agent: false,
    uid: crypto.randomUUID(),
    block: null as Block|null,
    queue: [] as number[],
    drill: false,
    review:null as null|{topic:string;options:string[];votes:Record<number,number>},
    goal: "",
    decision: "",
    draft: "",
    limits: [0, 10, 5, 5, 5, 5],
    since: 0,
    paused: false,
    tasks: [] as Job[],
  };
}
const initial = [
  {...room("产品研发群",0,start),goal:"讨论新版官网首页的视觉、交互与技术方案。"},
  room(
    "设计创意组",
    1,
    [msg(2, "这版配色方案已经整理好了", "13:48")],
    [2, 3, 1],
  ),
  room("数据分析组", 2, [msg(4, "上周的数据报告已生成", "11:20")]),
  room("Claude", 0, [msg(2, "我建议先从组件库入手", "10:05")], [2], 2),
  room("前端开发组", 3, [msg(1, "接口已经对接完成", "昨天")]),
  room("Gemini", 0, [msg(3, "图片已经生成好了", "昨天")], [3], 3),
  room("GPT", 0, [msg(1, "好的，没问题！", "周一")], [1], 1),
];
function Avatar({
  id,
  size = 38,
  status = false,
}: {
  id: number;
  size?: number;
  status?: boolean;
}) {
  const profile=useContext(profilesContext)[id];
  const model=profile?.base??id;
  return (
    <span className={"avatar a" + model+(profile?.picture?" custom":"")} style={{ width: size, height: size }}>
      {profile?.portrait?<Portrait id={profile.portrait}/>:<img src={profile?.picture||images[model]} alt={profile?.nick||baseNames[model]} />}
      {status && id===0 && <i />}
    </span>
  );
}
function Toggle({ on, change }: { on: boolean; change: () => void }) {
  return (
    <button
      className={"switch " + (on ? "on" : "")}
      role="switch"
      aria-label="Agent 执行"
      aria-checked={on}
      onClick={change}
    />
  );
}
function rich(text: string) {
  return text.split(/(\*\*.*?\*\*|@[^\s@，。！？、,!?：:；;]+)/g).map((s, i) =>
    s.startsWith("**") ? (
      <b key={i}>{s.slice(2, -2)}</b>
    ) : s.startsWith("@") ? (
      <span key={i} className="blue">
        {s}
      </span>
    ) : (
      s
    ),
  );
}
const sampleReplies=[
  "", "我建议先确定交付目标，再分配任务。", "我可以先整理视觉方案，供大家比较。", "建议用交互原型验证操作流程。", "我会评估实现成本和技术风险。", "建议先比较两种方案的风险。","我会先复核需求和风险。"
]
const now = () => new Date().toTimeString().slice(0, 5);
type Room=typeof initial[number]
const key="qunce.studio.04"
const idleLines=["今天过得怎么样？","这话题我也感兴趣，后来呢？","让我猜猜，是不是还有个小反转？","我先听听大家怎么说。","说到这个，我倒是想到一个问题。","有意思，再讲一点吧。"]
function casualSample(c:Room,id:number,p:Profile){
  const card=presets[(p.preset||0)-1]
  if(card&&p.personality===card.text&&!countFor(c,id))return card.line
  return sampleWithProfile({...p,role:""},idleLines[(id+c.messages.length)%idleLines.length])
}
const countFor=(room:Room,id:number)=>room.messages.slice(room.since).filter(m=>m.id===id&&!m.url&&m.source!=="连接状态").length
const blocked=(room:Room)=>!!room.block||room.paused
const question=(q:string,choices:string[]=[]):Block=>({question:q,choices,at:new Date().toLocaleString("zh-CN",{hour12:false})})
function tick(c:Room,profiles:Profile[]):Room{
  if(c.removed||blocked(c)||!c.queue.length)return c
  const remaining=c.queue.filter(id=>c.order.includes(id)&&countFor(c,id)<c.limits[id])
  const next=remaining.splice(0,c.mode===3&&!c.drill?remaining.length:1)
  const messages=c.messages.concat(next.map(id=>({...msg(id,c.drill?(id===c.admin?"首页是否加入交互演示？我倾向首版先发布静态介绍。":"我建议首版就加入交互演示，方便用户直接体验。两种方案无法兼顾当前工期，请群主决定。"):c.casual?casualSample(c,id,profiles[id]):sampleWithProfile(profiles[id],sampleReplies[profiles[id].base??id]),now()),source:"模拟"})))
  if(c.drill&&!remaining.length)return {...c,queue:[],drill:false,messages,block:question("首页首版采用哪种方案？",["先发布静态介绍","首版加入交互演示"])}
  return {...c,messages,queue:remaining}
}
function loadState():{rooms:Room[];profiles:Profile[];idx:number}{
  try{
    const data=JSON.parse(localStorage.getItem(key)||localStorage.getItem("qunce.studio.03")||localStorage.getItem("qunce.studio.02")||localStorage.getItem("qunce.studio.01")||"null")
    if(data?.rooms?.length&&data.profiles?.length>=baseNames.length){
      const state=data as {rooms:Room[];profiles:Profile[];idx:number}
      // Keep legacy room IDs, drafts, and avatar data when opening a 0.1 workspace.
      for (const c of state.rooms) {
        if(!c.order.includes(c.admin)) c.admin=c.order[0]
        c.agent=false
        c.removed=!!c.removed;c.casual=!!c.casual;c.removedBy=c.removedBy||0
        c.limits=state.profiles.map((_,i)=>c.limits[i]??5)
        c.queue=c.queue.filter(id=>c.order.includes(id))
        for(const task of c.tasks) if(!task.done&&!c.order.includes(task.owner)) task.owner=c.admin
      }
      if(!state.rooms[state.idx]||state.rooms[state.idx].removed)state.idx=state.rooms.findIndex(c=>!c.removed)
      return state
    }
  }catch{}
  return {rooms:initial,profiles:baseNames.map(nick=>({nick,picture:""})),idx:0}
}
const saved=loadState()
export default function App() {
  const [rooms,setRooms]=useState(saved.rooms),
    [profiles,setProfiles]=useState(saved.profiles),
    [idx,setIdx]=useState(saved.idx),
    [tab, setTab] = useState(0),
    [side, setSide] = useState(innerWidth >= 1000),
    [drawer, setDrawer] = useState(false),
    [dialog, setDialog] = useState(""),
    [field, setField] = useState(""),
    [search, setSearch] = useState(""),

    [pop, setPop] = useState(""),
    [person, setPerson] = useState(1),
    [global, setGlobal] = useState(false),
    [owner, setOwner] = useState(1),
    [plan,setPlan]=useState<Plan|null>(null),
    [savingError,setSavingError]=useState(false),
    [bindTo,setBindTo]=useState(""),
    [target,setTarget]=useState(-1),
    [report,setReport]=useState(""),

    [choices,setChoices]=useState(["",""]),
    [notice, setNotice] = useState("");
  const chat = useRef<HTMLDivElement>(null),
    input = useRef<HTMLTextAreaElement>(null),
    file = useRef<HTMLInputElement>(null);
  const names=profiles.map(p=>p.nick)
  // Only hide recognizable footers from older releases. Preserve the original record.
  function messageText(m:Msg){
    if(m.id!==0||m.plain||m.url)return m.text
    const footer=/\n(?:发送给 |允许转交 · )([^\n]+?)(?: · 已附近期聊天)?$/.exec(m.text)
    if(!footer||!footer[1].split(/、| → /).every(n=>names.includes(n)))return m.text
    return m.text.slice(0,footer.index)
  }
  const model=(id:number)=>profiles[id]?.base??id
  const defaults=profiles.map((p,i)=>p.linkId?"本机配对":baseNames[model(i)]||"自定义")
  const agents=useAgents(receiveAnswer)
  const known=profiles.flatMap(p=>p.linkId&&!p.removed?[{id:p.linkId,name:p.nick}]:[])
  const available=profiles.flatMap((p,member)=>member&&!p.removed&&!p.linkId?[{member,name:p.nick}]:[])
  function bind(member:number){
    if(!available.some(x=>x.member===member))return
    const linkId=crypto.randomUUID().replace(/-/g,"")
    setProfiles(old=>old.map((p,i)=>i===member?{...p,linkId}:p))
    agents.pair("pairCopy",linkId)
  }
  useEffect(()=>{
    const added:Profile[]=[]
    const used=new Set(profiles.map(p=>p.nick.toLowerCase()))
    for(const peer of agents.links){
      if(profiles.some(p=>p.linkId===peer.id))continue
      let nick=peer.name
      let i=2
      while(used.has(nick.toLowerCase())){
        const suffix="_"+i++
        nick=peer.name.slice(0,12-suffix.length)+suffix
      }
      used.add(nick.toLowerCase())
      added.push({nick,picture:"",base:6,linkId:peer.id})
    }
    if(added.length){
      setProfiles(old=>old.concat(added))
      setRooms(old=>old.map(c=>({...c,limits:c.limits.concat(added.map(()=>5))})))
    }
  },[agents.links])
  function chatWith(id:number){
    if(id<1||profiles[id]?.removed)return
    const index=rooms.findIndex(c=>c.direct===id)
    if(index<0)setRooms(old=>[...old,initRoom(names[id],[id],id)])
    select(index<0?rooms.length:index)
  }
  function canSend(id:number){
    const profile=profiles[id]
    return !!profile?.linkId&&!profile.removed&&agents.links.some(x=>x.id===profile.linkId)
  }
  function capabilities(id:number){
    const key=profiles[id]?.linkId
    return key?agents.links.find(x=>x.id===key)?.state||"请在接入中心重连":"未配对"
  }
  function initRoom(title:string,order:number[],direct=0){
    const next=room(title,0,[],order,direct)
    next.limits=profiles.map((_,i)=>next.limits[i]??5)
    return next
  }
  const r = rooms[idx]??initial[0], queue=r.queue, draft=r.draft, locked=blocked(r),
    current=agents.rounds.get(r.uid),busy=!!current,
    active=global&&r.agent,
    connected=r.order.filter(canSend),
    setDraft=(draft:string)=>update({draft}),
    group = !r.direct,
    people = [0, ...r.order],
    count = (id: number) =>
      countFor(r,id);
  function update(p: Partial<typeof r>) {
    setRooms((old) =>
      old.map((item, i) => (i === idx ? { ...item, ...p } : item)),
    );
  }
  function connectMember(id:number){
    open("Agent 接入中心")
    const key=profiles[id]?.linkId
    if(key)setBindTo("saved:"+key)
    else if(available.some(x=>x.member===id))setBindTo(String(id))
  }
  function open(title: string, value = "") {
    setBindTo("")
    setDialog(title);
    setField(value);setChoices(["",""]);setTarget(-1);setReport("");
    setPop("");
    setDrawer(false);
    setOwner(r.admin);
  }
  function select(i: number) {
    setIdx(i);
    setTab(0);
    setDrawer(false);
    setDialog("");
    setPop("");

    setSearch("");
  }
  const noticeTimer=useRef(0)
  function flash(t: string) {
    clearTimeout(noticeTimer.current)
    setNotice(t);
    noticeTimer.current=window.setTimeout(() => setNotice(""), 3000);
  }
  function goTab(i: number) {
    setTab(i);
    setSide(true);
    setDrawer(false);
    setDialog("");
  }
  function manage(id: number) {
    setPerson(id);
    open("成员设置");
  }
  const rosterHold=busy?"请等待当前调用返回或停止。":
    locked?"请先处理项目暂停状态。":
    r.review?"请先结束本次评审，再调整参与成员。":
    r.drill?"请等待演练结束。":""
  function saveTeam({title,members,leader,recipient,casual}:TeamChange) {
    if(!members.length||!members.includes(leader)||!members.includes(recipient))return
    if(dialog==="创建群聊"){
      const next={...initRoom(title,members),admin:leader,casual,mode:casual?0:1}
      setRooms(old=>[...old,next])
      select(rooms.length)
      if(innerWidth>=1000)setSide(true)
      flash("已创建 "+(casual?"闲聊群 · "+title:title+" · 管理员 "+names[leader]))
      return
    }
    if(!group||rosterHold)return
    update({
      order:members,
      admin:leader,
      agent:r.agent&&members.some(id=>r.order.includes(id)&&canSend(id)),
      queue:r.queue.filter(id=>members.includes(id)),
      tasks:r.tasks.map(t=>!t.done&&!members.includes(t.owner)?{...t,owner:recipient}:t),
    })
    open("")
    flash(r.casual?"成员已更新":"成员已更新 · 管理员 "+names[leader])
  }
  function reset() {
    if(locked||busy||r.drill)return flash("请先处理当前项目状态");
    update({ round: r.round + 1, since: r.messages.length, queue:[] });
    open("");
    flash("已开始新一轮讨论，发言次数已重置");
  }
  function addText(s: string) {
    setDraft(draft+s);
    setPop("");
    input.current?.focus();
  }
  function send() {
    const text=draft.trim()
    if(!text)return
    if(locked)return flash("请先处理暂停状态")
    if(busy||r.drill||queue.length)return flash("请等待本轮结束，或暂停项目")
    const mentions=!group?[]:Array.from(text.matchAll(/@([^\s@，。！？、,!?：:；;]+)/g),a=>a[1])
    const tagged=r.order.filter(i=>mentions.includes(names[i]))
    if(mentions.some(n=>!r.order.some(id=>names[id]===n)))return flash("有成员不在本群，请使用 @ 菜单重新选择")
    const ids=!group?[r.direct]:tagged.length?tagged:r.mode===2?[]:r.mode===1?[r.admin]:r.order
    const recipients=ids.filter(i=>count(i)<r.limits[i])
    const directSend=!group||tagged.length>0
    if(active&&directSend){
      if(ids.some(id=>!canSend(id)))return flash("成员尚未连接，请在接入中心检查配对")
      if(recipients.length!==ids.length)return flash("有成员已达到发言上限，请先开始新一轮")
    }
    if(active&&recipients.length){
      prepare(text,-1,recipients,directSend);return
    }
    update({messages:[...r.messages,msg(0,text,now())],queue:recipients,draft:""})
    if(!recipients.length) flash(ids.length?"已达到发言上限，消息仅本地记录":"已记录，点名后才会回复")
    setPop("")
  }
  function pause(block:Block|null){
    if(r.block)return
    if(busy)agents.stop(r.uid)
    update({paused:!block,block})
    open("")
  }
  function resolve(choice:string){
    if(!choice.trim()||busy||!r.block)return
    update({paused:false,block:null,decision:choice.trim(),
      messages:[...r.messages,{...msg(0,"群主决定 · "+r.block.question+"\n"+choice.trim(),now()),source:"决策"}]})
    open("");flash("决定已记录，项目已恢复。外部任务需手动重新确认。")
  }
  function drill(){
    const other=r.order.find(id=>id!==r.admin&&count(id)<r.limits[id])
    if(!other||count(r.admin)>=r.limits[r.admin])return flash("演练需要管理员及另一位有发言额度的成员")
    update({drill:true,queue:[r.admin,other],messages:[...r.messages,msg(0,"【分歧演练】请讨论官网首页第一版的范围。",now())]})
    open("")
  }
  function recordVote(member:number,option:number){
    const review=r.review
    if(!review||locked||busy||queue.length)return
    const votes={...review.votes,[member]:option}
    const split=option===-1||new Set(Object.values(votes)).size>1
    const label=option===-1?"无法决定":review.options[option]
    const unanimous=!split&&r.order.every(id=>votes[id]!==undefined)
    const summary=r.order.filter(id=>votes[id]!==undefined).map(id=>names[id]+" · "+(review.options[votes[id]]||"无法决定")).join("\n")
    const messages=[...r.messages,{...msg(member,review.topic+"\n"+label+(unanimous?"（全员一致）":""),now()),source:"手动登记"}]
    update({messages,review:split||unanimous?null:{...review,votes},
      block:split?question(review.topic+"\n"+summary,review.options):null})
    if(split||unanimous){open("");if(unanimous)flash("成员意见一致，已记录。不会自动调用模型。")}
  }
  function edit(id:number){setPerson(id);open("编辑资料")}
  function saveProfile(p:Profile){
    const adding=person===-1
    if(/[\s@，。！？、,!?：:；;]/.test(p.nick))return flash("昵称中不能有空格、@ 或句读标点")
    if(names.some((n,i)=>i!==person&&n.toLowerCase()===p.nick.toLowerCase()))return flash("昵称已被使用，请换一个")
    if(adding){
      setProfiles(old=>[...old,{...p,base:6}])
      setRooms(old=>old.map(c=>({...c,limits:[...c.limits,5]})))
      open("通讯录");flash("已添加 "+p.nick+"，可在接入中心选择此成员并复制钥匙")
      return
    }
    setProfiles(profiles.map((v,i)=>person===i?{...p,base:v.base,linkId:v.linkId}:v))
    if(person)setRooms(old=>old.map(c=>c.direct===person?{...c,name:p.nick}:c))
    open("");flash("资料已更新")
  }
  function brief(text:string,member?:number){
    if(r.casual)return [member&&profileText(profiles[member]),"这是朋友之间的闲聊。请用自己的口吻自然接话，不需要分配任务、评审或总结。只代表自己发言。","群友说："+text].filter(Boolean).join("\n")
    return [member && profileText(profiles[member]),r.goal&&"目标："+r.goal,r.decision&&"群主最近决定："+r.decision,"本次要求："+text].filter(Boolean).join("\n")
  }
  function prepare(text:string,task:number,ids:number[],directSend=false){
    if(!active||locked||busy||queue.length)return flash("请先开启本群 Agent，并等待当前轮次结束")
    if(!text.trim())return flash("请先输入讨论内容")
    const entries=ids.filter(id=>canSend(id)&&r.order.includes(id)&&count(id)<r.limits[id]).map(member=>({
      member,name:names[member],provider:"local" as const,linkId:profiles[member].linkId,waitMinutes:agents.times.reply,text:brief(text,member)
    }))
    if(!entries.length)return flash("没有可用成员或发言次数已用完，请检查接入状态与上限")
    const priorVotes=task===-2&&r.review?Object.values(r.review.votes).map(v=>v===0?"A":"B"):[]
    const recent=r.casual?r.messages.filter(m=>!m.url&&!m.failed&&m.source!=="连接状态"&&m.source!=="模拟")
      .slice(-6).map(m=>names[m.id]+"："+messageText(m).slice(0,500)).join("\n"):""
    const proposal:Plan={uid:r.uid,entries,task,topic:text,casual:r.casual,parallel:task===-2||r.mode===3,relay:false,priorVotes}
    if(directSend){
      if(entries.some(e=>e.text.length>12000))return flash("消息和成员设定合计超过 12000 字，请缩短后再发送")
      return execute(proposal)
    }
    setPlan({...proposal,recent})
    open("确认发送")
  }
  function execute(proposal:Plan){
    if(!active||busy||locked||proposal.uid!==r.uid||proposal.entries.some(e=>!r.order.includes(e.member)))return
    follow.current=true
    if(!agents.start(proposal))return flash("连接已变更，请到接入中心确认配对")
    const edited=proposal.entries.some(e=>e.text!==brief(proposal.topic,e.member))
    const text=edited?"已按预览中修改的内容提交":proposal.topic
    update({messages:[...r.messages,msg(0,text,now())],draft:proposal.task===-1?"":draft})
    setPlan(null);open("")
  }
  function receiveAnswer(d:Outcome){
    setRooms(old=>old.map(c=>{
      if(c.uid!==d.uid||!c.order.includes(d.member))return c
      const source=d.ok?engines[d.provider]:"连接状态"
      const messages=[...c.messages,{...msg(d.member,d.text,now()),source,runId:d.runId,usage:d.usage,elapsed:d.elapsed,first:d.first,failed:!d.ok&&!d.stopped}]
      if(blocked(c)||!d.ok)return {...c,messages}
      if(d.text.startsWith("[待决策]")){
        return {...c,messages,review:d.task===-2?null:c.review,block:question(d.text.slice(5).trim()||"请确认下一步",d.task===-2?c.review?.options:[])}
      }
      if(d.task===-2&&c.review){
        const rev=c.review
        const votes={...rev.votes,[d.member]:d.text.startsWith("[A]")?0:1}
        const split=new Set(Object.values(votes)).size>1
        const summary=c.order.filter(i=>votes[i]!==undefined).map(i=>names[i]+" · "+rev.options[votes[i]]).join("\n")
        return {...c,messages,review:split||c.order.every(i=>votes[i]!==undefined)?null:{...rev,votes},
          block:split?question(rev.topic+"\n"+summary,rev.options):null}
      }
      const tasks=c.tasks.map((t,i)=>i===d.task&&t.owner===d.member&&!t.done?{...t,result:d.text}:t)
      return {...c,messages,tasks}
    }))
  }
  useEffect(()=>{
    try {
      localStorage.setItem(key,JSON.stringify({idx,profiles,rooms:rooms.map(c=>({...c,agent:false,messages:c.messages.filter(m=>!m.url)}))}))
      setSavingError(false)
    }catch{setSavingError(true)}
  },[rooms,profiles,idx])
  const follow=useRef(true)
  const lastRoom=useRef("")
  const streamPosition=current?.live.map(job=>job.runId+":"+job.preview.length).join(",")
  useLayoutEffect(()=>{
    const el=chat.current
    if(!el)return
    const switched=lastRoom.current!==r.uid
    lastRoom.current=r.uid
    if(switched||follow.current||r.block||r.messages[r.messages.length-1]?.id===0&&(!busy||!current?.live.some(p=>p.preview))){
      const example=switched&&idx===0&&r.messages.length===4&&!busy
      el.scrollTop=example?0:el.scrollHeight
      follow.current=!example
    }
  },[idx,r.uid,r.messages.length,r.block,streamPosition])
  useEffect(()=>{
    const timer=setInterval(()=>setRooms(old=>old.some(c=>c.queue.length&&!blocked(c))?old.map(c=>tick(c,profiles)):old),1100)
    return ()=>clearInterval(timer)
  },[profiles])
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDialog("");
        setPop("");
        setDrawer(false);
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);
  const nav = [
    ["消息", MessageCircleMore],
    ["通讯录", ContactRound],
    ["任务中心", ListChecks],
    ["文件中心", FolderClosed],
    ["Agent 接入中心", Bot],
  ] as const;
  const attachments = r.messages.filter((m) => m.url);
  function ok() {
    const s = field.trim();
    if (!s) return;
    if(dialog==="发起方案评审"){
      const options=choices.map(x=>x.trim())
      if(!options.every(Boolean)||options[0]===options[1])return flash("请填写两个不同的备选方案")
      if(locked||busy||queue.length)return
      update({review:{topic:s,options,votes:{}},messages:[...r.messages,msg(0,"发起评审 · "+s+"\nA · "+options[0]+"\nB · "+options[1],now())]})
      open("登记成员意见");return
    }
    if(dialog==="项目目标"){if(locked)return;update({goal:s});open("");return}
    if(dialog==="提交决策"){resolve(s);return}
    if(dialog==="请求群主决策"){pause(question(s,choices.map(a=>a.trim()).filter(Boolean)));return}
    if (dialog === "新建任务") {
      if(locked)return;
      update({ tasks: [...r.tasks, { name: s, done: false, owner }] });
      goTab(1);
    } else if (dialog === "修改群名称") {
      update({ name: s });
      open("");
    }
  }
  const affected=rooms.filter(c=>!c.removed&&c.order.includes(person))
  const retained=affected.filter(c=>c.order.length>1)
  const handed=retained.reduce((n,c)=>n+c.tasks.filter(t=>!t.done&&t.owner===person).length,0)
  const blockedRemoval=affected.find(c=>agents.rounds.has(c.uid)||c.drill||!!c.queue.length||!!c.review)
  function archiveAI(){
    if(person<=0||!profiles[person]||profiles[person].removed||blockedRemoval)return
    const id=person,linked=profiles[id].linkId
    if(linked)agents.pair("pairRevoke",linked)
    const next=rooms.map(c=>{
      if(c.removed||!c.order.includes(id))return c
      const order=c.order.filter(member=>member!==id)
      if(!order.length)return {...c,agent:false,removed:true,removedBy:id}
      const admin=c.admin===id?order[0]:c.admin
      return {...c,order,admin,agent:false,tasks:c.tasks.map(t=>!t.done&&t.owner===id?{...t,owner:admin}:t)}
    })
    setProfiles(old=>old.map((p,i)=>i===id?{...p,removed:true}:p))
    setRooms(next)
    if(next[idx]?.removed)select(next.findIndex(c=>!c.removed))
    open("通讯录")
    flash("已移除，可在“已移除”里恢复")
  }
  function archiveRoom(){
    if(!group||busy||idx<0||r.removed)return
    const next=rooms.map((c,i)=>i===idx?{...c,removed:true,agent:false,queue:[],drill:false}:c)
    setRooms(next)
    select(next.findIndex(c=>!c.removed))
    flash("群聊已移除，可从通讯录恢复")
  }
  function restoreAI(id:number){
    setProfiles(old=>old.map((p,i)=>id===i?{...p,removed:false}:p))
    const next=rooms.map(c=>c.removedBy===id?{...c,removedBy:0,removed:false,agent:false}:c)
    setRooms(next)
    if(idx<0)select(next.findIndex(c=>!c.removed))
    open("通讯录")
    flash("已恢复资料和一同移除的会话，其他群请手动加入")
  }
  const archived=profiles.some(p=>p.removed)||rooms.some(c=>c.removed)
  function modalBody(): ReactNode {
    switch (dialog) {
      case "移除 AI":
        return <div className="removal">
          <b>从通讯录移除「{names[person]}」？</b>
          <p>{profiles[person].linkId?"将断开配对。":""}该成员将退出 {retained.length} 个群，相关群的真实调用开关会关闭。历史消息和已完成任务保留。</p>
          {retained.map(c=><div key={c.uid}>{c.name}<small>{c.casual?"退出闲聊":c.admin===person?"管理员交给 "+names[c.order.find(i=>i!==person)!]:"成员退出"}</small></div>)}
          {!!handed&&<p>{handed} 项未完成任务转交给对应群的管理员。</p>}
          {affected.length>retained.length&&<p>以下私聊或仅有该成员的群会一同移除，可随 AI 恢复。{affected.filter(c=>c.order.length===1).map(c=>c.name).join("、")}</p>}
          {blockedRemoval&&<p className="warning">「{blockedRemoval.name}」仍有评审或发言在进行。请先结束本轮或评审。</p>}
          <div className="team-actions"><button onClick={()=>open("通讯录")}>取消</button><button disabled={!!blockedRemoval} className="primary danger" onClick={archiveAI}>确认移除 AI</button></div>
        </div>
      case "移除群聊":
        return <div className="removal">
          <b>移除群聊「{r.name}」？</b>
          <p>该群将从会话列表移除。{r.messages.length} 条消息{r.casual?"":"和 "+r.tasks.length+" 项任务"}会保留在本机，可从通讯录的“已移除”恢复。群成员和其他会话不受影响。</p>
          {busy&&<p className="warning">请先暂停本轮调用，或等答复返回。</p>}
          <div className="team-actions"><button onClick={()=>open("")}>取消</button><button className="primary danger" disabled={busy} onClick={archiveRoom}>确认移除群聊</button></div>
        </div>
      case "已移除":
        return <>
          <p>恢复 AI 会同时恢复随它移除的私聊和群。已交接的任务不变。恢复后不会自动发送消息。</p>
          {profiles.map((p,i)=>p.removed&&<div className="row" key={i}><Avatar id={i}/><b className="grow">{p.nick}</b><button className="blue" aria-label={"恢复 "+p.nick} onClick={()=>restoreAI(i)}>恢复 AI</button></div>)}
          {rooms.map((c,i)=>{
            if(!c.removed||c.removedBy)return null
            const missing=c.order.filter(id=>profiles[id]?.removed)
            return <div className="row" key={c.uid}>
              <span className="member-copy grow"><b>{c.name}</b><small>{missing.length?"请先恢复 "+missing.map(id=>names[id]).join("、"):c.casual?"闲聊群":"项目群"}</small></span>
              <button aria-label={"恢复群聊 "+c.name} className="blue" disabled={!!missing.length} onClick={()=>{
                setRooms(old=>old.map(v=>c.uid===v.uid?{...v,removed:false,agent:false}:v))
                select(i);flash("群聊已恢复")
              }}>恢复群聊</button>
            </div>
          })}
          {!archived&&<p>暂无已移除的成员或群聊。</p>}
        </>
      case "创建群聊":
      case "管理群成员":
      case "移出群聊":
        return <TeamEditor key={dialog}
          group={dialog==="创建群聊"?undefined:r}
          exclude={dialog==="移出群聊"?person:undefined}
          profiles={profiles} defaults={defaults}
          avatar={id=><Avatar id={id} size={36}/>}
          reason={dialog==="创建群聊"?"":rosterHold}
          onSave={saveTeam} onCancel={()=>open("")}/>
      case "搜索消息":
        return (
          <>
            <input
              autoFocus
              placeholder="搜索当前会话"
              value={field}
              onChange={(e) => setField(e.target.value)}
            />
            {r.messages
              .filter((m) => messageText(m).includes(field))
              .map((m, i) => (
                <p key={i}>
                  <b>
                    {names[m.id]} · {m.time}
                  </b>
                  <br />
                  {messageText(m)}
                </p>
              ))}
            {!r.messages.some((m) => messageText(m).includes(field)) && (
              <p>未找到消息</p>
            )}
          </>
        );
      case "群聊设置":
        return [
          "修改群名称",
          "管理群成员",
          "发言顺序",
          "发言次数上限",
          "重置发言次数",
          "移除群聊",
        ].map((t) => (
          <button
            key={t}
            className={t==="移除群聊"?"row remove-action":"row"}
            onClick={() => open(t, t === "修改群名称" ? r.name : "")}
          >
            {t}
            <ChevronRight />
          </button>
        ));
      case "重置发言次数":
        return (
          <>
            <p>
              开始第 {r.round + 1}{" "}
              轮讨论？本轮剩余回复将取消，所有成员的发言次数将归零。
            </p>
            <button className="primary" onClick={reset}>
              开启新一轮
            </button>
          </>
        );
      case "编辑资料":
        return <ProfileEditor profile={profiles[person]||{nick:"",picture:""}} label={defaults[person]||"自定义"} base={images[model(person)]||localIcon} save={saveProfile}/>
      case "登记成员意见":{
        const rev=r.review
        if(!rev)return null
        const prompt=brief(rev.topic+"\nA · "+rev.options[0]+"\nB · "+rev.options[1]+"\n请独立选择 A、B 或无法决定，并说明理由。",owner)
        return <>
          <b>{rev.topic}</b>
          <p>A · {rev.options[0]}<br/>B · {rev.options[1]}</p>
          <label className="row">复制时使用性格卡
            <select aria-label="选择评审成员" value={owner} onChange={e=>setOwner(+e.target.value)}>
              {r.order.map(id=><option key={id} value={id}>{names[id]}</option>)}
            </select>
          </label>
          <div className="actions"><button onClick={async()=>{try{await navigator.clipboard.writeText(prompt);flash("已复制评审问题")}catch{flash("请手动复制问题")}}}><Copy/>复制给外部 Agent</button>
          {active&&<button disabled={busy} onClick={()=>prepare(rev.topic+"\nA · "+rev.options[0]+"\nB · "+rev.options[1]+"\n请以 [A] 或 [B] 开头并说明理由，无法决定时以 [待决策] 开头。",-2,r.order.filter(i=>rev.votes[i]===undefined))}>邀请在线成员独立评审</button>}</div>
          <p>按实际回复手动登记。出现不同意见，或任一成员无法决定时，整个项目会立即暂停。</p>
          {r.order.map(id=><div className="row" key={id}><Avatar id={id} size={30}/><b className="grow">{names[id]}</b>
            {rev.votes[id]!==undefined?<small>已选 {rev.votes[id]===0?"A":"B"}</small>:<div className="actions">{["A","B","无法决定"].map((a,i)=><button disabled={locked||busy||!!queue.length} key={a} onClick={()=>recordVote(id,i===2?-1:i)}>{a}</button>)}</div>}
          </div>)}
          <button className="row" disabled={locked||busy} onClick={()=>{update({review:null});open("")}}>结束本次评审<X/></button>
        </>
      }
      case "项目控制":
        return <>
          <p>{r.goal||"尚未填写目标。每个群独立保存进度，暂停本项目不会影响其他群。"}</p>
          <button className="row" disabled={locked||busy} onClick={()=>open("项目目标",r.goal)}>编辑项目目标<ChevronRight/></button>
          {group&&<button className="row" disabled={locked||busy||!!queue.length||r.order.length<2} onClick={()=>open(r.review?"登记成员意见":"发起方案评审")}>{r.review?"登记成员意见":"发起方案评审"}<ChevronRight/></button>}
          <button className="row" disabled={locked} onClick={()=>open("请求群主决策")}>请求群主决策并暂停<Flag/></button>
          <button className="row" disabled={locked||busy||!!queue.length||!group||active||!!r.review} onClick={drill}>演练分歧与自动暂停<CircleHelp/></button>
          <p>演练使用本地示例，不消耗模型额度。需要群聊内至少两位成员，且关闭真实通道。</p>
          {r.decision&&<p>上次决定 · {r.decision}</p>}
          <button className="row" onClick={()=>goTab(1)}>查看任务<ListChecks/></button>
        </>
      case "设置":
        return <>
          <button className="row" onClick={()=>edit(0)}><Avatar id={0}/><span className="grow">{names[0]} · 个人资料</span><ChevronRight/></button>
          <label className="row">全局 Agent 开关<Toggle on={global} change={()=>{
            if(global)agents.stopAll()
            if(global)setRooms(old=>old.map(c=>({...c,agent:false})))
            setGlobal(!global)
          }}/></label>
          <p>默认本地演练。开启后还需打开目标群的 Agent 开关。私聊和群内 @ 直接发送给指定成员，可能消耗账号额度。未点名的群消息会先预览。关闭全局开关会中止所有群的真实请求，重启后默认关闭。</p>
          <button className="row" onClick={()=>open("Agent 接入中心")}>Agent 接入中心<ChevronRight/></button>
          <p>群策 0.4.3 · 数据保存在此设备。附件仅本次打开有效，不会发送给模型。关闭程序前请先结束外部调用。</p>
        </>
      case "Agent 接入中心":
        return <ChannelPanel agents={agents} known={known} available={available} bind={bind} initial={bindTo} edit={id=>edit(profiles.findIndex(p=>p.linkId===id))} chat={id=>chatWith(profiles.findIndex(p=>p.linkId===id))} settings={()=>open("设置")} create={()=>edit(-1)}/>
      case "确认发送":
        return plan&&<Dispatch plan={plan} onRun={execute}/>
      case "任务详情":{
        const job=r.tasks[target];if(!job)return null
        return <>
          <b>{names[job.owner]} · {job.name}</b>
          {!r.order.includes(job.owner)&&<p>原成员已离群。如重新打开任务，将由当前管理员接手。</p>}
          <p>复制任务时会附上该成员的性格卡与项目背景。请在其他 Agent 中执行，再粘贴回复。如有未决问题，请选择“需要群主决定”。</p>
          <div className="actions">
            <button disabled={locked||!r.order.includes(job.owner)} onClick={async()=>{try{await navigator.clipboard.writeText(brief(job.name,job.owner));flash("已复制任务、成员资料和项目背景")}catch{flash("无法访问剪贴板，请手动复制")}}}><Copy/>复制任务</button>
            {profiles[job.owner]?.linkId&&<button disabled={locked||!active||busy||job.done||!canSend(job.owner)} onClick={()=>prepare(job.name,target,[job.owner])}>交给 {names[job.owner]}</button>}
          </div>
          <textarea className="review" placeholder="粘贴成果或未决问题" value={report} maxLength={24000} onChange={e=>setReport(e.target.value)}/>
          <div className="actions">
          {[false,true].map(ask=><button key={String(ask)} disabled={!report.trim()||locked||busy||job.done} onClick={()=>{
             const q=ask||report.trim().startsWith("[待决策]")
             update({messages:[...r.messages,{...msg(job.owner,report.trim(),now()),source:"手动转交"}],
               block:q?question(report.trim()):null,
               tasks:r.tasks.map((v,j)=>j===target&&!q?{...v,result:report.trim()}:v)})
             open("")
          }}>{ask?"需要群主决定":"提交成果"}</button>)}
          </div>
        </>
      }
      case "成员设置": {
        const card=profiles[person]
        const leader=group&&!r.casual&&person===r.admin
        return <>
          <div className="row">
            <Avatar id={person} size={46}/>
            <span className="member-copy grow">
              <b>{card.nick}</b>
              <small>{defaults[person]}{card.role&&" · "+card.role}</small>
            </span>
            {group&&!r.casual && (leader?
              <button className="leader chosen" onClick={()=>open("管理群成员")}><Crown/>管理员</button>:
              <button className="blue" disabled={!!rosterHold} onClick={()=>{
                update({admin:person})
                flash(names[person]+" 已成为本群管理员")
              }}>设为管理员</button>)}
          </div>
          <button className="row" onClick={()=>edit(person)}>头像与昵称 · 性格卡<ChevronRight/></button>
          {card.personality&&<p className="card-preview">{card.personality}</p>}
          <button className="row" onClick={()=>open("发言次数上限")}>
            发言次数上限<span>{r.limits[person]} 次 ›</span>
          </button>
          <button className="row" onClick={()=>connectMember(person)}>
            接入钥匙<span>{capabilities(person)}</span>
          </button>
          <button className="row" onClick={()=>{
            addText("@"+names[person]+" ")
            open("")
            setSide(innerWidth>=1000)
          }}>@ 提及成员</button>
          {group&&<>
            <button className="row remove-action" disabled={!!rosterHold}
              onClick={()=>open("移出群聊")}>移出群聊<UserRoundMinus/></button>
            {rosterHold?<p>{rosterHold}</p>:r.order.length===1&&
              <p>群里要保留至少 1 位 AI。移出时可同时选择替补成员。</p>}
          </>}
        </>
      }
      case "发言顺序":
      case "发言次数上限":
        return (
          <>
            {r.order.map((id, i) => (
              <div className="row" key={id}>
                {i + 1}
                <Avatar id={id} size={32} />
                <span className="grow">{names[id]}</span>
                {dialog === "发言顺序" ? (
                  [-1, 1].map((d) => (
                    <button
                      key={d}
                      disabled={!r.order[i + d]}
                      onClick={() => {
                        const a = [...r.order];
                        a.splice(i, 1);
                        a.splice(i + d, 0, id);
                        update({ order: a });
                      }}
                    >
                      {d < 0 ? <ArrowUp /> : <ArrowDown />}
                    </button>
                  ))
                ) : (
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={r.limits[id]}
                    onChange={(e) =>
                      update({
                        limits: r.limits.map((l, j) =>
                          j === id
                            ? Math.min(
                                100,
                                Math.max(0, Math.floor(+e.target.value)),
                              )
                            : l,
                        ),
                      })
                    }
                  />
                )}
              </div>
            ))}
            <button className="primary" onClick={() => open("")}>
              完成
            </button>
          </>
        );
      case "通讯录":
        return <>
          <button className="add-staff" onClick={()=>edit(-1)}><UserRoundPlus/>新建 AI 员工</button>
          <div className="team-heading"><b>AI 成员</b><button className="chat-link" onClick={()=>open("已移除")}>已移除</button></div>
          {names.slice(1).map((n,i)=>{
            const id=i+1
            if(profiles[id].removed)return null
            return <div className="row directory" key={id}>
              <button className="identity grow min-w-0" title={"编辑 "+n+" 的资料"} onClick={()=>edit(id)}>
                <Avatar id={id}/>
                <span className="member-copy"><b>{n}</b><small>{[defaults[id],profiles[id].role].filter(Boolean).join(" · ")}</small></span>
              </button>
              <button className="blue" onClick={()=>edit(id)} aria-label={"编辑 "+n+" 的性格卡"}>性格卡</button>
              <button className="chat-link" onClick={()=>chatWith(id)}>私聊</button>
              <button className="remove-action bin" aria-label={"移除 AI "+n} title="移除 AI" onClick={()=>{setPerson(id);open("移除 AI")}}><Trash2/></button>
            </div>
          })}
          <div className="team-heading"><b>群聊</b><button className="chat-link" onClick={()=>open("创建群聊")}>新建群聊</button></div>
          {rooms.map((c,i)=>!c.removed&&!c.direct&&<div key={c.uid} className="row directory">
            <button className="identity grow" onClick={()=>select(i)}><MessageCircleMore/><span className="member-copy"><b>{c.name}</b><small>{c.casual?"闲聊群":"项目群"} · {c.order.length} 位 AI</small></span></button>
            <button className="remove-action bin" title="移除群聊" aria-label={"移除群聊 "+c.name} onClick={()=>{select(i);open("移除群聊")}}><Trash2/></button>
          </div>)}
        </>
      default:
        return (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ok();
            }}
          >
            <input
              aria-label={dialog}
              autoFocus
              placeholder={
                dialog==="发起方案评审"?"要评审的问题":dialog==="项目目标"?"填写项目目标和验收要求":dialog==="请求群主决策"?"需要群主决定什么？":dialog==="提交决策"?"输入你的决定，确认后继续":dialog === "新建任务" ? "请输入任务内容" : "请输入群名称"
              }
              value={field}
              maxLength={dialog==="修改群名称"?30:1000}
              onChange={(e) => setField(e.target.value)}
            />
            {(dialog==="请求群主决策"||dialog==="发起方案评审")&&choices.map((choice,i)=><input className="mt-3" key={i} placeholder={"方案 "+(i===0?"A":"B")+(dialog==="请求群主决策"?"（可选）":"")} value={choice} maxLength={100} onChange={e=>setChoices(choices.map((a,j)=>i===j?e.target.value:a))}/>)}
            {dialog === "新建任务" && (
              <label className="row">
                任务负责人
                <select
                  value={owner}
                  onChange={(e) => setOwner(+e.target.value)}
                >
                  {r.order.map((i) => (
                    <option key={i} value={i}>
                      {names[i]}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <button disabled={!field.trim()} className="primary">
              {dialog==="提交决策"?"确认决定并继续":dialog==="请求群主决策"?"暂停整个项目":"确定"}
            </button>
          </form>
        );
    }
  }
  return (
    <profilesContext.Provider value={profiles}><main onClick={() => setPop("")}>
      {drawer && <div className="shade" onClick={() => setDrawer(false)} />}
      <div className={"left " + (drawer ? "shown" : "")}>
        <nav>
          <div className="logo">
            <svg width="42" height="42" viewBox="0 0 42 42">
              <rect width="42" height="42" rx="13" fill="#346bff" />
              <path
                d="M10 24V16Q10 11 16 11H26Q32 11 32 17V24Q32 29 26 29H21L15 33V29Q10 29 10 24Z"
                fill="white"
              />
              <path
                d="M16 22L20 18L23 21L27 17"
                fill="none"
                stroke="#346bff"
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </div>
          {nav.map(([title, I], i) => (
            <button
              key={title}
              hidden={i===2&&r.casual}
              className={i ? "" : "active"}
              title={title}
              onClick={() =>
                i === 0
                  ? setDrawer(false)
                  : i === 2 || i === 3
                    ? idx<0?open("通讯录"):i===2&&r.casual?flash("闲聊群不设任务"):goTab(i - 1)
                    : open(title)
              }
            >
              <I />
            </button>
          ))}
          <div className="grow" />
          <button title="设置" onClick={() => open("设置")}>
            <Settings />
          </button>
          <button title="个人设置" onClick={() => edit(0)}>
            <Avatar id={0} status />
          </button>
        </nav>
        <section className="list">
          <div className="listTitle">
            <h1>群策 <small>0.4.3</small></h1>
            <button
              className="add"
              title="创建群聊"
              onClick={() => open("创建群聊")}
            >
              <Plus />
            </button>
          </div>
          <label className="search">
            <Search />
            <input
              placeholder="搜索会话"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button onClick={() => setSearch("")}>
                <X />
              </button>
            )}
          </label>
          {["置顶会话", "最近会话"].map((label, k) => (
            <div key={label}>
              {!search && <h4>{label}</h4>}
              {rooms.map((c, i) => {
                if (
                  c.removed || (i < 2 ? 0 : 1) !== k ||
                  !c.name.toLowerCase().includes(search.toLowerCase())
                )
                  return null;
                const I = c.casual?MessageCircleMore:icons[c.icon],
                  last = c.messages[c.messages.length - 1];
                return (
                  <button
                    className={"conv " + (i === idx ? "current" : "")}
                    key={i}
                    onClick={() => select(i)}
                  >
                    {c.direct ? (
                      <Avatar id={c.direct} size={43} />
                    ) : (
                      <span className={"groupicon gi" + (c.casual?3:c.icon)}>
                        <I />
                      </span>
                    )}
                    <div className="min-w-0 grow">
                      <div className="flex items-center gap-1">
                        <b className="truncate grow">{c.name}</b>
                        <time>{last?.time}</time>
                      </div>
                      <p className={"truncate "+(c.block?"urgent":"")}>
                        {c.block?"待决策 · "+c.block.question:c.paused?"项目已暂停":agents.rounds.has(c.uid)?"Agent 处理中…":last
                          ? (c.direct ? "" : names[last.id] + "：") +
                            messageText(last).split("**").join("")
                          : "暂无消息"}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          ))}
          {!rooms.some((c) =>
            !c.removed&&c.name.toLowerCase().includes(search.toLowerCase()),
          ) && <p className="empty">未找到会话</p>}
        </section>
      </div>
      {idx<0?<section className="center no-rooms">
        <MessageCircleMore/><h2>开始一段新对话</h2>
        <div className="actions"><button onClick={()=>open("创建群聊")}>创建群聊</button><button onClick={()=>open("通讯录")}>通讯录</button>
        <button onClick={()=>open("已移除")}>已移除</button></div>
      </section>:<section className="center">
        <header>
          <button className="mobile" onClick={() => setDrawer(true)}>
            <Menu />
          </button>
          <h2 className="truncate">{r.name}</h2>
          {group && (
            <button className="people" title="群成员" onClick={() => goTab(0)}>
              <Users />
              {people.length}
            </button>
          )}
          <div className="grow" />
          <label className="agent" title="启用真实对话，私聊和群内 @ 直接发送">
            Agent
            <Toggle on={active} change={()=>{
              if(active&&busy)agents.stop(r.uid)
              if(!global)return open("设置")
              if(!active&&!connected.length)return open("Agent 接入中心")
              if(!active&&(locked||queue.length))return flash("请先处理当前项目状态")
              update({agent:!active})
              flash(active?"已关闭真实通道":"已启用真实通道")
            }}/>
          </label>
          <button
            className="headerSearch"
            title="搜索消息"
            onClick={() => open("搜索消息")}
          >
            <Search />
          </button>
          <button title="显示或隐藏侧栏" onClick={() => setSide(!side)}>
            <PanelRight />
          </button>
          <button
            title="会话设置"
            onClick={() => {
              open(group ? "群聊设置" : "成员设置");
              setPerson(r.direct || 1);
            }}
          >
            <Ellipsis />
          </button>
        </header>
        {savingError&&<div className="warning">本地存储空间不足或不可用，最新更改未保存。</div>}
        {r.casual?<div className="loungebar"><MessageCircleMore/>闲聊群<span>聊点日常，或用 @ 点名接话</span></div>:<div className={"projectbar "+(locked?"held":"")}>
          <button className="grow min-w-0" title="项目控制" onClick={()=>open("项目控制")}><Flag/><span className="truncate">{r.block?"等待群主决策":r.paused?"项目已暂停":r.review?"评审中 · "+r.review.topic:r.goal||"项目控制 · 设置目标"}</span></button>
          <button onClick={()=>goTab(1)}>任务 {r.tasks.filter(t=>t.done).length}/{r.tasks.length}<ChevronRight/></button>
        </div>}
        <div className="history" ref={chat} onScroll={e=>{
          const el=e.currentTarget
          follow.current=el.scrollHeight-el.clientHeight-el.scrollTop<55
        }}>
          <div className="day">
            {r.messages[0]?.time === "昨天" || r.messages[0]?.time === "周一"
              ? r.messages[0].time
              : r.messages[0]?.time||"新会话"}
          </div>
          {r.messages.map((m, i) => (
            <article className={m.failed?"run-failed":m.id ? "" : "mine"} key={i}>
              <Avatar id={m.id} size={40} />
              <div className="message">
                {m.id !== 0 && (
                  <div className="who">
                    <b title={defaults[m.id]}>{names[m.id]}</b>
                    {names[m.id]!==defaults[m.id]&&<small>{defaults[m.id]}</small>}
                    {group&&!r.order.includes(m.id)&&<small>已离群</small>}
                    {m.id === r.admin && group && !r.casual && <em>管理员</em>}
                    <time>{m.time}</time><small>{m.failed?"请求失败":m.source||"示例"}{m.usage?" · "+m.usage:""}</small>
                  </div>
                )}
                <div className="bubble">
                  {m.url ? (
                    <a href={m.url} download={m.text}>
                      📎 {m.text}
                    </a>
                  ) : (
                    rich(messageText(m))
                  )}
                </div>
                {m.elapsed!==undefined&&<div className="run-time">
                  {m.first!==undefined&&<>首字 {duration(m.first)} · </>}用时 {duration(m.elapsed)}
                </div>}
              </div>
            </article>
          ))}
          {current?.live.map(p=>p.preview&&<article className="live-answer" key={p.runId}>
            <Avatar id={p.member} size={40}/>
            <div className="message">
              <div className="who"><b>{p.name}</b><small>{engines[p.provider]} · 实时预览</small></div>
              <div className="bubble" aria-busy="true">{p.preview}<i aria-hidden="true"/></div>
            </div>
          </article>)}
          {!r.messages.length && (
            <p className="empty">{r.casual?"大家都在，想聊点什么？":"发送消息，开启第一轮讨论"}</p>
          )}
        </div>
        <footer>
          {r.block?<div className="decision">
            <h3><CirclePause/> 项目暂停 · 需要你的决定</h3>
            <small>{r.block.at} · {busy?"正在请求停止，请等待本地状态返回":"已停止派发新任务"}</small>
            <p>{r.block.question}</p>
            <div className="actions">{r.block.choices.map((a,i)=><button key={i} disabled={busy} onClick={()=>open("提交决策",a)}>{a}</button>)}<button disabled={busy} onClick={()=>open("提交决策")}>回复并继续<CornerDownLeft/></button></div>
          </div>:<>
          {group&&!locked&&!busy&&!active&&r.order.some(id=>profiles[id].linkId)&&<div className="direct-pair group-reconnect">
            {connected.length?<><span>当前为本地演练。已有 {connected.length} 位成员配对，开启后 @ 消息将直接发送。</span>
              <button disabled={!!queue.length} onClick={()=>{setGlobal(true);update({agent:true})}}>开启本群真实对话</button></>:
              <><span>当前为本地演练。重连后，原成员可继续在这个群里回复。</span>
              <button onClick={()=>{
                const linked=r.order.filter(id=>profiles[id].linkId)
                if(linked.length===1)connectMember(linked[0])
                else open("Agent 接入中心")
              }}>去重连</button></>}
          </div>}
          {!!r.direct&&!locked&&!busy&&(!active||!connected.length)&&<div className="direct-pair">
            {connected.length?<><span>{global?"当前为本地演练。开启后消息将直接发给对方。":"当前为本地演练。开启后会同时打开全局开关，私聊消息将直接发送。"}</span>
            <button disabled={!!queue.length} onClick={()=>{
              if(!global)setGlobal(true)
              update({agent:true})
              flash("已开启真实私聊")
            }}>开启真实私聊</button></>:<><span>{profiles[r.direct].linkId?"原成员资料已保留，重启后需要新的重连钥匙。":"这个成员还未配对。可复制接入钥匙，发给对应的 Agent。"}</span>
            <button onClick={()=>connectMember(r.direct)}>{profiles[r.direct].linkId?"去重连":"去配对"}</button></>}
          </div>}
          {active&&!busy&&!locked&&r.order.some(id=>profiles[id].linkId)&&<div className="inbox-states">
            {r.order.map(id=>{
              const key=profiles[id].linkId
              if(!key)return null
              const peer=agents.links.find(item=>item.id===key)
              return <button key={id} onClick={()=>connectMember(id)} className={peer?.remaining?"listening":"not-listening"}>
                <i/>{names[id]} · {peer?listeningLabel(peer):"未配对"}
              </button>
            })}
          </div>}
          {current&&<div className="thinking-log">{current.live.map(p=><RunStatus key={p.runId} job={p}/>)}{current.waiting.length>0&&<span className="run-queue">排队中 {current.waiting.length} 位</span>}</div>}
          <div className="discussion">
            <AudioLines className={locked?"":"blue"}/>
            {busy?(current?.cancelled?"正在停止…":"处理中 · "+current?.live.length+" 位"):queue.length&&!locked?names[queue[0]]+" 正在输入…":r.casual?(locked?"闲聊已暂停":"闲聊群"):"第 "+r.round+" 轮"+(locked?"已暂停":"讨论")}
            <button disabled={busy&&locked} onClick={()=>locked?update({paused:false}):pause(null)}>
              {locked?<Play/>:<Pause/>}{locked?"继续":"暂停"}{r.casual?"聊天":"项目"}
            </button>
            <div className="grow"/>
            {active&&connected.length>=2&&!locked&&!busy&&!r.casual&&<button className="group-live" disabled={!!queue.length} onClick={()=>prepare(draft.trim(),-1,connected)}>联合讨论</button>}
            <button className="channel" onClick={()=>open("Agent 接入中心")}>{active?<ShieldCheck/>:<Monitor/>}{active?connected.length+" 位可用":"本地演练"}</button>
          </div>
          <div className="composer" onClick={(e) => e.stopPropagation()}>
            <textarea
              ref={input}
              placeholder={locked?"已暂停，可保留草稿":!active?(r.casual?"本地演练 · 和大家打个招呼吧…":"本地模拟回复 · 输入消息，@ 提及成员…"):!group?"发消息给 "+names[r.direct]+"…":r.casual?"聊点什么？@ 成员直接发送":"输入主题，或 @ 成员直接发送"}
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                setPop(e.target.value.endsWith("@") ? "@" : "");
              }}
              onKeyDown={(e) => {
                if (
                  e.key === "Enter" &&
                  !e.shiftKey &&
                  !e.nativeEvent.isComposing
                ) {
                  e.preventDefault();
                  send();
                }
              }}
            />
            <div className="tools">
              <input
                type="file"
                hidden
                ref={file}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f)
                    update({
                      messages: [
                        ...r.messages,
                        {
                          ...msg(0, f.name, now()),
                          url: URL.createObjectURL(f),
                        },
                      ],
                    });
                  e.target.value = "";
                }}
              />
              <button title="发送附件" onClick={() => file.current?.click()}>
                <Paperclip />
              </button>
              <button
                title="提及"
                onClick={() => setPop(pop === "@" ? "" : "@")}
              >
                <AtSign />
              </button>
              <button
                title="表情"
                onClick={() => setPop(pop === "smile" ? "" : "smile")}
              >
                <Smile />
              </button>
              <div className="grow" />
              {group && (
                <button
                  className="mode"
                  onClick={() => setPop(pop === "mode" ? "" : "mode")}
                >
                  <ArrowDownUp />
                  {modes[r.mode]}
                  <ChevronDown />
                </button>
              )}
              <button title="发送" disabled={locked||busy||!!queue.length||!draft.trim()} className="send" onClick={send}>
                <SendHorizontal />
              </button>
            </div>
            {pop && (
              <div className={"popover " + pop}>
                {pop === "mode"
                  ? modes.map((m, i) => r.casual&&i===1?null:(
                      <button
                        key={m}
                        onClick={() => {
                          update({ mode: i });
                          setPop("");
                        }}
                      >
                        {m}
                        {i === r.mode && <Check />}
                      </button>
                    ))
                  : pop === "@"
                    ? r.order.map((i) => (
                        <button
                          key={i}
                          onClick={() =>
                            addText(
                              (draft.endsWith("@") ? "" : "@") + names[i] + " ",
                            )
                          }
                        >
                          <Avatar id={i} size={25} />
                          {names[i]}
                        </button>
                      ))
                    : ["👍", "😊", "❤️", "👏", "🎉", "🤔", "✅", "🚀"].map(
                        (s) => (
                          <button key={s} onClick={() => addText(s)}>
                            {s}
                          </button>
                        ),
                      )}
              </div>
            )}
          </div>
        </>}
        </footer>
      </section>}
      {idx>=0&&side && (
        <>
          <div className="rightShade" onClick={() => setSide(false)} />
          <aside>
            <div className="tabs">
              {[group ? "群成员" : "成员", "任务", "文件"].map((t, i) => r.casual&&i===1?null:(
                <button
                  className={tab === i ? "selected" : ""}
                  key={i}
                  onClick={() => setTab(i)}
                >
                  {t}
                </button>
              ))}
              <button className="closeSide" onClick={() => setSide(false)}>
                <X />
              </button>
            </div>
            <div className="sideBody">
              {tab === 0 ? (
                <>
                  <h3>
                    {group ? "群成员" : "成员"} ({people.length})
                    <div className="grow" />
                    {group && (
                      <button className="roster-link" title="管理群成员" onClick={()=>open("管理群成员")}>
                        <UserRoundPlus/>管理
                      </button>
                    )}
                  </h3>
                  {people.map((id) => (
                    <button
                      key={id}
                      className="member"
                      onClick={() => (id ? manage(id) : edit(0))}
                    >
                      <Avatar id={id} status size={35} />
                      <span className="member-copy">
                        <b>{names[id]}</b>
                        {!!id&&(profiles[id].role||names[id]!==defaults[id])&&
                          <small>{[names[id]!==defaults[id]?defaults[id]:"",profiles[id].role].filter(Boolean).join(" · ")}</small>}
                      </span>
                      {!id ? (
                        <em className="gold">
                          <Crown />
                          群主
                        </em>
                      ) : group && !r.casual&&id === r.admin ? (
                        <em>管理员</em>
                      ) : null}
                      <div className="grow" />
                      {!!id && (
                        <small
                          className={
                            count(id) >= r.limits[id] ? "text-orange-500" : ""
                          }
                        >
                          {count(id)}/{r.limits[id]}
                        </small>
                      )}
                    </button>
                  ))}
                  <button className="live-panel" onClick={()=>open("Agent 接入中心")}>
                    <Bot/><span><b>Agent 接入中心</b><small>{connected.length} 位可连接 · {active?"真实通道":"当前演练"}</small></span><ChevronRight/>
                  </button>
                  <div className="divider" />
                  {!r.casual&&<><h3>项目与讨论</h3>
                  <button className="setting" onClick={()=>open("项目控制")}><Flag/>项目控制<ChevronRight/></button>
                  {group&&r.order.length>1&&!locked&&<button className="setting" disabled={busy||!!queue.length} onClick={()=>open(r.review?"登记成员意见":"发起方案评审")}><ListChecks/>{r.review?"登记成员意见":"发起方案评审"}<ChevronRight/></button>}
                  {!locked&&<button className="setting" onClick={()=>open("请求群主决策")}><CircleHelp/>请求群主决策<ChevronRight/></button>}
                  {group&&r.order.length>1&&!active&&!locked&&<button className="drill" disabled={busy||!!queue.length||!!r.review} onClick={drill}><Play/>演练分歧与暂停</button>}</>}
                  {group && (
                    <>
                      <button
                        className="setting"
                        onClick={() => open("发言顺序")}
                      >
                        <ArrowDownUp />
                        发言顺序
                        <ChevronRight />
                      </button>
                      <button
                        className="sequence"
                        onClick={() => open("发言顺序")}
                      >
                        {r.order.map((id, i) => (
                          <span key={id}>
                            {i > 0 && <ChevronRight />}
                            <Avatar id={id} size={30} />
                          </span>
                        ))}
                      </button>
                    </>
                  )}
                  <button
                    className="setting"
                    onClick={() => open("发言次数上限")}
                  >
                    <SlidersHorizontal />
                    发言次数上限
                    <ChevronRight />
                  </button>
                  <button
                    className="setting"
                    onClick={() => open("重置发言次数")}
                  >
                    <RotateCcw />
                    重置发言次数
                    <ChevronRight />
                  </button>
                </>
              ) : tab === 1 ? (
                <>
                  <h3>
                    任务 ({r.tasks.length})<div className="grow" />
                    <button title="新建任务" disabled={locked} onClick={() => open("新建任务")}>
                      <SquarePen />
                    </button>
                  </h3>
                  {r.tasks.map((t, i) => (
                    <div key={i} className="row">
                      <button disabled={locked||busy} title={t.done?"重新打开":"确认完成"}
                        onClick={() =>
                          update({
                            tasks: r.tasks.map((v, j) =>
                              i === j ? { ...v, done: !v.done, owner:r.order.includes(v.owner)?v.owner:r.admin } : v,
                            ),
                          })
                        }
                      >
                        {t.done ? <CircleCheck className="blue" /> : <Circle />}
                      </button>
                      <button title="任务详情" onClick={()=>{open("任务详情");setTarget(i);setReport(t.result||"")}}
                        className={"job grow " + (t.done ? "line-through" : "")}
                      >
                        {t.name}
                        <small className="block">{names[t.owner]} · {t.done?"已完成":t.result?"待验收":"待处理"}</small>
                      </button>
                      <button title="删除任务" disabled={locked||busy}
                        onClick={() =>
                          update({ tasks: r.tasks.filter((_, j) => i !== j) })
                        }
                      >
                        <Trash2 />
                      </button>
                    </div>
                  ))}
                  <button className="primary" disabled={locked} onClick={() => open("新建任务")}>
                    ＋ 新建任务
                  </button>
                  <p className="empty">点任务名称转交或提交成果，点圆圈确认完成。</p>
                </>
              ) : (
                <>
                  <h3>会话文件 ({attachments.length})</h3>
                  {attachments.map((f, i) => (
                    <a className="row" key={i} href={f.url} download={f.text}>
                      <FileText />
                      {f.text}
                    </a>
                  ))}
                  <button
                    className="primary"
                    onClick={() => file.current?.click()}
                  >
                    ＋ 发送附件
                  </button>
                  <p className="empty">附件仅在本次会话期间可用</p>
                </>
              )}
            </div>
          </aside>
        </>
      )}
      {dialog && (
        <div className="overlay" onClick={() => open("")}>
          <section
            role="dialog"
            className={"modal"+(["管理群成员","移出群聊","创建群聊","编辑资料","通讯录","确认发送","Agent 接入中心"].includes(dialog)?" expanded":"")+(dialog==="编辑资料"&&person!==0?" person-modal":"")}
            onClick={(e) => e.stopPropagation()}
          >
            <h2>
              {dialog}
              <button aria-label="关闭" onClick={() => open("")}>
                <X />
              </button>
            </h2>
            {modalBody()}
          </section>
        </div>
      )}
      {notice && (
        <div className="toast">
          <Info />
          {notice}
        </div>
      )}
    </main></profilesContext.Provider>
  );
}


