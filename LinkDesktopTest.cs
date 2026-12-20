// Test-only partial class. No desktop clipboard access, official providers or user data.
using System;
using System.Diagnostics;
using System.IO;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Collections.Generic;

partial class Studio {
    string captured="",checkpoint="start";
    void CaptureKeyForTest(string text){captured=text;}
    async Task Until(string condition,string name){
        checkpoint=name;
        for(int i=0;i<60;i++){
            if(await view.CoreWebView2.ExecuteScriptAsync("Boolean("+condition+")")=="true")return;
            await Task.Delay(110);
        }
        throw new Exception("condition");
    }
    async Task PressControl(string selector,string label){
        var element="document.querySelector("+json.Serialize(selector)+")";
        await Until(element,label);
        await view.CoreWebView2.ExecuteScriptAsync(element+".click()");
    }
    string Cli(string args,string field,string body=null){
        using(var process=new Process()){
            process.StartInfo=new ProcessStartInfo(Path.Combine(AppDomain.CurrentDomain.BaseDirectory,"QunceLink.exe"),args){
                WorkingDirectory=AppDomain.CurrentDomain.BaseDirectory,CreateNoWindow=true,UseShellExecute=false,
                RedirectStandardInput=true,RedirectStandardOutput=true,StandardOutputEncoding=Encoding.UTF8
            };
            process.Start();
            if(body!=null){
                var bytes=Encoding.UTF8.GetBytes(body);
                process.StandardInput.BaseStream.Write(bytes,0,bytes.Length);
            }
            process.StandardInput.Close();
            if(!process.WaitForExit(11000)){process.Kill();throw new Exception("wait");}
            if(process.ExitCode!=0)throw new Exception("cli");
            var lines=process.StandardOutput.ReadToEnd().Split(new[]{'\r','\n'},StringSplitOptions.RemoveEmptyEntries);
            var parser=new System.Web.Script.Serialization.JavaScriptSerializer();
            var obj=parser.Deserialize<Dictionary<string,object>>(lines[lines.Length-1]);
            if(args.StartsWith("join-wait")||args.StartsWith("reply-wait")){
                if(lines.Length!=2||LinkWire.Get(obj,"status")!="question")throw new Exception("not waiting");
                var first=parser.Deserialize<Dictionary<string,object>>(lines[0]);
                if(args.StartsWith("join-wait"))return LinkWire.Get(first,"session")+"|"+LinkWire.Get(obj,"id");
                if(LinkWire.Get(first,"status")!="received")throw new Exception("not received");
            }
            return LinkWire.Get(obj,field);
        }
    }
    async Task VerifyRestart(){
        await Until("document.querySelector('.direct-pair button')?.textContent==='去重连'","saved private chat");
        const string record="JSON.parse(localStorage.getItem('qunce.studio.04'))";
        await Until(record+".profiles.length===7&&"+record+".rooms.some(c=>c.messages.some(m=>m.text==='第二条也已收到'))","stored history");
        var previous=await view.CoreWebView2.ExecuteScriptAsync(record+".profiles[6].linkId");
        await PressControl(".direct-pair button","reconnect from original chat");
        await Until("document.querySelector('.bind-choice select')?.value==='saved:'+"+previous,"preselected identity");
        await PressControl(".copy-key","copy reconnect");
        await Until("document.querySelector('.link-status')?.textContent.includes('重新接入 试验成员')","waiting for saved member");
        var m=Regex.Match(captured,@" join-wait '([a-f0-9]{32}\.[a-f0-9]{32})' Agent");
        if(!m.Success||!captured.Contains("重连邀请"))throw new Exception("reconnect invitation");
        var waiting=Task.Run(()=>Cli("join-wait "+m.Groups[1].Value+" 新别名","id"));
        await Until("Array.from(document.querySelectorAll('.link-status')).some(row=>row.querySelector('b')?.textContent==='试验成员'&&row.querySelector('.listening'))","original receiver");
        await view.CoreWebView2.ExecuteScriptAsync("document.querySelector('.link-status .listening').closest('.link-status').querySelector('button').click()");
        await Until("document.querySelector('.direct-pair button')?.textContent==='开启真实私聊'","opt in again");
        await PressControl(".direct-pair button","enable after restart");
        await Until("document.querySelector('header .switch')?.getAttribute('aria-checked')==='true'","real private chat");
        await view.CoreWebView2.ExecuteScriptAsync(@"(()=>{
            const el=document.querySelector('.composer textarea')
            Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'重启后提问')
            el.dispatchEvent(new Event('input',{bubbles:true}))
        })()");
        await Until("document.querySelector('.composer .send')?.disabled===false","restart input");
        await PressControl(".composer .send","send to original member");
        var received=(await waiting).Split('|');
        if(!external.ContainsKey(received[1]))throw new Exception("wrong receiver");
        if(await Task.Run(()=>Cli("reply "+received[0]+" "+received[1],"status","重连后答复"))!="received")throw new Exception("reply");
        await Until("(()=>{const d="+record+";return d.profiles.length===7&&d.profiles[6].linkId==="+previous+"&&d.rooms[d.idx].direct===6&&d.rooms[d.idx].messages.some(m=>m.id===6&&m.text==='重连后答复')})()","identity and reply");
        Finish("PASS two desktop processes, original member and chat restored, new key and fresh private reply, no duplicate");
    }
    async Task RunOfflinePair(){
        try{
            if(Environment.GetCommandLineArgs().Length>1){await VerifyRestart();return;}
            await PressControl("[title='Agent 接入中心']","panel");
            await PressControl(".copy-key","copy");
            await Until("document.querySelector('.link-status')","key created");
            checkpoint="extract key";
            var m=Regex.Match(captured,@" join-wait '([a-f0-9]{32}\.[a-f0-9]{32})' Agent");
            if(!m.Success)throw new Exception("format");
            string key=m.Groups[1].Value;
            captured="";
            checkpoint="join";
            var waiting=Task.Run(()=>Cli("join-wait "+key+" 试验成员","id"));
            await Until("document.querySelector('.link-status .listening')?.textContent.includes('正在接收')","first wait");
            await Until("document.querySelector('.link-status b')?.textContent==='试验成员'","contact");
            await PressControl(".link-status button","private");
            await PressControl(".direct-pair button","enable");
            await Until("document.querySelector('header .switch')?.getAttribute('aria-checked')==='true'","enabled");
            await view.CoreWebView2.ExecuteScriptAsync(@"(()=>{
                const el=document.querySelector('.composer textarea')
                Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'这是离线接入测试')
                el.dispatchEvent(new Event('input',{bubbles:true}))
            })()");
            await Until("document.querySelector('.composer .send')?.disabled===false","input");
            if(external.Count!=0||waiting.IsCompleted)throw new Exception("sent before click");
            await PressControl(".composer .send","send");
            await Until("!document.querySelector('.dispatch')&&document.querySelector('.composer textarea')?.value===''","direct send");
            checkpoint="receive";
            string[] received=(await waiting).Split('|');
            string session=received[0],id=received[1];
            if(session.Length!=65)throw new Exception("session");
            if(!external.ContainsKey(id))throw new Exception("id");
            checkpoint="reply";
            var next=Task.Run(()=>Cli("reply-wait "+session+" "+id,"id","已收到离线测试消息"));
            await Until("Array.from(document.querySelectorAll('article .bubble')).some(b=>b.textContent==='已收到离线测试消息')","render");
            await Until("localStorage.getItem('qunce.studio.04')?.includes('已收到离线测试消息')","persist");
            await Until("document.querySelector('.inbox-states .listening')?.textContent.includes('正在接收')","second wait");
            await view.CoreWebView2.ExecuteScriptAsync(@"(()=>{
                const el=document.querySelector('.composer textarea')
                Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(el,'自动接收第二条')
                el.dispatchEvent(new Event('input',{bubbles:true}))
            })()");
            await Until("document.querySelector('.composer .send')?.disabled===false","input");
            if(external.Count!=0||next.IsCompleted)throw new Exception("sent before second click");
            await PressControl(".composer .send","send again");
            await Until("!document.querySelector('.dispatch')&&document.querySelector('.composer textarea')?.value===''","second direct send");
            string second=await next;
            if(id==second||!external.ContainsKey(second))throw new Exception("second id");
            if(await Task.Run(()=>Cli("reply "+session+" "+second,"status","第二条也已收到"))!="received")throw new Exception("reply");
            await Until("localStorage.getItem('qunce.studio.04')?.includes('第二条也已收到')","second persistence");
            string data=await view.CoreWebView2.ExecuteScriptAsync("localStorage.getItem('qunce.studio.04')");
            if(data.Contains(session)||data.Contains(key))throw new Exception("credential stored");
            if(data.Contains("发送给 "))throw new Exception("appended recipient");
            await PressControl("[title='Agent 接入中心']","panel again");
            await Until("document.querySelector('.bind-choice select option[value=\"1\"]')","existing profile available");
            await view.CoreWebView2.ExecuteScriptAsync("(()=>{const s=document.querySelector('.bind-choice select');s.value='1';s.dispatchEvent(new Event('change',{bubbles:true}))})()");
            await PressControl(".copy-key","bind GPT");
            await Until("document.querySelector('.link-status')?.textContent.includes('GPT')","waiting for GPT");
            var secondKey=Regex.Match(captured,@" join-wait '([a-f0-9]{32}\.[a-f0-9]{32})' Agent");
            if(!secondKey.Success||secondKey.Groups[1].Value==key||!captured.Contains("模型和推理强度"))throw new Exception("binding format");
            checkpoint="pair to existing member";
            if(await Task.Run(()=>Cli("join "+secondKey.Groups[1].Value+" 外部别名","status"))!="paired")throw new Exception("join");
            await Until("Array.from(document.querySelectorAll('.link-status')).some(row=>row.querySelector('b')?.textContent==='GPT'&&row.innerText.includes('私聊'))","paired GPT");
            await Until("(()=>{const d=JSON.parse(localStorage.getItem('qunce.studio.04'));return d.profiles.length===7&&d.profiles[1].nick==='GPT'&&d.profiles[1].linkId?.length===32&&d.rooms[0].order.includes(1)})()","retained GPT and original group");
            Finish("PASS join-wait, first and second question, privacy, persistence, key reassignment to an existing profile without duplicates");
        }catch{Finish("FAIL "+checkpoint);}
    }
}

