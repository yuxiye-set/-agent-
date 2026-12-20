// Drive the product's existing-member picker, then simulate the external peers in this test tab.
module.exports=async function pairMembers(page,members){
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('qunce.studio.04')))
 const dialog=page.getByRole("dialog")
 await page.getByTitle("Agent 接入中心",{exact:true}).first().click()
 for(const id of members){
   if((await state()).profiles[id].linkId)continue
   await dialog.getByLabel("接入到").selectOption(String(id))
   await dialog.locator(".copy-key").click()
   await page.waitForFunction(id=>JSON.parse(localStorage.getItem('qunce.studio.04')).profiles[id].linkId,id)
 }
 const data=await state()
 const links=members.map(id=>({name:data.profiles[id].nick,id:data.profiles[id].linkId,state:"正在接收",remaining:120}))
 await page.evaluate(links=>window.chrome.webview.dispatchEvent(new MessageEvent("message",{data:{type:"links",links}})),links)
 await dialog.locator(".link-status").filter({hasText:"正在接收"}).nth(members.length-1).waitFor()
 await page.keyboard.press("Escape")
}

