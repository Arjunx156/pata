Add-Type -AssemblyName System.Speech
$s = New-Object System.Speech.Synthesis.SpeechSynthesizer
$s.Rate = -1
$s.SetOutputToWaveFile("$PSScriptRoot\walk.wav")
$p = New-Object System.Speech.Synthesis.PromptBuilder
$p.AppendText("Okay, I'm starting at the bus stop in front of the church. Walk straight from here.")
$p.AppendBreak([TimeSpan]::FromSeconds(4))
$p.AppendText("Now after the Milma booth, take a right.")
$p.AppendBreak([TimeSpan]::FromSeconds(4))
$p.AppendText("At the end of this road, near the ration shop, turn right again.")
$p.AppendBreak([TimeSpan]::FromSeconds(4))
$p.AppendText("Take the small lane next to the temple.")
$p.AppendBreak([TimeSpan]::FromSeconds(3))
$p.AppendText("I'm here. Blue gate on the left, second floor, ring the top bell. There is a dog but it is tied up.")
$s.Speak($p)
$s.Dispose()

# Voice front door: one household asking to record, one rider.
$intents = @(
  @("intent-record.wav", "I want to record the way to my home."),
  @("intent-rider.wav", "I am a delivery rider. Show me the way.")
)
foreach ($i in $intents) {
  $s = New-Object System.Speech.Synthesis.SpeechSynthesizer
  $s.Rate = -1
  $s.SetOutputToWaveFile("$PSScriptRoot\audio\$($i[0])")
  $s.Speak($i[1])
  $s.Dispose()
}
