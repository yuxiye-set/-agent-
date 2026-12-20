# Compile a separate offline desktop fixture and use only an isolated WebView profile.
$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$folder=Join-Path $PSScriptRoot ('.sdk\desktop-check-'+[guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $folder -Force | Out-Null
$src=Get-Content -LiteralPath Studio.cs -Raw -Encoding UTF8
$start=$src.IndexOf('if(test)web.NavigationCompleted+=')
$end=$src.IndexOf('web.Navigate(Origin);')
if ($start -lt 0 -or $end -lt $start) {throw 'Test entry point not found'}
$src=$src.Substring(0,$start)+'if(test)web.NavigationCompleted+=async delegate{await RunOfflinePair();};'+$src.Substring($end)
$src=$src.Replace('Path.Combine(Path.GetTempPath(),"Qunce-test-"+Guid.NewGuid().ToString("N"))','Path.Combine(Application.StartupPath,"RestartTest")')
if(!$src.Contains('root=test?Path.Combine(Application.StartupPath,"RestartTest")')){throw 'Test storage isolation failed'}
$src=$src.Replace('class Studio:Form','partial class Studio:Form').Replace('Clipboard.SetText(','CaptureKeyForTest(').Replace('if(e.Source!=Origin||test)return;','if(e.Source!=Origin||!test)return;')
$src=$src.Replace('var test=args.Length==1&&args[0]=="--self-test";','var test=true;')
$src=$src.Replace('qunce043-self-test.txt','qunce043-offline-pair.txt')
if(!$src.Contains('var test=true;') -or $src.Contains('Clipboard.') -or $src.Contains('AgentSession') -or !$src.Contains('provider!="local"')){throw 'Offline guard failed'}
$code=Join-Path $folder 'Studio.cs'
Set-Content -LiteralPath $code -Value $src -Encoding utf8
foreach($name in @('Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','QunceLink.exe')){
 Copy-Item -LiteralPath (Join-Path '..\群策 0.4.3' $name) -Destination $folder -Force
}
$test=Join-Path $folder 'DesktopCheck.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /target:winexe /platform:x64 /win32icon:studio.ico "/out:$test" /resource:dist\index.html,studio.html /reference:System.Web.Extensions.dll "/reference:$folder\Microsoft.Web.WebView2.Core.dll" "/reference:$folder\Microsoft.Web.WebView2.WinForms.dll" $code Link.cs LinkDesktopTest.cs
if($LASTEXITCODE){throw "Compile failed"}
foreach($pass in @("fresh","repeat")){
$options=@{}
if($pass -eq 'repeat'){$options.ArgumentList='--restart'}
$app=Start-Process -FilePath $test -WorkingDirectory $folder -WindowStyle Hidden -PassThru @options
if(!$app.WaitForExit(40000)){throw "Fixture timed out"}
$result=Get-Content -LiteralPath (Join-Path ([IO.Path]::GetTempPath()) 'qunce043-offline-pair.txt')
$result
if($app.ExitCode -ne 0 -or $result -notlike 'PASS*'){throw "Desktop pair check failed"}
Start-Sleep -Milliseconds 750
}

