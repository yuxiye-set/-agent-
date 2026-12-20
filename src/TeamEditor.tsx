import { useState, type ReactNode } from "react"
import { Check, Crown, UserRoundMinus } from "lucide-react"
import type { Profile } from "./Profile"

export type TeamChange = {
  casual:boolean
  title: string
  members: number[]
  leader: number
  recipient: number
}

type TeamEditorProps = {
  group?: {
    casual:boolean
    name: string
    order: number[]
    admin: number
    tasks: { name: string; done: boolean; owner: number }[]
  }
  exclude?: number
  profiles: Profile[]
  defaults: string[]
  avatar: (id: number) => ReactNode
  reason: string
  onSave: (change: TeamChange) => void
  onCancel: () => void
}

export function TeamEditor({
  group, exclude, profiles, defaults, avatar, reason, onSave, onCancel,
}: TeamEditorProps) {
  const [casual,setCasual]=useState(group?.casual||false)
  const limit=casual?9:5
  const [title, setTitle] = useState(group?.name || "")
  const [members, setMembers] = useState(() => (group?.order || []).filter(id => id !== exclude))
  const [selection, setSelection] = useState(group?.admin || 0)
  const [transfer, setTransfer] = useState(0)
  const leader = members.includes(selection) ? selection : (members[0] || 0)
  const recipient = members.includes(transfer) ? transfer : leader
  const removed = group?.order.filter(id => !members.includes(id)) || []
  const jobs = group?.tasks.filter(job => !job.done && removed.includes(job.owner)) || []
  const valid = !!title.trim() && !!leader && members.length<=limit && !reason
  const nick = (id:number) => profiles[id].nick
  const firstSelection = members.length === 0

  function toggle(id:number) {
    if (!members.includes(id)) {
      setMembers([...members, id])
      if (firstSelection) setSelection(id)
      return
    }
    const next = members.filter(member => member !== id)
    setMembers(next)
    if (leader === id) setSelection(next[0] || 0)
    if (transfer === id) setTransfer(0)
  }

  return <form className="team-editor" onSubmit={event => {
    event.preventDefault()
    if (valid) onSave({ casual,title:title.trim(), members, leader, recipient })
  }}>
    {!group&&<div className="create-kind">
      <button type="button" aria-label="项目群" aria-pressed={!casual} onClick={()=>setCasual(false)}>项目群<small>分工、评审与验收</small></button>
      <button type="button" aria-label="闲聊群" aria-pressed={casual} onClick={()=>setCasual(true)}>闲聊群<small>一起聊天，随时 @</small></button>
    </div>}
    {!group && <label className="team-title">群名称
      <input autoFocus maxLength={30} placeholder={casual?"例如，今晚聊点什么":"例如，产品设计组"} value={title}
        onChange={e => setTitle(e.target.value)} />
    </label>}
    <div className="team-heading">
      <b>{group ? group.name : "选择 AI 成员"}</b>
      <small>已选 {members.length} / {limit}</small>
    </div>
    <div className="team-grid">
      {profiles.map((profile,id)=>{
        if (!id||profile.removed) return null
        const selected = members.includes(id)
        const wasHere = !!group?.order.includes(id)
        const subtitle = [
          defaults[id]!==profile.nick ? defaults[id] : "",
          profile.role || (defaults[id]===profile.nick ? "AI 成员" : "")
        ].filter(Boolean).join(" · ")
        return <div className={"team-row"+(selected?" included":"")} key={id}>
          <button className="choose-person" type="button" role="checkbox"
            aria-label={profile.nick} aria-checked={selected}
            onClick={()=>toggle(id)} disabled={!!reason || (!selected && members.length>=limit)}>
            <span className="team-check">{selected && <Check/>}</span>
            {avatar(id)}
            <span className="member-copy"><b>{profile.nick}</b><small>{subtitle}</small></span>
          </button>
          {selected&&!casual ? <button type="button" className={"leader"+(id===leader?" chosen":"")}
            aria-pressed={id===leader} aria-label={"设 "+profile.nick+" 为管理员"}
            title={leader===id?"当前管理员":"设为管理员"} onClick={()=>setSelection(id)} disabled={!!reason || (!selected && members.length>=limit)}>
            {id===leader && <Crown/>}{leader===id?"管理员":"设为管理员"}
          </button> : !selected&&wasHere ? <button type="button" className="undo-kick"
            aria-label={"撤销移出 "+profile.nick} onClick={()=>toggle(id)} disabled={!!reason||members.length>=limit}>撤销移出</button> : null}
        </div>
      })}
    </div>
    {reason ? <p className="team-note warning">{reason}</p> :
      <>
        {removed.length>0 && <div className="transfer">
          <div><UserRoundMinus/>确认后移出 {removed.map(nick).join("、")}，保留历史消息和已完成任务。</div>
          {jobs.length>0 && !!leader && <label>
            将 {jobs.length} 项未完成任务转交给
            <select value={recipient} onChange={e=>setTransfer(+e.target.value)}>
              {members.map(id=><option value={id} key={id}>{nick(id)}</option>)}
            </select>
          </label>}
        </div>}
        <p className="team-note" aria-live="polite">{members.length>limit?"项目群最多 5 位 AI，请减少人数。":casual?"你和 1–9 位 AI 一起闲聊。默认轮流接话，也可以只 @ 某位成员。":leader
          ? "你是群主，"+nick(leader)+" 负责主持本群讨论。"
          : "至少选 1 位 AI。第一位默认担任管理员，可随时更换。"}</p>
      </>
    }
    <div className="team-actions">
      <button type="button" onClick={onCancel}>取消</button>
      <button className="primary" disabled={!valid}>
        {!group?"创建群聊":removed.length?"确认移出并保存":"保存成员设置"}
      </button>
    </div>
  </form>
}


