Set-Location -LiteralPath $PSScriptRoot
$node = Get-Command node.exe -ErrorAction SilentlyContinue
if ($node) { $exe = $node.Source } else {
    $exe = Join-Path (Get-AppxPackage OpenAI.CodexPrimaryRuntime | Select-Object -First 1 -ExpandProperty InstallLocation) 'dependencies/node/bin/node.exe'
}
& $exe node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 4173 --open
