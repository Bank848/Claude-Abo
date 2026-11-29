# Records assets/audit-demo.gif on a synthetic config (assets/demo/make-demo-home.mjs). Not the author's setup.
# The data folder is D:/abo-demo: node assets/demo/make-demo-home.mjs D:/abo-demo
# The same run saves the still for the site. After recording, cut the empty right side and seal it:
#   ffmpeg -y -i site/media/audit-run.png -vf crop=966:652:0:0 -map_metadata -1 -update 1 site/media/still.png
#   mv site/media/still.png site/media/audit-run.png; node scripts/seal-capture.mjs
# Run from the repo root with vhs and ttyd on PATH and $env:REPO set to the repo root:  vhs assets/audit-demo.tape
# A hidden `npx` function runs the local checkout, so the GIF shows the real command without a network fetch.
Output assets/audit-demo.gif
Set Shell "powershell"
Set FontSize 14
Set Width 1100
Set Height 780
Set Padding 16
Set Theme "Dracula"
Set TypingSpeed 35ms

Hide
Sleep 2s
Type `function prompt { '$ ' }; function npx { node "$env:REPO/bin/claude-abo.mjs" $args[1..($args.Length-1)] --home D:/abo-demo --cwd D:/abo-demo/project }; Set-PSReadLineOption -Colors @{ Parameter = 'White' }; cd D:/abo-demo; Clear-Host` Enter
Sleep 1500ms
Show

Type "npx github:Bank848/Claude-Abo audit --probe-hooks" Sleep 400ms Enter
Sleep 9s
Screenshot site/media/audit-run.png
Sleep 1s
