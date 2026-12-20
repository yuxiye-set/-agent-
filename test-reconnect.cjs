const {chromium}=require("playwright")
const assert=require("node:assert/strict")
const {pathToFileURL}=require("node:url")
const {resolve}=require("node:path")
;(async()=>{
 const browser=await chromium.launch({channel:"msedge",headless:true})
 try{
  const p=await browser.newPage({viewport:{width:1280,height:820}})
  p.setDefaultTimeout(5500)
  const errors=[]
  p.on("pageerror",e=>errors.push(e.message))
  await p.addInitScript(()=>{
    const api=new EventTarget()
    window.calls=[]
    window.simulate=(data)=>api.dispatchEvent(new MessageEvent("message",{data}))
    api.postMessage=d=>{
      calls.push(d)
      if(d.action==="run")setTimeout(()=>simulate({...d,type:"result",ok:true,text:"重启后收件成功"}),50)
    }
    window.chrome=window.chrome||{}
    window.chrome.webview=api
  })
  const title=t=>p.getByTitle(t,{exact:true}).first().click()
  const dlg=p.getByRole("dialog")
  const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem("qunce.studio.04")))
  await p.goto(pathToFileURL(resolve(process.argv[2]||"dist/index.html")).href)
  await p.locator(".member").first().waitFor()
  const id=await p.evaluate(()=>{
    const k="qunce.studio.04",s=JSON.parse(localStorage.getItem(k))
    s.profiles[1].linkId=crypto.randomUUID().replace(/-/g,"")
    s.profiles[1].nick="原班长"
    s.idx=s.rooms.findIndex(c=>c.direct===1)
    s.rooms[s.idx].name=s.profiles[1].nick
    localStorage.setItem(k,JSON.stringify(s))
    return s.profiles[1].linkId
  })
  await p.reload()
  await p.locator(".direct-pair button").click()
  const picker=dlg.getByLabel("接入到")
  const selected=await picker.locator("option:checked").innerText()
  await dlg.locator(".copy-key").click()
  const copy=await p.evaluate(()=>calls.find(x=>x.action==="pairCopy"))
  console.log("After restart, direct reconnect picker:",selected,"bound to original member:",copy.linkId===id)
  assert.equal(copy.linkId,id,"Reconnect must target the saved member")
  const live={id,name:"GPT",state:"正在接收",remaining:250}
  await p.evaluate(peer=>simulate({type:"links",links:[peer],paired:true,sync:true}),live)
  await dlg.locator(".link-status").filter({hasText:"原班长"}).getByText("私聊",{exact:true}).click()
  assert.equal((await state()).profiles.length,6)
  assert.equal(await p.locator("header .switch").getAttribute("aria-checked"),"false")
  await p.locator(".direct-pair button").click()
  await p.locator(".composer textarea").fill("重启后私聊")
  await title("发送")
  await p.locator("article .bubble").filter({hasText:"重启后收件成功"}).waitFor()
  assert.equal(await p.evaluate(()=>calls.filter(c=>c.action==="run").length),1)
  await p.reload()
  await title("Agent 接入中心")
  await dlg.screenshot({path:"reconnect.png"})
  const initial=await picker.locator("option:checked").innerText()
  console.log("Central picker after restart:",initial)
  assert.notEqual(initial,"新建成员（自动命名）")
  assert.ok(await dlg.locator(".copy-key").isDisabled())
  await picker.selectOption({label:"重连 · 原班长"})
  await dlg.locator(".copy-key").click()
  assert.equal(await p.evaluate(()=>calls.find(c=>c.action==="pairCopy").linkId),id)
  await p.evaluate(peer=>simulate({type:"links",links:[peer],paired:true,sync:true}),live)
  await p.keyboard.press("Escape")
  await p.locator(".conv").first().click()
  await p.locator(".group-reconnect button").click()
  await p.locator(".composer textarea").fill("@原班长 重启后群聊")
  await title("发送")
  await p.locator("article .bubble").filter({hasText:"重启后收件成功"}).waitFor()
  const req=await p.evaluate(()=>calls.filter(c=>c.action==="run"))
  assert.equal(req.length,1)
  assert.equal(req[0].linkId,id)
  await title("Agent 接入中心")
  await p.evaluate(id=>simulate({type:"links",links:[{id,state:"未在接收",canReconnect:true}]}),id)
  await dlg.getByText("复制重连钥匙",{exact:true}).click()
  assert.equal(await p.evaluate(()=>calls.filter(c=>c.action==="pairCopy").at(-1).linkId),id)
  assert.deepEqual(errors,[])
  console.log("PASS reconnect via private chat after reload, stable identity, history and opt-in")
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

