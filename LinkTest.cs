using System;
using System.IO;
using System.Diagnostics;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using Map=System.Collections.Generic.Dictionary<string,object>;

class CheckLink {
    static string client;
    static void Require(bool condition,string label){if(!condition)throw new Exception(label);}
    static Map Call(string command,string text=null,bool reject=false){
        using(var proc=new Process()){
            proc.StartInfo=new ProcessStartInfo(client,command){
                CreateNoWindow=true,UseShellExecute=false,RedirectStandardOutput=true,
                RedirectStandardInput=true,StandardOutputEncoding=new UTF8Encoding(false)
            };
            proc.Start();
            if(text!=null){
                var bytes=Encoding.UTF8.GetBytes(text);
                proc.StandardInput.BaseStream.Write(bytes,0,bytes.Length);
            }
            proc.StandardInput.Close();
            if(!proc.WaitForExit(9000)){proc.Kill();throw new Exception("Timeout");}
            string response=proc.StandardOutput.ReadToEnd();
            var data=new JavaScriptSerializer().Deserialize<Map>(response);
            Require(reject?(proc.ExitCode==1&&LinkWire.Get(data,"status")=="error"):proc.ExitCode==0,"unexpected status "+command.Split(' ')[0]+" "+LinkWire.Get(data,"error"));
            return data;
        }
    }
    static bool TimedOut(string auth,int elapsed){
        var parts=auth.Split('.');
        using(var pipe=new System.IO.Pipes.NamedPipeClientStream(".","QunceLocal-"+parts[0],System.IO.Pipes.PipeDirection.InOut)){
            pipe.Connect(2500);
            LinkWire.Send(pipe,new {op="wait",key=parts[1],elapsedMs=elapsed});
            var data=LinkWire.Read(pipe);
            Require(LinkWire.Get(data,"status")=="idle","unexpected standby response");
            return data.ContainsKey("finished");
        }
    }
    static void Main(string[] args){
        client=Path.GetFullPath(args[0]);
        using(var h=new LinkHub()){
            string old=h.Issue("");
            string invite=h.Issue("");
            Call("join "+old+" Example",null,true);
            var paired=Call("join "+invite+" 绘图助手");
            string key=LinkWire.Get(paired,"session");
            Require(key!="","pair failed");
            Call("join "+invite+" Second",null,true);
            var json=new JavaScriptSerializer();
            var info=json.Deserialize<Map>(json.Serialize(h.Snapshot("")));
            string id=LinkWire.Get((Map)((System.Collections.IList)info["links"])[0],"id");
            Require(id!="","no id");
            Console.WriteLine("PASS one-time and superseded invitations");
            h.Standby(1);
            Require(!TimedOut(key,59999)&&TimedOut(key,60000),"one minute boundary");
            h.Standby(12);
            Require(!TimedOut(key,116000),"legacy 115s limit must be removed");
            Require(!TimedOut(key,719999)&&TimedOut(key,720000),"12 minute boundary");
            h.Standby(60);
            Require(!TimedOut(key,3599999)&&TimedOut(key,3600000),"60 minutes boundary");
            Require(json.Serialize(h.Snapshot("")).Contains("未在接收"),"expired receiver still ready");
            h.Standby(5);
            Console.WriteLine("PASS simulated standby boundaries / 115s removed / expired receiver status");
            var idleTicket=h.Issue(id);
            h.Withdraw();
            Call("join "+idleTicket+" Expired",null,true);
            var resuming=h.Issue(id);
            Require(!TimedOut(key,1000),"old session retained while invite pending");
            Call("join "+resuming+" TooLate",null,true);
            Require(TimedOut(key,300000),"standby end");
            var replacement=h.Issue(id);
            var original=key;
            key=LinkWire.Get(Call("join "+replacement+" SameMember"),"session");
            Require(key!=original,"session not rotated");
            Call("wait "+original,null,true);
            var busyTicket=h.Issue(id);
            var pending=h.Submit(id,"pending","no silent transfer");
            Call("join "+busyTicket+" Busy",null,true);
            Require(LinkWire.Get(Call("wait "+key),"id")=="pending","pending question lost");
            h.Remove(pending);
            Console.WriteLine("PASS idle reconnect, cancel, resumed receiver and pending job protection");
            var wait=System.Threading.Tasks.Task.Run(()=>Call("wait "+key));
            Thread.Sleep(1150);
            var job=h.Submit(id,"job1","中文问题");
            var data=wait.Result;
            Require(LinkWire.Get(data,"text")=="中文问题","text");
            Call("check "+key+" job1");
            Call("reply "+key+" wrong","无关",true);
            Call("reply "+key+" job1","中文回复\n第二行");
            bool taken;
            Require(h.Poll(job,out taken)&&taken&&job.Reply=="中文回复\n第二行","reply");
            Call("reply "+key+" job1","重复",true);
            h.Remove(job);
            Console.WriteLine("PASS pending wait, Unicode text, reply isolation and no duplicates");
            var j=h.Submit(id,"job2","cancel");
            Call("wait "+key);
            h.Remove(j);
            Call("reply "+key+" job2","late",true);
            h.Revoke(id);
            Call("wait "+key,null,true);
            var ticket=h.Issue(id);
            var second=LinkWire.Get(Call("join "+ticket+" 测试"),"session");
            Require(key!=second&&h.Submit(id,"job3","reconnected").Error==null,"reconnect");
            Call("wait "+second);
            h.Revoke(id);
            Call("reply "+second+" job3","late",true);
            Console.WriteLine("PASS cancel, revoke and reconnect");
        }
    }
}
