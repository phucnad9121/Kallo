# Tạo ghi âm mẫu hai kênh (8 kHz như điện thoại) từ kịch bản samples/ai/*.json bằng giọng đọc tiếng Việt của
# Windows, dùng để chạy "make ai-eval" khi chưa có cuộc gọi thật. Giọng máy KHÔNG thay được bộ mẫu giọng người.
# Cần Windows PowerShell 5.1, giọng tiếng Việt (Settings > Time & language > Speech) và ffmpeg.
# Chạy: powershell -ExecutionPolicy Bypass -File scripts/make-ai-samples.ps1
param([string]$Dir = (Join-Path $PSScriptRoot '..\samples\ai'))
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
$asTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object {
    $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wait-Operation($op, [Type]$type) {
    $task = $asTask.MakeGenericMethod($type).Invoke($null, @($op)); $task.Wait(); $task.Result
}
$synth = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$voice = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object Language -eq 'vi-VN' | Select-Object -First 1
if (-not $voice) { throw 'Chưa cài giọng đọc tiếng Việt cho Windows.' }
$synth.Voice = $voice
$rate = 8000
$tmp = Join-Path ([IO.Path]::GetTempPath()) ("ai-samples-" + [guid]::NewGuid()); New-Item -ItemType Directory $tmp | Out-Null
try {
    foreach ($file in Get-ChildItem $Dir -Filter *.json) {
        $sample = Get-Content $file.FullName -Raw -Encoding UTF8 | ConvertFrom-Json
        $tracks = @{ agent = New-Object IO.MemoryStream; customer = New-Object IO.MemoryStream }
        foreach ($turn in $sample.turns) {
            $stream = Wait-Operation ($synth.SynthesizeTextToStreamAsync($turn.text)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
            $reader = New-Object Windows.Storage.Streams.DataReader($stream.GetInputStreamAt(0))
            $null = Wait-Operation ($reader.LoadAsync([uint32]$stream.Size)) ([uint32])
            $bytes = New-Object byte[] $stream.Size; $reader.ReadBytes($bytes)
            $src = Join-Path $tmp 'in.wav'; $pcm = Join-Path $tmp 'out.raw'
            [IO.File]::WriteAllBytes($src, $bytes)
            # Hai vai dùng chung một giọng máy nên hạ tông vai khách; lọc dải 300-3400 Hz như đường điện thoại.
            $pitch = if ($turn.speaker -eq 'customer') { 'asetrate=16000*0.86,aresample=16000,atempo=1.1,' } else { '' }
            & ffmpeg -y -loglevel error -i $src -af "aresample=16000,${pitch}highpass=f=300,lowpass=f=3400" -ar $rate -ac 1 -f s16le $pcm
            $audio = [IO.File]::ReadAllBytes($pcm)
            $pause = if ($turn.pause) { [double]$turn.pause } else { 0.6 }
            $gap = New-Object byte[] ([int]($pause * $rate) * 2)
            foreach ($who in 'agent', 'customer') {
                $tracks[$who].Write($gap, 0, $gap.Length)
                $data = if ($who -eq $turn.speaker) { $audio } else { New-Object byte[] $audio.Length }
                $tracks[$who].Write($data, 0, $data.Length)
            }
        }
        # Quy ước giống tổng đài: -in là người gọi, -out là người nghe.
        $caller, $callee = if ($sample.direction -eq 'outbound') { 'agent', 'customer' } else { 'customer', 'agent' }
        $base = Join-Path $Dir $file.BaseName
        foreach ($pair in @(@($caller, '-in'), @($callee, '-out'))) {
            $raw = Join-Path $tmp 'track.raw'; [IO.File]::WriteAllBytes($raw, $tracks[$pair[0]].ToArray())
            & ffmpeg -y -loglevel error -f s16le -ar $rate -ac 1 -i $raw "$base$($pair[1]).wav"
        }
        & ffmpeg -y -loglevel error -i "$base-in.wav" -i "$base-out.wav" -filter_complex amix=inputs=2:duration=longest:normalize=0 "$base.wav"
        Write-Host "Đã tạo $($file.BaseName)"
    }
} finally { Remove-Item -Recurse -Force $tmp }
