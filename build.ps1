$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
node node_modules/typescript/bin/tsc --noEmit
if ($LASTEXITCODE) {throw "TypeScript failed"}
node node_modules/vite/bin/vite.js build
if ($LASTEXITCODE) {throw "Vite failed"}
if (!(Test-Path '.sdk\lib\net462')) {
  Invoke-WebRequest -UseBasicParsing -Uri "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/1.0.3537.50/microsoft.web.webview2.1.0.3537.50.nupkg" -OutFile webview.zip
  Expand-Archive -LiteralPath webview.zip -DestinationPath .sdk -Force
}
$out = Join-Path (Split-Path $PSScriptRoot) '群策 0.4.3'
New-Item -ItemType Directory -Path $out -Force | Out-Null
$libs=@('.sdk\lib\net462\Microsoft.Web.WebView2.Core.dll','.sdk\lib\net462\Microsoft.Web.WebView2.WinForms.dll','.sdk\build\native\x64\WebView2Loader.dll')
foreach ($lib in $libs) {
  if ((Get-AuthenticodeSignature -LiteralPath $lib).Status -ne 'Valid') {throw "Invalid WebView2 signature"}
  Copy-Item -LiteralPath $lib -Destination $out
}
Copy-Item -LiteralPath .sdk\LICENSE.txt -Destination (Join-Path $out 'WebView2-LICENSE.txt')
Copy-Item -LiteralPath .sdk\NOTICE.txt -Destination (Join-Path $out 'WebView2-NOTICE.txt')
Copy-Item -LiteralPath '使用说明.txt','开源组件.txt' -Destination $out
Add-Type -AssemblyName System.Drawing
$bmp=[Drawing.Bitmap]::new(64,64)
$g=[Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode='AntiAlias'
$blue=[Drawing.SolidBrush]::new([Drawing.Color]::FromArgb(42,99,237))
$white=[Drawing.Brushes]::White
$g.FillEllipse($blue,0,0,63,63)
$g.FillEllipse($white,10,12,44,36)
$g.FillPolygon($white,[Drawing.Point[]]@([Drawing.Point]::new(19,37),[Drawing.Point]::new(17,54),[Drawing.Point]::new(36,42)))
$pen=[Drawing.Pen]::new($blue,4)
$g.DrawLines($pen,[Drawing.Point[]]@([Drawing.Point]::new(20,34),[Drawing.Point]::new(27,27),[Drawing.Point]::new(34,32),[Drawing.Point]::new(43,23)))
$stream=[IO.File]::Create((Join-Path $PSScriptRoot 'studio.ico'))
[Drawing.Icon]::FromHandle($bmp.GetHicon()).Save($stream)
$stream.Dispose()
$g.Dispose()
$bmp.Dispose()
$exe=Join-Path $out '群策.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ /win32icon:studio.ico "/out:$exe" /resource:dist\index.html,studio.html /reference:System.Web.Extensions.dll "/reference:$($libs[0])" "/reference:$($libs[1])" Studio.cs Link.cs
if ($LASTEXITCODE) {throw "Windows build failed"}
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /target:exe /define:LINK_CLIENT /platform:x64 /optimize+ "/out:$out\QunceLink.exe" /reference:System.Web.Extensions.dll Link.cs
if ($LASTEXITCODE) {throw "Link build failed"}
Get-Item -LiteralPath $exe | Select-Object FullName, Length

