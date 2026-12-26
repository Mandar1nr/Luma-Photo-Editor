param([Parameter(Mandatory=$true)][string]$Archive)
$ErrorActionPreference='Stop'
$zip=(Resolve-Path -LiteralPath $Archive).Path
if((Get-FileHash -LiteralPath $zip -Algorithm SHA256).Hash -ne '1434933f1c3285de9963d1c7a8231c0c3e244e0a08a9b4dfe2ef81df814dd6be'){
    throw 'Expected the original Luma-4.0.1-source.zip from the v4.0.1 release.'
}
Push-Location -LiteralPath $PSScriptRoot
try {
    $entries=@('node_modules','lib','build','LICENSE.txt','NOTICE.txt','ai','fixtures')
    foreach($entry in $entries){
        if(Test-Path -LiteralPath $entry){throw "Existing dependency found at $entry. Restore into a clean clone."}
    }
    tar.exe -xf $zip @entries
    if($LASTEXITCODE){throw 'Could not unpack the build dependencies.'}
    'Dependencies restored. Run .\build.ps1'
} finally {
    Pop-Location
}

