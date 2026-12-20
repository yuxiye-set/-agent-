$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$test=Join-Path $PSScriptRoot '.sdk\LinkTest.exe'
& "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe" /nologo /codepage:65001 /target:exe /platform:x64 "/out:$test" /reference:System.Web.Extensions.dll Link.cs LinkTest.cs
if($LASTEXITCODE){throw "Compile failed"}
& $test '..\群策 0.4.3\QunceLink.exe'
if($LASTEXITCODE){throw "Test failed"}

