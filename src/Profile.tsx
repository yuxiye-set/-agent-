import {useEffect,useRef,useState} from "react"
import {Portrait,presets} from "./Personas"
import {Upload,RotateCcw} from "lucide-react"

export type Profile = {
  base?: number
  removed?:boolean
  preset?:number
  portrait?:number
  linkId?: string
  nick: string
  picture: string
  role?: string
  personality?: string
  tone?: string
}

const styles = [
  {name:"自然", guideline:"", sample:""},
  {name:"简明直接", guideline:"先说结论，再给出最重要的下一步。", sample:"我的建议："},
  {name:"严谨审慎", guideline:"先核对依据，写明风险、假设和不确定之处。",sample:"先核对前提和风险。"},
  {name:"温和耐心", guideline:"使用亲切的语气，分步骤解释，必要时用例子。",sample:"我们可以一步步来。"},
  {name:"创意发散", guideline:"主动提出不同方向，说明各方案的取舍。",sample:"换个角度看，"}
]

export function sampleWithProfile(p:Profile, line:string) {
  const prefix = styles.find(s=>s.name===p.tone)?.sample || ""
  return (p.role ? "作为"+p.role+"，" : "") + prefix + line
}

export function profileText(p:Profile) {
  const style=styles.find(s=>s.name===p.tone)
  return [
    "称呼："+p.nick,
    p.role && "职责："+p.role,
    p.personality && "性格与协作偏好："+p.personality,
    style?.guideline && "表达风格："+style.name+"。"+style.guideline,
  ].filter(Boolean).join("\n")
}

type EditorProps = {
  profile:Profile
  label:string
  base:string
  save:(p:Profile)=>void
}

export function ProfileEditor({profile,label,base,save}:EditorProps){
  const isAgent = label!=="我"
  const [name,setName]=useState(profile.nick), [picture,setPicture]=useState(profile.picture)
  const [role,setRole]=useState(profile.role||"")
  const [tone,setTone]=useState(profile.tone||styles[0].name)
  const [personality,setPersonality]=useState(profile.personality||"")
  const [preset,setPreset]=useState(profile.preset||0)
  const [portrait,setPortrait]=useState(profile.portrait||0)
  const [custom,setCustom]=useState(!profile.preset?personality:"")
  const [drafts,setDrafts]=useState<Record<number,string>>({})
  function choose(id:number){
    if(preset)setDrafts(old=>({...old,[preset]:personality}))
    else setCustom(personality)
    setPreset(id)
    setPersonality(id?(drafts[id]??presets[id-1].text):custom)
  }
  const [image,setImage]=useState<HTMLImageElement|null>(null), [error,setError]=useState("")
  const [crop,setCrop]=useState([1,50,50])
  const [loading,setLoading]=useState(false)
  const canvas=useRef<HTMLCanvasElement>(null)
  const input=useRef<HTMLInputElement>(null)
  useEffect(()=>{
    if(!image||!canvas.current)return
    const side=Math.min(image.width,image.height)/crop[0]
    const ctx=canvas.current.getContext("2d")!
    ctx.fillStyle="#fff"; ctx.fillRect(0,0,240,240)
    ctx.drawImage(image,(image.width-side)*crop[1]/100,(image.height-side)*crop[2]/100,side,side,0,0,240,240)
  },[image,crop])
  async function upload(file:File){
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024){
      setError('请选择 10 MB 以内的 JPG、PNG 或 WebP 图片');return
    }
    setLoading(true)
    const src=URL.createObjectURL(file)
    try{
      const img=new Image(); img.src=src; await img.decode()
      setImage(img);setCrop([1,50,50]);setError('')
    }catch{setError('无法读取这张图片，请换一张。')}
    finally{URL.revokeObjectURL(src);setLoading(false)}
  }
  function submit(){
    const avatar=image?canvas.current!.toDataURL('image/jpeg',.88):picture
    const card=isAgent?{role:role.trim(),tone,personality:personality.trim(),preset:personality.trim()?preset:0,portrait:avatar?0:portrait}:{}
    save({nick:name.trim(),picture:avatar,...card})
  }
  return <div className="profile">
    <div className="profile-hero">
      {image?<canvas width={240} height={240} ref={canvas}/>:portrait?<Portrait id={portrait}/>:<img src={picture||base} alt="头像预览"/>}
      <section>
        <b>{isAgent?label+" · AI 成员":"我的资料"}</b>
        <input hidden type="file" ref={input} accept="image/jpeg,image/png,image/webp" onChange={e=>{const f=e.target.files?.[0];if(f)void upload(f);e.target.value=''}}/>
        <div className="actions">
          <button disabled={loading} onClick={()=>input.current?.click()}><Upload/>选择图片</button>
          <button disabled={loading} onClick={()=>{setImage(null);setPicture('');setPortrait(0);setError('')}}><RotateCcw/>默认头像</button>
        </div>
      </section>
    </div>
    {image&&['缩放','水平','垂直'].map((t,i)=><label key={t}>{t}<input type="range" min={i?0:1} max={i?100:4} step={i?1:.01} value={crop[i]} onChange={e=>setCrop(crop.map((v,j)=>i===j?+e.target.value:v))}/></label>)}
    {error&&<p className="error" role="alert">{error}</p>}
    <div className="profile-fields">
      <label>昵称<input aria-label="昵称" maxLength={12} value={name} onChange={e=>setName(e.target.value)} placeholder="成员昵称"/></label>
      {isAgent&&<label>职责<input aria-label="职责" maxLength={32} value={role} onChange={e=>setRole(e.target.value)} placeholder="如 技术负责人"/></label>}
    </div>
    {isAgent&&<>
      <div className="team-heading"><b>预设人格卡</b><button type="button" className="plain-custom" aria-pressed={!preset} onClick={()=>choose(0)}>自定义</button></div>
      <div className="preset-grid">{presets.map((p,i)=>
        <button key={p.name} title={[p.name,p.alias,p.tag].filter(Boolean).join(" · ")} aria-label={"套用 "+p.name} aria-pressed={preset===i+1}
          onClick={()=>choose(i+1)}>
          <Portrait id={i+1}/><span><b>{p.name}</b><small>{p.tag}</small></span>
        </button>)}</div>
      {preset>0&&<div className="preset-extras">
        <span>{presets[preset-1].name}{presets[preset-1].alias?" · "+presets[preset-1].alias:""}{personality!==presets[preset-1].text?" · 已编辑":""}</span>
        <button onClick={()=>setPersonality(presets[preset-1].text)}>还原文案</button>
        <button disabled={loading} onClick={()=>{setImage(null);setPicture("");setPortrait(preset);setError("")}}>使用角色头像</button>
      </div>}
      <div className="team-heading"><b>性格卡</b><small>{personality.length} / 800</small></div>
      <textarea aria-label="性格卡" maxLength={800} value={personality} onChange={e=>setPersonality(e.target.value)}
        placeholder="例如，善于发现遗漏，遇到不同意见时主动指出依据。工作前先确认目标，交付时附上检查清单。"/>
      <div className="tone-presets" aria-label="表达风格">{styles.map(s=>
        <button key={s.name} aria-pressed={tone===s.name} title={s.guideline||"使用默认风格"} onClick={()=>setTone(s.name)}>{s.name}</button>
      )}</div>
    </>}
    <p className="profile-tip">{isAgent?
      "二创人格可自由修改。保存后对该成员的群聊、私聊和任务生效，不改变接入通道。头像可单独选择。":
      "头像和昵称在本机的所有会话中同步。"}</p>
    <button className="primary" disabled={!name.trim()||loading} onClick={submit}>保存资料</button>
  </div>
}


