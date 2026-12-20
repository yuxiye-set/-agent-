using System;
using System.IO;
using System.IO.Pipes;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using Map=System.Collections.Generic.Dictionary<string,object>;

// Local framing. The server reads bounded JSON data and never accepts executable actions.
static class LinkWire {
    public static readonly Encoding Utf8=new UTF8Encoding(false,true);
    public static void Send(Stream s,object packet){
        var bytes=Utf8.GetBytes(new JavaScriptSerializer().Serialize(packet));
        if(bytes.Length>800000)throw new InvalidDataException();
        s.Write(BitConverter.GetBytes(bytes.Length),0,4);
        s.Write(bytes,0,bytes.Length);
        s.Flush();
    }
    static byte[] Bytes(Stream s,int count){
        if(count<=0||count>800000)throw new InvalidDataException();
        byte[] b=new byte[count];
        for(int i=0;i<count;){
            int n=s.Read(b,i,count-i);
            if(n==0)throw new EndOfStreamException();
            i+=n;
        }
        return b;
    }
    public static Map Read(Stream s){
        int n=BitConverter.ToInt32(Bytes(s,4),0);
        return new JavaScriptSerializer{RecursionLimit=6}.Deserialize<Map>(Utf8.GetString(Bytes(s,n)));
    }
    public static string Get(Map m,string k){
        object v;return m!=null&&m.TryGetValue(k,out v)?v as string??"":"";
    }
}
#if LINK_CLIENT
class LinkClient {
    static int Main(string[] a){
        Console.InputEncoding=new UTF8Encoding(false);
        Console.OutputEncoding=new UTF8Encoding(false);
        bool chain=a.Length>0&&(a[0]=="join-wait"||a[0]=="reply-wait");
        if(chain)a[0]=a[0].Split('-')[0];
        if(a.Length<2||!(a[0]=="join"||a[0]=="wait"||a[0]=="reply"||a[0]=="check")){
            Console.WriteLine("QunceLink join[-wait] KEY NAME | wait SESSION | check SESSION ID | reply[-wait] SESSION ID (UTF-8 stdin)");
            return 2;
        }
        string[] ids=a[1].Split('.');
        Guid temp;
        if(ids.Length!=2||!Guid.TryParseExact(ids[0],"N",out temp)||!Guid.TryParseExact(ids[1],"N",out temp))return 2;
        try{
            string body="";
            if(a[0]=="reply"){
                if(!Console.IsInputRedirected)return 2;
                body=Console.In.ReadToEnd().Trim();
                if(body.Length<1||body.Length>120000)return 2;
            }
            string op=a[0],arg=a.Length>2?a[2]:"";
            var elapsed=System.Diagnostics.Stopwatch.StartNew();
            do{
                var msg=new {op,key=ids[1],arg,text=body,elapsedMs=elapsed.ElapsedMilliseconds};
                Map m;
                using(var pipe=new NamedPipeClientStream(".","QunceLocal-"+ids[0],PipeDirection.InOut,PipeOptions.None,System.Security.Principal.TokenImpersonationLevel.Identification)){
                    pipe.Connect(2500);
                    using(var timer=new Timer(_=>pipe.Dispose(),null,5000,Timeout.Infinite)){
                        LinkWire.Send(pipe,msg);
                        m=LinkWire.Read(pipe);
                    }
                }
                string status=LinkWire.Get(m,"status");
                if(status!="idle"||m.ContainsKey("finished")||elapsed.Elapsed.TotalMinutes>=60){
                    Console.WriteLine(new JavaScriptSerializer().Serialize(m));
                    Console.Out.Flush();
                    if(chain&&(status=="paired"||status=="received")){
                        if(status=="paired")ids=LinkWire.Get(m,"session").Split('.');
                        chain=false;
                        op="wait";arg="";body="";
                        elapsed.Restart();
                        continue;
                    }
                    return status=="error"?1:0;
                }
                Thread.Sleep(800);
            }while(true);
        }catch{
            Console.WriteLine("群策未连接，请确认同一台电脑上的群策仍在运行。");
            return 1;
        }
    }
}
#else
sealed class LinkHub:IDisposable {
    public sealed class Job {
        public string Id,Body,Reply,Error;
        public bool Taken;
    }
    sealed class Peer {
        public string Id,Name,Key;
        public DateTime Seen,Start;
        public Job Job;
    }
    readonly object gate=new object();
    readonly Dictionary<string,Peer> peers=new Dictionary<string,Peer>();
    readonly string channel=Guid.NewGuid().ToString("N");
    readonly string pipeName;
    string invite="",target="",lastPaired="";
    DateTime expires;
    int standbyMs=300000;
    public void Standby(int minutes){
        lock(gate){if(minutes>=1&&minutes<=60)standbyMs=minutes*60000;}
    }
    volatile bool closed;
    NamedPipeServerStream server;
    public LinkHub(){pipeName="QunceLocal-"+channel;}
    NamedPipeServerStream Open(){
        var acl=new PipeSecurity();
        var user=System.Security.Principal.WindowsIdentity.GetCurrent().User;
        var net=new System.Security.Principal.SecurityIdentifier(System.Security.Principal.WellKnownSidType.NetworkSid,null);
        acl.AddAccessRule(new PipeAccessRule(net,PipeAccessRights.FullControl,System.Security.AccessControl.AccessControlType.Deny));
        acl.AddAccessRule(new PipeAccessRule(user,PipeAccessRights.FullControl,System.Security.AccessControl.AccessControlType.Allow));
        return new NamedPipeServerStream(pipeName,PipeDirection.InOut,1,PipeTransmissionMode.Byte,PipeOptions.Asynchronous,8192,8192,acl);
    }
    void Listen(){
        while(!closed){
            try{
                server.WaitForConnection();
                using(var timeout=new Timer(_=>{try{server.Disconnect();}catch{}},null,4500,Timeout.Infinite)){
                    var m=LinkWire.Read(server);
                    LinkWire.Send(server,Handle(m));
                    server.WaitForPipeDrain();
                }
            }catch{}
            finally{try{server.Disconnect();}catch{}}
        }
    }
    bool Listening(Peer p,DateTime now){
        return (now-p.Seen).TotalSeconds<3.5 && (now-p.Start).TotalMilliseconds<standbyMs;
    }
    bool AvailableForReconnect(string id){
        Peer old;
        return !peers.TryGetValue(id,out old)||(old.Job==null&&!Listening(old,DateTime.UtcNow));
    }
    public string Issue(string id){
        Guid check;
        if(id!=""&&!Guid.TryParseExact(id,"N",out check))throw new ArgumentException();
        lock(gate){
            if(server==null){
                server=Open();
                new Thread(Listen){IsBackground=true}.Start();
            }
            if(id!=""&&!AvailableForReconnect(id))throw new InvalidOperationException();
            invite=Guid.NewGuid().ToString("N");
            target=id;lastPaired="";
            expires=DateTime.UtcNow.AddMinutes(5);
            return channel+"."+invite;
        }
    }
    public void Withdraw(){lock(gate){invite="";target="";}}
    public void Revoke(string id){
        lock(gate){
            Peer p;
            if(peers.TryGetValue(id,out p)){
                if(p.Job!=null)p.Job.Error="此连接已断开，已停止接收。";
                peers.Remove(id);
            }
            if(target==id)Withdraw();
        }
    }
    public object Snapshot(string note,bool sync=false){
        lock(gate){
            var links=new List<object>();
            var now=DateTime.UtcNow;
            foreach(var p in peers.Values){
                bool processing=p.Job!=null&&p.Job.Taken&&p.Job.Reply==null;
                int left=(int)Math.Ceiling((standbyMs-(now-p.Start).TotalMilliseconds)/1000);
                bool listening=!processing&&Listening(p,now);
                links.Add(new {id=p.Id,name=p.Name,state=processing?"处理中":listening?"正在接收":"未在接收",remaining=listening?left:0,canReconnect=!listening&&p.Job==null});
            }
            int ttl=invite==""?0:Math.Max(0,(int)Math.Ceiling((expires-DateTime.UtcNow).TotalSeconds));
            return new {type="links",links,ttl,target,note,sync,paired=peers.ContainsKey(lastPaired)};
        }
    }
    static object Fail(string error){return new {status="error",error};}
    object Handle(Map m){
        string op=LinkWire.Get(m,"op"),key=LinkWire.Get(m,"key"),arg=LinkWire.Get(m,"arg");
        lock(gate){
            if(op=="join"){
                if(invite==""||key!=invite||DateTime.UtcNow>=expires)return Fail("钥匙已失效，请在群策重新复制。");
                if(!System.Text.RegularExpressions.Regex.IsMatch(arg,@"\A[\p{L}\p{Nd}_.-]{1,12}\z"))return Fail("名称请使用 1 到 12 个字母、汉字、数字或下划线。");
                var added=new Peer{Id=target==""?Guid.NewGuid().ToString("N"):target,Name=arg,Key=Guid.NewGuid().ToString("N")};
                // Only rotate an idle session after redemption. The old session may have resumed since issue.
                if(target!=""&&!AvailableForReconnect(target)){
                    Withdraw();
                    return Fail("原连接已恢复或有消息尚未结束，请回群策查看成员状态。");
                }
                peers[added.Id]=added;lastPaired=added.Id;
                Withdraw();
                return new {status="paired",session=channel+"."+added.Key,message="配对成功。join-wait 将自动接收，无需单独调用 wait。"};
            }
            Peer peer=null;
            foreach(var p in peers.Values)if(p.Key==key)peer=p;
            if(peer==null)return Fail("连接已失效。");
            var job=peer.Job;
            if(op=="wait"){
                int elapsed;
                if(!int.TryParse(Convert.ToString(m.ContainsKey("elapsedMs")?m["elapsedMs"]:0),out elapsed)||elapsed<0)
                    return Fail("接收计时无效。");
                if(elapsed>=standbyMs){
                    peer.Seen=DateTime.MinValue;
                    return new {status="idle",finished=true};
                }
                if(job==null||job.Reply!=null){
                    peer.Seen=DateTime.UtcNow;
                    peer.Start=peer.Seen.AddMilliseconds(-elapsed);
                    return new {status="idle"};
                }
                if(job.Taken)return Fail("本轮已经领取。");
                peer.Seen=DateTime.MinValue;
                job.Taken=true;
                return new {status="question",id=job.Id,text=job.Body};
            }
            if(job==null||!job.Taken||job.Id!=arg||job.Reply!=null)return Fail("任务已结束或已取消。");
            if(op=="check")return new {status="active"};
            if(op!="reply")return Fail("仅支持文字问答。");
            string answer=LinkWire.Get(m,"text").Trim();
            if(answer.Length==0||answer.Length>120000)return Fail("答复长度无效。");
            job.Reply=answer;
            return new {status="received"};
        }
    }
    public Job Submit(string id,string runId,string text){
        lock(gate){
            Peer peer;
            if(!peers.TryGetValue(id,out peer))return new Job{Error="配对已失效，请重新接入。"};
            if(peer.Job!=null)return new Job{Error="同一接入成员正在处理其他任务，请稍后再发。"};
            return peer.Job=new Job{Id=runId,Body=text};
        }
    }
    public bool Poll(Job j,out bool taken){
        lock(gate){taken=j.Taken;return j.Error!=null||j.Reply!=null;}
    }
    public void Remove(Job j){
        lock(gate){
            foreach(var p in peers.Values)if(p.Job==j)p.Job=null;
            j.Body=null;
        }
    }
    public void Dispose(){
        closed=true;
        if(server!=null)server.Dispose();
    }
}
#endif
